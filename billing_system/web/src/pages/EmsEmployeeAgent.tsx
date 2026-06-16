import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, Link as RouterLink } from "react-router-dom";
import {
  Box,
  Typography,
  Alert,
  CircularProgress,
  Stack,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Tabs,
  Tab,
  Card,
  CardMedia,
  Tooltip,
  TextField,
} from "@mui/material";
import { ArrowBack } from "@mui/icons-material";
import { emsApi, emsAgentScreenshotUrl } from "../utils/api";
import { AgentActivityPayload } from "../components/AgentActivityPayload";
import DailyActivityTimeline from "../components/DailyActivityTimeline";
import AttendanceLedger, { type AttendanceDay } from "../components/AttendanceLedger";
import { buildHourlyTimeline, localDayBoundsIso, mergeStatsWindowsByDeviceAndLocalHour } from "../utils/agentActivityTimeline";
const HOLIDAY_PREFIX = "[HOLIDAY]";

function TabPanel({ children, value, index }: { children: React.ReactNode; value: number; index: number }) {
  if (value !== index) return null;
  return <Box sx={{ pt: 2 }}>{children}</Box>;
}

/** Screenshot card — emsAgentScreenshotUrl now fetches a short-lived token (async), so resolve it into state. */
function ScreenshotCard({ id, capturedAt }: { id: string; capturedAt: string }) {
  const [src, setSrc] = useState<string | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    emsAgentScreenshotUrl(id)
      .then((u) => alive && setSrc(u))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [id]);
  return (
    <Card variant="outlined" sx={{ width: 280 }}>
      <CardMedia
        component="img"
        height="160"
        image={src}
        alt={`Screenshot ${id}`}
        sx={{ objectFit: "cover", bgcolor: "grey.100" }}
      />
      <Box sx={{ p: 1 }}>
        <Typography variant="caption" display="block" color="text.secondary">
          {new Date(capturedAt).toLocaleString()}
        </Typography>
      </Box>
    </Card>
  );
}

function localYmd(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function monthStart(d = new Date()): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

function monthBoundsIso(d: Date): { from: string; to: string } {
  const from = new Date(d.getFullYear(), d.getMonth(), 1, 0, 0, 0, 0);
  const to = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999);
  return { from: from.toISOString(), to: to.toISOString() };
}

function monthBoundsYmd(d: Date): { fromYmd: string; toYmd: string } {
  const from = new Date(d.getFullYear(), d.getMonth(), 1);
  const to = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  return { fromYmd: localYmd(from), toYmd: localYmd(to) };
}

function isHolidayReminderTitle(title: string): boolean {
  return title.trim().toUpperCase().startsWith(HOLIDAY_PREFIX);
}

export default function EmsEmployeeAgent() {
  const { userId } = useParams<{ userId: string }>();
  const [tab, setTab] = useState(0);
  const [selectedDate, setSelectedDate] = useState(localYmd);
  const [pageLoading, setPageLoading] = useState(true);
  const [activityLoading, setActivityLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [devices, setDevices] = useState<Awaited<ReturnType<typeof emsApi.agentDevices>>>([]);
  /** Raw rows for the Activity table (rolling 7 days, same as before day-scoped timeline). */
  const [activityWeek, setActivityWeek] = useState<Awaited<ReturnType<typeof emsApi.agentActivity>>>([]);
  /** Rows for the Timeline only: selected local calendar day. */
  const [activityDay, setActivityDay] = useState<Awaited<ReturnType<typeof emsApi.agentActivity>>>([]);
  const [attendanceMonthDate, setAttendanceMonthDate] = useState<Date>(() => monthStart(new Date()));
  const [attendanceMonthRows, setAttendanceMonthRows] = useState<Awaited<ReturnType<typeof emsApi.agentActivity>>>([]);
  const [attendanceMonthReminders, setAttendanceMonthReminders] = useState<Awaited<ReturnType<typeof emsApi.calendarReminders>>>([]);
  const [attendanceLoading, setAttendanceLoading] = useState(false);
  const [shots, setShots] = useState<Awaited<ReturnType<typeof emsApi.agentScreenshots>>>([]);
  const [profiles, setProfiles] = useState<Awaited<ReturnType<typeof emsApi.profiles>>>([]);

  const fetchActivityForDay = useCallback(async () => {
    if (!userId) return;
    const b = localDayBoundsIso(selectedDate);
    if (!b) return;
    try {
      setActivityLoading(true);
      setError(null);
      const a = await emsApi.agentActivity(userId, b.from, b.to);
      setActivityDay(a);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load activity for day");
    } finally {
      setActivityLoading(false);
    }
  }, [userId, selectedDate]);

  useEffect(() => {
    fetchActivityForDay();
  }, [fetchActivityForDay]);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    (async () => {
      try {
        setAttendanceLoading(true);
        const b = monthBoundsIso(attendanceMonthDate);
        const ymdBounds = monthBoundsYmd(attendanceMonthDate);
        const [rows, reminders] = await Promise.all([
          emsApi.agentActivity(userId, b.from, b.to),
          emsApi.calendarReminders(ymdBounds.fromYmd, ymdBounds.toYmd),
        ]);
        if (!cancelled) {
          setAttendanceMonthRows(rows);
          setAttendanceMonthReminders(reminders);
        }
      } catch (e: unknown) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load attendance");
      } finally {
        if (!cancelled) setAttendanceLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, attendanceMonthDate]);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    (async () => {
      try {
        setPageLoading(true);
        setError(null);
        const from7 = new Date(Date.now() - 7 * 86400000).toISOString();
        const to = new Date().toISOString();
        const [d, s, profs, actWeek] = await Promise.all([
          emsApi.agentDevices(userId),
          emsApi.agentScreenshots(userId, from7, to),
          emsApi.profiles(),
          emsApi.agentActivity(userId, from7, to),
        ]);
        if (cancelled) return;
        setDevices(d);
        setShots(s);
        setProfiles(profs);
        setActivityWeek(actWeek);
      } catch (e: unknown) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load agent data");
      } finally {
        if (!cancelled) setPageLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const deviceById = useMemo(() => new Map(devices.map((d) => [d.id, d])), [devices]);

  /** One row per PC per local clock hour for stats_window (legacy 2‑minute uploads merge here). */
  const activityWeekDisplay = useMemo(
    () => mergeStatsWindowsByDeviceAndLocalHour(activityWeek),
    [activityWeek],
  );
  const activityDayMerged = useMemo(() => mergeStatsWindowsByDeviceAndLocalHour(activityDay), [activityDay]);

  const personLabel = useMemo(() => {
    const row = profiles.find((p) => p.id === userId);
    return row?.name || row?.email || userId || "Employee";
  }, [profiles, userId]);

  const timelineColumns = useMemo(
    () => buildHourlyTimeline(activityDayMerged, selectedDate),
    [activityDayMerged, selectedDate],
  );
  const attendanceRows = useMemo(
    () =>
      attendanceMonthRows
        .filter((row) => row.type === "shift_state")
        .map((row) => {
          const payload = row.payload && typeof row.payload === "object" ? (row.payload as Record<string, unknown>) : null;
          const inShift = payload && typeof payload.in_shift === "boolean" ? payload.in_shift : null;
          const checkedAt = payload && typeof payload.checked_at === "string" ? payload.checked_at : null;
          return {
            id: row.id,
            deviceId: row.deviceId,
            createdAt: row.createdAt,
            checkedAt,
            status: inShift === true ? "Checked in" : inShift === false ? "Checked out" : "Updated",
            rawPayload: payload,
          };
        }),
    [attendanceMonthRows],
  );

  const attendanceDays = useMemo<AttendanceDay[]>(() => {
    const y = attendanceMonthDate.getFullYear();
    const m = attendanceMonthDate.getMonth();
    const last = new Date(y, m + 1, 0).getDate();
    const today = new Date();
    const todayY = today.getFullYear();
    const todayM = today.getMonth();
    const todayD = today.getDate();

    const person = profiles.find((p) => p.id === userId);
    const hireDate = person?.emsProfile?.hireDate ? new Date(person.emsProfile.hireDate) : null;
    const hireY = hireDate ? hireDate.getFullYear() : null;
    const hireM = hireDate ? hireDate.getMonth() : null;
    const hireD = hireDate ? hireDate.getDate() : null;

    const checkedInSet = new Set<number>();
    attendanceRows.forEach((r) => {
      if (r.status !== "Checked in") return;
      const d = new Date(r.checkedAt || r.createdAt);
      if (d.getFullYear() === y && d.getMonth() === m) checkedInSet.add(d.getDate());
    });
    const holidaySet = new Set<number>();
    attendanceMonthReminders.forEach((r) => {
      if (!isHolidayReminderTitle(r.title)) return;
      const d = new Date(`${r.dateYmd}T00:00:00`);
      if (Number.isNaN(d.getTime())) return;
      if (d.getFullYear() === y && d.getMonth() === m) holidaySet.add(d.getDate());
    });

    const days: AttendanceDay[] = [];
    for (let day = 1; day <= last; day += 1) {
      const isFuture = y > todayY || (y === todayY && (m > todayM || (m === todayM && day > todayD)));
      const isBeforeJoin =
        hireY != null &&
        (y < hireY || (y === hireY && (m < (hireM ?? 0) || (m === (hireM ?? 0) && day < (hireD ?? 1)))));
      let status: AttendanceDay["status"] = "absent";
      if (isFuture) status = "future";
      else if (isBeforeJoin) status = "not_joined";
      else if (holidaySet.has(day)) status = "holiday";
      else if (checkedInSet.has(day)) status = "present";
      days.push({ day, status });
    }
    return days;
  }, [attendanceMonthDate, attendanceRows, attendanceMonthReminders, profiles, userId]);

  const attendanceMonthLabel = useMemo(
    () => attendanceMonthDate.toLocaleDateString(undefined, { month: "long", year: "numeric" }).toUpperCase(),
    [attendanceMonthDate],
  );

  if (!userId) {
    return <Alert severity="warning">Missing employee id</Alert>;
  }

  return (
    <Box>
      <Stack direction="row" alignItems="center" spacing={2} sx={{ mb: 2 }}>
        <Button component={RouterLink} to="/app/ems/supervise" startIcon={<ArrowBack />} variant="outlined" size="small">
          Supervise
        </Button>
        <Typography variant="h4" fontWeight={700}>
          Agent activity
        </Typography>
      </Stack>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Timeline uses the selected date (local midnight–end of day). Each app is shown in the hour when the sync window
        ended (not split across two columns). The Activity tab groups usage by PC and that same end hour (one combined
        row per device per hour). Attendance tab shows check-in/check-out updates from the EXE. Agents sync stats about
        once per hour. Devices list is current;
        screenshots use the same 7-day window. Visibility follows EMS rules (self, manager, or admin).
      </Typography>

      <Stack direction={{ xs: "column", sm: "row" }} spacing={2} alignItems={{ sm: "center" }} sx={{ mb: 2 }}>
        <TextField
          label="Timeline date"
          type="date"
          size="small"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value || localYmd())}
          InputLabelProps={{ shrink: true }}
          sx={{ width: { xs: "100%", sm: 200 } }}
        />
        {activityLoading ? (
          <Stack direction="row" spacing={1} alignItems="center">
            <CircularProgress size={20} />
            <Typography variant="caption" color="text.secondary">
              Loading day activity…
            </Typography>
          </Stack>
        ) : null}
      </Stack>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {pageLoading ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}>
          <CircularProgress />
        </Box>
      ) : (
        <>
          <Tabs value={tab} onChange={(_, v) => setTab(v)}>
            <Tab label="Timeline" />
            <Tab label={`Activity (${activityWeekDisplay.length})`} />
            <Tab label={`Attendance (${attendanceRows.length})`} />
            <Tab label={`Devices (${devices.length})`} />
            <Tab label={`Screenshots (${shots.length})`} />
          </Tabs>

          <TabPanel value={tab} index={0}>
            <Stack spacing={2}>
              {activityLoading && activityDay.length === 0 ? (
                <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
                  <CircularProgress />
                </Box>
              ) : (
                <DailyActivityTimeline columns={timelineColumns} selectedYmd={selectedDate} personLabel={personLabel} />
              )}
            </Stack>
          </TabPanel>

          <TabPanel value={tab} index={1}>
            <TableContainer component={Paper} variant="outlined" sx={{ maxHeight: 640 }}>
              <Table size="small" stickyHeader>
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ minWidth: 150, bgcolor: "background.paper" }}>Time</TableCell>
                    <TableCell sx={{ minWidth: 100, bgcolor: "background.paper" }}>Type</TableCell>
                    <TableCell sx={{ minWidth: 140, bgcolor: "background.paper" }}>Device</TableCell>
                    <TableCell sx={{ minWidth: 360, bgcolor: "background.paper" }}>Activity</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {activityWeekDisplay.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4}>
                        <Typography color="text.secondary">No activity in the last 7 days.</Typography>
                      </TableCell>
                    </TableRow>
                  ) : (
                    activityWeekDisplay.map((row) => {
                      const dev = deviceById.get(row.deviceId);
                      const deviceLabel =
                        dev?.machineName || dev?.label || dev?.externalDeviceId || `${row.deviceId.slice(0, 8)}…`;
                      return (
                        <TableRow key={row.id} hover sx={{ "& > td": { verticalAlign: "top", py: 1.5 } }}>
                          <TableCell sx={{ whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
                            {new Date(row.createdAt).toLocaleString()}
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2" fontWeight={600} sx={{ textTransform: "capitalize" }}>
                              {row.type.replace(/_/g, " ")}
                            </Typography>
                          </TableCell>
                          <TableCell>
                            <Tooltip title={row.deviceId} placement="top">
                              <Typography variant="body2" sx={{ wordBreak: "break-word" }}>
                                {deviceLabel}
                              </Typography>
                            </Tooltip>
                          </TableCell>
                          <TableCell sx={{ maxWidth: { xs: 360, md: 560 } }}>
                            <AgentActivityPayload
                              type={row.type}
                              payload={row.payload}
                              startedAt={row.startedAt}
                              endedAt={row.endedAt}
                            />
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </TabPanel>

          <TabPanel value={tab} index={2}>
            <Stack spacing={2}>
              <AttendanceLedger
                monthLabel={attendanceMonthLabel}
                days={attendanceDays}
                onPrevMonth={() => setAttendanceMonthDate((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1))}
                onNextMonth={() => setAttendanceMonthDate((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1))}
              />
              {attendanceLoading ? (
                <Stack direction="row" spacing={1} alignItems="center">
                  <CircularProgress size={18} />
                  <Typography variant="caption" color="text.secondary">
                    Loading attendance…
                  </Typography>
                </Stack>
              ) : null}
            </Stack>
          </TabPanel>

          <TabPanel value={tab} index={3}>
            <TableContainer component={Paper} variant="outlined">
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Machine</TableCell>
                    <TableCell>Platform</TableCell>
                    <TableCell>App version</TableCell>
                    <TableCell>Last seen</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {devices.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4}>
                        <Typography color="text.secondary">No registered devices for this employee.</Typography>
                      </TableCell>
                    </TableRow>
                  ) : (
                    devices.map((d) => (
                      <TableRow key={d.id}>
                        <TableCell>{d.machineName || d.label || d.externalDeviceId || d.id}</TableCell>
                        <TableCell>{d.platform || "—"}</TableCell>
                        <TableCell>{d.appVersion || "—"}</TableCell>
                        <TableCell>{d.lastSeenAt ? new Date(d.lastSeenAt).toLocaleString() : "—"}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </TabPanel>

          <TabPanel value={tab} index={4}>
            <Stack direction="row" flexWrap="wrap" gap={2}>
              {shots.length === 0 ? (
                <Typography color="text.secondary">No screenshots in range.</Typography>
              ) : (
                shots.map((s) => <ScreenshotCard key={s.id} id={s.id} capturedAt={s.capturedAt} />)
              )}
            </Stack>
          </TabPanel>
        </>
      )}
    </Box>
  );
}
