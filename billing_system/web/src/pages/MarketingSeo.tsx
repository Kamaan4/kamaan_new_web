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
  IconButton,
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
import { Add, Delete, TrendingUp, Link as LinkIcon } from "@mui/icons-material";
import { seoApi, type SeoKeywordRow, type SeoSummary } from "../utils/api";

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

export default function MarketingSeo() {
  const [summary, setSummary] = React.useState<SeoSummary | null>(null);
  const [keywords, setKeywords] = React.useState<SeoKeywordRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [newKeyword, setNewKeyword] = React.useState("");
  const [adding, setAdding] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, k] = await Promise.all([seoApi.summary(), seoApi.listKeywords()]);
      setSummary(s);
      setKeywords(k);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load SEO data");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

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

  return (
    <Box>
      <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 0.5 }}>
        <TrendingUp color="primary" />
        <Typography variant="h4" fontWeight={700}>
          SEO
        </Typography>
      </Stack>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Your organic search performance — rankings, clicks, and the keywords you're tracking. Leads
        that arrive from search are worked in your CRM pipeline as usual.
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
          {summary && !summary.connected && (
            <Alert
              severity="info"
              icon={<LinkIcon />}
              sx={{ mb: 3 }}
              action={
                <Button color="inherit" size="small" disabled>
                  Connect (coming soon)
                </Button>
              }
            >
              {summary.note}
            </Alert>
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
                The search terms you want to rank for. Live positions fill in once Google Search
                Console is connected.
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
                      label={k.keyword}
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
                    Connect Search Console to see your top search terms.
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
                    Connect Search Console to see your top pages.
                  </Typography>
                )}
              </CardContent>
            </Card>
          </Stack>
        </>
      )}
    </Box>
  );
}
