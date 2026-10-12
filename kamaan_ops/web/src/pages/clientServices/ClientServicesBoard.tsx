import React from "react";
import { useNavigate } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Card,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import { Add } from "@mui/icons-material";
import { useAuth } from "../../context/AuthContext";
import { serviceClientsApi, type ServiceClientRow } from "../../utils/api";
import { StatusPill } from "../../components/StatusPill";
import { CS_SERVICES, csPath } from "./sections";

/** Client services › All clients — every managed client, and the Add client button. */
export default function ClientServicesBoard() {
  const navigate = useNavigate();
  const { hasPermission } = useAuth();
  const canManage = hasPermission("client_services.manage");
  const [clients, setClients] = React.useState<ServiceClientRow[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [addOpen, setAddOpen] = React.useState(false);
  const [form, setForm] = React.useState({ name: "", website: "", industry: "" });
  const [saving, setSaving] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  React.useEffect(() => {
    serviceClientsApi
      .list()
      .then((r) => setClients(Array.isArray(r) ? r : []))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "Failed to load clients"));
  }, []);

  const submit = async () => {
    if (!form.name.trim()) {
      setFormError("Enter the client's name.");
      return;
    }
    try {
      setSaving(true);
      setFormError(null);
      const created = await serviceClientsApi.create(form);
      // Straight to Connections: linking their accounts is the next step.
      navigate(csPath(created.id, "connections"));
    } catch (e: unknown) {
      setFormError(e instanceof Error ? e.message : "Failed to add client");
      setSaving(false);
    }
  };

  const active = (clients || []).filter((c) => c.status !== "ARCHIVED");

  return (
    <Box>
      <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={2} sx={{ mb: 3 }}>
        <Box>
          <Typography variant="h4" fontWeight={700}>All clients</Typography>
          <Typography color="text.secondary">
            The clients whose accounts you manage. This list is separate from billing clients and the CRM.
          </Typography>
        </Box>
        {canManage && (
          <Button variant="contained" startIcon={<Add />} onClick={() => setAddOpen(true)}>
            Add client
          </Button>
        )}
      </Stack>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      {clients && clients.length === 0 && (
        <Card sx={{ p: 4, textAlign: "center" }}>
          <Typography variant="h6" fontWeight={700}>No clients yet</Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            Add your first client, then link their Google and Meta accounts.
          </Typography>
        </Card>
      )}

      {clients && clients.length > 0 && (
        <TableContainer component={Card}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Client</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Accounts linked</TableCell>
                <TableCell>Added</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {clients.map((c) => {
                const linked = new Set(c.connections.map((x) => x.service)).size;
                return (
                  <TableRow key={c.id} hover sx={{ cursor: "pointer" }} onClick={() => navigate(csPath(c.id))}>
                    <TableCell>
                      <Typography fontWeight={700}>{c.name}</Typography>
                      {c.website && <Typography variant="caption" color="text.secondary">{c.website}</Typography>}
                    </TableCell>
                    <TableCell>
                      {c.status === "ARCHIVED" ? (
                        <StatusPill label="Archived" tone="neutral" />
                      ) : linked === 0 ? (
                        <StatusPill label="Setting up" tone="amber" />
                      ) : (
                        <StatusPill label="Active" tone="green" />
                      )}
                    </TableCell>
                    <TableCell>{linked} of {CS_SERVICES.length}</TableCell>
                    <TableCell>{new Date(c.createdAt).toLocaleDateString()}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {clients && active.length > 0 && (
        <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1.5 }}>
          Health status, ad spend and alerts appear here once the marketing sections are connected.
        </Typography>
      )}

      <Dialog open={addOpen} onClose={() => !saving && setAddOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>Add client</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {formError && <Alert severity="error">{formError}</Alert>}
            <TextField
              label="Client name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              autoFocus
              required
            />
            <TextField
              label="Website"
              placeholder="example.com"
              value={form.website}
              onChange={(e) => setForm({ ...form, website: e.target.value })}
            />
            <TextField
              label="Industry"
              value={form.industry}
              onChange={(e) => setForm({ ...form, industry: e.target.value })}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAddOpen(false)} disabled={saving}>Cancel</Button>
          <Button variant="contained" onClick={submit} disabled={saving}>Add client</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
