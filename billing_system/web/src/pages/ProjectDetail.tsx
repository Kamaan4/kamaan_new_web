import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  Box, Typography, Button, Card, Stack, LinearProgress, Chip, TextField, MenuItem,
  Checkbox, FormControlLabel, Divider, CircularProgress, IconButton, Tooltip,
} from "@mui/material";
import ArrowBack from "@mui/icons-material/ArrowBack";
import Send from "@mui/icons-material/Send";
import { projectsApi, usersApi, ProjectRow, ProjectTaskRow, ProjectMessageRow } from "../utils/api";

const STATUS_COLOR: Record<string, "default" | "success" | "warning" | "info" | "secondary"> = {
  "REQUESTS": "warning", "TO DO": "default", "IN PROGRESS": "info",
  "MANAGER REVIEW": "secondary", "SENT TO CLIENT": "info", "CLOSED": "success", "ON HOLD": "warning",
};

export default function ProjectDetail() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const [project, setProject] = useState<(ProjectRow & { tasks: ProjectTaskRow[] }) | null>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [newTask, setNewTask] = useState({ title: "", assigneeUserId: "", clientVisible: false, dueAt: "" });
  const [messages, setMessages] = useState<ProjectMessageRow[]>([]);
  const [draft, setDraft] = useState("");

  const load = async () => {
    if (!projectId) return;
    setLoading(true);
    try {
      const [p, m] = await Promise.all([projectsApi.get(projectId), projectsApi.messages(projectId).catch(() => [])]);
      setProject(p);
      setMessages(m);
      setError("");
    } catch (e: any) {
      setError(e?.message || "Failed to load project");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    usersApi.list().then((u) => setUsers(Array.isArray(u) ? u : [])).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  const addTask = async () => {
    if (!projectId || !newTask.title.trim()) return;
    try {
      await projectsApi.addTask(projectId, {
        title: newTask.title.trim(),
        assigneeUserId: newTask.assigneeUserId || undefined,
        clientVisible: newTask.clientVisible,
        dueAt: newTask.dueAt || undefined,
      });
      setNewTask({ title: "", assigneeUserId: "", clientVisible: false, dueAt: "" });
      await load();
    } catch (e: any) { setError(e?.message || "Failed to add task"); }
  };

  const submitTask = async (taskId: string) => {
    try { await projectsApi.submitTask(taskId); await load(); }
    catch (e: any) { setError(e?.message || "Failed to submit task"); }
  };

  const send = async () => {
    if (!projectId || !draft.trim()) return;
    try {
      const msg = await projectsApi.sendMessage(projectId, draft.trim());
      setMessages((m) => [...m, msg]);
      setDraft("");
    } catch (e: any) { setError(e?.message || "Failed to send message"); }
  };

  if (loading) return <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}><CircularProgress /></Box>;
  if (!project) return <Box sx={{ p: 3 }}><Typography color="error">{error || "Project not found"}</Typography></Box>;

  return (
    <Box sx={{ p: 3, maxWidth: 1000, mx: "auto" }}>
      <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1 }}>
        <IconButton onClick={() => navigate("/app/projects")} size="small"><ArrowBack /></IconButton>
        <Typography variant="h5" fontWeight={700}>{project.name}</Typography>
        <Chip size="small" label={project.status} />
      </Stack>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        {project.clientName || "Internal"}{project.managerName ? ` · PM: ${project.managerName}` : ""}
      </Typography>
      <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 3, maxWidth: 320 }}>
        <LinearProgress variant="determinate" value={project.progress} sx={{ flex: 1, height: 8, borderRadius: 4 }} />
        <Typography variant="caption" fontWeight={600}>{project.progress}%</Typography>
      </Stack>

      {error && <Typography color="error" sx={{ mb: 2 }}>{error}</Typography>}

      <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1 }}>Tasks</Typography>
      <Stack spacing={1} sx={{ mb: 2 }}>
        {project.tasks.length === 0 && <Typography variant="body2" color="text.secondary">No tasks yet — allocate one below.</Typography>}
        {project.tasks.map((t) => (
          <Card key={t.id} sx={{ p: 1.5 }}>
            <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
              <Box sx={{ minWidth: 0 }}>
                <Stack direction="row" spacing={1} alignItems="center">
                  <Typography fontWeight={600} noWrap>{t.title}</Typography>
                  <Chip size="small" label={t.status} color={STATUS_COLOR[t.status] || "default"} />
                  {t.clientVisible && <Chip size="small" variant="outlined" label="client-visible" />}
                </Stack>
                <Typography variant="body2" color="text.secondary" noWrap>
                  {t.assigneeName || "Unassigned"}
                  {t.clientDecision === "CHANGES_REQUESTED" && t.clientDecisionNote ? ` · Client asked: ${t.clientDecisionNote}` : ""}
                </Typography>
              </Box>
              {t.status !== "CLOSED" && t.status !== "SENT TO CLIENT" && (
                <Tooltip title="Move forward (review → send to client)">
                  <Button size="small" variant="outlined" sx={{ textTransform: "none" }} onClick={() => submitTask(t.id)}>
                    Submit
                  </Button>
                </Tooltip>
              )}
            </Stack>
          </Card>
        ))}
      </Stack>

      <Card sx={{ p: 2, mb: 4, bgcolor: "action.hover" }}>
        <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>Allocate a task</Typography>
        <Stack spacing={1.5}>
          <TextField size="small" label="Task name" value={newTask.title} onChange={(e) => setNewTask({ ...newTask, title: e.target.value })} fullWidth />
          <Stack direction="row" spacing={1.5}>
            <TextField size="small" select label="Assign to" value={newTask.assigneeUserId} onChange={(e) => setNewTask({ ...newTask, assigneeUserId: e.target.value })} sx={{ flex: 1 }}>
              <MenuItem value="">Unassigned</MenuItem>
              {users.map((u) => <MenuItem key={u.id} value={u.id}>{u.name || u.email}</MenuItem>)}
            </TextField>
            <TextField size="small" type="date" label="Due" InputLabelProps={{ shrink: true }} value={newTask.dueAt} onChange={(e) => setNewTask({ ...newTask, dueAt: e.target.value })} />
          </Stack>
          <Stack direction="row" alignItems="center" justifyContent="space-between">
            <FormControlLabel
              control={<Checkbox checked={newTask.clientVisible} onChange={(e) => setNewTask({ ...newTask, clientVisible: e.target.checked })} />}
              label="Show to client (deliverable)"
            />
            <Button variant="contained" size="small" onClick={addTask} disabled={!newTask.title.trim()} sx={{ textTransform: "none" }}>Add task</Button>
          </Stack>
        </Stack>
      </Card>

      <Divider sx={{ mb: 2 }} />
      <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1 }}>Client messages</Typography>
      <Stack spacing={1} sx={{ mb: 2 }}>
        {messages.length === 0 && <Typography variant="body2" color="text.secondary">No messages yet.</Typography>}
        {messages.map((m) => (
          <Box key={m.id} sx={{ alignSelf: m.senderType === "STAFF" ? "flex-end" : "flex-start", maxWidth: "75%" }}>
            <Card sx={{ p: 1, px: 1.5, bgcolor: m.senderType === "STAFF" ? "primary.main" : "background.paper", color: m.senderType === "STAFF" ? "primary.contrastText" : "text.primary" }}>
              <Typography variant="caption" sx={{ opacity: 0.8 }}>{m.senderName}</Typography>
              <Typography variant="body2">{m.body}</Typography>
            </Card>
          </Box>
        ))}
      </Stack>
      <Stack direction="row" spacing={1}>
        <TextField size="small" placeholder="Reply to the client…" value={draft} onChange={(e) => setDraft(e.target.value)} fullWidth
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }} />
        <IconButton color="primary" onClick={send} disabled={!draft.trim()}><Send /></IconButton>
      </Stack>
    </Box>
  );
}
