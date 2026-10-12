import React from "react";
import { Alert, Box, Button, Card, CardContent, CircularProgress, Link, Stack, TextField, Typography } from "@mui/material";
import { csApi, type CsActivityRow, type CsDriveFile, type CsReport } from "../../utils/api";
import { dateTimeLabel, errorMessage, type SectionProps } from "./sections";

export function Reports({ client, canManage }: SectionProps) {
  const [month, setMonth] = React.useState(() => new Date().toISOString().slice(0, 7));
  const [report, setReport] = React.useState<CsReport | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [saved, setSaved] = React.useState<CsDriveFile | null>(null);

  React.useEffect(() => {
    setReport(null);
    setError(null);
    setSaved(null);
    csApi.report(client.id, month).then(setReport).catch((e: unknown) => setError(errorMessage(e, "Failed to build the report")));
  }, [client.id, month]);

  const saveToDrive = async () => {
    try {
      setSaving(true);
      setError(null);
      setSaved(await csApi.saveReport(client.id, month));
    } catch (e: unknown) {
      setError(errorMessage(e, "Could not save the report"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Stack spacing={3}>
      <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1.5}>
        <TextField label="Month" type="month" size="small" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} InputLabelProps={{ shrink: true }} />
        <Box sx={{ flex: 1 }} />
        {canManage && (
          <Button variant="contained" onClick={saveToDrive} disabled={saving || !report}>
            {saving ? "Saving…" : "Save PDF to Drive"}
          </Button>
        )}
      </Stack>

      {error && <Alert severity="error">{error}</Alert>}
      {saved && (
        <Alert severity="success">
          Saved to the Reports folder{saved.webViewLink ? <>: <Link href={saved.webViewLink} target="_blank" rel="noopener">{saved.name}</Link></> : "."}
        </Alert>
      )}
      {!report && !error && <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}><CircularProgress /></Box>}

      {report && (
        <Card>
          <CardContent>
            <Typography variant="h5" fontWeight={700}>{report.clientName}</Typography>
            <Typography color="text.secondary" sx={{ mb: 2 }}>
              Monthly report · {new Date(`${report.month}-01T00:00:00Z`).toLocaleDateString(undefined, { month: "long", year: "numeric", timeZone: "UTC" })}
            </Typography>

            {report.sections.length === 0 && (
              <Alert severity="info">
                No figures were recorded for this month. Numbers are saved each night once accounts are linked and connected.
              </Alert>
            )}
            {report.sections.map((s) => (
              <Box key={s.title} sx={{ mt: 3 }}>
                <Stack direction="row" justifyContent="space-between" alignItems="baseline" sx={{ borderBottom: 2, borderColor: "primary.main", pb: 0.5 }}>
                  <Typography fontWeight={700}>{s.title}</Typography>
                  <Typography variant="caption" color="text.secondary">As of {s.asOf}</Typography>
                </Stack>
                {s.lines.map((l) => (
                  <Stack key={l.label} direction="row" justifyContent="space-between" sx={{ py: 1, borderBottom: 1, borderColor: "divider" }}>
                    <Typography variant="body2">{l.label}</Typography>
                    <Typography variant="body2" fontWeight={700}>{l.value}</Typography>
                  </Stack>
                ))}
              </Box>
            ))}

            {report.work.length > 0 && (
              <Box sx={{ mt: 3 }}>
                <Typography fontWeight={700} sx={{ borderBottom: 2, borderColor: "primary.main", pb: 0.5 }}>What we did</Typography>
                {report.work.map((w, i) => (
                  <Typography key={i} variant="body2" sx={{ py: 0.75 }}>
                    <Box component="span" sx={{ color: "text.secondary", mr: 1 }}>{w.date}</Box>{w.summary}
                  </Typography>
                ))}
              </Box>
            )}
            <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 3 }}>{report.note}</Typography>
          </CardContent>
        </Card>
      )}
    </Stack>
  );
}

export function Activity({ client }: SectionProps) {
  const [rows, setRows] = React.useState<CsActivityRow[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    csApi.activity(client.id).then(setRows).catch((e: unknown) => setError(errorMessage(e, "Failed to load activity")));
  }, [client.id]);

  if (error) return <Alert severity="error">{error}</Alert>;
  if (!rows) return <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}><CircularProgress /></Box>;

  return (
    <Card>
      <CardContent>
        {rows.length === 0 && (
          <Typography color="text.secondary">Nothing yet. Linked accounts, uploads and every change made through Claude are recorded here.</Typography>
        )}
        {rows.map((r, i) => (
          <Stack key={r.id} direction="row" justifyContent="space-between" gap={2} sx={{ py: 1.25, borderTop: i === 0 ? 0 : 1, borderColor: "divider" }}>
            <Typography variant="body2"><strong>{r.actor}</strong> — {r.summary}</Typography>
            <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: "nowrap" }}>{dateTimeLabel(r.createdAt)}</Typography>
          </Stack>
        ))}
      </CardContent>
    </Card>
  );
}
