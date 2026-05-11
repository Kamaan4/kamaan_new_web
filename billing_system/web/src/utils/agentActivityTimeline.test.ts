import {
  buildHourlyTimeline,
  localDayBoundsIso,
  mergeStatsWindowsByDeviceAndLocalHour,
  type AgentActivityRow,
} from "./agentActivityTimeline";

describe("localDayBoundsIso", () => {
  it("returns from/to for valid YYYY-MM-DD", () => {
    const r = localDayBoundsIso("2026-04-29");
    expect(r).not.toBeNull();
    expect(r!.from).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(new Date(r!.from).getTime()).toBeLessThanOrEqual(new Date(r!.to).getTime());
  });

  it("returns null for invalid input", () => {
    expect(localDayBoundsIso("bad")).toBeNull();
  });
});

describe("buildHourlyTimeline", () => {
  it("returns 24 hours with empty segments when no rows", () => {
    const c = buildHourlyTimeline([], "2026-04-29");
    expect(c).toHaveLength(24);
    expect(c.every((x) => x.segments.length === 0)).toBe(true);
  });

  it("attributes focus to a single hour when window is fully inside that hour", () => {
    const t0 = new Date(2026, 3, 29, 10, 0, 0, 0).toISOString();
    const t1 = new Date(2026, 3, 29, 10, 30, 0, 0).toISOString();
    const rows: AgentActivityRow[] = [
      {
        id: "1",
        deviceId: "d",
        type: "stats_window",
        startedAt: t0,
        endedAt: t1,
        createdAt: t0,
        payload: { focus_time_seconds: { "C:\\Chrome\\chrome.exe": 600 } },
      },
    ];
    const c = buildHourlyTimeline(rows, "2026-04-29");
    const h10 = c.find((x) => x.hour === 10)!;
    expect(h10.segments.length).toBe(1);
    expect(h10.segments[0].seconds).toBeCloseTo(600, 1);
  });

  it("places cross-hour window entirely in the end hour (no duplicate split)", () => {
    const t0 = new Date(2026, 3, 29, 10, 45, 0, 0).toISOString();
    const t1 = new Date(2026, 3, 29, 11, 15, 0, 0).toISOString();
    const rows: AgentActivityRow[] = [
      {
        id: "1",
        deviceId: "d",
        type: "stats_window",
        startedAt: t0,
        endedAt: t1,
        createdAt: t0,
        payload: { focus_time_seconds: { "app.exe": 1200 } },
      },
    ];
    const c = buildHourlyTimeline(rows, "2026-04-29");
    const h10 = c.find((x) => x.hour === 10)!;
    const h11 = c.find((x) => x.hour === 11)!;
    expect(h10.segments.length).toBe(0);
    expect(h11.segments.length).toBe(1);
    expect(h11.segments[0].seconds).toBeCloseTo(1200, 1);
  });

  it("merges same app in the same hour from multiple rows", () => {
    const t0 = new Date(2026, 3, 29, 14, 0, 0, 0).toISOString();
    const t1 = new Date(2026, 3, 29, 14, 10, 0, 0).toISOString();
    const rows: AgentActivityRow[] = [
      {
        id: "1",
        deviceId: "d",
        type: "stats_window",
        startedAt: t0,
        endedAt: t1,
        createdAt: t0,
        payload: { focus_time_seconds: { "x.exe": 100 } },
      },
      {
        id: "2",
        deviceId: "d",
        type: "stats_window",
        startedAt: t0,
        endedAt: t1,
        createdAt: t0,
        payload: { focus_time_seconds: { "x.exe": 250 } },
      },
    ];
    const c = buildHourlyTimeline(rows, "2026-04-29");
    const h14 = c.find((x) => x.hour === 14)!;
    expect(h14.segments).toHaveLength(1);
    expect(h14.segments[0].seconds).toBeCloseTo(350, 1);
  });
});

describe("mergeStatsWindowsByDeviceAndLocalHour", () => {
  it("merges two stats_window rows for same device and local hour", () => {
    const t0 = new Date(2026, 3, 29, 14, 5, 0, 0).toISOString();
    const t1 = new Date(2026, 3, 29, 14, 7, 0, 0).toISOString();
    const rows: AgentActivityRow[] = [
      {
        id: "a",
        deviceId: "dev1",
        type: "stats_window",
        startedAt: t0,
        endedAt: t1,
        createdAt: t0,
        payload: { keystrokes: 10, mouse_clicks: 2, focus_time_seconds: { "x.exe": 30 } },
      },
      {
        id: "b",
        deviceId: "dev1",
        type: "stats_window",
        startedAt: t0,
        endedAt: t1,
        createdAt: new Date(2026, 3, 29, 14, 6, 0, 0).toISOString(),
        payload: { keystrokes: 5, mouse_clicks: 1, focus_time_seconds: { "x.exe": 20 } },
      },
    ];
    const m = mergeStatsWindowsByDeviceAndLocalHour(rows);
    expect(m).toHaveLength(1);
    const pl = m[0]!.payload as Record<string, unknown>;
    expect(pl.keystrokes).toBe(15);
    expect(pl.mouse_clicks).toBe(3);
    expect((pl.focus_time_seconds as Record<string, number>)["x.exe"]).toBe(50);
  });

  it("keeps different devices separate", () => {
    const t = new Date(2026, 3, 29, 9, 0, 0, 0).toISOString();
    const rows: AgentActivityRow[] = [
      {
        id: "1",
        deviceId: "d1",
        type: "stats_window",
        startedAt: t,
        endedAt: t,
        createdAt: t,
        payload: { keystrokes: 1 },
      },
      {
        id: "2",
        deviceId: "d2",
        type: "stats_window",
        startedAt: t,
        endedAt: t,
        createdAt: t,
        payload: { keystrokes: 2 },
      },
    ];
    expect(mergeStatsWindowsByDeviceAndLocalHour(rows)).toHaveLength(2);
  });
});
