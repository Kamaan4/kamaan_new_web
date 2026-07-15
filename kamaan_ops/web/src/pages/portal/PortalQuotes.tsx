import React, { useEffect, useState } from "react";
import { Box, Typography, Card, Stack, Chip, CircularProgress, Alert, Button } from "@mui/material";
import { portalApi, PortalQuote } from "../../utils/portalApi";

function money(cents: number, currency: string) {
  try { return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(cents / 100); }
  catch { return `${(cents / 100).toFixed(2)} ${currency}`; }
}

export default function PortalQuotes() {
  const [quotes, setQuotes] = useState<PortalQuote[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const reload = () => {
    setLoading(true);
    portalApi.quotes().then(setQuotes).catch((e) => setError(e?.message || "Failed")).finally(() => setLoading(false));
  };

  useEffect(() => { reload(); }, []);

  const decide = async (id: string, action: "approve" | "decline") => {
    try {
      setBusyId(id);
      setError("");
      const updated = action === "approve" ? await portalApi.approveQuote(id) : await portalApi.declineQuote(id);
      setQuotes((prev) => prev.map((q) => (q.id === id ? updated : q)));
    } catch (e: any) {
      setError(e?.message || "Failed to update quote");
    } finally {
      setBusyId(null);
    }
  };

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
              <Stack direction={{ xs: "column", sm: "row" }} alignItems={{ sm: "center" }} justifyContent="space-between" spacing={1.5}>
                <Box>
                  <Typography fontWeight={600}>{q.quoteNumber}{q.title ? ` · ${q.title}` : ""}</Typography>
                  <Typography variant="body2" color="text.secondary">{new Date(q.issueDate).toLocaleDateString()}</Typography>
                </Box>
                <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap">
                  <Chip size="small" label={q.status} />
                  <Typography fontWeight={600}>{money(q.totalCents, q.currency)}</Typography>
                  {q.status === "SENT" && (
                    <>
                      <Button size="small" variant="contained" disabled={busyId === q.id} onClick={() => decide(q.id, "approve")} sx={{ textTransform: "none" }}>
                        Approve
                      </Button>
                      <Button size="small" variant="outlined" color="error" disabled={busyId === q.id} onClick={() => decide(q.id, "decline")} sx={{ textTransform: "none" }}>
                        Decline
                      </Button>
                    </>
                  )}
                </Stack>
              </Stack>
            </Card>
          ))}
        </Stack>
      )}
    </Box>
  );
}
