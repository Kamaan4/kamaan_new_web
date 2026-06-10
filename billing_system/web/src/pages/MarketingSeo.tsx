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
import {
  Add,
  Delete,
  TrendingUp,
  Link as LinkIcon,
  CheckCircle,
  Refresh,
} from "@mui/icons-material";
import {
  seoApi,
  type SeoKeywordRow,
  type SeoSummary,
  type SeoConnection,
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

export default function MarketingSeo() {
  const [summary, setSummary] = React.useState<SeoSummary | null>(null);
  const [keywords, setKeywords] = React.useState<SeoKeywordRow[]>([]);
  const [connection, setConnection] = React.useState<SeoConnection | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [newKeyword, setNewKeyword] = React.useState("");
  const [adding, setAdding] = React.useState(false);

  const [propertyInput, setPropertyInput] = React.useState("");
  const [connecting, setConnecting] = React.useState(false);
  const [syncing, setSyncing] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, k, c] = await Promise.all([
        seoApi.summary(),
        seoApi.listKeywords(),
        seoApi.connection(),
      ]);
      setSummary(s);
      setKeywords(k);
      setConnection(c);
      if (c.propertyUrl) setPropertyInput(c.propertyUrl);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load SEO data");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  const connect = async () => {
    const url = propertyInput.trim();
    if (!url) return;
    setConnecting(true);
    setError(null);
    try {
      const c = await seoApi.saveConnection(url);
      setConnection(c);
      if (c.connected) {
        const [s, k] = await Promise.all([seoApi.summary(), seoApi.listKeywords()]);
        setSummary(s);
        setKeywords(k);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to connect");
    } finally {
      setConnecting(false);
    }
  };

  const refresh = async () => {
    setSyncing(true);
    setError(null);
    try {
      const c = await seoApi.sync();
      setConnection(c);
      const [s, k] = await Promise.all([seoApi.summary(), seoApi.listKeywords()]);
      setSummary(s);
      setKeywords(k);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to refresh");
    } finally {
      setSyncing(false);
    }
  };

  const disconnect = async () => {
    setError(null);
    try {
      await seoApi.disconnect();
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to disconnect");
    }
  };

  const addKeyword = async () => {
    const kw = newKeyword.trim();
    if (!kw) return;
    setAdding(true);
    setError(null);
    try {
      const created = await seoApi.addKeyword(kw);
      setKeywords((prev) => [...prev, created].sort((a, b) => a.keyword.localeCompare(b.keyword)));
      setNewKeyword("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to add keyword");
    } finally {
      setAdding(false);
    }
  };

  const removeKeyword = async (id: string) => {
    const prev = keywords;
    setKeywords((k) => k.filter((x) => x.id !== id));
    try {
      await seoApi.deleteKeyword(id);
    } catch {
      setKeywords(prev); // revert on failure
    }
  };

  const fmt = (n: number | null, suffix = "") => (n === null || n === undefined ? "—" : `${n}${suffix}`);
  const fmtPct = (n: number | null) => (n === null || n === undefined ? "—" : `${Math.round(n * 100)}%`);

  const connected = connection?.connected ?? false;

  return (
    <Box>
      <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 0.5 }}>
        <TrendingUp color="primary" />
        <Typography variant="h4" fontWeight={700}>
          SEO
        </Typography>
        {connected && (
          <Chip
            size="small"
            color="success"
            icon={<CheckCircle />}
            label="Connected"
            sx={{ ml: 1 }}
          />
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
        Your organic search performance — rankings, clicks, and the keywords you're tracking. Leads
        that arrive from search are worked in your CRM pipeline as usual.
        {connected && connection?.lastSyncedAt && (
          <> Last updated {timeAgo(connection.lastSyncedAt)}.</>
        )}
      </Typography>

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
          {/* Connection panel — shown until live data is flowing */}
          {!connected && (
            <Card sx={{ mb: 3 }}>
              <CardContent>
                <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                  <LinkIcon color="primary" />
                  <Typography variant="subtitle1" fontWeight={700}>
                    Connect Google Search Console
                  </Typography>
                </Stack>

                {connection && !connection.configured ? (
                  <Alert severity="warning" sx={{ mb: 1 }}>
                    Search Console isn't set up on the server yet. The one-time service-account key
                    needs to be added before you can connect. (This is a setup step for your
                    administrator.)
                  </Alert>
                ) : (
                  <>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                      Two quick steps:
                      <br />
                      <strong>1.</strong> In Search Console → <em>Settings → Users and
                      permissions</em>, add this email as a user:
                    </Typography>

                    {connection?.serviceAccountEmail && (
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
                        {connection.serviceAccountEmail}
                      </Box>
                    )}

                    <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                      <strong>2.</strong> Paste your property below — either a domain
                      (<code>sc-domain:yoursite.com</code>) or the full site URL
                      (<code>https://yoursite.com/</code>). Find it at the top-left of Search Console.
                    </Typography>

                    <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                      <TextField
                        size="small"
                        fullWidth
                        placeholder="https://kamaansolutions.com/  or  sc-domain:kamaansolutions.com"
                        value={propertyInput}
                        onChange={(e) => setPropertyInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") void connect();
                        }}
                      />
                      <Button
                        variant="contained"
                        onClick={() => void connect()}
                        disabled={connecting || !propertyInput.trim()}
                        startIcon={connecting ? <CircularProgress size={16} /> : <LinkIcon />}
                        sx={{ whiteSpace: "nowrap" }}
                      >
                        Connect
                      </Button>
                    </Stack>

                    {connection?.status === "ERROR" && connection.lastError && (
                      <Alert severity="error" sx={{ mt: 2 }}>
                        {connection.lastError}
                      </Alert>
                    )}

                    <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1.5 }}>
                      Need the setup steps?{" "}
                      <Link
                        href="https://search.google.com/search-console"
                        target="_blank"
                        rel="noopener"
                      >
                        Open Search Console
                      </Link>
                    </Typography>
                  </>
                )}
              </CardContent>
            </Card>
          )}

          {/* KPI row */}
          <Stack direction="row" spacing={2} sx={{ mb: 3, flexWrap: "wrap", gap: 2 }}>
            <Kpi label="Clicks" value={fmt(summary?.metrics.clicks ?? null)} />
            <Kpi label="Impressions" value={fmt(summary?.metrics.impressions ?? null)} />
            <Kpi label="Click-through rate" value={fmtPct(summary?.metrics.ctr ?? null)} />
            <Kpi label="Avg. position" value={fmt(summary?.metrics.avgPosition ?? null)} />
          </Stack>

          {/* Keyword watchlist */}
          <Card sx={{ mb: 3 }}>
            <CardContent>
              <Typography variant="subtitle1" fontWeight={700} gutterBottom>
                Keyword watchlist
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                The search terms you want to rank for.{" "}
                {connected
                  ? "Live positions are shown next to each term (from the last 28 days)."
                  : "Live positions fill in once Google Search Console is connected."}
              </Typography>

              <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
                <TextField
                  size="small"
                  fullWidth
                  placeholder="e.g. branding agency london"
                  value={newKeyword}
                  onChange={(e) => setNewKeyword(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void addKeyword();
                  }}
                />
                <Button
                  variant="contained"
                  startIcon={<Add />}
                  onClick={() => void addKeyword()}
                  disabled={adding || !newKeyword.trim()}
                >
                  Add
                </Button>
              </Stack>

              {keywords.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  No keywords yet. Add the terms you want to be found for.
                </Typography>
              ) : (
                <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", gap: 1 }}>
                  {keywords.map((k) => (
                    <Chip
                      key={k.id}
                      label={
                        connected && k.position != null
                          ? `${k.keyword} · #${k.position}`
                          : k.keyword
                      }
                      color={connected && k.position != null ? "primary" : "default"}
                      onDelete={() => void removeKeyword(k.id)}
                      deleteIcon={
                        <Tooltip title="Stop tracking">
                          <Delete fontSize="small" />
                        </Tooltip>
                      }
                      variant="outlined"
                    />
                  ))}
                </Stack>
              )}
            </CardContent>
          </Card>

          {/* Top queries / pages */}
          <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
            <Card sx={{ flex: 1 }}>
              <CardContent>
                <Typography variant="subtitle1" fontWeight={700} gutterBottom>
                  Top search terms
                </Typography>
                <Divider sx={{ mb: 1 }} />
                {summary && summary.topQueries.length > 0 ? (
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Query</TableCell>
                        <TableCell align="right">Clicks</TableCell>
                        <TableCell align="right">Impr.</TableCell>
                        <TableCell align="right">Pos.</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {summary.topQueries.map((q) => (
                        <TableRow key={q.query}>
                          <TableCell>{q.query}</TableCell>
                          <TableCell align="right">{q.clicks}</TableCell>
                          <TableCell align="right">{q.impressions}</TableCell>
                          <TableCell align="right">{q.position}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    {connected
                      ? "No search-term data yet for the last 28 days."
                      : "Connect Search Console to see your top search terms."}
                  </Typography>
                )}
              </CardContent>
            </Card>

            <Card sx={{ flex: 1 }}>
              <CardContent>
                <Typography variant="subtitle1" fontWeight={700} gutterBottom>
                  Top pages
                </Typography>
                <Divider sx={{ mb: 1 }} />
                {summary && summary.topPages.length > 0 ? (
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Page</TableCell>
                        <TableCell align="right">Clicks</TableCell>
                        <TableCell align="right">Impr.</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {summary.topPages.map((p) => (
                        <TableRow key={p.page}>
                          <TableCell>{p.page}</TableCell>
                          <TableCell align="right">{p.clicks}</TableCell>
                          <TableCell align="right">{p.impressions}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    {connected
                      ? "No page data yet for the last 28 days."
                      : "Connect Search Console to see your top pages."}
                  </Typography>
                )}
              </CardContent>
            </Card>
          </Stack>

          {connected && (
            <Box sx={{ mt: 3 }}>
              <Button size="small" color="inherit" onClick={() => void disconnect()}>
                Disconnect Search Console
              </Button>
            </Box>
          )}
        </>
      )}
    </Box>
  );
}
