import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box, Typography, Button, Card, Stack, LinearProgress, Chip, Dialog, DialogTitle,
  DialogContent, DialogActions, TextField, MenuItem, CircularProgress,
} from "@mui/material";
import Add from "@mui/icons-material/Add";
import { projectsApi, clientsApi, usersApi, ProjectRow } from "../utils/api";

const STATUS_COLORS: Record<string, "default" | "success" | "warning" | "info"> = {
  PLANNING: "info", ACTIVE: "success", ON_HOLD: "warning", COMPLETED: "default", CANCELLED: "default",
};

export default function Projects() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [clients, setClients] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: "", description: "", clientId: "", managerUserId: "", dueAt: "" });

  const load = async () => {
    setLoading(true);
    try {
      setProjects(await projectsApi.list());
      setError("");
    } catch (e: any) {
      setError(e?.message || "Failed to load projects");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const openCreate = async () => {
    setOpen(true);
    try {
      const [c, u] = await Promise.all([clientsApi.list().catch(() => []), usersApi.list().catch(() => [])]);
      setClients(Array.isArray(c) ? c : (c as any)?.items ?? []);
      setUsers(Array.isArray(u) ? u : []);
    } catch { /* non-fatal */ }
  };

  const submit = async () => {
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      await projectsApi.create({
        name: form.name.trim(),
        description: form.description.trim(),
        clientId: form.clientId || undefined,
        managerUserId: form.managerUserId || undefined,
        dueAt: form.dueAt || undefined,
      });
      setOpen(false);
      setForm({ name: "", description: "", clientId: "", managerUserId: "", dueAt: "" });
      await load();
    } catch (e: any) {
      setError(e?.message || "Failed to create project");
    } finally {
      setSaving(false);
    }
  };

  const sorted = useMemo(() => projects, [projects]);

  return (
    <Box sx={{ p: 3, maxWidth: 1100, mx: "auto" }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 2 }}>
        <Box>
          <Typography variant="h5" fontWeight={700}>Projects</Typography>
          <Typography variant="body2" color="text.secondary">
            Each project belongs to a client and holds its tasks.
          </Typography>
        </Box>
        <Button variant="contained" startIcon={<Add />} onClick={openCreate} sx={{ textTransform: "none", fontWeight: 600 }}>
          New project
        </Button>
      </Stack>

      {error && <Typography color="error" sx={{ mb: 2 }}>{error}</Typography>}

      {loading ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}><CircularProgress /></Box>
      ) : sorted.length === 0 ? (
        <Card sx={{ p: 4, textAlign: "center", color: "text.secondary" }}>
          No projects yet. Create one to start organising client work.
        </Card>
      ) : (
        <Stack spacing={1.5}>
          {sorted.map((p) => (
            <Card key={p.id} sx={{ p: 2, cursor: "pointer", "&:hover": { boxShadow: 3 } }} onClick={() => navigate(`/app/projects/${p.id}`)}>
              <Stack direction="row" alignItems="center" justifyContent="space-between">
                <Box sx={{ minWidth: 0 }}>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Typography fontWeight={600} noWrap>{p.name}</Typography>
                    <Chip size="small" label={p.status} color={STATUS_COLORS[p.status] || "default"} />
                  </Stack>
                  <Typography variant="body2" color="text.secondary" noWrap>
                    {p.clientName || "Internal"} · {p.taskCount} task{p.taskCount === 1 ? "" : "s"}
                    {p.managerName ? ` · PM: ${p.managerName}` : ""}
                  </Typography>
                </Box>
                <Box sx={{ width: 160, ml: 2, flexShrink: 0 }}>
                  <Stack direction="row" justifyContent="space-between">
                    <Typography variant="caption" color="text.secondary">Progress</Typography>
                    <Typography variant="caption" fontWeight={600}>{p.progress}%</Typography>
                  </Stack>
                  <LinearProgress variant="determinate" value={p.progress} sx={{ height: 8, borderRadius: 4, mt: 0.5 }} />
                </Box>
              </Stack>
            </Card>
          ))}
        </Stack>
      )}

      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>New project</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField label="Project name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} fullWidth autoFocus />
            <TextField label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} fullWidth multiline minRows={2} />
            <TextField select label="Client" value={form.clientId} onChange={(e) => setForm({ ...form, clientId: e.target.value })} fullWidth>
              <MenuItem value="">Internal (no client)</MenuItem>
              {clients.map((c) => <MenuItem key={c.id} value={c.id}>{c.displayName}</MenuItem>)}
            </TextField>
            <TextField select label="Project manager" value={form.managerUserId} onChange={(e) => setForm({ ...form, managerUserId: e.target.value })} fullWidth>
              <MenuItem value="">Unassigned</MenuItem>
              {users.map((u) => <MenuItem key={u.id} value={u.id}>{u.name || u.email}</MenuItem>)}
            </TextField>
            <TextField type="date" label="Due date" InputLabelProps={{ shrink: true }} value={form.dueAt} onChange={(e) => setForm({ ...form, dueAt: e.target.value })} fullWidth />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)} sx={{ textTransform: "none" }}>Cancel</Button>
          <Button variant="contained" onClick={submit} disabled={saving || !form.name.trim()} sx={{ textTransform: "none" }}>
            {saving ? "Creating…" : "Create project"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
