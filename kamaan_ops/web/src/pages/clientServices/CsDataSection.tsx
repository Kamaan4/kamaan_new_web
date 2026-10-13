import React from "react";
import { useNavigate } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Card,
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
import { ChartCard, ChartGrid, MeasureKey, StatTile, TileGrid } from "./CsCharts";
import { csPath, dateTimeLabel, errorMessage, type SectionProps } from "./sections";

/** One data source: headline tiles, trend charts, breakdowns, then the detail tables. */
export function SummaryView({ summary }: { summary: CsSummary }) {
  const charts = summary.charts ?? [];
  const lines = charts.filter((c) => c.kind === "line");
  const bars = charts.filter((c) => c.kind === "bars" && c.values.length > 0);
  return (
    <Stack spacing={2.5}>
      <TileGrid>
        {summary.kpis.map((k) => <StatTile key={k.label} kpi={k} />)}
      </TileGrid>

      {charts.length > 0 && <MeasureKey charts={charts} />}
      {lines.length > 0 && <ChartGrid>{lines.map((c) => <ChartCard key={c.title} chart={c} />)}</ChartGrid>}
      {bars.length > 0 && <ChartGrid>{bars.map((c) => <ChartCard key={c.title} chart={c} />)}</ChartGrid>}

      {summary.tables.map((t) => (
        <TableContainer key={t.title} component={Card}>
          <Typography fontWeight={700} sx={{ px: 2, pt: 2 }}>{t.title}</Typography>
          <Table size="small">
            <TableHead>
              <TableRow>{t.columns.map((c, j) => <TableCell key={c} align={j === 0 ? "left" : "right"}>{c}</TableCell>)}</TableRow>
            </TableHead>
            <TableBody>
              {t.rows.length === 0 && (
                <TableRow><TableCell colSpan={t.columns.length}><Typography color="text.secondary">Nothing to show for this period.</Typography></TableCell></TableRow>
              )}
              {t.rows.map((row, i) => (
                <TableRow key={i} hover>
                  {row.map((cell, j) => (
                    <TableCell
                      key={j}
                      align={j === 0 ? "left" : "right"}
                      sx={j === 0 ? { fontWeight: 600, maxWidth: 360, wordBreak: "break-word" } : { fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}
                    >
                      {cell}
                    </TableCell>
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
    // While fresh numbers load, the page keeps its last render, dimmed.
    <Stack spacing={3} sx={{ opacity: refreshing ? 0.6 : 1, transition: "opacity 0.2s" }}>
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
