import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Box,
  Typography,
  Alert,
  CircularProgress,
  Stack,
  IconButton,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
} from "@mui/material";
import { ChevronLeft, ChevronRight, Close as CloseIcon, DeleteOutline, EventNote } from "@mui/icons-material";
import { emsApi, type EmsShiftRow, type EmsCalendarReminderRow, type EmsOverviewStats } from "../utils/api";
import { useAuth } from "../context/AuthContext";

const ACCENT = "#6366f1";
const BG = "#0f111a";
const CELL_BG = "#151a26";
const GRID_LINE = "rgba(148,163,184,0.12)";
const HOLIDAY_PREFIX = "[HOLIDAY]";
/** Muted holiday cues — visible but not as loud as selection/today accent */
const HOLIDAY_DAY_COLOR = "rgba(226, 183, 128, 0.88)";
const HOLIDAY_DAY_SELECTED = "rgba(251, 191, 129, 0.95)";
const HOLIDAY_CELL_BG = "rgba(249, 115, 22, 0.06)";
const HOLIDAY_RING = "rgba(251, 146, 60, 0.32)";
const HOLIDAY_DOT = "rgba(251, 146, 60, 0.5)";

function monthBounds(year: number, monthIndex: number) {
  const from = new Date(year, monthIndex, 1, 0, 0, 0, 0);
  const to = new Date(year, monthIndex + 1, 0, 23, 59, 59, 999);
  return { from: from.toISOString(), to: to.toISOString() };
}

function ymdLocal(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function buildSixWeekGrid(year: number, monthIndex: number): { date: Date; inMonth: boolean; ymd: string }[] {
  const first = new Date(year, monthIndex, 1);
  const start = new Date(first);
  start.setDate(1 - first.getDay());
  const cells: { date: Date; inMonth: boolean; ymd: string }[] = [];
  const cur = new Date(start);
  for (let i = 0; i < 42; i += 1) {
    cells.push({
      date: new Date(cur),
      inMonth: cur.getMonth() === monthIndex,
      ymd: ymdLocal(cur),
    });
    cur.setDate(cur.getDate() + 1);
  }
  return cells;
}

function isHolidayReminder(r: EmsCalendarReminderRow): boolean {
  return r.title.trim().toUpperCase().startsWith(HOLIDAY_PREFIX);
}

function displayReminderTitle(title: string): string {
  const t = title.trim();
  if (t.toUpperCase().startsWith(HOLIDAY_PREFIX)) {
    const rest = t.slice(HOLIDAY_PREFIX.length).trim();
    return rest || "Holiday";
  }
  return t;
}

export default function EmsCalendar() {
  const { user } = useAuth();
  const canManageHolidays = user?.role === "OWNER" || user?.role === "ADMIN";

  const now = new Date();
  const [y, setY] = useState(now.getFullYear());
  const [m, setM] = useState(now.getMonth());
  const [shifts, setShifts] = useState<EmsShiftRow[]>([]);
  const [reminders, setReminders] = useState<EmsCalendarReminderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedYmd, setSelectedYmd] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formTitle, setFormTitle] = useState("");
  const [formNote, setFormNote] = useState("");
  const [dialogYmd, setDialogYmd] = useState("");
  const [daySummary, setDaySummary] = useState<EmsOverviewStats | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);

  const { from, to } = useMemo(() => monthBounds(y, m), [y, m]);
  const grid = useMemo(() => buildSixWeekGrid(y, m), [y, m]);
  const reminderRange = useMemo(() => {
    const fromYmd = grid[0]!.ymd;
    const toYmd = grid[41]!.ymd;
    return { fromYmd, toYmd };
  }, [grid]);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [shiftList, reminderList] = await Promise.all([
        emsApi.shifts(from, to),
        emsApi.calendarReminders(reminderRange.fromYmd, reminderRange.toYmd),
      ]);
      setShifts(shiftList);
      setReminders(reminderList);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load calendar");
    } finally {
      setLoading(false);
    }
  }, [from, to, reminderRange.fromYmd, reminderRange.toYmd]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!selectedYmd) {
      setDaySummary(null);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        setSummaryLoading(true);
        const stats = await emsApi.overview({ date: selectedYmd });
        if (!cancelled) setDaySummary(stats);
      } catch {
        if (!cancelled) setDaySummary(null);
      } finally {
        if (!cancelled) setSummaryLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedYmd]);

  const shiftCountByYmd = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of shifts) {
      const k = ymdLocal(new Date(s.startsAt));
      map.set(k, (map.get(k) ?? 0) + 1);
    }
    return map;
  }, [shifts]);

  const remindersByYmd = useMemo(() => {
    const map = new Map<string, EmsCalendarReminderRow[]>();
    for (const r of reminders) {
      const list = map.get(r.dateYmd) ?? [];
      list.push(r);
      map.set(r.dateYmd, list);
    }
    return map;
  }, [reminders]);

  const todayYmd = ymdLocal(new Date());

  const prevMonth = () => {
    if (m === 0) {
      setM(11);
      setY((v) => v - 1);
    } else setM((v) => v - 1);
  };
  const nextMonth = () => {
    if (m === 11) {
      setM(0);
      setY((v) => v + 1);
    } else setM((v) => v + 1);
  };

  const goToday = () => {
    const t = new Date();
    setY(t.getFullYear());
    setM(t.getMonth());
    setSelectedYmd(todayYmd);
  };

  const label = new Date(y, m, 1).toLocaleString(undefined, { month: "long", year: "numeric" });

  const openAddReminder = (dateYmd: string) => {
    setDialogYmd(dateYmd);
    setFormTitle("");
    setFormNote("");
    setDialogOpen(true);
  };

  const saveReminder = async () => {
    const title = formTitle.trim();
    if (!title || !dialogYmd) return;
    try {
      setSaving(true);
      setError(null);
      await emsApi.createCalendarReminder({
        dateYmd: dialogYmd,
        title,
        note: formNote.trim() || null,
      });
      setDialogOpen(false);
      await load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to save reminder");
    } finally {
      setSaving(false);
    }
  };

  const removeReminder = async (id: string) => {
    try {
      await emsApi.deleteCalendarReminder(id);
      await load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to delete");
    }
  };

  const selectedReminders = useMemo(
    () => (selectedYmd ? remindersByYmd.get(selectedYmd) ?? [] : []),
    [selectedYmd, remindersByYmd]
  );
  const selectedHolidayReminder = useMemo(
    () => selectedReminders.find((r) => isHolidayReminder(r)) ?? null,
    [selectedReminders]
  );
  const selectedTotalHours = useMemo(() => {
    const sec = daySummary?.organizationTotalFocusSecondsToday ?? 0;
    return sec > 0 ? (sec / 3600).toFixed(1) : "0.0";
  }, [daySummary]);
  const selectedTopApp = useMemo(() => {
    const app = daySummary?.topAppsToday?.[0];
    return app?.key ?? "No activity";
  }, [daySummary]);

  const toggleHoliday = async () => {
    if (!selectedYmd) return;
    try {
      setSaving(true);
      setError(null);
      if (selectedHolidayReminder) {
        await emsApi.deleteCalendarReminder(selectedHolidayReminder.id);
      } else {
        await emsApi.createCalendarReminder({
          dateYmd: selectedYmd,
          title: `${HOLIDAY_PREFIX} Holiday`,
          note: "Company holiday. Team members cannot check in on this date.",
        });
      }
      await load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to update holiday");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box
      sx={{
        p: { xs: 1.5, md: 2.5 },
        borderRadius: 3,
        bgcolor: BG,
        border: "1px solid rgba(148,163,184,0.15)",
        minHeight: "70vh",
      }}
    >
      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" sx={{ mb: 3 }} flexWrap="wrap" gap={2}>
        <Box>
          <Typography variant="h3" sx={{ color: "#f8fafc", fontWeight: 800, letterSpacing: "-0.02em", fontSize: { xs: "1.75rem", md: "2.25rem" } }}>
            {label}
          </Typography>
          <Typography variant="body2" sx={{ color: "rgba(148,163,184,0.95)", fontWeight: 700, letterSpacing: "0.14em", mt: 0.75 }}>
            STRATEGIC CAPACITY VIEW
          </Typography>
          <Typography variant="caption" sx={{ color: "rgba(148,163,184,0.75)", display: "block", mt: 1, maxWidth: 520 }}>
            <Box component="span" sx={{ color: "rgba(251, 191, 129, 0.85)", fontWeight: 600 }}>
              Soft highlight
            </Box>{" "}
            = company holiday (everyone sees it; only admins can add or remove).
          </Typography>
        </Box>
        <Stack
          direction="row"
          alignItems="center"
          spacing={0}
          sx={{
            borderRadius: 999,
            border: `1px solid ${GRID_LINE}`,
            bgcolor: "rgba(15,23,42,0.85)",
            overflow: "hidden",
          }}
        >
          <IconButton onClick={prevMonth} sx={{ color: "rgba(226,232,240,0.85)", borderRadius: 0 }} aria-label="Previous month">
            <ChevronLeft />
          </IconButton>
          <Button
            onClick={goToday}
            sx={{
              px: 2,
              py: 1,
              color: "#e2e8f0",
              fontWeight: 700,
              textTransform: "none",
              borderRadius: 0,
              borderLeft: `1px solid ${GRID_LINE}`,
              borderRight: `1px solid ${GRID_LINE}`,
            }}
          >
            Today
          </Button>
          <IconButton onClick={nextMonth} sx={{ color: "rgba(226,232,240,0.85)", borderRadius: 0 }} aria-label="Next month">
            <ChevronRight />
          </IconButton>
        </Stack>
      </Stack>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {loading ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 10 }}>
          <CircularProgress sx={{ color: ACCENT }} />
        </Box>
      ) : (
        <Stack direction={{ xs: "column", lg: "row" }} spacing={3} alignItems="stretch">
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Box
              sx={{
                borderRadius: 3,
                border: `1px solid ${GRID_LINE}`,
                overflow: "hidden",
                bgcolor: CELL_BG,
              }}
            >
              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: "repeat(7, 1fr)",
                  borderBottom: `1px solid ${GRID_LINE}`,
                  bgcolor: "rgba(15,23,42,0.6)",
                }}
              >
                {["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"].map((d) => (
                  <Typography
                    key={d}
                    sx={{
                      py: 1.25,
                      textAlign: "center",
                      color: "rgba(148,163,184,0.9)",
                      fontWeight: 800,
                      fontSize: "0.7rem",
                      letterSpacing: "0.06em",
                    }}
                  >
                    {d}
                  </Typography>
                ))}
              </Box>
              <Box sx={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)" }}>
                {grid.map((cell) => {
                  const hasShift = (shiftCountByYmd.get(cell.ymd) ?? 0) > 0;
                  const hasReminder = (remindersByYmd.get(cell.ymd)?.length ?? 0) > 0;
                  const hasHoliday = (remindersByYmd.get(cell.ymd) ?? []).some((r) => isHolidayReminder(r));
                  const isSelected = selectedYmd === cell.ymd;
                  const isToday = cell.ymd === todayYmd;
                  const dayColor = !cell.inMonth
                    ? "rgba(148,163,184,0.35)"
                    : hasHoliday
                      ? isSelected
                        ? HOLIDAY_DAY_SELECTED
                        : HOLIDAY_DAY_COLOR
                      : isToday || isSelected
                        ? ACCENT
                        : "#f8fafc";
                  const cellRing = isSelected
                    ? hasHoliday
                      ? `inset 0 0 0 1px ${HOLIDAY_RING}`
                      : `inset 0 0 0 2px ${ACCENT}`
                    : "none";
                  return (
                    <Box
                      key={cell.ymd}
                      onClick={() => setSelectedYmd(cell.ymd)}
                      sx={{
                        minHeight: 88,
                        borderRight: `1px solid ${GRID_LINE}`,
                        borderBottom: `1px solid ${GRID_LINE}`,
                        "&:nth-of-type(7n)": { borderRight: "none" },
                        p: 1,
                        cursor: "pointer",
                        position: "relative",
                        bgcolor: !cell.inMonth
                          ? "rgba(0,0,0,0.2)"
                          : hasHoliday
                            ? HOLIDAY_CELL_BG
                            : "transparent",
                        boxShadow: cellRing,
                        transition: "box-shadow 0.15s ease, background-color 0.15s ease",
                        "&:hover": {
                          bgcolor: !cell.inMonth
                            ? "rgba(0,0,0,0.28)"
                            : hasHoliday
                              ? "rgba(249, 115, 22, 0.09)"
                              : "rgba(99,102,241,0.06)",
                        },
                      }}
                    >
                      <Typography
                        sx={{
                          fontWeight: hasHoliday ? 600 : 800,
                          fontSize: "0.95rem",
                          color: dayColor,
                        }}
                      >
                        {cell.date.getDate()}
                      </Typography>
                      {hasReminder && !hasHoliday ? (
                        <Box
                          sx={{
                            position: "absolute",
                            top: 10,
                            right: 10,
                            width: 5,
                            height: 5,
                            borderRadius: "50%",
                            bgcolor: ACCENT,
                          }}
                        />
                      ) : hasHoliday ? (
                        <Box
                          sx={{
                            position: "absolute",
                            top: 10,
                            right: 10,
                            width: 4,
                            height: 4,
                            borderRadius: "50%",
                            bgcolor: HOLIDAY_DOT,
                          }}
                        />
                      ) : null}
                      {hasShift ? (
                        <Box
                          sx={{
                            position: "absolute",
                            bottom: 8,
                            left: 10,
                            right: 10,
                            height: 3,
                            borderRadius: 1,
                            bgcolor: ACCENT,
                            opacity: 0.85,
                          }}
                        />
                      ) : null}
                    </Box>
                  );
                })}
              </Box>
            </Box>
          </Box>

          <Box
            sx={{
              width: { xs: "100%", lg: 320 },
              flexShrink: 0,
              borderRadius: 3,
              border: `1px solid ${GRID_LINE}`,
              bgcolor: CELL_BG,
              p: 2,
            }}
          >
            <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1.5 }}>
              <EventNote sx={{ color: ACCENT }} />
              <Typography sx={{ color: "#f8fafc", fontWeight: 800 }}>Reminders</Typography>
            </Stack>
            <Typography variant="caption" sx={{ color: "rgba(148,163,184,0.9)", display: "block", mb: 1.5 }}>
              {selectedYmd
                ? `Selected: ${selectedYmd}. ${
                    canManageHolidays
                      ? "Add notes your team should remember on this date."
                      : "Holidays appear below; reminders can be added by your team where allowed."
                  }`
                : "Select a day on the calendar."}
            </Typography>
            {selectedYmd ? (
              <Box
                sx={{
                  mb: 1.5,
                  borderRadius: 2,
                  p: 1.25,
                  bgcolor: "rgba(15,23,42,0.75)",
                  border: "1px solid rgba(148,163,184,0.2)",
                }}
              >
                <Typography variant="caption" sx={{ color: "rgba(148,163,184,0.9)", fontWeight: 700, letterSpacing: "0.06em" }}>
                  DAY SUMMARY
                </Typography>
                {summaryLoading ? (
                  <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 1 }}>
                    <CircularProgress size={14} sx={{ color: ACCENT }} />
                    <Typography variant="caption" sx={{ color: "rgba(203,213,225,0.9)" }}>
                      Loading...
                    </Typography>
                  </Stack>
                ) : (
                  <Stack spacing={0.75} sx={{ mt: 1 }}>
                    <Typography variant="body2" sx={{ color: "#e2e8f0", fontWeight: 700 }}>
                      Team work hours: {selectedTotalHours}h
                    </Typography>
                    <Typography variant="body2" sx={{ color: "#cbd5e1" }}>
                      Most used app: {selectedTopApp}
                    </Typography>
                  </Stack>
                )}
              </Box>
            ) : null}
            {canManageHolidays ? (
              <Button
                variant="outlined"
                fullWidth
                disabled={!selectedYmd || saving}
                onClick={toggleHoliday}
                sx={{
                  mb: 1.25,
                  borderColor: selectedHolidayReminder ? "rgba(249,115,22,0.65)" : "rgba(148,163,184,0.35)",
                  color: selectedHolidayReminder ? "#fdba74" : "#cbd5e1",
                  "&:hover": {
                    borderColor: selectedHolidayReminder ? "rgba(251,146,60,0.85)" : "rgba(148,163,184,0.55)",
                    bgcolor: selectedHolidayReminder ? "rgba(249,115,22,0.12)" : "rgba(51,65,85,0.35)",
                  },
                }}
              >
                {selectedHolidayReminder ? "Unmark holiday" : "Mark as holiday"}
              </Button>
            ) : null}
            <Button
              variant="contained"
              fullWidth
              disabled={!selectedYmd}
              onClick={() => selectedYmd && openAddReminder(selectedYmd)}
              sx={{ mb: 2, bgcolor: ACCENT, "&:hover": { bgcolor: "#4f46e5" } }}
            >
              Add reminder
            </Button>
            {selectedYmd && selectedReminders.length > 0 ? (
              <List dense disablePadding>
                {selectedReminders.map((r) => {
                  const hol = isHolidayReminder(r);
                  return (
                    <ListItem
                      key={r.id}
                      sx={{
                        borderRadius: 2,
                        mb: 1,
                        bgcolor: hol ? "rgba(249,115,22,0.06)" : "rgba(99,102,241,0.12)",
                        border: hol ? "1px solid rgba(251,146,60,0.22)" : "1px solid rgba(99,102,241,0.25)",
                      }}
                    >
                      <ListItemText
                        primary={displayReminderTitle(r.title)}
                        secondary={r.note || undefined}
                        primaryTypographyProps={{ sx: { color: "#e2e8f0", fontWeight: 700 } }}
                        secondaryTypographyProps={{ sx: { color: "rgba(148,163,184,0.95)" } }}
                      />
                      {(!hol || canManageHolidays) && (
                        <ListItemSecondaryAction>
                          <IconButton edge="end" size="small" onClick={() => removeReminder(r.id)} aria-label="Delete reminder">
                            <DeleteOutline sx={{ color: "rgba(248,113,113,0.9)" }} fontSize="small" />
                          </IconButton>
                        </ListItemSecondaryAction>
                      )}
                    </ListItem>
                  );
                })}
              </List>
            ) : selectedYmd ? (
              <Typography variant="body2" sx={{ color: "rgba(148,163,184,0.7)" }}>
                No reminders for this day.
              </Typography>
            ) : null}
          </Box>
        </Stack>
      )}

      <Dialog
        open={dialogOpen}
        onClose={() => !saving && setDialogOpen(false)}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: { borderRadius: 3, bgcolor: "#1f2633", border: "1px solid rgba(148,163,184,0.2)", color: "#f8fafc" } }}
      >
        <DialogTitle sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontWeight: 800 }}>
          Remember this date
          <IconButton onClick={() => setDialogOpen(false)} disabled={saving} sx={{ color: "#e2e8f0" }}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <Typography variant="caption" sx={{ color: "rgba(148,163,184,0.95)", display: "block", mb: 2 }}>
            {dialogYmd}
          </Typography>
          <Stack spacing={2}>
            <TextField
              label="Title"
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              fullWidth
              required
              autoFocus
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              label="Note (optional)"
              value={formNote}
              onChange={(e) => setFormNote(e.target.value)}
              fullWidth
              multiline
              minRows={2}
              InputLabelProps={{ shrink: true }}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setDialogOpen(false)} disabled={saving} sx={{ color: "#cbd5e1" }}>
            Cancel
          </Button>
          <Button variant="contained" onClick={saveReminder} disabled={saving || !formTitle.trim()} sx={{ bgcolor: ACCENT, "&:hover": { bgcolor: "#4f46e5" } }}>
            {saving ? "Saving…" : "Save"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
