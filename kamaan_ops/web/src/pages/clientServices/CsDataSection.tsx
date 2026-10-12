import React from "react";
import { useNavigate } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import { Refresh } from "@mui/icons-material";
import { csApi, type CsSectionData, type CsSummary } from "../../utils/api";
import { csPath, dateTimeLabel, errorMessage, type SectionProps } from "./sections";

/** KPI cards and tables for one data source. Shared by every live-data section and the report. */
export function SummaryView({ summary }: { summary: CsSummary }) {
  return (
    <Stack spacing={2}>
      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 2 }}>
        {summary.kpis.map((k) => (
          <Card key={k.label}>
            <CardContent>
              <Typography variant="overline" color="text.secondary">{k.label}</Typography>
              <Typography variant="h5" fontWeight={700} sx={{ mt: 0.5, wordBreak: "break-word" }}>{k.value}</Typography>
              {k.hint && <Typography variant="caption" color="text.secondary">{k.hint}</Typography>}
            </CardContent>
          </Card>
        ))}
      </Box>
      {summary.tables.map((t) => (
        <TableContainer key={t.title} component={Card}>
          <Typography variant="h6" fontWeight={700} sx={{ px: 2, pt: 2 }}>{t.title}</Typography>
          <Table size="small">
            <TableHead>
              <TableRow>{t.columns.map((c) => <TableCell key={c}>{c}</TableCell>)}</TableRow>
            </TableHead>
            <TableBody>
              {t.rows.length === 0 && (
                <TableRow><TableCell colSpan={t.columns.length}><Typography color="text.secondary">Nothing to show for this period.</Typography></TableCell></TableRow>
              )}
              {t.rows.map((row, i) => (
                <TableRow key={i}>
                  {row.map((cell, j) => (
                    <TableCell key={j} sx={j === 0 ? { fontWeight: 600, maxWidth: 360, wordBreak: "break-word" } : undefined}>{cell}</TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      ))}
    </Stack>
  );
}

/** A view-only live-data section: SEO, Analytics, Google Ads, Meta Ads, Social, Website health. */
export default function CsDataSection({ client, section, about }: SectionProps & { section: string; about?: string }) {
  const navigate = useNavigate();
  const [data, setData] = React.useState<CsSectionData | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [refreshing, setRefreshing] = React.useState(false);

  const load = React.useCallback(async () => {
    setData(await csApi.section(client.id, section));
  }, [client.id, section]);

  React.useEffect(() => {
    setData(null);
    setError(null);
    load().catch((e: unknown) => setError(errorMessage(e, "Failed to load")));
  }, [load]);

  const refresh = async () => {
    try {
      setRefreshing(true);
      setError(null);
      await csApi.sync(client.id);
      await load();
    } catch (e: unknown) {
      setError(errorMessage(e, "Refresh failed"));
    } finally {
      setRefreshing(false);
    }
  };

  if (!data && !error) return <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}><CircularProgress /></Box>;

  return (
    <Stack spacing={3}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1.5}>
        <Typography color="text.secondary" sx={{ maxWidth: 640 }}>
          {about} View only — changes are made through Claude.
        </Typography>
        <Button variant="outlined" startIcon={<Refresh />} onClick={refresh} disabled={refreshing}>
          {refreshing ? "Refreshing…" : "Refresh now"}
        </Button>
      </Stack>

      {error && <Alert severity="error">{error}</Alert>}

      {data && !data.linked && (
        <Card sx={{ p: 4 }}>
          <Typography variant="h6" fontWeight={700}>Nothing linked yet</Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>{data.emptyMessage}</Typography>
          {section !== "website-health" && (
            <Button sx={{ mt: 2 }} variant="contained" onClick={() => navigate(csPath(client.id, "connections"))}>Open Connections</Button>
          )}
        </Card>
      )}

      {data?.items.map((item) => (
        <Stack key={item.id} spacing={2}>
          <Stack direction="row" alignItems="baseline" flexWrap="wrap" gap={1.5}>
            <Typography variant="h6" fontWeight={700} sx={{ wordBreak: "break-word" }}>{item.label}</Typography>
            {item.lastSyncedAt && <Typography variant="caption" color="text.secondary">Updated {dateTimeLabel(item.lastSyncedAt)}</Typography>}
          </Stack>
          {item.status === "ERROR" && <Alert severity="error">{item.lastError || "This account could not be read."}</Alert>}
          {item.summary ? (
            <SummaryView summary={item.summary} />
          ) : (
            item.status !== "ERROR" && <Alert severity="info">No numbers yet. Press “Refresh now” to fetch them; after that they update every night.</Alert>
          )}
        </Stack>
      ))}
    </Stack>
  );
}
