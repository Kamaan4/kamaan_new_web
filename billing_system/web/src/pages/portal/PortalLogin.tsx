import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Box, Card, Typography, TextField, Button, Stack, Alert } from "@mui/material";
import { portalApi, setPortalToken } from "../../utils/portalApi";

export default function PortalLogin() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { token } = await portalApi.login(email.trim(), password);
      setPortalToken(token);
      navigate("/portal");
    } catch (err: any) {
      setError(err?.message || "Login failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box sx={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", bgcolor: "background.default", p: 2 }}>
      <Card sx={{ p: 4, width: "100%", maxWidth: 380 }}>
        <Typography variant="h5" fontWeight={700} sx={{ mb: 0.5 }}>Client portal</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>Sign in to view your projects and invoices.</Typography>
        <form onSubmit={submit}>
          <Stack spacing={2}>
            {error && <Alert severity="error">{error}</Alert>}
            <TextField label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} fullWidth autoFocus required />
            <TextField label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} fullWidth required />
            <Button type="submit" variant="contained" disabled={busy} sx={{ textTransform: "none", fontWeight: 600 }}>
              {busy ? "Signing in…" : "Sign in"}
            </Button>
          </Stack>
        </form>
      </Card>
    </Box>
  );
}
