import React from "react";
import { useNavigate } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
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
import { clientsApi, csApi, serviceClientsApi, type CsBoardRow } from "../../utils/api";
import { StatusPill, type StatusPillTone } from "../../components/StatusPill";
import { CS_SERVICES, csPath, dateTimeLabel, errorMessage, moneyLabel } from "./sections";
import { GoogleLoginBanners } from "../../components/GoogleLoginBanners";

const HEALTH: Record<CsBoardRow["health"], { label: string; tone: StatusPillTone }> = {
  green: { label: "Healthy", tone: "green" },
  amber: { label: "Watch", tone: "amber" },
  red: { label: "Needs action", tone: "red" },
  setup: { label: "Setting up", tone: "neutral" },
};


/** Client services › All clients — every managed client with its health, and the Add client button. */
export default function ClientServicesBoard() {
  const navigate = useNavigate();
  const { hasPermission } = useAuth();
  const canManage = hasPermission("client_services.manage");
  const [clients, setClients] = React.useState<CsBoardRow[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [addOpen, setAddOpen] = React.useState(false);
  const [form, setForm] = React.useState({ name: "", website: "", industry: "", linkedClientId: "" });
  // Agency clients, offered so a new profile can be linked to its invoices and quotes.
  const [agencyClients, setAgencyClients] = React.useState<{ id: string; displayName: string; website?: string | null; industry?: string | null }[]>([]);
  React.useEffect(() => {
    if (!addOpen || agencyClients.length > 0) return;
    clientsApi.list().then((r) => setAgencyClients(Array.isArray(r) ? r : [])).catch(() => {});
  }, [addOpen, agencyClients.length]);

  const pickAgencyClient = (id: string) => {
    const picked = agencyClients.find((c) => c.id === id);
    setForm((f) => ({
      ...f,
      linkedClientId: id,
      name: f.name || picked?.displayName || "",
      website: f.website || picked?.website || "",
      industry: f.industry || picked?.industry || "",
    }));
  };
  const [saving, setSaving] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  React.useEffect(() => {
    csApi
      .board()
      .then((r) => setClients(Array.isArray(r) ? r : []))
      .catch((e: unknown) => setError(errorMessage(e, "Failed to load clients")));
  }, []);

  const submit = async () => {
    if (!form.name.trim()) {
      setFormError("Enter the client's name.");
      return;
    }
    try {
      setSaving(true);
      setFormError(null);
      const created = await serviceClientsApi.create({ ...form, linkedClientId: form.linkedClientId || null });
      // Straight to Connections: linking their accounts is the next step.
      navigate(csPath(created.id, "connections"));
    } catch (e: unknown) {
      setFormError(errorMessage(e, "Failed to add client"));
      setSaving(false);
    }
  };

  const active = (clients || []).filter((c) => c.status !== "ARCHIVED");
  const needing = active.filter((c) => c.attention.length > 0);
  // Each client is shown in its own currency; the total is everything converted to US dollars.
  const totalSpendUsd = active.reduce((sum, c) => sum + (c.spendMonthUsd ?? 0), 0);
  const converted = active.some((c) => c.currency !== "USD");
  const unconverted = active.filter((c) => c.spendMonthUsd === null && c.spendMonth > 0);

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

      <GoogleLoginBanners />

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
        <Stack spacing={3}>
          <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 2 }}>
            {[
              { label: "Clients", value: String(active.length) },
              { label: "Need attention", value: String(needing.length) },
              { label: "Ad spend this month (USD)", value: moneyLabel(totalSpendUsd, "USD") },
            ].map((k) => (
              <Card key={k.label}>
                <CardContent>
                  <Typography variant="overline" color="text.secondary">{k.label}</Typography>
                  <Typography variant="h4" fontWeight={700}>{k.value}</Typography>
                </CardContent>
              </Card>
            ))}
          </Box>

          {converted && (
            <Typography variant="caption" color="text.secondary" sx={{ mt: -1.5 }}>
              The total converts other currencies to US dollars at today's rate, so it is approximate. Rates by exchangerate-api.com.
              {unconverted.length > 0 ? ` Not included (no rate available): ${unconverted.map((c) => c.name).join(", ")}.` : ""}
            </Typography>
          )}

          <TableContainer component={Card}>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Client</TableCell>
                  <TableCell>Health</TableCell>
                  <TableCell>Ad spend this month</TableCell>
                  <TableCell>Accounts linked</TableCell>
                  <TableCell>Last updated</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {clients.map((c) => {
                  const health = c.status === "ARCHIVED" ? { label: "Archived", tone: "neutral" as StatusPillTone } : HEALTH[c.health];
                  return (
                    <TableRow key={c.id} hover sx={{ cursor: "pointer" }} onClick={() => navigate(csPath(c.id))}>
                      <TableCell>
                        <Typography fontWeight={700}>{c.name}</Typography>
                        {c.website && <Typography variant="caption" color="text.secondary">{c.website}</Typography>}
                      </TableCell>
                      <TableCell>
                        <StatusPill label={health.label} tone={health.tone} />
                        {c.attention[0] && (
                          <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5, maxWidth: 320 }}>
                            {c.attention[0].message}{c.attention.length > 1 ? ` (+${c.attention.length - 1} more)` : ""}
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell>{moneyLabel(c.spendMonth, c.currency)} <Typography component="span" variant="caption" color="text.secondary">of {moneyLabel(c.cap, c.currency)} cap</Typography></TableCell>
                      <TableCell>{c.linkedServices} of {CS_SERVICES.length}</TableCell>
                      <TableCell>{dateTimeLabel(c.lastSyncedAt) || "Not yet"}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>

          {needing.length > 0 && (
            <Card>
              <CardContent>
                <Typography variant="h6" fontWeight={700} sx={{ mb: 1 }}>Needs attention</Typography>
                {needing.flatMap((c) =>
                  c.attention.map((a, i) => (
                    <Stack key={`${c.id}-${i}`} direction="row" justifyContent="space-between" alignItems="center" gap={2} sx={{ py: 1, borderTop: 1, borderColor: "divider" }}>
                      <Typography variant="body2"><strong>{c.name}</strong> — {a.message}</Typography>
                      <Button size="small" onClick={() => navigate(csPath(c.id))} sx={{ flexShrink: 0 }}>Open</Button>
                    </Stack>
                  ))
                )}
              </CardContent>
            </Card>
          )}
        </Stack>
      )}

      <Dialog open={addOpen} onClose={() => !saving && setAddOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>Add client</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {formError && <Alert severity="error">{formError}</Alert>}
            {agencyClients.length > 0 && (
              <TextField
                select
                label="Link to an agency client (optional)"
                value={form.linkedClientId}
                onChange={(e) => pickAgencyClient(e.target.value)}
                helperText="Shows this client's invoices and quotes in their tab."
              >
                <MenuItem value="">Not linked</MenuItem>
                {agencyClients.map((c) => <MenuItem key={c.id} value={c.id}>{c.displayName}</MenuItem>)}
              </TextField>
            )}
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
