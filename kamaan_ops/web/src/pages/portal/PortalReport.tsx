import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CircularProgress,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import PictureAsPdf from "@mui/icons-material/PictureAsPdf";
import { portalApi, type PortalMonthlyReport } from "../../utils/portalApi";

function money(amount: number, currency: string) {
  if (!currency) return amount.toFixed(2);
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
}

function currentMonth(): string {
  const d = new Date();
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function monthOptions(): string[] {
  const out: string[] = [];
  const now = new Date();
  for (let i = 0; i < 12; i++) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    out.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`);
  }
  return out;
}

function monthLabel(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export default function PortalReport() {
  const [month, setMonth] = useState(currentMonth);
  const [report, setReport] = useState<PortalMonthlyReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pdfBusy, setPdfBusy] = useState(false);
  const options = useMemo(() => monthOptions(), []);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError("");
    portalApi
      .report(month)
      .then((r) => {
        if (alive) setReport(r);
      })
      .catch((e) => {
        if (alive) setError(e?.message || "Failed to load report");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [month]);

  const downloadPdf = async () => {
    try {
      setPdfBusy(true);
      setError("");
      const blob = await portalApi.reportPdf(month);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `monthly-report-${month}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e: any) {
      setError(e?.message || "Failed to download PDF");
    } finally {
      setPdfBusy(false);
    }
  };

  return (
    <Box>
      <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ sm: "center" }} spacing={2} sx={{ mb: 2 }}>
        <Typography variant="h5" fontWeight={700}>
          Monthly report
        </Typography>
        <Stack direction="row" spacing={1.5} alignItems="center">
          <TextField
            select
            size="small"
            label="Month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            sx={{ minWidth: 180 }}
          >
            {options.map((ym) => (
              <MenuItem key={ym} value={ym}>
                {monthLabel(ym)}
              </MenuItem>
            ))}
          </TextField>
          <Button
            variant="outlined"
            startIcon={<PictureAsPdf />}
            onClick={downloadPdf}
            disabled={pdfBusy || loading}
            sx={{ textTransform: "none" }}
          >
            {pdfBusy ? "Preparing…" : "Download PDF"}
          </Button>
        </Stack>
      </Stack>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {loading ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}>
          <CircularProgress />
        </Box>
      ) : !report ? null : (
        <Stack spacing={2}>
          <Typography color="text.secondary">
            {report.period.label} · {report.client.name}
          </Typography>

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(4, 1fr)" },
              gap: 1.5,
            }}
          >
            {[
              { label: "Tasks completed", value: String(report.work.tasksCompleted) },
              { label: "Deliverables", value: String(report.work.deliverablesShipped) },
              { label: "Hours logged", value: String(report.work.hoursLogged) },
              {
                label: "Invoiced",
                value: money(report.billing.invoicedTotal, report.billing.currency),
              },
            ].map((c) => (
              <Card key={c.label} sx={{ p: 2 }}>
                <Typography variant="caption" color="text.secondary">
                  {c.label}
                </Typography>
                <Typography variant="h6" fontWeight={700}>
                  {c.value}
                </Typography>
              </Card>
            ))}
          </Box>

          <Card sx={{ p: 2 }}>
            <Typography fontWeight={700} sx={{ mb: 1.5 }}>
              Projects & progress
            </Typography>
            {report.projects.length === 0 ? (
              <Typography color="text.secondary">No projects yet.</Typography>
            ) : (
              <Stack spacing={1}>
                {report.projects.map((p) => (
                  <Stack key={p.name} direction="row" justifyContent="space-between" alignItems="center">
                    <Box>
                      <Typography fontWeight={600}>{p.name}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        {p.status}
                        {p.dueAt ? ` · due ${p.dueAt}` : ""}
                      </Typography>
                    </Box>
                    <Typography fontWeight={700}>{p.progress}%</Typography>
                  </Stack>
                ))}
              </Stack>
            )}
          </Card>

          <Card sx={{ p: 2 }}>
            <Typography fontWeight={700} sx={{ mb: 1.5 }}>
              Tasks completed
            </Typography>
            {report.work.completedTasks.length === 0 ? (
              <Typography color="text.secondary">None this month.</Typography>
            ) : (
              <Stack spacing={1}>
                {report.work.completedTasks.map((t, i) => (
                  <Typography key={`${t.title}-${i}`} variant="body2">
                    <strong>{t.title}</strong> · {t.project} · {t.completedAt}
                  </Typography>
                ))}
              </Stack>
            )}
          </Card>

          <Card sx={{ p: 2 }}>
            <Typography fontWeight={700} sx={{ mb: 1.5 }}>
              Deliverables
            </Typography>
            {report.work.deliverables.length === 0 ? (
              <Typography color="text.secondary">None this month.</Typography>
            ) : (
              <Stack spacing={1}>
                {report.work.deliverables.map((d, i) => (
                  <Typography key={`${d.title}-${i}`} variant="body2">
                    <strong>{d.title}</strong> · {d.project} · {d.approved ? "Approved" : "Shipped"}
                  </Typography>
                ))}
              </Stack>
            )}
          </Card>

          <Card sx={{ p: 2 }}>
            <Typography fontWeight={700} sx={{ mb: 0.5 }}>
              Invoicing
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
              Paid this month: {money(report.billing.paidTotal, report.billing.currency)} · Billable hours:{" "}
              {report.work.billableHours}
            </Typography>
            {report.billing.invoices.length === 0 ? (
              <Typography color="text.secondary">No invoices this month.</Typography>
            ) : (
              <Stack spacing={1}>
                {report.billing.invoices.map((inv) => (
                  <Stack key={inv.number} direction="row" justifyContent="space-between">
                    <Typography variant="body2">
                      {inv.number} · {inv.status} · {inv.issuedOn}
                    </Typography>
                    <Typography variant="body2" fontWeight={600}>
                      {money(inv.total, report.billing.currency)}
                    </Typography>
                  </Stack>
                ))}
              </Stack>
            )}
          </Card>
        </Stack>
      )}
    </Box>
  );
}
