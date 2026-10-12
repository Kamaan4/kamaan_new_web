import React from "react";
import { useNavigate } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  IconButton,
  Link,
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
import { DeleteOutline, OpenInNew, UploadFile } from "@mui/icons-material";
import {
  csApi,
  type CsBrandKit,
  type CsDriveFile,
  type CsFiles,
  type CsVaultEntry,
  type CsVaultInput,
  type CsVaultLog,
} from "../../utils/api";
import { CS_SETTINGS_PATH, dateTimeLabel, errorMessage, type SectionProps } from "./sections";

function sizeLabel(bytes: number | null): string {
  if (bytes === null) return "—";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** Shown when Drive has not been set up for this client yet. */
function DriveSetup({ onSetUp, busy, canManage }: { onSetUp: () => void; busy: boolean; canManage: boolean }) {
  const navigate = useNavigate();
  return (
    <Card sx={{ p: 4 }}>
      <Typography variant="h6" fontWeight={700}>No Drive folder yet</Typography>
      <Typography color="text.secondary" sx={{ mt: 0.5, maxWidth: 560 }}>
        This creates the client's folder inside “Kamaan Clients” in your Google Drive, with Brand, Contracts, Reports,
        Assets and Working files inside it. Google must be connected first.
      </Typography>
      <Stack direction="row" spacing={1.5} sx={{ mt: 2 }}>
        {canManage && <Button variant="contained" onClick={onSetUp} disabled={busy}>{busy ? "Setting up…" : "Set up Drive folder"}</Button>}
        <Button onClick={() => navigate(CS_SETTINGS_PATH)}>Open Settings</Button>
      </Stack>
    </Card>
  );
}

export function Files({ client, canManage, reload }: SectionProps) {
  const [data, setData] = React.useState<CsFiles | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const fileInput = React.useRef<HTMLInputElement>(null);

  const load = React.useCallback(async (folderId?: string) => {
    try {
      setError(null);
      setData(await csApi.files(client.id, folderId));
    } catch (e: unknown) {
      setError(errorMessage(e, "Could not read Google Drive"));
      setData((prev) => prev ?? { ready: false });
    }
  }, [client.id]);

  React.useEffect(() => {
    setData(null);
    load();
  }, [load]);

  const setUp = async () => {
    try {
      setBusy(true);
      setError(null);
      setData(await csApi.setUpFiles(client.id));
      await reload();
    } catch (e: unknown) {
      setError(errorMessage(e, "Could not set up Google Drive"));
    } finally {
      setBusy(false);
    }
  };

  const upload = async (file: File | undefined) => {
    if (!file || !data?.ready || !data.currentFolderId) return;
    try {
      setBusy(true);
      setError(null);
      await csApi.uploadFile(client.id, data.currentFolderId, file);
      await load(data.currentFolderId);
    } catch (e: unknown) {
      setError(errorMessage(e, "Upload failed"));
    } finally {
      setBusy(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  if (!data) return <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}><CircularProgress /></Box>;

  return (
    <Stack spacing={3}>
      {error && <Alert severity="error">{error}</Alert>}
      {!data.ready ? (
        <DriveSetup onSetUp={setUp} busy={busy} canManage={canManage} />
      ) : (
        <>
          <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1.5}>
            <Typography color="text.secondary" sx={{ maxWidth: 560 }}>
              Files uploaded here go into Google Drive. Files dropped straight into the Drive folder show up here too.
            </Typography>
            <Stack direction="row" spacing={1.5}>
              <Button component="a" href={data.folderLink} target="_blank" rel="noopener" variant="outlined" endIcon={<OpenInNew />}>Open in Google Drive</Button>
              {canManage && (
                <Button variant="contained" startIcon={<UploadFile />} disabled={busy || !data.currentFolderId} onClick={() => fileInput.current?.click()}>
                  {busy ? "Uploading…" : "Upload file"}
                </Button>
              )}
              <input ref={fileInput} type="file" hidden onChange={(e) => upload(e.target.files?.[0])} />
            </Stack>
          </Stack>

          <Stack direction="row" flexWrap="wrap" gap={1}>
            {data.folders.map((f) => (
              <Button key={f.id} variant={f.id === data.currentFolderId ? "contained" : "outlined"} color="inherit" onClick={() => load(f.id)} sx={{ textTransform: "none" }}>
                {f.name}
              </Button>
            ))}
          </Stack>

          <TableContainer component={Card}>
            <Table>
              <TableHead>
                <TableRow><TableCell>Name</TableCell><TableCell>Changed</TableCell><TableCell>Size</TableCell></TableRow>
              </TableHead>
              <TableBody>
                {data.files.length === 0 && (
                  <TableRow><TableCell colSpan={3}><Typography color="text.secondary">This folder is empty.</Typography></TableCell></TableRow>
                )}
                {data.files.map((f) => (
                  <TableRow key={f.id}>
                    <TableCell>
                      {f.webViewLink ? (
                        <Link href={f.webViewLink} target="_blank" rel="noopener" fontWeight={600}>{f.name}</Link>
                      ) : (
                        <Typography fontWeight={600}>{f.name}</Typography>
                      )}
                    </TableCell>
                    <TableCell>{dateTimeLabel(f.modifiedTime) || "—"}</TableCell>
                    <TableCell>{sizeLabel(f.size)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </>
      )}
    </Stack>
  );
}

function LogoPreviews({ clientId }: { clientId: string }) {
  const [logos, setLogos] = React.useState<{ file: CsDriveFile; url: string }[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let alive = true;
    const urls: string[] = [];
    (async () => {
      try {
        const top = await csApi.files(clientId);
        const brand = top.ready ? top.folders.find((f) => f.name === "Brand") : undefined;
        const inBrand = brand ? await csApi.files(clientId, brand.id) : null;
        const images = inBrand?.ready ? inBrand.files.filter((f) => f.mimeType.startsWith("image/")).slice(0, 12) : [];
        const loaded = await Promise.all(
          images.map(async (file) => {
            const url = await csApi.imageUrl(clientId, file.id);
            urls.push(url);
            return { file, url };
          })
        );
        if (alive) setLogos(loaded);
      } catch (e: unknown) {
        if (alive) setError(errorMessage(e, "Could not load logos"));
      }
    })();
    return () => {
      alive = false;
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [clientId]);

  if (error) return <Alert severity="error">{error}</Alert>;
  if (!logos) return <CircularProgress size={22} />;
  if (logos.length === 0) return <Typography color="text.secondary">No images in the Brand folder yet. Upload the logo files under Files → Brand.</Typography>;
  return (
    <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 1.5 }}>
      {logos.map(({ file, url }) => (
        <Box key={file.id} sx={{ border: 1, borderColor: "divider", borderRadius: 2, p: 1.5, textAlign: "center" }}>
          <Box component="img" src={url} alt={file.name} sx={{ width: "100%", height: 90, objectFit: "contain" }} />
          {file.webViewLink ? (
            <Link href={file.webViewLink} target="_blank" rel="noopener" variant="caption" sx={{ display: "block", mt: 1, wordBreak: "break-all" }}>{file.name}</Link>
          ) : (
            <Typography variant="caption" sx={{ display: "block", mt: 1, wordBreak: "break-all" }}>{file.name}</Typography>
          )}
        </Box>
      ))}
    </Box>
  );
}

function kitOf(client: SectionProps["client"]): CsBrandKit {
  return {
    colors: client.brandKit?.colors ?? [],
    fonts: { heading: client.brandKit?.fonts?.heading ?? "", body: client.brandKit?.fonts?.body ?? "" },
  };
}

export function BrandKit({ client, canManage, reload }: SectionProps) {
  const [kit, setKit] = React.useState<CsBrandKit>(() => kitOf(client));
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState<string | null>(null);
  const dirty = JSON.stringify(kit) !== JSON.stringify(kitOf(client));

  const setColor = (i: number, patch: Partial<CsBrandKit["colors"][number]>) =>
    setKit({ ...kit, colors: kit.colors.map((c, j) => (j === i ? { ...c, ...patch } : c)) });

  const save = async () => {
    try {
      setSaving(true);
      setError(null);
      await csApi.saveClient(client.id, { brandKit: kit });
      await reload();
    } catch (e: unknown) {
      setError(errorMessage(e, "Failed to save the brand kit"));
    } finally {
      setSaving(false);
    }
  };

  const copy = (hex: string) => {
    navigator.clipboard?.writeText(hex).then(() => {
      setCopied(hex);
      window.setTimeout(() => setCopied(null), 1500);
    }).catch(() => undefined);
  };

  return (
    <Stack spacing={3}>
      {error && <Alert severity="error">{error}</Alert>}
      <Card>
        <CardContent>
          <Typography variant="h6" fontWeight={700} sx={{ mb: 1.5 }}>Logos</Typography>
          {client.driveFolderId ? <LogoPreviews clientId={client.id} /> : (
            <Typography color="text.secondary">Set up the client's Drive folder under Files, then upload the logos to the Brand folder.</Typography>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <Typography variant="h6" fontWeight={700} sx={{ mb: 1.5 }}>Colours</Typography>
          {kit.colors.length === 0 && <Typography color="text.secondary" sx={{ mb: 1.5 }}>No colours saved yet.</Typography>}
          <Stack spacing={1.5}>
            {kit.colors.map((c, i) => (
              <Stack key={i} direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap>
                <Box
                  component="input"
                  type="color"
                  aria-label={`Colour ${i + 1}`}
                  value={/^#[0-9a-fA-F]{6}$/.test(c.hex) ? c.hex : "#000000"}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setColor(i, { hex: e.target.value.toUpperCase() })}
                  disabled={!canManage}
                  sx={{ width: 48, height: 44, p: 0, border: 1, borderColor: "divider", borderRadius: 1, bgcolor: "transparent" }}
                />
                <TextField size="small" label="Name" value={c.name} onChange={(e) => setColor(i, { name: e.target.value })} disabled={!canManage} />
                <TextField size="small" label="Code" value={c.hex} onChange={(e) => setColor(i, { hex: e.target.value })} disabled={!canManage} sx={{ width: 130 }} />
                <Button size="small" onClick={() => copy(c.hex)}>{copied === c.hex ? "Copied" : "Copy code"}</Button>
                {canManage && (
                  <IconButton aria-label={`Remove colour ${i + 1}`} onClick={() => setKit({ ...kit, colors: kit.colors.filter((_, j) => j !== i) })}>
                    <DeleteOutline />
                  </IconButton>
                )}
              </Stack>
            ))}
          </Stack>
          {canManage && kit.colors.length < 12 && (
            <Button sx={{ mt: 1.5 }} onClick={() => setKit({ ...kit, colors: [...kit.colors, { name: "", hex: "#000000" }] })}>Add colour</Button>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <Typography variant="h6" fontWeight={700} sx={{ mb: 1.5 }}>Fonts</Typography>
          <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
            <TextField label="Heading font" value={kit.fonts.heading} onChange={(e) => setKit({ ...kit, fonts: { ...kit.fonts, heading: e.target.value } })} disabled={!canManage} fullWidth />
            <TextField label="Body font" value={kit.fonts.body} onChange={(e) => setKit({ ...kit, fonts: { ...kit.fonts, body: e.target.value } })} disabled={!canManage} fullWidth />
          </Stack>
        </CardContent>
      </Card>

      {canManage && <Box><Button variant="contained" onClick={save} disabled={!dirty || saving}>Save brand kit</Button></Box>}
    </Stack>
  );
}

const EMPTY_LOGIN: CsVaultInput = { name: "", username: "", password: "", url: "", notes: "" };
const VAULT_ACTIONS: Record<string, string> = { ADDED: "added", EDITED: "edited", REVEALED: "revealed", REMOVED: "removed" };
/** How long a revealed password stays on screen. */
const REVEAL_MS = 30_000;

export function Vault({ client }: SectionProps) {
  const [entries, setEntries] = React.useState<CsVaultEntry[] | null>(null);
  const [log, setLog] = React.useState<CsVaultLog[]>([]);
  const [denied, setDenied] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [form, setForm] = React.useState<CsVaultInput>(EMPTY_LOGIN);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [revealed, setRevealed] = React.useState<{ id: string; password: string } | null>(null);
  const hideTimer = React.useRef<number | undefined>(undefined);

  const load = React.useCallback(async () => {
    try {
      const v = await csApi.vault(client.id);
      setEntries(v.entries);
      setLog(v.log);
    } catch (e: unknown) {
      setDenied(errorMessage(e, "The Vault could not be opened."));
    }
  }, [client.id]);

  React.useEffect(() => {
    load();
    return () => window.clearTimeout(hideTimer.current);
  }, [load]);

  const run = async (work: () => Promise<unknown>, fallback: string) => {
    try {
      setBusy(true);
      setError(null);
      await work();
      await load();
      return true;
    } catch (e: unknown) {
      setError(errorMessage(e, fallback));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    const ok = await run(
      () => (editingId ? csApi.updateVaultEntry(client.id, editingId, form) : csApi.addVaultEntry(client.id, form)),
      "Failed to save the login"
    );
    if (ok) {
      setForm(EMPTY_LOGIN);
      setEditingId(null);
    }
  };

  const reveal = async (id: string) => {
    window.clearTimeout(hideTimer.current);
    if (revealed?.id === id) return setRevealed(null);
    try {
      setError(null);
      const { password } = await csApi.revealVaultEntry(client.id, id);
      setRevealed({ id, password });
      hideTimer.current = window.setTimeout(() => setRevealed(null), REVEAL_MS);
      load();
    } catch (e: unknown) {
      setError(errorMessage(e, "This login could not be unlocked."));
    }
  };

  const remove = (e: CsVaultEntry) => {
    if (!window.confirm(`Remove the login "${e.name}"? This cannot be undone.`)) return;
    run(() => csApi.removeVaultEntry(client.id, e.id), "Failed to remove the login");
  };

  if (denied) return <Alert severity="warning">{denied}</Alert>;
  if (!entries) return <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}><CircularProgress /></Box>;

  return (
    <Stack spacing={3}>
      <Alert severity="info">
        Owner only. Passwords are stored encrypted, stay hidden until you press Reveal, and every reveal is logged.
        Claude can never read them. Google and Meta logins do not belong here; those use access grants.
      </Alert>
      {error && <Alert severity="error">{error}</Alert>}

      <Card>
        <CardContent>
          <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>{editingId ? "Edit login" : "Add login"}</Typography>
          <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 2 }}>
            <TextField label="What it is for" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Hosting" />
            <TextField label="Username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} autoComplete="off" />
            <TextField
              label={editingId ? "New password (blank = keep)" : "Password"}
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              autoComplete="new-password"
            />
            <TextField label="Login link" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} />
            <TextField label="Notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </Box>
          <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
            <Button variant="contained" onClick={save} disabled={busy}>{editingId ? "Save" : "Add login"}</Button>
            {editingId && <Button onClick={() => { setEditingId(null); setForm(EMPTY_LOGIN); }} disabled={busy}>Cancel</Button>}
          </Stack>
        </CardContent>
      </Card>

      <TableContainer component={Card}>
        <Table>
          <TableHead>
            <TableRow><TableCell>What it is for</TableCell><TableCell>Username</TableCell><TableCell>Password</TableCell><TableCell>Changed</TableCell><TableCell /></TableRow>
          </TableHead>
          <TableBody>
            {entries.length === 0 && (
              <TableRow><TableCell colSpan={5}><Typography color="text.secondary">No logins saved yet.</Typography></TableCell></TableRow>
            )}
            {entries.map((e) => (
              <TableRow key={e.id}>
                <TableCell>
                  <Typography fontWeight={600}>{e.name}</Typography>
                  {e.url && <Link href={/^https?:\/\//i.test(e.url) ? e.url : `https://${e.url}`} target="_blank" rel="noopener noreferrer" variant="caption">{e.url}</Link>}
                  {e.notes && <Typography variant="caption" color="text.secondary" display="block">{e.notes}</Typography>}
                </TableCell>
                <TableCell sx={{ fontFamily: "monospace" }}>{e.username || "—"}</TableCell>
                <TableCell sx={{ fontFamily: "monospace", wordBreak: "break-all" }}>{revealed?.id === e.id ? revealed.password : "••••••••••"}</TableCell>
                <TableCell>{dateTimeLabel(e.updatedAt)}</TableCell>
                <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                  <Button size="small" onClick={() => reveal(e.id)}>{revealed?.id === e.id ? "Hide" : "Reveal"}</Button>
                  <Button size="small" disabled={busy} onClick={() => { setEditingId(e.id); setForm({ name: e.name, username: e.username, password: "", url: e.url ?? "", notes: e.notes ?? "" }); }}>Edit</Button>
                  <IconButton aria-label={`Remove ${e.name}`} onClick={() => remove(e)} disabled={busy}><DeleteOutline /></IconButton>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Card>
        <CardContent>
          <Typography variant="h6" fontWeight={700} sx={{ mb: 1 }}>Vault log</Typography>
          {log.length === 0 && <Typography color="text.secondary">Nothing yet.</Typography>}
          {log.map((l) => (
            <Stack key={l.id} direction="row" justifyContent="space-between" gap={2} sx={{ py: 1, borderTop: 1, borderColor: "divider" }}>
              <Typography variant="body2"><strong>{l.userEmail}</strong> {VAULT_ACTIONS[l.action] ?? l.action.toLowerCase()} {l.entryName}</Typography>
              <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: "nowrap" }}>{dateTimeLabel(l.createdAt)}</Typography>
            </Stack>
          ))}
        </CardContent>
      </Card>
    </Stack>
  );
}
