import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box, Typography, Card, Stack, LinearProgress, Chip, Button, Dialog, DialogTitle,
  DialogContent, DialogActions, TextField, CircularProgress, Alert,
} from "@mui/material";
import { portalApi, PortalProject } from "../../utils/portalApi";

export default function PortalOverview() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState<PortalProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [req, setReq] = useState({ title: "", description: "" });
  const [sent, setSent] = useState(false);

  const load = () => {
    setLoading(true);
    portalApi.projects()
      .then(setProjects)
      .catch((e) => setError(e?.message || "Failed to load"))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const submitRequest = async () => {
    if (!req.title.trim()) return;
    try {
      await portalApi.createRequest({ title: req.title.trim(), description: req.description.trim() });
      setSent(true);
      setReq({ title: "", description: "" });
      setTimeout(() => { setOpen(false); setSent(false); }, 1200);
    } catch (e: any) { setError(e?.message || "Failed to send request"); }
  };

  return (
    <Box>
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 2 }}>
        <Typography variant="h5" fontWeight={700}>Your projects</Typography>
        <Button variant="contained" sx={{ textTransform: "none", fontWeight: 600 }} onClick={() => setOpen(true)}>Request work</Button>
      </Stack>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      {loading ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}><CircularProgress /></Box>
      ) : projects.length === 0 ? (
        <Card sx={{ p: 4, textAlign: "center", color: "text.secondary" }}>No active projects yet.</Card>
      ) : (
        <Stack spacing={1.5}>
          {projects.map((p) => (
            <Card key={p.id} sx={{ p: 2, cursor: "pointer", "&:hover": { boxShadow: 3 } }} onClick={() => navigate(`/portal/projects/${p.id}`)}>
              <Stack direction="row" alignItems="center" justifyContent="space-between">
                <Box sx={{ minWidth: 0 }}>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Typography fontWeight={600} noWrap>{p.name}</Typography>
                    <Chip size="small" label={p.status} />
                  </Stack>
                  {p.description && <Typography variant="body2" color="text.secondary" noWrap>{p.description}</Typography>}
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
        <DialogTitle>Request work</DialogTitle>
        <DialogContent>
          {sent ? (
            <Alert severity="success" sx={{ mt: 1 }}>Thanks — your request has been sent to the team.</Alert>
          ) : (
            <Stack spacing={2} sx={{ mt: 1 }}>
              <TextField label="What do you need?" value={req.title} onChange={(e) => setReq({ ...req, title: e.target.value })} fullWidth autoFocus />
              <TextField label="Any details (optional)" value={req.description} onChange={(e) => setReq({ ...req, description: e.target.value })} fullWidth multiline minRows={3} />
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)} sx={{ textTransform: "none" }}>Close</Button>
          {!sent && <Button variant="contained" onClick={submitRequest} disabled={!req.title.trim()} sx={{ textTransform: "none" }}>Send request</Button>}
        </DialogActions>
      </Dialog>
    </Box>
  );
}
