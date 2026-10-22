import React from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  MenuItem,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from "@mui/material";
import { Add, ContentCopy, Delete, Edit, Link as LinkIcon, Close, BarChart } from "@mui/icons-material";
import {
  referralApi,
  type ReferralLinkInput,
  type ReferralLinkRow,
  type ReferralLinkStats,
} from "../utils/api";

/** Links always point at the live site, wherever this app is opened from. */
const PUBLIC_BASE = "https://kamaansolutions.com/ref/";

const RANGES = [
  { days: 7, label: "7 days" },
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
  { days: 0, label: "All time" },
];

let countryNames: { of: (code: string) => string | undefined } | null = null;
try {
  countryNames = new (Intl as any).DisplayNames(["en"], { type: "region" });
} catch {
  countryNames = null;
}

function flag(code: string): string {
  if (!/^[A-Z]{2}$/.test(code)) return "🌐";
  return String.fromCodePoint(...code.split("").map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

function countryLabel(code: string): string {
  if (!code) return "Unknown";
  return countryNames?.of(code) || code;
}

function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

function timeAgo(iso: string | null): string {
  if (!iso) return "No clicks yet";
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} hr${hrs === 1 ? "" : "s"} ago`;
  const days = Math.round(hrs / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

function Kpi({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card variant="outlined" sx={{ flex: 1, minWidth: 140 }}>
      <CardContent>
        <Typography variant="overline" color="text.secondary">
          {label}
        </Typography>
        <Typography variant="h4" fontWeight={700} sx={{ mt: 0.5 }}>
          {value}
        </Typography>
        {hint && (
          <Typography variant="caption" color="text.secondary">
            {hint}
          </Typography>
        )}
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Create / edit dialog
// ---------------------------------------------------------------------------

function LinkDialog({
  open,
  initial,
  onClose,
  onSaved,
}: {
  open: boolean;
  initial: ReferralLinkRow | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = React.useState("");
  const [placedOn, setPlacedOn] = React.useState("");
  const [code, setCode] = React.useState("");
  const [codeTouched, setCodeTouched] = React.useState(false);
  const [destination, setDestination] = React.useState("/");
  const [notes, setNotes] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setName(initial?.name ?? "");
    setPlacedOn(initial?.placedOn ?? "");
    setCode(initial?.code ?? "");
    setCodeTouched(Boolean(initial));
    setDestination(initial?.destination ?? "/");
    setNotes(initial?.notes ?? "");
    setError(null);
  }, [open, initial]);

  const effectiveCode = codeTouched ? code : slugify(name);

  const save = async () => {
    setSaving(true);
    setError(null);
    const body: ReferralLinkInput = { name, placedOn, code: effectiveCode, destination, notes };
    try {
      if (initial) await referralApi.update(initial.id, body);
      else await referralApi.create(body);
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save the link");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{initial ? "Edit referral link" : "New referral link"}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          {error && <Alert severity="error">{error}</Alert>}
          <TextField
            label="Name"
            placeholder="e.g. Safe Beauty footer"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
            fullWidth
          />
          <TextField
            label="Where is this link placed?"
            placeholder="e.g. safebeauty.pk"
            helperText="The website (or post, directory, profile) that carries this link."
            value={placedOn}
            onChange={(e) => setPlacedOn(e.target.value)}
            fullWidth
          />
          <TextField
            label="Link code"
            value={effectiveCode}
            onChange={(e) => {
              setCodeTouched(true);
              setCode(slugify(e.target.value));
            }}
            helperText={
              initial
                ? "Careful: changing this breaks the link wherever it is already placed."
                : `Your link: ${PUBLIC_BASE}${effectiveCode || "…"}`
            }
            fullWidth
          />
          <TextField
            label="Send visitors to"
            placeholder="/"
            helperText="A page on kamaansolutions.com, e.g. / or /services or /contact."
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            fullWidth
          />
          <TextField
            label="Notes (optional)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            multiline
            minRows={2}
            fullWidth
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={() => void save()} disabled={saving || !name.trim() || !effectiveCode}>
          {saving ? "Saving…" : initial ? "Save" : "Create link"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// Stats panel for one link
// ---------------------------------------------------------------------------

function DayBars({ data }: { data: ReferralLinkStats["byDay"] }) {
  if (data.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary">
        No clicks in this period.
      </Typography>
    );
  }
  const max = Math.max(...data.map((d) => d.clicks), 1);
  return (
    <Box sx={{ display: "flex", alignItems: "flex-end", gap: "3px", height: 140, overflowX: "auto", pb: 0.5 }}>
      {data.map((d) => (
        <Tooltip key={d.day} title={`${d.day}: ${d.clicks} click${d.clicks === 1 ? "" : "s"}`}>
          <Box
            sx={{
              flex: "1 0 8px",
              maxWidth: 28,
              height: `${Math.max(4, (d.clicks / max) * 100)}%`,
              bgcolor: "primary.main",
              borderRadius: "3px 3px 0 0",
            }}
          />
        </Tooltip>
      ))}
    </Box>
  );
}

function StatsPanel({ link, days, onClose }: { link: ReferralLinkRow; days: number; onClose: () => void }) {
  const [country, setCountry] = React.useState("");
  const [stats, setStats] = React.useState<ReferralLinkStats | null>(null);
  const [allCountries, setAllCountries] = React.useState<ReferralLinkStats["byCountry"]>([]);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    setError(null);
    referralApi
      .stats(link.id, days, country || undefined)
      .then((s) => {
        if (cancelled) return;
        setStats(s);
        setAllCountries(s.byCountry);
      })
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : "Could not load stats"));
    return () => {
      cancelled = true;
    };
  }, [link.id, days, country]);

  const rangeLabel = RANGES.find((r) => r.days === days)?.label.toLowerCase() ?? "";
  const scope = country ? `from ${countryLabel(country)}` : "from all countries";

  return (
    <Card sx={{ mt: 3 }}>
      <CardContent>
        <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 2, flexWrap: "wrap", gap: 1 }}>
          <BarChart color="primary" />
          <Typography variant="h6" fontWeight={700}>
            {link.name}
          </Typography>
          {link.placedOn && <Chip size="small" label={`on ${link.placedOn}`} />}
          <Box sx={{ flex: 1 }} />
          <TextField
            select
            size="small"
            label="Country"
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            sx={{ minWidth: 200 }}
          >
            <MenuItem value="">All countries</MenuItem>
            {allCountries
              .filter((c) => c.country)
              .map((c) => (
                <MenuItem key={c.country} value={c.country}>
                  {flag(c.country)} {countryLabel(c.country)}
                </MenuItem>
              ))}
            {country && !allCountries.some((c) => c.country === country) && (
              <MenuItem value={country}>{countryLabel(country)}</MenuItem>
            )}
          </TextField>
          <IconButton onClick={onClose} aria-label="Close stats">
            <Close />
          </IconButton>
        </Stack>

        {error && <Alert severity="error">{error}</Alert>}
        {!stats && !error && (
          <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
            <CircularProgress />
          </Box>
        )}

        {stats && (
          <>
            <Stack direction="row" sx={{ mb: 3, flexWrap: "wrap", gap: 2 }}>
              <Kpi label="Clicks" value={String(stats.clicks)} hint={`${scope}, ${rangeLabel}`} />
              <Kpi label="Unique visitors" value={String(stats.uniqueVisitors)} hint="Same person counted once" />
              <Kpi
                label="Robots ignored"
                value={String(stats.botsIgnored)}
                hint="Link previews & crawlers, not counted"
              />
            </Stack>

            <Typography variant="subtitle2" fontWeight={700} gutterBottom>
              Clicks per day {country && `· ${countryLabel(country)}`}
            </Typography>
            <DayBars data={stats.byDay} />

            <Stack direction={{ xs: "column", md: "row" }} spacing={3} sx={{ mt: 3 }}>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="subtitle2" fontWeight={700}>
                  By country
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Click a country to filter everything else.
                </Typography>
                <Table size="small" sx={{ mt: 1 }}>
                  <TableHead>
                    <TableRow>
                      <TableCell>Country</TableCell>
                      <TableCell align="right">Clicks</TableCell>
                      <TableCell align="right">Unique</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {stats.byCountry.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={3}>
                          <Typography variant="body2" color="text.secondary">
                            No clicks yet.
                          </Typography>
                        </TableCell>
                      </TableRow>
                    )}
                    {stats.byCountry.map((c) => (
                      <TableRow
                        key={c.country || "unknown"}
                        hover
                        selected={c.country === country}
                        sx={{ cursor: c.country ? "pointer" : "default" }}
                        onClick={() => c.country && setCountry(c.country === country ? "" : c.country)}
                      >
                        <TableCell>
                          {flag(c.country)} {countryLabel(c.country)}
                        </TableCell>
                        <TableCell align="right">{c.clicks}</TableCell>
                        <TableCell align="right">{c.unique}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Box>

              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="subtitle2" fontWeight={700}>
                  Clicked from
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  The website the visitor was on. Some sites and apps hide this.
                </Typography>
                <Table size="small" sx={{ mt: 1 }}>
                  <TableBody>
                    {stats.byReferrer.map((r) => (
                      <TableRow key={r.host || "hidden"}>
                        <TableCell>{r.host || "Hidden / direct"}</TableCell>
                        <TableCell align="right">{r.clicks}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <Typography variant="subtitle2" fontWeight={700} sx={{ mt: 2 }}>
                  Devices
                </Typography>
                <Stack direction="row" spacing={1} sx={{ mt: 1, flexWrap: "wrap", gap: 1 }}>
                  {stats.byDevice.map((d) => (
                    <Chip key={d.device || "unknown"} label={`${d.device || "unknown"} · ${d.clicks}`} />
                  ))}
                </Stack>
              </Box>
            </Stack>

            <Divider sx={{ my: 3 }} />
            <Typography variant="subtitle2" fontWeight={700} gutterBottom>
              Latest clicks
            </Typography>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>When</TableCell>
                  <TableCell>Country / city</TableCell>
                  <TableCell>Clicked from</TableCell>
                  <TableCell>Device</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {stats.recent.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>{new Date(r.createdAt).toLocaleString()}</TableCell>
                    <TableCell>
                      {flag(r.country)} {countryLabel(r.country)}
                      {r.city ? ` · ${r.city}` : ""}
                    </TableCell>
                    <TableCell>{r.referrerHost || "Hidden / direct"}</TableCell>
                    <TableCell>{r.device || "unknown"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </>
        )}
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function MarketingReferrals() {
  const [days, setDays] = React.useState(30);
  const [links, setLinks] = React.useState<ReferralLinkRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<ReferralLinkRow | null>(null);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setError(null);
    try {
      setLinks(await referralApi.list(days));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load referral links");
    } finally {
      setLoading(false);
    }
  }, [days]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const copy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(PUBLIC_BASE + code);
      setCopied(code);
      window.setTimeout(() => setCopied((c) => (c === code ? null : c)), 1500);
    } catch {
      /* clipboard blocked — the link is visible to copy by hand */
    }
  };

  const toggleActive = async (l: ReferralLinkRow) => {
    try {
      await referralApi.update(l.id, { isActive: !l.isActive });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update the link");
    }
  };

  const remove = async (l: ReferralLinkRow) => {
    if (
      !window.confirm(
        `Delete "${l.name}"? Its click history is deleted too, and the link will just open your homepage.`
      )
    )
      return;
    try {
      await referralApi.remove(l.id);
      if (selectedId === l.id) setSelectedId(null);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete the link");
    }
  };

  const selected = links.find((l) => l.id === selectedId) || null;

  return (
    <Box>
      <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 0.5, flexWrap: "wrap", gap: 1 }}>
        <LinkIcon color="primary" />
        <Typography variant="h4" fontWeight={700}>
          Referral links
        </Typography>
        <Box sx={{ flex: 1 }} />
        <ToggleButtonGroup
          size="small"
          exclusive
          value={days}
          onChange={(_e, v) => v !== null && setDays(v)}
        >
          {RANGES.map((r) => (
            <ToggleButton key={r.days} value={r.days}>
              {r.label}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
        <Button
          variant="contained"
          startIcon={<Add />}
          onClick={() => {
            setEditing(null);
            setDialogOpen(true);
          }}
        >
          New link
        </Button>
      </Stack>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Make a tracking link for every place you're listed: a partner's footer, a directory, a profile. Each
        click is counted with the visitor's country before they land on your site.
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
      ) : links.length === 0 ? (
        <Card>
          <CardContent sx={{ textAlign: "center", py: 6 }}>
            <Typography variant="h6" gutterBottom>
              No referral links yet
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Create one, e.g. "Safe Beauty footer", and put the link in their footer instead of your plain
              website address.
            </Typography>
            <Button variant="contained" startIcon={<Add />} onClick={() => setDialogOpen(true)}>
              Create your first link
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <Box sx={{ overflowX: "auto" }}>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Link</TableCell>
                  <TableCell align="right">Clicks</TableCell>
                  <TableCell align="right">Unique</TableCell>
                  <TableCell>Top countries</TableCell>
                  <TableCell>Last click</TableCell>
                  <TableCell align="center">On</TableCell>
                  <TableCell align="right" />
                </TableRow>
              </TableHead>
              <TableBody>
                {links.map((l) => (
                  <TableRow
                    key={l.id}
                    hover
                    selected={l.id === selectedId}
                    sx={{ cursor: "pointer", opacity: l.isActive ? 1 : 0.55 }}
                    onClick={() => setSelectedId(l.id === selectedId ? null : l.id)}
                  >
                    <TableCell sx={{ minWidth: 260 }}>
                      <Typography fontWeight={600}>{l.name}</Typography>
                      <Stack direction="row" alignItems="center" spacing={0.5}>
                        <Typography variant="caption" color="text.secondary" sx={{ fontFamily: "monospace" }}>
                          {PUBLIC_BASE.replace("https://", "")}
                          {l.code}
                        </Typography>
                        <Tooltip title={copied === l.code ? "Copied!" : "Copy link"}>
                          <IconButton
                            size="small"
                            onClick={(e) => {
                              e.stopPropagation();
                              void copy(l.code);
                            }}
                          >
                            <ContentCopy sx={{ fontSize: 14 }} />
                          </IconButton>
                        </Tooltip>
                      </Stack>
                      {l.placedOn && (
                        <Typography variant="caption" color="text.secondary">
                          Placed on {l.placedOn} · goes to {l.destination}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell align="right">
                      <Typography fontWeight={700}>{l.clicks}</Typography>
                      {days !== 0 && (
                        <Typography variant="caption" color="text.secondary">
                          {l.totalClicks} all time
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell align="right">{l.uniqueVisitors}</TableCell>
                    <TableCell>
                      <Stack direction="row" spacing={0.5} sx={{ flexWrap: "wrap", gap: 0.5 }}>
                        {l.topCountries.map((c) => (
                          <Chip
                            key={c.country || "unknown"}
                            size="small"
                            variant="outlined"
                            label={`${flag(c.country)} ${c.country || "?"} ${c.clicks}`}
                          />
                        ))}
                      </Stack>
                    </TableCell>
                    <TableCell>{timeAgo(l.lastClickAt)}</TableCell>
                    <TableCell align="center" onClick={(e) => e.stopPropagation()}>
                      <Tooltip title={l.isActive ? "Counting clicks" : "Paused: visitors go to your homepage"}>
                        <Switch size="small" checked={l.isActive} onChange={() => void toggleActive(l)} />
                      </Tooltip>
                    </TableCell>
                    <TableCell align="right" onClick={(e) => e.stopPropagation()} sx={{ whiteSpace: "nowrap" }}>
                      <Tooltip title="Edit">
                        <IconButton
                          size="small"
                          onClick={() => {
                            setEditing(l);
                            setDialogOpen(true);
                          }}
                        >
                          <Edit fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Delete">
                        <IconButton size="small" onClick={() => void remove(l)}>
                          <Delete fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        </Card>
      )}

      {selected && <StatsPanel key={selected.id} link={selected} days={days} onClose={() => setSelectedId(null)} />}

      <LinkDialog
        open={dialogOpen}
        initial={editing}
        onClose={() => setDialogOpen(false)}
        onSaved={() => {
          setDialogOpen(false);
          void load();
        }}
      />
    </Box>
  );
}
