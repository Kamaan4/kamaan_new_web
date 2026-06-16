import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Box,
  Typography,
  Button,
  Chip,
  Avatar,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  MenuItem,
  Alert,
  CircularProgress,
  Stack,
  IconButton,
  DialogContentText,
} from "@mui/material";
import { Add as AddIcon, DeleteOutline as DeleteIcon, ChevronLeft, ChevronRight, Close as CloseIcon, AccessTime as AccessTimeIcon } from "@mui/icons-material";
import { alpha } from "@mui/material/styles";
import { emsApi, type EmsProfileRow, type EmsShiftRow } from "../utils/api";
import { useFlowPage } from "../hooks/useFlowTheme";

function weekStartOf(d: Date) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
  const dow = x.getDay(); // Sun=0
  x.setDate(x.getDate() - dow);
  return x;
}

function weekBounds(anchor: Date) {
  const from = weekStartOf(anchor);
  const to = new Date(from);
  to.setDate(to.getDate() + 6);
  to.setHours(23, 59, 59, 999);
  return { from: from.toISOString(), to: to.toISOString() };
}

function ymdKey(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export default function EmsShifts() {
  const flowPage = useFlowPage();
  const [weekAnchor, setWeekAnchor] = useState(() => new Date());
  const [shifts, setShifts] = useState<EmsShiftRow[]>([]);
  const [users, setUsers] = useState<EmsProfileRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingShiftId, setEditingShiftId] = useState<string | null>(null);
  const [form, setForm] = useState({ userId: "", startsAt: "", endsAt: "", notes: "" });

  const { from, to } = useMemo(() => weekBounds(weekAnchor), [weekAnchor]);
  const weekDays = useMemo(() => {
    const start = weekStartOf(weekAnchor);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [weekAnchor]);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [shiftList, profileList] = await Promise.all([
        emsApi.shifts(from, to),
        emsApi.profiles(),
      ]);
      setShifts(shiftList);
      setUsers(profileList);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load shifts");
    } finally {
      setLoading(false);
    }
  }, [from, to]);

  useEffect(() => {
    load();
  }, [load]);

  const prevWeek = () => setWeekAnchor((d) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - 7));
  const nextWeek = () => setWeekAnchor((d) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7));

  const openCreate = () => {
    const u0 = users[0]?.id ?? "";
    const start = new Date(weekDays[0] ?? new Date());
    start.setHours(9, 0, 0, 0);
    const end = new Date(start);
    end.setHours(17, 0, 0, 0);
    const toLocal = (d: Date) => {
      const pad = (n: number) => String(n).padStart(2, "0");
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    };
    setForm({
      userId: u0,
      startsAt: toLocal(start),
      endsAt: toLocal(end),
      notes: "",
    });
    setEditingShiftId(null);
    setDialogOpen(true);
  };

  const openEdit = (row: EmsShiftRow) => {
    const toLocal = (iso: string) => {
      const d = new Date(iso);
      const pad = (n: number) => String(n).padStart(2, "0");
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    };
    setForm({
      userId: row.userId,
      startsAt: toLocal(row.startsAt),
      endsAt: toLocal(row.endsAt),
      notes: row.notes ?? "",
    });
    setEditingShiftId(row.id);
    setDialogOpen(true);
  };

  const save = async () => {
    if (!form.userId) {
      setError("Select an employee");
      return;
    }
    const s = new Date(form.startsAt);
    const e = new Date(form.endsAt);
    if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e <= s) {
      setError("Invalid start/end times");
      return;
    }
    try {
      setSaving(true);
      setError(null);
      if (editingShiftId) {
        await emsApi.updateShift(editingShiftId, {
          startsAt: s.toISOString(),
          endsAt: e.toISOString(),
          notes: form.notes.trim() || null,
        });
      } else {
        await emsApi.createShift({
          userId: form.userId,
          startsAt: s.toISOString(),
          endsAt: e.toISOString(),
          notes: form.notes.trim() || null,
        });
      }
      setDialogOpen(false);
      setEditingShiftId(null);
      await load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : editingShiftId ? "Failed to update shift" : "Failed to create shift");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm("Delete this shift?")) return;
    try {
      await emsApi.deleteShift(id);
      await load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Delete failed");
    }
  };

  const label = `${weekDays[0]?.toLocaleDateString(undefined, { month: "short", day: "numeric" })} - ${weekDays[6]?.toLocaleDateString(
    undefined,
    { month: "short", day: "numeric", year: "numeric" }
  )}`;
  const shiftsByUserDay = useMemo(() => {
    const map = new Map<string, EmsShiftRow[]>();
    for (const s of shifts) {
      const key = `${s.userId}::${ymdKey(new Date(s.startsAt))}`;
      const list = map.get(key) ?? [];
      list.push(s);
      map.set(key, list);
    }
    return map;
  }, [shifts]);

  if (loading && shifts.length === 0 && users.length === 0) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box
      sx={{
        p: { xs: 1.25, md: 2 },
        borderRadius: 3,
        bgcolor: flowPage.panel,
        border: `1px solid ${flowPage.border}`,
        boxShadow: flowPage.shadow,
      }}
    >
      <Typography variant="h4" fontWeight={800} gutterBottom sx={{ color: flowPage.text, letterSpacing: "-0.02em" }}>
        Employee Schedule
      </Typography>
      <Typography variant="body2" sx={{ mb: 2, color: flowPage.textMuted }}>
        Weekly planner view for all team members.
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <Stack
        direction="row"
        alignItems="center"
        spacing={1}
        sx={{
          mb: 2,
          p: 1,
          borderRadius: 2.5,
          bgcolor: flowPage.panelMuted,
          border: `1px solid ${flowPage.border}`,
        }}
      >
        <IconButton onClick={prevWeek} aria-label="Previous week" sx={{ color: flowPage.textMuted }}>
          <ChevronLeft />
        </IconButton>
        <Typography variant="subtitle1" fontWeight={700} sx={{ minWidth: 220, textAlign: "center", color: flowPage.text }}>
          {label}
        </Typography>
        <IconButton onClick={nextWeek} aria-label="Next week" sx={{ color: flowPage.textMuted }}>
          <ChevronRight />
        </IconButton>
        <Box sx={{ flex: 1 }} />
        <Button variant="contained" startIcon={<AddIcon />} onClick={openCreate} disabled={users.length === 0}>
          Add shift
        </Button>
      </Stack>

      <Box sx={{ borderRadius: 3, overflow: "hidden", border: `1px solid ${flowPage.border}` }}>
        <Box sx={{ display: "grid", gridTemplateColumns: "260px repeat(7, minmax(130px, 1fr))" }}>
          <Box
            sx={{
              p: 1.75,
              bgcolor: flowPage.panelMuted,
              borderRight: `1px solid ${flowPage.border}`,
            }}
          >
            <Typography variant="subtitle2" sx={{ color: flowPage.textMuted, fontWeight: 800, letterSpacing: "0.04em" }}>
              TEAM MEMBERS
            </Typography>
          </Box>
          {weekDays.map((d) => (
            <Box
              key={d.toISOString()}
              sx={{
                p: 1.25,
                textAlign: "center",
                bgcolor: flowPage.panelMuted,
                borderLeft: `1px solid ${flowPage.border}`,
              }}
            >
              <Typography variant="caption" sx={{ color: flowPage.textSoft, fontWeight: 700, letterSpacing: "0.04em" }}>
                {d.toLocaleDateString(undefined, { weekday: "short" }).toUpperCase()}
              </Typography>
              <Typography sx={{ color: flowPage.text, fontWeight: 800, lineHeight: 1.1 }}>{d.getDate()}</Typography>
            </Box>
          ))}
        </Box>

        {users.length === 0 ? (
          <Box sx={{ p: 3, bgcolor: flowPage.panel }}>
            <Typography sx={{ color: flowPage.textMuted }}>No employees found.</Typography>
          </Box>
        ) : (
          users.map((u, idx) => (
            <Box
              key={u.id}
              sx={{
                display: "grid",
                gridTemplateColumns: "260px repeat(7, minmax(130px, 1fr))",
                bgcolor: idx % 2 === 0 ? flowPage.panel : flowPage.panelMuted,
                borderTop: `1px solid ${flowPage.border}`,
              }}
            >
              <Stack
                direction="row"
                spacing={1.25}
                alignItems="center"
                sx={{ p: 1.5, borderRight: `1px solid ${flowPage.border}` }}
              >
                <Avatar sx={{ bgcolor: flowPage.accent, width: 36, height: 36 }}>{(u.name || u.email).slice(0, 1).toUpperCase()}</Avatar>
                <Box sx={{ minWidth: 0 }}>
                  <Typography noWrap sx={{ color: flowPage.text, fontWeight: 700 }}>
                    {u.name || u.email}
                  </Typography>
                  <Typography noWrap variant="caption" sx={{ color: flowPage.textMuted }}>
                    {u.emsProfile?.jobTitle || "Employee"}
                  </Typography>
                </Box>
              </Stack>

              {weekDays.map((d) => {
                const key = `${u.id}::${ymdKey(d)}`;
                const dayShifts = (shiftsByUserDay.get(key) ?? []).sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());
                return (
                  <Box key={key} sx={{ p: 1, borderLeft: `1px solid ${flowPage.border}`, minHeight: 96 }}>
                    {dayShifts.length === 0 ? (
                      <Typography variant="caption" sx={{ color: flowPage.textSoft }}>
                        —
                      </Typography>
                    ) : (
                      <Stack spacing={0.75}>
                        {dayShifts.map((row) => (
                          <Box
                            key={row.id}
                            sx={{
                              p: 0.75,
                              borderRadius: 1.5,
                              bgcolor: flowPage.accentSoft,
                              border: `1px solid ${flowPage.accentBorder}`,
                              cursor: "pointer",
                              "&:hover": { bgcolor: alpha(flowPage.accent, 0.14) },
                            }}
                            onClick={() => openEdit(row)}
                          >
                            <Typography variant="caption" sx={{ color: flowPage.accent, fontWeight: 800, letterSpacing: "0.04em" }}>
                              {new Date(row.startsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} -{" "}
                              {new Date(row.endsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                            </Typography>
                            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mt: 0.35 }}>
                              <Chip
                                size="small"
                                label={row.status}
                                sx={{
                                  height: 20,
                                  bgcolor: flowPage.accentSoft,
                                  color: flowPage.accent,
                                  fontSize: "0.62rem",
                                  fontWeight: 700,
                                }}
                              />
                              <IconButton
                                size="small"
                                color="error"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  remove(row.id);
                                }}
                                aria-label="Delete shift"
                              >
                                <DeleteIcon fontSize="small" />
                              </IconButton>
                            </Stack>
                          </Box>
                        ))}
                      </Stack>
                    )}
                  </Box>
                );
              })}
            </Box>
          ))
        )}
      </Box>

      <Dialog open={dialogOpen} onClose={() => !saving && setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ px: 3, pt: 2.5, pb: 1.5 }}>
          <Stack direction="row" alignItems="center" justifyContent="space-between">
            <Stack direction="row" spacing={1.5} alignItems="center">
              <Box
                sx={{
                  width: 56,
                  height: 56,
                  borderRadius: 2.5,
                  bgcolor: flowPage.accentSoft,
                  border: `1px solid ${flowPage.accentBorder}`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <AccessTimeIcon sx={{ color: flowPage.accent, fontSize: 30 }} />
              </Box>
              <Box>
                <Typography variant="h5" fontWeight={800} letterSpacing="0.03em" sx={{ color: flowPage.text }}>
                  {editingShiftId ? "Edit shift" : "Add shift"}
                </Typography>
                <Typography variant="body2" sx={{ color: flowPage.textMuted, fontWeight: 600 }}>
                  {editingShiftId ? "Update work hours" : "Create work hours"}
                </Typography>
              </Box>
            </Stack>
            <IconButton onClick={() => setDialogOpen(false)} disabled={saving} sx={{ color: flowPage.textMuted }}>
              <CloseIcon />
            </IconButton>
          </Stack>
        </DialogTitle>
        <DialogContent sx={{ px: 3, pb: 2 }}>
          <Stack spacing={2.25} sx={{ mt: 1 }}>
            {!editingShiftId ? (
              <TextField
                select
                label="Employee"
                value={form.userId}
                onChange={(e) => setForm((f) => ({ ...f, userId: e.target.value }))}
                fullWidth
                required
              >
                {users.map((u) => (
                  <MenuItem key={u.id} value={u.id}>
                    {u.name || u.email}
                  </MenuItem>
                ))}
              </TextField>
            ) : null}
            <TextField
              label="Note"
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              placeholder="Recurring shift"
              fullWidth
              multiline
              minRows={1}
            />
            <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
              <TextField
                label="Start time"
                type="datetime-local"
                value={form.startsAt}
                onChange={(e) => setForm((f) => ({ ...f, startsAt: e.target.value }))}
                fullWidth
                InputLabelProps={{ shrink: true }}
              />
              <TextField
                label="End time"
                type="datetime-local"
                value={form.endsAt}
                onChange={(e) => setForm((f) => ({ ...f, endsAt: e.target.value }))}
                fullWidth
                InputLabelProps={{ shrink: true }}
              />
            </Stack>
            <Box
              sx={{
                borderRadius: 2,
                p: 2,
                border: `1px solid ${flowPage.accentBorder}`,
                bgcolor: flowPage.accentSoft,
              }}
            >
              <Typography variant="caption" sx={{ color: flowPage.accent, fontWeight: 800, letterSpacing: "0.08em" }}>
                INFORMATION
              </Typography>
              <DialogContentText sx={{ mt: 1, color: flowPage.textMuted, fontWeight: 500 }}>
                Changes will apply to this selected shift entry and update the weekly board instantly.
              </DialogContentText>
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, pt: 1.25 }}>
          <Button onClick={() => setDialogOpen(false)} disabled={saving} color="inherit">
            Cancel
          </Button>
          <Button variant="contained" onClick={save} disabled={saving}>
            {saving ? "Saving…" : editingShiftId ? "Update shift" : "Create shift"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
