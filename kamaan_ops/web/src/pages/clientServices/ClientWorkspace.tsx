import React from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  IconButton,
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
import { DeleteOutline } from "@mui/icons-material";
import { useAuth } from "../../context/AuthContext";
import {
  csApi,
  googleAdsApi,
  serviceClientsApi,
  type GoogleAdsAccountRow,
  type CsClientSummary,
  type ServiceClientInfoItem,
  type ServiceClientRow,
} from "../../utils/api";
import { StatusPill, type StatusPillTone } from "../../components/StatusPill";
import { CS_DATA_SECTIONS, CS_SECTIONS, CS_SERVICES, csPath, csServiceLabel, errorMessage, moneyLabel, type SectionProps } from "./sections";
import CsDataSection from "./CsDataSection";
import { ChartCard, ChartGrid, StatTile, TileGrid } from "./CsCharts";
import { BrandKit, Files, Vault } from "./CsLibrary";
import { Activity, Reports } from "./CsRecord";
import Money from "./CsMoney";

const HEALTH: Record<CsClientSummary["health"], { label: string; tone: StatusPillTone }> = {
  green: { label: "Healthy", tone: "green" },
  amber: { label: "Watch", tone: "amber" },
  red: { label: "Needs action", tone: "red" },
  setup: { label: "Setting up", tone: "neutral" },
};

/** Health, what needs attention, this month's ad spend against the cap, and headline numbers. */
function AtAGlance({ client, canManage }: { client: ServiceClientRow; canManage: boolean }) {
  const [summary, setSummary] = React.useState<CsClientSummary | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [capDraft, setCapDraft] = React.useState<string | null>(null);

  const load = React.useCallback(async () => setSummary(await csApi.summary(client.id)), [client.id]);
  React.useEffect(() => {
    load().catch((e: unknown) => setError(errorMessage(e, "Failed to load summary")));
  }, [load]);

  const run = async (work: () => Promise<unknown>, fallback: string) => {
    try {
      setBusy(true);
      setError(null);
      await work();
      await load();
    } catch (e: unknown) {
      setError(errorMessage(e, fallback));
    } finally {
      setBusy(false);
    }
  };

  const saveCap = () => {
    const dollars = capDraft?.trim() === "" ? null : Number(capDraft);
    if (dollars !== null && !(Number.isFinite(dollars) && dollars >= 0)) {
      return setError("Enter the cap as a number, or leave it blank for the default.");
    }
    run(
      () => csApi.saveClient(client.id, { adSpendCapCents: dollars === null ? null : Math.round(dollars * 100) }),
      "Failed to save the cap"
    ).then(() => setCapDraft(null));
  };

  if (!summary) return error ? <Alert severity="error">{error}</Alert> : <CircularProgress size={24} />;
  const health = HEALTH[summary.health];
  const used = summary.cap > 0 ? Math.min(100, (summary.spendMonth / summary.cap) * 100) : 0;

  const glance = (
    <Card>
      <CardContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1.5} sx={{ mb: 2 }}>
          <Stack direction="row" alignItems="center" gap={1.5}>
            <Typography variant="h6" fontWeight={700}>At a glance</Typography>
            <StatusPill label={health.label} tone={health.tone} />
          </Stack>
          <Button variant="outlined" disabled={busy} onClick={() => run(() => csApi.sync(client.id), "Refresh failed")}>
            {busy ? "Working…" : "Refresh now"}
          </Button>
        </Stack>

        {summary.attention.length === 0 ? (
          <Typography color="text.secondary">Nothing needs attention.</Typography>
        ) : (
          <Stack spacing={1}>
            {summary.attention.map((a, i) => <Alert key={i} severity={a.level === "red" ? "error" : "warning"}>{a.message}</Alert>)}
          </Stack>
        )}

        <Box sx={{ mt: 2.5 }}>
          <Stack direction="row" justifyContent="space-between" alignItems="baseline" flexWrap="wrap" gap={1}>
            <Typography variant="body2" fontWeight={700}>Ad spend this month: {moneyLabel(summary.spendMonth, summary.currency)}</Typography>
            <Typography variant="caption" color="text.secondary">
              Claude spending cap {moneyLabel(summary.cap, summary.currency)}{summary.capIsDefault ? " (default)" : ""}
            </Typography>
          </Stack>
          <Box sx={{ height: 8, borderRadius: 4, bgcolor: "action.hover", mt: 1, overflow: "hidden" }}>
            <Box sx={{ width: `${used}%`, height: "100%", bgcolor: used >= 100 ? "error.main" : "primary.main" }} />
          </Box>
          {canManage && capDraft === null && (
            <Button size="small" sx={{ mt: 1 }} onClick={() => setCapDraft(summary.capIsDefault ? "" : String(summary.cap))}>
              Change this client's cap
            </Button>
          )}
          {canManage && capDraft !== null && (
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 1.5 }}>
              <TextField
                size="small"
                type="number"
                label={`Cap in ${summary.currency} (blank = default)`}
                value={capDraft}
                onChange={(e) => setCapDraft(e.target.value)}
                sx={{ width: 240 }}
              />
              <Button size="small" variant="contained" onClick={saveCap} disabled={busy}>Save</Button>
              <Button size="small" onClick={() => setCapDraft(null)}>Cancel</Button>
            </Stack>
          )}
        </Box>

      </CardContent>
    </Card>
  );

  return (
    <Stack spacing={2.5}>
      {glance}
      {summary.highlights.length > 0 && (
        <TileGrid>
          {summary.highlights.map((h, i) => <StatTile key={i} kpi={h} caption={csServiceLabel(h.service)} />)}
        </TileGrid>
      )}
      {summary.trends.length > 0 && (
        <ChartGrid>
          {summary.trends.map((t, i) => <ChartCard key={i} chart={t} caption={csServiceLabel(t.service)} />)}
        </ChartGrid>
      )}
    </Stack>
  );
}

function dayLabel(iso: string | null): string {
  return iso ? new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "";
}

/** Whole days from today until `iso` (negative once it has passed). */
function daysUntil(iso: string): number {
  return Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000);
}

function Overview({ client, canManage, reload }: SectionProps) {
  const navigate = useNavigate();
  const [notes, setNotes] = React.useState(client.notes ?? "");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const dirty = notes !== (client.notes ?? "");

  const saveNotes = async () => {
    try {
      setSaving(true);
      setError(null);
      await serviceClientsApi.update(client.id, { notes });
      await reload();
    } catch (e: unknown) {
      setError(errorMessage(e, "Failed to save notes"));
    } finally {
      setSaving(false);
    }
  };

  const dated = (client.infoItems || [])
    .filter((i) => i.expiresOn)
    .sort((a, b) => (a.expiresOn! < b.expiresOn! ? -1 : 1));

  return (
    <Stack spacing={3}>
      <AtAGlance client={client} canManage={canManage} />
      <Card>
        <CardContent>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
            <Typography variant="h6" fontWeight={700}>Accounts</Typography>
            <Button size="small" onClick={() => navigate(csPath(client.id, "connections"))}>Manage connections</Button>
          </Stack>
          <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 1.5 }}>
            {CS_SERVICES.map((s) => {
              const linked = client.connections.filter((c) => c.service === s.key);
              return (
                <Box key={s.key} sx={{ border: 1, borderColor: "divider", borderRadius: 2, p: 1.5 }}>
                  <Typography variant="body2" fontWeight={700}>{s.label}</Typography>
                  <Box sx={{ mt: 0.75 }}>
                    {linked.length === 0 ? (
                      <StatusPill label="Not linked" tone="neutral" />
                    ) : (
                      linked.map((c) => (
                        <Typography key={c.id} variant="caption" color="text.secondary" display="block" noWrap>
                          {c.label ? `${c.label} · ` : ""}{c.externalId}
                        </Typography>
                      ))
                    )}
                  </Box>
                </Box>
              );
            })}
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
            <Typography variant="h6" fontWeight={700}>Dates to watch</Typography>
            <Button size="small" onClick={() => navigate(csPath(client.id, "key-info"))}>Open key info</Button>
          </Stack>
          {dated.length === 0 ? (
            <Typography color="text.secondary">
              No renewal dates saved. Add a domain or hosting renewal under Key info and it shows up here.
            </Typography>
          ) : (
            dated.map((i) => {
              const days = daysUntil(i.expiresOn!);
              return (
                <Stack key={i.id} direction="row" justifyContent="space-between" alignItems="center" sx={{ py: 1, borderTop: 1, borderColor: "divider" }}>
                  <Box>
                    <Typography variant="body2" fontWeight={600}>{i.label}</Typography>
                    <Typography variant="caption" color="text.secondary">{dayLabel(i.expiresOn)}</Typography>
                  </Box>
                  <StatusPill
                    label={days < 0 ? "Passed" : days === 0 ? "Today" : `In ${days} day${days === 1 ? "" : "s"}`}
                    tone={days < 0 ? "red" : days <= 30 ? "amber" : "neutral"}
                  />
                </Stack>
              );
            })
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <Typography variant="h6" fontWeight={700} sx={{ mb: 1.5 }}>Notes</Typography>
          {error && <Alert severity="error" sx={{ mb: 1.5 }}>{error}</Alert>}
          <TextField
            multiline
            minRows={4}
            fullWidth
            placeholder="Anything worth remembering about this client."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            disabled={!canManage}
          />
          {canManage && (
            <Button variant="contained" sx={{ mt: 1.5 }} onClick={saveNotes} disabled={!dirty || saving}>
              Save notes
            </Button>
          )}
        </CardContent>
      </Card>
    </Stack>
  );
}

function Connections({ client, canManage, reload }: SectionProps) {
  const [service, setService] = React.useState(CS_SERVICES[0].key);
  const [externalId, setExternalId] = React.useState("");
  const [label, setLabel] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const hint = CS_SERVICES.find((s) => s.key === service)?.hint;
  // Accounts already found under the manager account, so Google Ads can be picked instead of typed.
  const [adsAccounts, setAdsAccounts] = React.useState<GoogleAdsAccountRow[]>([]);
  React.useEffect(() => {
    googleAdsApi.accounts().then((r) => setAdsAccounts(Array.isArray(r) ? r.filter((a) => !a.isManager) : [])).catch(() => {});
  }, []);

  const run = async (action: () => Promise<unknown>, fallback: string) => {
    try {
      setBusy(true);
      setError(null);
      await action();
      await reload();
      return true;
    } catch (e: unknown) {
      setError(errorMessage(e, fallback));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const add = async () => {
    if (!externalId.trim()) {
      setError("Enter the account ID.");
      return;
    }
    const ok = await run(() => serviceClientsApi.addConnection(client.id, { service, externalId, label }), "Failed to link account");
    if (ok) {
      setExternalId("");
      setLabel("");
    }
  };

  const remove = (connectionId: string, name: string) => {
    if (!window.confirm(`Unlink ${name} from ${client.name}?`)) return;
    run(() => serviceClientsApi.removeConnection(client.id, connectionId), "Failed to unlink account");
  };

  return (
    <Stack spacing={3}>
      <Alert severity="info">
        Add the client to your Google Ads manager account, Meta Business Manager, Search Console and Analytics first.
        Then record their account IDs here so the dashboard knows which accounts are theirs. Numbers arrive at the next
        nightly refresh, or straight away with “Refresh now” on the Overview.
      </Alert>
      {error && <Alert severity="error">{error}</Alert>}

      {canManage && (
        <Card>
          <CardContent>
            <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>Link an account</Typography>
            <Stack direction={{ xs: "column", md: "row" }} spacing={2} alignItems={{ md: "flex-start" }}>
              <TextField select label="Service" value={service} onChange={(e) => setService(e.target.value)} sx={{ minWidth: 220 }}>
                {CS_SERVICES.map((s) => <MenuItem key={s.key} value={s.key}>{s.label}</MenuItem>)}
              </TextField>
              {service === "GOOGLE_ADS" && adsAccounts.length > 0 && (
                <TextField
                  select
                  label="From your manager account"
                  value=""
                  onChange={(e) => {
                    const picked = adsAccounts.find((a) => a.customerId === e.target.value);
                    if (picked) {
                      setExternalId(picked.customerId);
                      setLabel(picked.name);
                    }
                  }}
                  sx={{ minWidth: 220 }}
                >
                  {adsAccounts.map((a) => <MenuItem key={a.id} value={a.customerId}>{a.name}</MenuItem>)}
                </TextField>
              )}
              <TextField label="Account ID" value={externalId} onChange={(e) => setExternalId(e.target.value)} helperText={hint} sx={{ flex: 1 }} />
              <TextField label="Label (optional)" value={label} onChange={(e) => setLabel(e.target.value)} sx={{ minWidth: 180 }} />
              <Button variant="contained" onClick={add} disabled={busy} sx={{ mt: { md: 1 } }}>Link</Button>
            </Stack>
          </CardContent>
        </Card>
      )}

      <TableContainer component={Card}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Service</TableCell>
              <TableCell>Account ID</TableCell>
              <TableCell>Label</TableCell>
              <TableCell>Status</TableCell>
              <TableCell />
            </TableRow>
          </TableHead>
          <TableBody>
            {client.connections.length === 0 && (
              <TableRow>
                <TableCell colSpan={5}>
                  <Typography color="text.secondary">No accounts linked yet.</Typography>
                </TableCell>
              </TableRow>
            )}
            {client.connections.map((c) => (
              <TableRow key={c.id}>
                <TableCell><Typography fontWeight={600}>{csServiceLabel(c.service)}</Typography></TableCell>
                <TableCell>{c.externalId}</TableCell>
                <TableCell>{c.label || "—"}</TableCell>
                <TableCell>
                  {c.status === "ERROR" ? (
                    <StatusPill label="Needs attention" tone="red" />
                  ) : c.status === "CONNECTED" ? (
                    <StatusPill label="Connected" tone="green" />
                  ) : (
                    <StatusPill label="Waiting for first refresh" tone="blue" />
                  )}
                  {c.status === "ERROR" && c.lastError && (
                    <Typography variant="caption" color="error" display="block" sx={{ mt: 0.5, maxWidth: 320 }}>{c.lastError}</Typography>
                  )}
                </TableCell>
                <TableCell align="right">
                  {canManage && (
                    <IconButton aria-label={`Unlink ${csServiceLabel(c.service)}`} onClick={() => remove(c.id, csServiceLabel(c.service))} disabled={busy}>
                      <DeleteOutline />
                    </IconButton>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Stack>
  );
}

const EMPTY_INFO = { label: "", value: "", expiresOn: "" };
const INFO_SUGGESTIONS = ["Main contact", "Domain registrar", "Domain renewal", "Hosting", "Website platform"];

function KeyInfo({ client, canManage, reload }: SectionProps) {
  const [form, setForm] = React.useState(EMPTY_INFO);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const items = client.infoItems || [];

  const save = async () => {
    if (!form.label.trim()) {
      setError("Enter what this is, e.g. Domain registrar.");
      return;
    }
    const data = { label: form.label, value: form.value, expiresOn: form.expiresOn || null };
    try {
      setBusy(true);
      setError(null);
      if (editingId) await serviceClientsApi.updateInfoItem(client.id, editingId, data);
      else await serviceClientsApi.addInfoItem(client.id, data);
      await reload();
      setForm(EMPTY_INFO);
      setEditingId(null);
    } catch (e: unknown) {
      setError(errorMessage(e, "Failed to save key info"));
    } finally {
      setBusy(false);
    }
  };

  const edit = (i: ServiceClientInfoItem) => {
    setEditingId(i.id);
    setForm({ label: i.label, value: i.value, expiresOn: i.expiresOn ? i.expiresOn.slice(0, 10) : "" });
  };

  const remove = async (i: ServiceClientInfoItem) => {
    if (!window.confirm(`Remove "${i.label}"?`)) return;
    try {
      setBusy(true);
      setError(null);
      await serviceClientsApi.removeInfoItem(client.id, i.id);
      await reload();
    } catch (e: unknown) {
      setError(errorMessage(e, "Failed to remove key info"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Stack spacing={3}>
      <Alert severity="warning">
        Do not put passwords here. Key info is for contacts, providers and dates; logins belong in the Vault.
      </Alert>
      {error && <Alert severity="error">{error}</Alert>}

      {canManage && (
        <Card>
          <CardContent>
            <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>{editingId ? "Edit key info" : "Add key info"}</Typography>
            <Stack direction={{ xs: "column", md: "row" }} spacing={2} alignItems={{ md: "flex-start" }}>
              <TextField
                label="What it is"
                value={form.label}
                onChange={(e) => setForm({ ...form, label: e.target.value })}
                helperText={`e.g. ${INFO_SUGGESTIONS.join(", ")}`}
                sx={{ flex: 1 }}
              />
              <TextField label="Details" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} sx={{ flex: 1 }} />
              <TextField
                label="Renewal date (optional)"
                type="date"
                value={form.expiresOn}
                onChange={(e) => setForm({ ...form, expiresOn: e.target.value })}
                InputLabelProps={{ shrink: true }}
                sx={{ minWidth: 200 }}
              />
              <Stack direction="row" spacing={1} sx={{ mt: { md: 1 } }}>
                <Button variant="contained" onClick={save} disabled={busy}>{editingId ? "Save" : "Add"}</Button>
                {editingId && <Button onClick={() => { setEditingId(null); setForm(EMPTY_INFO); }} disabled={busy}>Cancel</Button>}
              </Stack>
            </Stack>
          </CardContent>
        </Card>
      )}

      <TableContainer component={Card}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>What it is</TableCell>
              <TableCell>Details</TableCell>
              <TableCell>Renewal date</TableCell>
              <TableCell />
            </TableRow>
          </TableHead>
          <TableBody>
            {items.length === 0 && (
              <TableRow>
                <TableCell colSpan={4}><Typography color="text.secondary">Nothing saved yet.</Typography></TableCell>
              </TableRow>
            )}
            {items.map((i) => (
              <TableRow key={i.id}>
                <TableCell><Typography fontWeight={600}>{i.label}</Typography></TableCell>
                <TableCell sx={{ whiteSpace: "pre-wrap" }}>{i.value || "—"}</TableCell>
                <TableCell>{dayLabel(i.expiresOn) || "—"}</TableCell>
                <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                  {canManage && (
                    <>
                      <Button size="small" onClick={() => edit(i)} disabled={busy}>Edit</Button>
                      <IconButton aria-label={`Remove ${i.label}`} onClick={() => remove(i)} disabled={busy}>
                        <DeleteOutline />
                      </IconButton>
                    </>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Stack>
  );
}

/** Client services › one client. The URL's section picks which panel shows. */
export default function ClientWorkspace() {
  const { serviceClientId, section = "" } = useParams<{ serviceClientId: string; section?: string }>();
  const { hasPermission } = useAuth();
  const canManage = hasPermission("client_services.manage");
  const [client, setClient] = React.useState<ServiceClientRow | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const reload = React.useCallback(async () => {
    if (!serviceClientId) return;
    setClient(await serviceClientsApi.get(serviceClientId));
  }, [serviceClientId]);

  React.useEffect(() => {
    setClient(null);
    setError(null);
    reload().catch((e: unknown) => setError(errorMessage(e, "Failed to load client")));
  }, [reload]);

  if (error) return <Alert severity="error">{error}</Alert>;
  if (!client) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  const meta = CS_SECTIONS.find((s) => s.key === section);
  const props: SectionProps = { client, canManage, reload };

  return (
    <Box>
      <Box sx={{ mb: 3, display: "flex", alignItems: "center", gap: 2.25, minWidth: 0 }}>
        <Box
          aria-hidden
          sx={{
            width: { xs: 56, md: 68 },
            height: { xs: 56, md: 68 },
            flexShrink: 0,
            borderRadius: "20px",
            background: "linear-gradient(160deg, #ff7a47, #c2280e)",
            boxShadow: "0 12px 40px rgba(255,77,28,0.5), inset 0 1px 0 rgba(255,255,255,0.35)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: { xs: 24, md: 30 },
            fontWeight: 700,
            color: "#1a0802",
          }}
        >
          {(client.name.trim()[0] || "?").toUpperCase()}
        </Box>
        <Box sx={{ minWidth: 0 }}>
          <Typography component="h1" sx={{ fontSize: { xs: "1.8rem", md: "2.4rem" }, fontWeight: 500, letterSpacing: "-0.02em", color: "#fff", lineHeight: 1.15 }} noWrap>
            {client.name}
          </Typography>
          <Typography sx={{ mt: 0.5, color: "#e6d7cc", fontSize: "0.95rem" }} noWrap>
            {meta ? meta.label : "Not found"}
            {client.website ? ` · ${client.website}` : ""}
            {client.linkedClient ? ` · linked to ${client.linkedClient.clientNumber ?? client.linkedClient.displayName}` : ""}
          </Typography>
        </Box>
      </Box>

      {!meta && <Alert severity="warning">This section does not exist.</Alert>}
      {meta?.key === "" && <Overview {...props} />}
      {meta?.key === "connections" && <Connections {...props} />}
      {meta?.key === "key-info" && <KeyInfo {...props} />}
      {meta && CS_DATA_SECTIONS.includes(meta.key) && <CsDataSection {...props} section={meta.key} about={meta.about} />}
      {meta?.key === "money" && <Money {...props} />}
      {meta?.key === "files" && <Files {...props} />}
      {meta?.key === "brand-kit" && <BrandKit {...props} />}
      {meta?.key === "vault" && <Vault {...props} />}
      {meta?.key === "reports" && <Reports {...props} />}
      {meta?.key === "activity" && <Activity {...props} />}
    </Box>
  );
}
