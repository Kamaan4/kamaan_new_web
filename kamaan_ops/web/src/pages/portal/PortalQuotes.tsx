import React, { useEffect, useState } from "react";
import { Box, Typography, Card, Stack, Chip, CircularProgress, Alert } from "@mui/material";
import { portalApi, PortalQuote } from "../../utils/portalApi";

function money(cents: number, currency: string) {
  try { return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(cents / 100); }
  catch { return `${(cents / 100).toFixed(2)} ${currency}`; }
}

export default function PortalQuotes() {
  const [quotes, setQuotes] = useState<PortalQuote[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    portalApi.quotes().then(setQuotes).catch((e) => setError(e?.message || "Failed")).finally(() => setLoading(false));
  }, []);

  return (
    <Box>
      <Typography variant="h5" fontWeight={700} sx={{ mb: 2 }}>Quotes</Typography>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {loading ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}><CircularProgress /></Box>
      ) : quotes.length === 0 ? (
        <Card sx={{ p: 4, textAlign: "center", color: "text.secondary" }}>No quotes yet.</Card>
      ) : (
        <Stack spacing={1.5}>
          {quotes.map((q) => (
            <Card key={q.id} sx={{ p: 2 }}>
              <Stack direction="row" alignItems="center" justifyContent="space-between">
                <Box>
                  <Typography fontWeight={600}>{q.quoteNumber}{q.title ? ` · ${q.title}` : ""}</Typography>
                  <Typography variant="body2" color="text.secondary">{new Date(q.issueDate).toLocaleDateString()}</Typography>
                </Box>
                <Stack direction="row" spacing={1.5} alignItems="center">
                  <Chip size="small" label={q.status} />
                  <Typography fontWeight={600}>{money(q.totalCents, q.currency)}</Typography>
                </Stack>
              </Stack>
            </Card>
          ))}
        </Stack>
      )}
    </Box>
  );
}
