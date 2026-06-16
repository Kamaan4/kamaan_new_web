import { isRecord, isStatsWindowPayload, normalizeAppKey, readNumberMap, shortenAppKey } from "./appKeyDisplay";

/** Row shape from GET /ems/users/:userId/agent-activity */
export type AgentActivityRow = {
  id: string;
  deviceId: string;
  type: string;
  startedAt: string | null;
  endedAt: string | null;
  payload: unknown;
  createdAt: string;
};

export type TimelineCategory = "browser" | "communication" | "productivity" | "other";

export type TimelineSegment = {
  appKey: string;
  sourceKey: string;
  label: string;
  seconds: number;
  clicks: number;
  keystrokes: number;
  category: TimelineCategory;
};

export type HourColumn = {
  hour: number;
  segments: TimelineSegment[];
};

function parseYmd(ymd: string): { y: number; m: number; d: number } | null {
  const m = ymd.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (!Number.isFinite(y) || !Number.isFinite(mo) || !Number.isFinite(d)) return null;
  return { y, m: mo, d };
}

/** Start/end of local calendar day as ISO strings for API query. */
export function localDayBoundsIso(ymd: string): { from: string; to: string } | null {
  const p = parseYmd(ymd);
  if (!p) return null;
  const from = new Date(p.y, p.m - 1, p.d, 0, 0, 0, 0);
  const to = new Date(p.y, p.m - 1, p.d, 23, 59, 59, 999);
  return { from: from.toISOString(), to: to.toISOString() };
}

export function timelineCategoryForAppKey(appKey: string): TimelineCategory {
  const k = appKey.toLowerCase();
  if (
    k.includes("chrome") ||
    k.includes("firefox") ||
    k.includes("msedge") ||
    k.includes("brave") ||
    k.includes("opera") ||
    k.includes("safari") ||
    k.includes("iexplore")
  ) {
    return "browser";
  }
  if (
    k.includes("whatsapp") ||
    k.includes("teams") ||
    k.includes("slack") ||
    k.includes("discord") ||
    k.includes("outlook") ||
    k.includes("zoom") ||
    k.includes("skype")
  ) {
    return "communication";
  }
  if (
    k.includes("code") ||
    k.includes("devenv") ||
    k.includes("winword") ||
    k.includes("excel") ||
    k.includes("powerpnt") ||
    k.includes("explorer") ||
    k.includes("snipping") ||
    k.includes("notepad") ||
    k.includes("photos") ||
    k.includes("trac") ||
    k.includes("windowsterminal") ||
    k.includes("wt.exe")
  ) {
    return "productivity";
  }
  return "other";
}

function emptyHourColumns(): HourColumn[] {
  return Array.from({ length: 24 }, (_, hour) => ({ hour, segments: [] }));
}

/** Local calendar hour bucket for grouping (YYYY-MM-DDTHH). */
export function localHourBucketKey(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const h = String(d.getHours()).padStart(2, "0");
  return `${y}-${mo}-${day}T${h}`;
}

function mergeNumberMaps(a: Record<string, number>, b: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = { ...a };
  for (const [k, v] of Object.entries(b)) {
    if (!Number.isFinite(v)) continue;
    out[k] = (out[k] ?? 0) + v;
  }
  return out;
}

/**
 * Collapses multiple stats_window rows for the same device and local clock hour into one row
 * (sums metrics). Non-stats_window rows are unchanged. Sorts newest first.
 */
export function mergeStatsWindowsByDeviceAndLocalHour(rows: AgentActivityRow[]): AgentActivityRow[] {
  type Acc = {
    rows: AgentActivityRow[];
    keystrokes: number;
    mouseClicks: number;
    byButton: Record<string, number>;
    focus: Record<string, number>;
    launches: Record<string, number>;
  };
  const groups = new Map<string, Acc>();
  const passthrough: AgentActivityRow[] = [];

  for (const row of rows) {
    if (row.type !== "stats_window" || !isRecord(row.payload) || !isStatsWindowPayload(row.payload)) {
      passthrough.push(row);
      continue;
    }
    // Bucket by window end (same rule as timeline) so rows merge into the “recent” hour.
    const t = row.endedAt || row.startedAt || row.createdAt;
    const hk = localHourBucketKey(t);
    if (!hk) {
      passthrough.push(row);
      continue;
    }
    const key = `${row.deviceId}\t${hk}`;
    let acc = groups.get(key);
    if (!acc) {
      acc = {
        rows: [],
        keystrokes: 0,
        mouseClicks: 0,
        byButton: {},
        focus: {},
        launches: {},
      };
      groups.set(key, acc);
    }
    acc.rows.push(row);
    const pl = row.payload as Record<string, unknown>;
    acc.keystrokes += typeof pl.keystrokes === "number" ? pl.keystrokes : Number(pl.keystrokes) || 0;
    acc.mouseClicks += typeof pl.mouse_clicks === "number" ? pl.mouse_clicks : Number(pl.mouse_clicks) || 0;
    acc.byButton = mergeNumberMaps(acc.byButton, readNumberMap(pl.mouse_clicks_by_button));
    acc.focus = mergeNumberMaps(acc.focus, readNumberMap(pl.focus_time_seconds));
    acc.launches = mergeNumberMaps(acc.launches, readNumberMap(pl.process_launches));
  }

  const merged: AgentActivityRow[] = [];
  Array.from(groups.entries()).forEach(([key, acc]) => {
    const sorted = [...acc.rows].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    const earliest = sorted[0]!;
    const latest = sorted[sorted.length - 1]!;
    const starts = sorted.map((r) => (r.startedAt ? new Date(r.startedAt).getTime() : NaN)).filter((x) => !Number.isNaN(x));
    const ends = sorted.map((r) => (r.endedAt ? new Date(r.endedAt).getTime() : NaN)).filter((x) => !Number.isNaN(x));
    const t0 = starts.length ? new Date(Math.min(...starts)).toISOString() : earliest.startedAt;
    const t1 = ends.length ? new Date(Math.max(...ends)).toISOString() : latest.endedAt;
    const payload: Record<string, unknown> = {
      keystrokes: acc.keystrokes,
      mouse_clicks: acc.mouseClicks,
      mouse_clicks_by_button: acc.byButton,
      focus_time_seconds: acc.focus,
      process_launches: acc.launches,
    };
    merged.push({
      ...latest,
      id: `merged:${key}`,
      startedAt: t0,
      endedAt: t1,
      createdAt: latest.createdAt,
      payload,
    });
  });

  const out = [...merged, ...passthrough];
  out.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return out;
}

/**
 * Aggregate stats_window focus_time_seconds into 24 local-hour buckets for one calendar day.
 * Each window’s per-app seconds are placed in the single local hour that contains the **end**
 * of the window (most recent activity). That avoids the same app (e.g. Cursor) appearing with
 * near-duplicate stacks in two adjacent hour columns when a short sync straddles an hour boundary.
 */
export function buildHourlyTimeline(rows: AgentActivityRow[], ymd: string): HourColumn[] {
  const p = parseYmd(ymd);
  if (!p) return emptyHourColumns();

  const dayStart = new Date(p.y, p.m - 1, p.d, 0, 0, 0, 0).getTime();
  const dayEnd = new Date(p.y, p.m - 1, p.d, 23, 59, 59, 999).getTime();
  const dayEndPlus1 = dayEnd + 1;
  const buckets: Map<string, { seconds: number; sourceKey: string; clicks: number; keystrokes: number }>[] = Array.from(
    { length: 24 },
    () => new Map(),
  );

  for (const row of rows) {
    if (row.type !== "stats_window") continue;
    if (!isStatsWindowPayload(row.payload)) continue;
    const pl = row.payload as Record<string, unknown>;
    const focus = readNumberMap(pl["focus_time_seconds"]);
    const keys = Object.keys(focus);
    if (keys.length === 0) continue;
    const totalFocusSeconds = keys.reduce((sum, k) => sum + (Number.isFinite(focus[k]) && focus[k] > 0 ? focus[k] : 0), 0);
    const rowClicks = typeof pl.mouse_clicks === "number" ? pl.mouse_clicks : Number(pl.mouse_clicks) || 0;
    const rowKeystrokes = typeof pl.keystrokes === "number" ? pl.keystrokes : Number(pl.keystrokes) || 0;

    const t0Raw = row.startedAt ? new Date(row.startedAt).getTime() : new Date(row.createdAt).getTime();
    const t1Raw = row.endedAt && new Date(row.endedAt).getTime() > t0Raw ? new Date(row.endedAt).getTime() : t0Raw + 60_000;

    const wt0 = Math.max(t0Raw, dayStart);
    const wt1 = Math.min(t1Raw, dayEndPlus1);
    if (wt1 <= wt0) continue;

    const endClipped = wt1;
    const lastMsInsideWindow = endClipped - 1;
    const targetHour = new Date(lastMsInsideWindow).getHours();

    for (const appKey of keys) {
      const sec = focus[appKey];
      if (!Number.isFinite(sec) || sec <= 0) continue;

      const normalized = normalizeAppKey(appKey);
      const map = buckets[targetHour]!;
      const prev = map.get(normalized);
      const weight = totalFocusSeconds > 0 ? sec / totalFocusSeconds : 1 / keys.length;
      map.set(normalized, {
        seconds: (prev?.seconds ?? 0) + sec,
        sourceKey: prev?.sourceKey ?? appKey,
        clicks: (prev?.clicks ?? 0) + rowClicks * weight,
        keystrokes: (prev?.keystrokes ?? 0) + rowKeystrokes * weight,
      });
    }
  }

  const out: HourColumn[] = [];
  for (let h = 0; h < 24; h++) {
    const map = buckets[h]!;
    const rawSegments: TimelineSegment[] = Array.from(map.entries())
      .filter(([, info]) => info.seconds > 0.05)
      .map(([appKey, info]) => ({
        appKey,
        sourceKey: info.sourceKey,
        // Show canonical app label so visually identical truncated names
        // don't appear as separate entries in the same hour.
        label: shortenAppKey(appKey),
        seconds: info.seconds,
        clicks: info.clicks,
        keystrokes: info.keystrokes,
        category: timelineCategoryForAppKey(appKey),
      }));

    // Final visual collapse: if two items still render with the same app label
    // in one hour, combine them so each app appears once per hour column.
    const byLabel = new Map<string, TimelineSegment>();
    for (const seg of rawSegments) {
      const lk = seg.label.trim().toLowerCase();
      const prev = byLabel.get(lk);
      if (!prev) {
        byLabel.set(lk, { ...seg });
        continue;
      }
      prev.seconds += seg.seconds;
      prev.clicks += seg.clicks;
      prev.keystrokes += seg.keystrokes;
      // Keep the most specific source key for tooltip/debug visibility.
      if (seg.sourceKey.length > prev.sourceKey.length) prev.sourceKey = seg.sourceKey;
    }

    const segments: TimelineSegment[] = Array.from(byLabel.values()).sort((a, b) => b.seconds - a.seconds);
    out.push({ hour: h, segments });
  }
  return out;
}
