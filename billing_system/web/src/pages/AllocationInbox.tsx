import React, { useEffect, useState } from "react";
import {
  Box, Typography, Button, Card, Stack, TextField, MenuItem, CircularProgress, Divider,
} from "@mui/material";
import { requestsApi, projectsApi, usersApi, ProjectTaskRow, ProjectRow } from "../utils/api";

export default function AllocationInbox() {
  const [requests, setRequests] = useState<ProjectTaskRow[]>([]);
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<Record<string, { projectId: string; assigneeUserId: string }>>({});

  const load = async () => {
    setLoading(true);
    try {
      const [r, p, u] = await Promise.all([
        requestsApi.list(),
        projectsApi.list().catch(() => []),
        usersApi.list().catch(() => []),
      ]);
      setRequests(r);
      setProjects(p);
      setUsers(Array.isArray(u) ? u : []);
      setError("");
    } catch (e: any) {
      setError(e?.message || "Failed to load requests");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const setField = (id: string, field: "projectId" | "assigneeUserId", value: string) =>
    setDraft((d) => {
      const cur = d[id] || { projectId: "", assigneeUserId: "" };
      return { ...d, [id]: { ...cur, [field]: value } };
    });

  const convert = async (id: string) => {
    const d = draft[id] || { projectId: "", assigneeUserId: "" };
    try {
      await requestsApi.convert(id, { projectId: d.projectId || undefined, assigneeUserId: d.assigneeUserId || undefined });
      await load();
    } catch (e: any) { setError(e?.message || "Failed to allocate"); }
  };

  const decline = async (id: string) => {
    try { await requestsApi.decline(id); await load(); }
    catch (e: any) { setError(e?.message || "Failed to decline"); }
  };

  return (
    <Box sx={{ p: 3, maxWidth: 900, mx: "auto" }}>
      <Typography variant="h5" fontWeight={700}>Allocation inbox</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Incoming client requests waiting to be turned into tasks and assigned.
      </Typography>

      {error && <Typography color="error" sx={{ mb: 2 }}>{error}</Typography>}

      {loading ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}><CircularProgress /></Box>
      ) : requests.length === 0 ? (
        <Card sx={{ p: 4, textAlign: "center", color: "text.secondary" }}>No pending requests. You're all caught up.</Card>
      ) : (
        <Stack spacing={2}>
          {requests.map((r) => {
            const d = draft[r.id] || { projectId: "", assigneeUserId: "" };
            return (
              <Card key={r.id} sx={{ p: 2 }}>
                <Typography fontWeight={600}>{r.title}</Typography>
                {r.description && <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{r.description}</Typography>}
                <Divider sx={{ my: 1.5 }} />
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} alignItems="center">
                  <TextField size="small" select label="Project" value={d.projectId} onChange={(e) => setField(r.id, "projectId", e.target.value)} sx={{ flex: 1, minWidth: 160 }}>
                    <MenuItem value="">Keep current</MenuItem>
                    {projects.map((p) => <MenuItem key={p.id} value={p.id}>{p.name}{p.clientName ? ` · ${p.clientName}` : ""}</MenuItem>)}
                  </TextField>
                  <TextField size="small" select label="Assign to" value={d.assigneeUserId} onChange={(e) => setField(r.id, "assigneeUserId", e.target.value)} sx={{ flex: 1, minWidth: 160 }}>
                    <MenuItem value="">Unassigned</MenuItem>
                    {users.map((u) => <MenuItem key={u.id} value={u.id}>{u.name || u.email}</MenuItem>)}
                  </TextField>
                  <Button variant="contained" size="small" onClick={() => convert(r.id)} sx={{ textTransform: "none" }}>Allocate</Button>
                  <Button size="small" color="inherit" onClick={() => decline(r.id)} sx={{ textTransform: "none" }}>Decline</Button>
                </Stack>
              </Card>
            );
          })}
        </Stack>
      )}
    </Box>
  );
}
