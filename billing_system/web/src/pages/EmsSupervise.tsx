import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Box,
  Typography,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  MenuItem,
  Alert,
  CircularProgress,
  Stack,
  Chip,
  Card,
  CardContent,
  CardActions,
  Avatar,
  Divider,
  Paper,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import { Edit as EditIcon, MonitorHeart as MonitorHeartIcon, DesktopWindowsOutlined } from "@mui/icons-material";
import { Link as RouterLink } from "react-router-dom";
import { emsApi, type EmsProfileRow } from "../utils/api";

const statuses = ["ACTIVE", "ON_LEAVE", "TERMINATED"] as const;

function initials(row: EmsProfileRow): string {
  const n = (row.name || row.email || "?").trim();
  const parts = n.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  return n.slice(0, 2).toUpperCase();
}

function roleChipColor(role: string): "primary" | "secondary" | "default" {
  const r = role.toUpperCase();
  if (r === "OWNER") return "primary";
  if (r === "ADMIN") return "secondary";
  return "default";
}

function formatStatus(s: string | null | undefined): string {
  if (!s) return "—";
  return s.replace(/_/g, " ");
}

export default function EmsSupervise() {
  const [rows, setRows] = useState<EmsProfileRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<EmsProfileRow | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    jobTitle: "",
    department: "",
    employeeNumber: "",
    employmentStatus: "ACTIVE",
    hireDate: "",
    managerUserId: "",
  });

  const todayLabel = useMemo(
    () =>
      new Date().toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }).toUpperCase(),
    []
  );

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const list = await emsApi.profiles();
      setRows(list);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load roster");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openEdit = (row: EmsProfileRow) => {
    setEditing(row);
    const p = row.emsProfile;
    setForm({
      jobTitle: p?.jobTitle ?? "",
      department: p?.department ?? "",
      employeeNumber: p?.employeeNumber ?? "",
      employmentStatus: (p?.employmentStatus as (typeof statuses)[number]) ?? "ACTIVE",
      hireDate: p?.hireDate ? p.hireDate.slice(0, 10) : "",
      managerUserId: p?.managerUserId ?? "",
    });
    setDialogOpen(true);
  };

  const save = async () => {
    if (!editing) return;
    try {
      setSaving(true);
      setError(null);
      await emsApi.saveProfile(editing.id, {
        jobTitle: form.jobTitle.trim() || null,
        department: form.department.trim() || null,
        employeeNumber: form.employeeNumber.trim() || null,
        employmentStatus: form.employmentStatus,
        hireDate: form.hireDate.trim() ? `${form.hireDate.trim()}T12:00:00.000Z` : null,
        managerUserId: form.managerUserId.trim() || null,
      });
      setDialogOpen(false);
      setEditing(null);
      await load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ maxWidth: "none", mx: "auto", width: "100%" }}>
      <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ sm: "center" }} gap={2} sx={{ mb: 3 }}>
        <Box>
          <Typography
            variant="h4"
            fontWeight={800}
            letterSpacing="-0.03em"
            gutterBottom
            sx={{ color: "primary.dark", textTransform: "uppercase", fontSize: { xs: "1.35rem", sm: "1.5rem" } }}
          >
            Supervise personnel
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 520 }}>
            Roster cards for each team member. Open <strong>Agent</strong> for desktop activity and screenshots; <strong>Profile</strong> for job
            details and status.
          </Typography>
        </Box>
        <Button variant="outlined" component={RouterLink} to="/app/team" sx={{ alignSelf: { xs: "stretch", sm: "center" } }}>
          Open team
        </Button>
      </Stack>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <Box
        sx={{
          display: "grid",
          // Keep each supervision column/card wide so details remain readable.
          gridTemplateColumns: {
            xs: "1fr",
            sm: "repeat(2, minmax(320px, 1fr))",
            lg: "repeat(2, minmax(420px, 1fr))",
            xl: "repeat(3, minmax(420px, 1fr))",
          },
          justifyContent: "center",
          gap: 3,
        }}
      >
        {rows.map((row) => {
          const agentHref = `/app/ems/supervise/${encodeURIComponent(row.id)}/agent`;
          const p = row.emsProfile;
          const job = p?.jobTitle?.trim() || null;
          const dept = p?.department?.trim() || null;
          const empStatus = p?.employmentStatus || null;
          const summaryParts = [job, dept, empStatus ? formatStatus(empStatus) : null].filter(Boolean);
          const statusLine =
            summaryParts.length > 0 ? summaryParts.join(" · ") : "No profile details yet — add job title and department in Profile.";

          return (
            <Card
              key={row.id}
              elevation={0}
              sx={{
                borderRadius: 3,
                overflow: "hidden",
                border: 1,
                borderColor: "divider",
                display: "flex",
                flexDirection: "column",
                bgcolor: (t) => alpha(t.palette.primary.main, t.palette.mode === "light" ? 0.04 : 0.12),
                transition: "box-shadow 0.2s ease, transform 0.2s ease",
                "&:hover": {
                  boxShadow: (t) => `0 12px 40px ${alpha(t.palette.common.black, 0.1)}`,
                  transform: "translateY(-2px)",
                },
              }}
            >
              {/* Activity preview strip — links to agent (live data on Agent page) */}
              <Box
                component={RouterLink}
                to={agentHref}
                sx={{
                  position: "relative",
                  height: 112,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  textDecoration: "none",
                  color: "common.white",
                  background: (t) =>
                    `linear-gradient(145deg, ${alpha(t.palette.primary.dark, 0.95)} 0%, ${alpha(t.palette.primary.main, 0.85)} 100%)`,
                }}
              >
                <Chip
                  label={todayLabel}
                  size="small"
                  sx={{
                    position: "absolute",
                    top: 10,
                    left: 10,
                    bgcolor: "rgba(255,255,255,0.95)",
                    color: "primary.dark",
                    fontWeight: 700,
                    fontSize: "0.65rem",
                    height: 22,
                  }}
                />
                <Stack alignItems="center" spacing={0.75} sx={{ px: 2, py: 1 }}>
                  <DesktopWindowsOutlined sx={{ fontSize: 36, opacity: 0.9 }} />
                  <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: "0.06em", textAlign: "center", opacity: 0.95 }}>
                    VIEW DESKTOP ACTIVITY
                  </Typography>
                  <Typography variant="caption" sx={{ opacity: 0.75, textAlign: "center", fontSize: "0.7rem" }}>
                    Screenshots &amp; timeline on Agent
                  </Typography>
                </Stack>
              </Box>

              <CardContent sx={{ flex: 1, pt: 2, pb: 1.5, px: 2 }}>
                <Stack direction="row" spacing={1.5} alignItems="flex-start">
                  <Avatar
                    sx={{
                      width: 48,
                      height: 48,
                      fontWeight: 800,
                      fontSize: "1.1rem",
                      bgcolor: "primary.main",
                      color: "primary.contrastText",
                    }}
                  >
                    {initials(row)}
                  </Avatar>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="subtitle1" fontWeight={800} sx={{ lineHeight: 1.25 }} noWrap title={row.name || row.email}>
                      {row.name || row.email}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ display: "block", wordBreak: "break-all", mt: 0.25 }}>
                      {row.email}
                    </Typography>
                    <Stack direction="row" flexWrap="wrap" gap={0.75} sx={{ mt: 1 }}>
                      <Chip size="small" label={row.role} color={roleChipColor(row.role)} variant="outlined" sx={{ fontWeight: 700 }} />
                      {empStatus ? (
                        <Chip size="small" label={formatStatus(empStatus)} variant="filled" sx={{ fontWeight: 600 }} />
                      ) : null}
                    </Stack>
                  </Box>
                  <Button
                    component={RouterLink}
                    to={agentHref}
                    size="small"
                    sx={{ fontWeight: 800, letterSpacing: "0.08em", flexShrink: 0, minWidth: "auto", px: 0.5 }}
                  >
                    View
                  </Button>
                </Stack>

                <Divider sx={{ my: 1.75 }} />

                <Typography variant="caption" color="text.secondary" fontWeight={800} letterSpacing="0.06em" display="block" gutterBottom>
                  STATUS &amp; ROLE ON THE TEAM
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.5 }}>
                  {statusLine}
                </Typography>
              </CardContent>

              <CardActions sx={{ px: 2, pb: 2, pt: 0, gap: 1, flexWrap: "wrap" }}>
                <Button
                  component={RouterLink}
                  to={agentHref}
                  variant="contained"
                  size="small"
                  startIcon={<MonitorHeartIcon />}
                  sx={{ fontWeight: 700 }}
                >
                  Agent
                </Button>
                <Button variant="outlined" size="small" startIcon={<EditIcon />} onClick={() => openEdit(row)} sx={{ fontWeight: 700 }}>
                  Profile
                </Button>
              </CardActions>
            </Card>
          );
        })}
      </Box>

      {rows.length === 0 && (
        <Paper variant="outlined" sx={{ p: 4, textAlign: "center", borderRadius: 2, borderStyle: "dashed", mt: 2 }}>
          <Typography color="text.secondary">No people in this company roster yet.</Typography>
        </Paper>
      )}

      <Dialog open={dialogOpen} onClose={() => !saving && setDialogOpen(false)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle fontWeight={800}>Employee profile{editing ? ` — ${editing.name || editing.email}` : ""}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField label="Job title" value={form.jobTitle} onChange={(e) => setForm((f) => ({ ...f, jobTitle: e.target.value }))} fullWidth />
            <TextField label="Department" value={form.department} onChange={(e) => setForm((f) => ({ ...f, department: e.target.value }))} fullWidth />
            <TextField
              label="Employee number"
              value={form.employeeNumber}
              onChange={(e) => setForm((f) => ({ ...f, employeeNumber: e.target.value }))}
              fullWidth
            />
            <TextField select label="Employment status" value={form.employmentStatus} onChange={(e) => setForm((f) => ({ ...f, employmentStatus: e.target.value }))} fullWidth>
              {statuses.map((s) => (
                <MenuItem key={s} value={s}>
                  {s.replace(/_/g, " ")}
                </MenuItem>
              ))}
            </TextField>
            <TextField label="Hire date" type="date" value={form.hireDate} onChange={(e) => setForm((f) => ({ ...f, hireDate: e.target.value }))} fullWidth InputLabelProps={{ shrink: true }} />
            <TextField select label="Manager" value={form.managerUserId} onChange={(e) => setForm((f) => ({ ...f, managerUserId: e.target.value }))} fullWidth>
              <MenuItem value="">None</MenuItem>
              {rows
                .filter((u) => u.id !== editing?.id)
                .map((u) => (
                  <MenuItem key={u.id} value={u.id}>
                    {u.name || u.email}
                  </MenuItem>
                ))}
            </TextField>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setDialogOpen(false)} disabled={saving}>
            Cancel
          </Button>
          <Button variant="contained" onClick={save} disabled={saving}>
            {saving ? "Saving…" : "Save"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
