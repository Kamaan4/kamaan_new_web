import React, { useEffect, useState } from "react";
import {
  Paper, Typography, Stack, Button, TextField, IconButton, Chip, Box,
  Dialog, DialogTitle, DialogContent, DialogActions, Tooltip, Alert,
} from "@mui/material";
import Add from "@mui/icons-material/Add";
import LockReset from "@mui/icons-material/LockReset";
import { portalUsersApi, ClientPortalUserRow } from "../utils/api";
import { useAuth } from "../context/AuthContext";

/** Manage client portal logins (email + password) for one client. */
export default function ClientPortalAccess({ clientId }: { clientId: string }) {
  const { hasPermission } = useAuth();
  const canEdit = hasPermission("clients.edit");
  const [users, setUsers] = useState<ClientPortalUserRow[]>([]);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ email: "", name: "", password: "" });
  const [saving, setSaving] = useState(false);
  const [resetFor, setResetFor] = useState<ClientPortalUserRow | null>(null);
  const [newPassword, setNewPassword] = useState("");

  const load = () => {
    portalUsersApi.list(clientId).then(setUsers).catch((e) => setError(e?.message || "Failed to load logins"));
  };
  useEffect(load, [clientId]);

  const create = async () => {
    if (!form.email.trim() || form.password.length < 8) return;
    setSaving(true);
    try {
      await portalUsersApi.create(clientId, { email: form.email.trim(), password: form.password, name: form.name.trim() || undefined });
      setOpen(false);
      setForm({ email: "", name: "", password: "" });
      load();
    } catch (e: any) { setError(e?.message || "Failed to create login"); }
    finally { setSaving(false); }
  };

  const toggleDisabled = async (u: ClientPortalUserRow) => {
    try { await portalUsersApi.update(u.id, { disabled: !u.disabled }); load(); }
    catch (e: any) { setError(e?.message || "Failed to update login"); }
  };

  const resetPassword = async () => {
    if (!resetFor || newPassword.length < 8) return;
    try { await portalUsersApi.update(resetFor.id, { password: newPassword }); setResetFor(null); setNewPassword(""); load(); }
    catch (e: any) { setError(e?.message || "Failed to reset password"); }
  };

  return (
    <Paper sx={{ p: 2.5, borderRadius: 2 }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1 }}>
        <Typography variant="subtitle2" color="primary" fontWeight={600}>Client portal access</Typography>
        {canEdit && <Button size="small" startIcon={<Add />} onClick={() => setOpen(true)} sx={{ textTransform: "none" }}>Add login</Button>}
      </Stack>
      <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 1.5 }}>
        Logins let this client sign in at <code>/portal</code> to see their projects and invoices.
      </Typography>

      {error && <Alert severity="error" sx={{ mb: 1.5 }} onClose={() => setError("")}>{error}</Alert>}

      {users.length === 0 ? (
        <Typography variant="body2" color="text.secondary">No portal logins yet.</Typography>
      ) : (
        <Stack spacing={1}>
          {users.map((u) => (
            <Box key={u.id} sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1 }}>
              <Box sx={{ minWidth: 0 }}>
                <Stack direction="row" spacing={1} alignItems="center">
                  <Typography variant="body2" noWrap>{u.email}</Typography>
                  {u.disabled && <Chip size="small" label="disabled" />}
                </Stack>
                <Typography variant="caption" color="text.secondary">
                  {u.name || "—"} · {u.lastLoginAt ? `last in ${new Date(u.lastLoginAt).toLocaleDateString()}` : "never signed in"}
                </Typography>
              </Box>
              {canEdit && (
                <Stack direction="row" spacing={0.5}>
                  <Tooltip title="Reset password"><IconButton size="small" onClick={() => setResetFor(u)}><LockReset fontSize="small" /></IconButton></Tooltip>
                  <Button size="small" color="inherit" onClick={() => toggleDisabled(u)} sx={{ textTransform: "none" }}>
                    {u.disabled ? "Enable" : "Disable"}
                  </Button>
                </Stack>
              )}
            </Box>
          ))}
        </Stack>
      )}

      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>Add a client login</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} fullWidth autoFocus />
            <TextField label="Contact name (optional)" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} fullWidth />
            <TextField label="Temporary password" type="text" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} fullWidth
              helperText="At least 8 characters. Share it with the client; they can change it later." />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)} sx={{ textTransform: "none" }}>Cancel</Button>
          <Button variant="contained" onClick={create} disabled={saving || !form.email.trim() || form.password.length < 8} sx={{ textTransform: "none" }}>
            {saving ? "Creating…" : "Create login"}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!resetFor} onClose={() => setResetFor(null)} fullWidth maxWidth="xs">
        <DialogTitle>Reset password</DialogTitle>
        <DialogContent>
          <TextField sx={{ mt: 1 }} label="New password" type="text" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} fullWidth
            helperText="At least 8 characters." />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setResetFor(null)} sx={{ textTransform: "none" }}>Cancel</Button>
          <Button variant="contained" onClick={resetPassword} disabled={newPassword.length < 8} sx={{ textTransform: "none" }}>Set password</Button>
        </DialogActions>
      </Dialog>
    </Paper>
  );
}
