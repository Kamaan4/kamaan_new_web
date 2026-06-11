import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  Box, Typography, Card, Stack, LinearProgress, Chip, Button, IconButton, Divider,
  TextField, CircularProgress, Alert,
} from "@mui/material";
import ArrowBack from "@mui/icons-material/ArrowBack";
import Send from "@mui/icons-material/Send";
import { portalApi, PortalDeliverable, PortalProject as PProject, PortalMessage } from "../../utils/portalApi";

export default function PortalProject() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const [project, setProject] = useState<(PProject & { deliverables: PortalDeliverable[] }) | null>(null);
  const [messages, setMessages] = useState<PortalMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState("");
  const [changeNote, setChangeNote] = useState<Record<string, string>>({});

  const load = async () => {
    if (!projectId) return;
    setLoading(true);
    try {
      const [p, m] = await Promise.all([portalApi.project(projectId), portalApi.messages(projectId).catch(() => [])]);
      setProject(p);
      setMessages(m);
      setError("");
    } catch (e: any) { setError(e?.message || "Failed to load"); }
    finally { setLoading(false); }
  };
  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  const approve = async (taskId: string) => {
    try { await portalApi.approve(taskId); await load(); } catch (e: any) { setError(e?.message || "Failed"); }
  };
  const requestChanges = async (taskId: string) => {
    try { await portalApi.requestChanges(taskId, (changeNote[taskId] || "").trim()); setChangeNote((c) => ({ ...c, [taskId]: "" })); await load(); }
    catch (e: any) { setError(e?.message || "Failed"); }
  };
  const send = async () => {
    if (!projectId || !draft.trim()) return;
    try { const msg = await portalApi.sendMessage(projectId, draft.trim()); setMessages((m) => [...m, msg]); setDraft(""); }
    catch (e: any) { setError(e?.message || "Failed to send"); }
  };

  if (loading) return <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}><CircularProgress /></Box>;
  if (!project) return <Typography color="error">{error || "Not found"}</Typography>;

  return (
    <Box>
      <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1 }}>
        <IconButton onClick={() => navigate("/portal")} size="small"><ArrowBack /></IconButton>
        <Typography variant="h5" fontWeight={700}>{project.name}</Typography>
        <Chip size="small" label={project.status} />
      </Stack>
      <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 3, maxWidth: 320 }}>
        <LinearProgress variant="determinate" value={project.progress} sx={{ flex: 1, height: 8, borderRadius: 4 }} />
        <Typography variant="caption" fontWeight={600}>{project.progress}%</Typography>
      </Stack>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1 }}>Deliverables</Typography>
      <Stack spacing={1.5} sx={{ mb: 4 }}>
        {project.deliverables.length === 0 && <Typography variant="body2" color="text.secondary">Nothing to review yet.</Typography>}
        {project.deliverables.map((d) => {
          const awaiting = d.status === "SENT TO CLIENT";
          return (
            <Card key={d.id} sx={{ p: 2 }}>
              <Stack direction="row" alignItems="center" justifyContent="space-between">
                <Typography fontWeight={600}>{d.title}</Typography>
                <Chip size="small" color={d.status === "CLOSED" ? "success" : awaiting ? "info" : "default"}
                  label={d.status === "CLOSED" ? "Approved" : awaiting ? "Awaiting your review" : "In progress"} />
              </Stack>
              {d.description && <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{d.description}</Typography>}
              {awaiting && (
                <Box sx={{ mt: 1.5 }}>
                  <Stack direction="row" spacing={1} sx={{ mb: 1 }}>
                    <Button variant="contained" color="success" size="small" sx={{ textTransform: "none" }} onClick={() => approve(d.id)}>Approve</Button>
                  </Stack>
                  <Stack direction="row" spacing={1}>
                    <TextField size="small" placeholder="Describe the changes you need…" value={changeNote[d.id] || ""}
                      onChange={(e) => setChangeNote((c) => ({ ...c, [d.id]: e.target.value }))} fullWidth />
                    <Button variant="outlined" size="small" sx={{ textTransform: "none", whiteSpace: "nowrap" }} onClick={() => requestChanges(d.id)}>Request changes</Button>
                  </Stack>
                </Box>
              )}
            </Card>
          );
        })}
      </Stack>

      <Divider sx={{ mb: 2 }} />
      <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1 }}>Messages</Typography>
      <Stack spacing={1} sx={{ mb: 2 }}>
        {messages.length === 0 && <Typography variant="body2" color="text.secondary">No messages yet.</Typography>}
        {messages.map((m) => (
          <Box key={m.id} sx={{ alignSelf: m.senderType === "CLIENT" ? "flex-end" : "flex-start", maxWidth: "75%" }}>
            <Card sx={{ p: 1, px: 1.5, bgcolor: m.senderType === "CLIENT" ? "primary.main" : "background.paper", color: m.senderType === "CLIENT" ? "primary.contrastText" : "text.primary" }}>
              <Typography variant="caption" sx={{ opacity: 0.8 }}>{m.senderName}</Typography>
              <Typography variant="body2">{m.body}</Typography>
            </Card>
          </Box>
        ))}
      </Stack>
      <Stack direction="row" spacing={1}>
        <TextField size="small" placeholder="Message the team…" value={draft} onChange={(e) => setDraft(e.target.value)} fullWidth
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }} />
        <IconButton color="primary" onClick={send} disabled={!draft.trim()}><Send /></IconButton>
      </Stack>
    </Box>
  );
}
