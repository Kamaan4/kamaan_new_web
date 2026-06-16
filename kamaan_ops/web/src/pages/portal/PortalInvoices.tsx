import React, { useEffect, useState } from "react";
import { Box, Typography, Card, Stack, Chip, CircularProgress, Alert } from "@mui/material";
import { portalApi, PortalInvoice } from "../../utils/portalApi";

function money(cents: number, currency: string) {
  try { return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(cents / 100); }
  catch { return `${(cents / 100).toFixed(2)} ${currency}`; }
}

const STATUS_COLOR: Record<string, "default" | "success" | "warning" | "error" | "info"> = {
  SENT: "info", PAID: "success", OVERDUE: "error", CANCELLED: "default",
};

export default function PortalInvoices() {
  const [invoices, setInvoices] = useState<PortalInvoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    portalApi.invoices().then(setInvoices).catch((e) => setError(e?.message || "Failed")).finally(() => setLoading(false));
  }, []);

  return (
    <Box>
      <Typography variant="h5" fontWeight={700} sx={{ mb: 2 }}>Invoices</Typography>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {loading ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}><CircularProgress /></Box>
      ) : invoices.length === 0 ? (
        <Card sx={{ p: 4, textAlign: "center", color: "text.secondary" }}>No invoices yet.</Card>
      ) : (
        <Stack spacing={1.5}>
          {invoices.map((inv) => (
            <Card key={inv.id} sx={{ p: 2 }}>
              <Stack direction="row" alignItems="center" justifyContent="space-between">
                <Box>
                  <Typography fontWeight={600}>{inv.invoiceNumber}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    Issued {new Date(inv.issueDate).toLocaleDateString()}
                    {inv.dueDate ? ` · Due ${new Date(inv.dueDate).toLocaleDateString()}` : ""}
                  </Typography>
                </Box>
                <Stack direction="row" spacing={1.5} alignItems="center">
                  <Chip size="small" color={STATUS_COLOR[inv.status] || "default"} label={inv.status} />
                  <Box sx={{ textAlign: "right" }}>
                    <Typography fontWeight={600}>{money(inv.totalCents, inv.currency)}</Typography>
                    {inv.dueCents > 0 && inv.status !== "PAID" && (
                      <Typography variant="caption" color="error">{money(inv.dueCents, inv.currency)} due</Typography>
                    )}
                  </Box>
                </Stack>
              </Stack>
            </Card>
          ))}
        </Stack>
      )}
    </Box>
  );
}
