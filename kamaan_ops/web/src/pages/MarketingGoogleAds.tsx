import React from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  Link,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import { Cancel, CheckCircle, Insights, Link as LinkIcon, Refresh } from "@mui/icons-material";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  clientsApi,
  getAbsoluteApiBase,
  googleAdsApi,
  type GoogleAdsAccountRow,
  type GoogleAdsConnection,
} from "../utils/api";

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <Card sx={{ flex: 1, minWidth: 160 }}>
      <CardContent>
        <Typography variant="overline" color="text.secondary">
          {label}
        </Typography>
        <Typography variant="h4" fontWeight={700} sx={{ mt: 0.5 }}>
          {value}
        </Typography>
      </CardContent>
    </Card>
  );
}

function timeAgo(iso: string | null): string {
  if (!iso) return "never";
  const then = new Date(iso).getTime();
  const mins = Math.round((Date.now() - then) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} hr${hrs === 1 ? "" : "s"} ago`;
  const days = Math.round(hrs / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

function money(amount: number, currency: string | null): string {
  if (!currency) return amount.toFixed(2);
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
}

/** What Google sent the browser back with after the sign-in round trip. */
const SIGN_IN_RESULT: Record<string, { severity: "success" | "error"; text: string }> = {
  connected: { severity: "success", text: "Google Ads is connected." },
  denied: { severity: "error", text: "Google sign-in was cancelled, so nothing was connected." },
  sync_failed: {
    severity: "error",
    text: "Google sign-in worked, but your accounts couldn't be loaded. The reason is shown below.",
  },
  failed: {
    severity: "error",
    text: "Google sign-in didn't complete. Check the client ID, client secret and redirect address, then try again.",
  },
};

export default function MarketingGoogleAds() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission("marketing.manage");
  const [searchParams, setSearchParams] = useSearchParams();

  const [connection, setConnection] = React.useState<GoogleAdsConnection | null>(null);
  const [accounts, setAccounts] = React.useState<GoogleAdsAccountRow[]>([]);
  const [clients, setClients] = React.useState<Array<{ id: string; displayName: string }>>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<{ severity: "success" | "error"; text: string } | null>(null);

  const [form, setForm] = React.useState({
    managerCustomerId: "",
    developerToken: "",
    oauthClientId: "",
    oauthClientSecret: "",
  });
  const [editing, setEditing] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [signingIn, setSigningIn] = React.useState(false);
  const [syncing, setSyncing] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [c, a] = await Promise.all([googleAdsApi.connection(), googleAdsApi.accounts()]);
      setConnection(c);
      setAccounts(a);
      setForm((f) => ({
        ...f,
        managerCustomerId: c.managerCustomerId ?? "",
        oauthClientId: c.oauthClientId ?? "",
      }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load Google Ads");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
    // Client names for the "linked client" picker; the page still works without them.
    clientsApi
      .list()
      .then((rows) => setClients(rows.map((r) => ({ id: r.id, displayName: r.displayName }))))
      .catch(() => undefined);
  }, [load]);

  // Show the outcome of the Google sign-in once, then tidy the address bar.
  React.useEffect(() => {
    const result = searchParams.get("gads");
    if (!result) return;
    setNotice(SIGN_IN_RESULT[result] ?? null);
    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams]);

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const c = await googleAdsApi.saveConnection({
        managerCustomerId: form.managerCustomerId,
        oauthClientId: form.oauthClientId,
        developerToken: form.developerToken || undefined,
        oauthClientSecret: form.oauthClientSecret || undefined,
      });
      setConnection(c);
      setForm((f) => ({ ...f, developerToken: "", oauthClientSecret: "" }));
      setEditing(false);
      if (c.connected) setAccounts(await googleAdsApi.accounts());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const signIn = async () => {
    setSigningIn(true);
    setError(null);
    try {
      const { url } = await googleAdsApi.startSignIn();
      window.location.assign(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to start Google sign-in");
      setSigningIn(false);
    }
  };

  const refresh = async () => {
    setSyncing(true);
    setError(null);
    try {
      setConnection(await googleAdsApi.sync());
      setAccounts(await googleAdsApi.accounts());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to refresh");
    } finally {
      setSyncing(false);
    }
  };

  const disconnect = async () => {
    if (!window.confirm("Disconnect Google Ads? The saved details and account list will be removed from Ops.")) {
      return;
    }
    setError(null);
    try {
      await googleAdsApi.disconnect();
      setForm({ managerCustomerId: "", developerToken: "", oauthClientId: "", oauthClientSecret: "" });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to disconnect");
    }
  };

  const linkClient = async (accountId: string, clientId: string) => {
    setError(null);
    try {
      setAccounts(await googleAdsApi.linkClient(accountId, clientId || null));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to link client");
    }
  };

  const connected = connection?.connected ?? false;
  const disconnected = connection?.status === "ERROR";
  const saved = connection?.saved ?? false;
  const redirectAddress = `${getAbsoluteApiBase()}/google-ads/oauth/callback`;

  // Manager sub-accounts hold no campaigns of their own, so they aren't listed.
  const adAccounts = accounts.filter((a) => !a.isManager);
  const withNumbers = adAccounts.filter((a) => a.metrics);
  const currencies = Array.from(new Set(withNumbers.map((a) => a.currencyCode)));
  const total = (pick: (m: NonNullable<GoogleAdsAccountRow["metrics"]>) => number) =>
    withNumbers.reduce((sum, a) => sum + pick(a.metrics!), 0);
  const totalSpend = total((m) => m.cost);
  const totalLeads = total((m) => m.conversions);
  // Money only adds up when every account bills in the same currency.
  const oneCurrency = currencies.length === 1 ? currencies[0] : null;
  const dash = "—";

  const showForm = canManage && (!saved || editing);
  const formComplete =
    form.managerCustomerId.trim() &&
    form.oauthClientId.trim() &&
    (saved || (form.developerToken.trim() && form.oauthClientSecret.trim()));

  return (
    <Box>
      <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 0.5 }}>
        <Insights color="primary" />
        <Typography variant="h4" fontWeight={700}>
          Google Ads
        </Typography>
        {connected ? (
          <Chip size="small" color="success" icon={<CheckCircle />} label="Connected" sx={{ ml: 1 }} />
        ) : disconnected ? (
          <Chip size="small" color="error" icon={<Cancel />} label="Disconnected" sx={{ ml: 1 }} />
        ) : (
          !loading && <Chip size="small" label="Not connected yet" sx={{ ml: 1 }} />
        )}
        <Box sx={{ flex: 1 }} />
        {connected && (
          <Button
            size="small"
            startIcon={syncing ? <CircularProgress size={16} /> : <Refresh />}
            onClick={() => void refresh()}
            disabled={syncing}
          >
            Refresh
          </Button>
        )}
      </Stack>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Every client ad account under your manager account — what each one spends and the leads it
        brings.
        {connected && connection?.lastSyncedAt && <> Last updated {timeAgo(connection.lastSyncedAt)}.</>}
      </Typography>

      {notice && (
        <Alert severity={notice.severity} sx={{ mb: 2 }} onClose={() => setNotice(null)}>
          {notice.text}
        </Alert>
      )}
      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {loading ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
          <CircularProgress />
        </Box>
      ) : (
        <>
          {/* Connection panel — shown until live data is flowing, or while editing */}
          {(!connected || editing) && (
            <Card sx={{ mb: 3 }}>
              <CardContent>
                <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                  <LinkIcon color="primary" />
                  <Typography variant="subtitle1" fontWeight={700}>
                    Connect your Google Ads manager account
                  </Typography>
                </Stack>

                {!canManage ? (
                  <Alert severity="info">
                    Google Ads isn't connected yet. Someone with permission to manage marketing needs
                    to set it up.
                  </Alert>
                ) : (
                  <>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                      <strong>1.</strong> Add your details. The developer token and client secret are
                      stored encrypted and are never shown again after saving.
                    </Typography>

                    {showForm ? (
                      <Stack spacing={1.5} sx={{ mb: 2 }}>
                        <TextField
                          size="small"
                          fullWidth
                          label="Manager account ID"
                          placeholder="123-456-7890"
                          value={form.managerCustomerId}
                          onChange={(e) => setForm({ ...form, managerCustomerId: e.target.value })}
                        />
                        <TextField
                          size="small"
                          fullWidth
                          type="password"
                          autoComplete="off"
                          label="Developer token"
                          placeholder={saved ? "Saved — leave blank to keep" : "From Google Ads → Admin → API Center"}
                          value={form.developerToken}
                          onChange={(e) => setForm({ ...form, developerToken: e.target.value })}
                        />
                        <TextField
                          size="small"
                          fullWidth
                          label="Client ID"
                          placeholder="From Google Cloud → Credentials"
                          value={form.oauthClientId}
                          onChange={(e) => setForm({ ...form, oauthClientId: e.target.value })}
                        />
                        <TextField
                          size="small"
                          fullWidth
                          type="password"
                          autoComplete="off"
                          label="Client secret"
                          placeholder={saved ? "Saved — leave blank to keep" : "From Google Cloud → Credentials"}
                          value={form.oauthClientSecret}
                          onChange={(e) => setForm({ ...form, oauthClientSecret: e.target.value })}
                        />
                        <Stack direction="row" spacing={1}>
                          <Button
                            variant="contained"
                            onClick={() => void save()}
                            disabled={saving || !formComplete}
                            startIcon={saving ? <CircularProgress size={16} /> : undefined}
                          >
                            Save details
                          </Button>
                          {saved && (
                            <Button color="inherit" onClick={() => setEditing(false)} disabled={saving}>
                              Cancel
                            </Button>
                          )}
                        </Stack>
                      </Stack>
                    ) : (
                      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 2 }}>
                        <CheckCircle color="success" fontSize="small" />
                        <Typography variant="body2">
                          Details saved for manager account {connection?.managerCustomerId}.
                        </Typography>
                        <Button size="small" onClick={() => setEditing(true)}>
                          Edit
                        </Button>
                      </Stack>
                    )}

                    <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                      <strong>2.</strong> In Google Cloud → <em>Credentials</em>, open your client and
                      add this under <em>Authorised redirect URIs</em>:
                    </Typography>
                    <Box
                      sx={{
                        mb: 2,
                        p: 1.25,
                        borderRadius: 1,
                        bgcolor: "action.hover",
                        fontFamily: "var(--brand-font-label, monospace)",
                        fontSize: 14,
                        wordBreak: "break-all",
                      }}
                    >
                      {redirectAddress}
                    </Box>

                    <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                      <strong>3.</strong> Sign in with the Google account that can open your manager
                      account.
                    </Typography>
                    <Button
                      variant="contained"
                      onClick={() => void signIn()}
                      disabled={!saved || editing || signingIn}
                      startIcon={signingIn ? <CircularProgress size={16} /> : <LinkIcon />}
                    >
                      Sign in with Google
                    </Button>

                    {connection?.status === "ERROR" && connection.lastError && (
                      <Alert
                        severity="error"
                        sx={{ mt: 2 }}
                        action={
                          /sign[- ]?in again/i.test(connection.lastError) && canManage ? (
                            <Button color="inherit" size="small" onClick={() => void signIn()} disabled={signingIn}>
                              Sign in again
                            </Button>
                          ) : (
                            <Button color="inherit" size="small" onClick={() => void refresh()} disabled={syncing}>
                              Try again
                            </Button>
                          )
                        }
                      >
                        {connection.lastError}
                      </Alert>
                    )}

                    <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1.5 }}>
                      Need the details?{" "}
                      <Link href="https://ads.google.com/aw/apicenter" target="_blank" rel="noopener">
                        Open API Center
                      </Link>
                      {" · "}
                      <Link
                        href="https://console.cloud.google.com/apis/credentials"
                        target="_blank"
                        rel="noopener"
                      >
                        Open Google Cloud credentials
                      </Link>
                    </Typography>
                  </>
                )}
              </CardContent>
            </Card>
          )}

          {/* KPI row */}
          <Stack direction="row" spacing={2} sx={{ mb: 3, flexWrap: "wrap", gap: 2 }}>
            <Kpi label="Client accounts" value={connected ? String(adAccounts.length) : dash} />
            <Kpi
              label="Spend (30 days)"
              value={withNumbers.length === 0 ? dash : oneCurrency ? money(totalSpend, oneCurrency) : "Mixed currencies"}
            />
            <Kpi label="Leads (30 days)" value={withNumbers.length === 0 ? dash : String(Math.round(totalLeads))} />
            <Kpi
              label="Cost per lead"
              value={oneCurrency && totalLeads > 0 ? money(totalSpend / totalLeads, oneCurrency) : dash}
            />
          </Stack>

          {/* Client accounts */}
          <Card>
            <CardContent>
              <Typography variant="subtitle1" fontWeight={700} gutterBottom>
                Client accounts
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                Last 30 days for each ad account. Link an account to a client so its ads sit alongside
                their projects and invoices.
              </Typography>
              <Divider sx={{ mb: 1 }} />
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Account</TableCell>
                    <TableCell>Linked client</TableCell>
                    <TableCell align="right">Spend</TableCell>
                    <TableCell align="right">Clicks</TableCell>
                    <TableCell align="right">Leads</TableCell>
                    <TableCell align="right">Cost / lead</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {adAccounts.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6}>
                        <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
                          {connected
                            ? "No client accounts found under this manager account."
                            : "Connect Google Ads to see your client accounts here."}
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ) : (
                    adAccounts.map((a) => {
                      const m = a.metrics;
                      return (
                        <TableRow key={a.id}>
                          <TableCell>
                            <Stack direction="row" spacing={1} alignItems="center">
                              <Typography variant="body2" fontWeight={600}>
                                {a.name}
                              </Typography>
                              {a.status && a.status !== "ENABLED" && (
                                <Chip size="small" label={a.status.toLowerCase()} />
                              )}
                              {a.isTestAccount && <Chip size="small" label="test" />}
                            </Stack>
                            <Typography variant="caption" color="text.secondary">
                              {a.customerId}
                            </Typography>
                          </TableCell>
                          <TableCell sx={{ minWidth: 200 }}>
                            <TextField
                              select
                              size="small"
                              fullWidth
                              disabled={!canManage}
                              value={a.clientId ?? ""}
                              onChange={(e) => void linkClient(a.id, e.target.value)}
                              slotProps={{ select: { displayEmpty: true } }}
                            >
                              <MenuItem value="">
                                <em>Not linked</em>
                              </MenuItem>
                              {/* Keep the current link selectable even if the client list didn't load. */}
                              {a.clientId && !clients.some((c) => c.id === a.clientId) && (
                                <MenuItem value={a.clientId}>{a.clientName}</MenuItem>
                              )}
                              {clients.map((c) => (
                                <MenuItem key={c.id} value={c.id}>
                                  {c.displayName}
                                </MenuItem>
                              ))}
                            </TextField>
                          </TableCell>
                          {m ? (
                            <>
                              <TableCell align="right">{money(m.cost, a.currencyCode)}</TableCell>
                              <TableCell align="right">{m.clicks.toLocaleString()}</TableCell>
                              <TableCell align="right">{m.conversions.toLocaleString()}</TableCell>
                              <TableCell align="right">
                                {m.conversions > 0 ? money(m.cost / m.conversions, a.currencyCode) : dash}
                              </TableCell>
                            </>
                          ) : (
                            <TableCell colSpan={4} align="right">
                              <Tooltip title={a.metricsError ?? ""}>
                                <Typography variant="body2" color="text.secondary">
                                  {a.metricsError ? "Couldn't load numbers" : dash}
                                </Typography>
                              </Tooltip>
                            </TableCell>
                          )}
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {connected && canManage && !editing && (
            <Stack direction="row" spacing={1} sx={{ mt: 3 }}>
              <Button size="small" color="inherit" onClick={() => setEditing(true)}>
                Edit connection
              </Button>
              <Button size="small" color="inherit" onClick={() => void disconnect()}>
                Disconnect Google Ads
              </Button>
            </Stack>
          )}
        </>
      )}
    </Box>
  );
}
