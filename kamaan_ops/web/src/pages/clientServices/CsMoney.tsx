import React from "react";
import { useNavigate } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  MenuItem,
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
import { clientsApi, csApi, type CsMoney } from "../../utils/api";
import { formatMoney } from "../../utils/invoiceCurrency";
import { StatusPill, type StatusPillTone } from "../../components/StatusPill";
import { errorMessage, type SectionProps } from "./sections";

const INVOICE_STATUS: Record<string, { tone: StatusPillTone; label: string }> = {
  DRAFT: { tone: "neutral", label: "Draft" },
  SENT: { tone: "blue", label: "Issued" },
  PAID: { tone: "green", label: "Paid" },
  OVERDUE: { tone: "red", label: "Overdue" },
  CANCELLED: { tone: "neutral", label: "Cancelled" },
};
const QUOTE_STATUS: Record<string, { tone: StatusPillTone; label: string }> = {
  DRAFT: { tone: "neutral", label: "Draft" },
  SENT: { tone: "blue", label: "Sent" },
  ACCEPTED: { tone: "green", label: "Accepted" },
  DECLINED: { tone: "red", label: "Declined" },
  EXPIRED: { tone: "neutral", label: "Expired" },
};
const pill = (map: typeof INVOICE_STATUS, status: string) => map[status] ?? { tone: "neutral" as StatusPillTone, label: status };
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString() : "—");

/**
 * Client services › Invoices & quotes — a read-only copy of the linked agency
 * client's billing. The master records stay in Agency mode; rows open them there.
 */
export default function Money({ client, canManage, reload }: SectionProps) {
  const navigate = useNavigate();
  const [data, setData] = React.useState<CsMoney | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [agencyClients, setAgencyClients] = React.useState<{ id: string; displayName: string }[]>([]);
  const [pick, setPick] = React.useState("");

  const load = React.useCallback(async () => {
    try {
      setError(null);
      setData(await csApi.money(client.id));
    } catch (e: unknown) {
      setError(errorMessage(e, "Failed to load invoices and quotes"));
    }
  }, [client.id]);

  React.useEffect(() => {
    setData(null);
    load();
  }, [load, client.linkedClient?.id]);

  const unlinked = data?.linked === false;
  React.useEffect(() => {
    if (unlinked) clientsApi.list().then((r) => setAgencyClients(Array.isArray(r) ? r : [])).catch(() => {});
  }, [unlinked]);

  const setLink = async (linkedClientId: string | null) => {
    try {
      setBusy(true);
      setError(null);
      await csApi.saveClient(client.id, { linkedClientId });
      await reload();
      await load();
    } catch (e: unknown) {
      setError(errorMessage(e, "Failed to update the link"));
    } finally {
      setBusy(false);
    }
  };

  if (!data && !error) return <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}><CircularProgress /></Box>;

  return (
    <Stack spacing={3}>
      {error && <Alert severity="error">{error}</Alert>}

      {data?.linked === false && (
        <Card>
          <CardContent>
            <Typography variant="h6" fontWeight={700}>Not linked to an agency client</Typography>
            <Typography color="text.secondary" sx={{ mt: 0.5, maxWidth: 560 }}>
              Link this profile to the client's record on the Agency side to see their invoices and quotes here.
              Nothing is copied or changed; this is a window onto the same records.
            </Typography>
            {canManage && (
              <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mt: 2 }}>
                <TextField select label="Agency client" value={pick} onChange={(e) => setPick(e.target.value)} sx={{ minWidth: 260 }}>
                  {agencyClients.length === 0 && <MenuItem value="" disabled>No agency clients found</MenuItem>}
                  {agencyClients.map((c) => <MenuItem key={c.id} value={c.id}>{c.displayName}</MenuItem>)}
                </TextField>
                <Button variant="contained" disabled={!pick || busy} onClick={() => setLink(pick)}>Link</Button>
              </Stack>
            )}
          </CardContent>
        </Card>
      )}

      {data?.linked && (
        <>
          <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1.5}>
            <Typography color="text.secondary" sx={{ maxWidth: 620 }}>
              A read-only copy of {data.client.displayName}
              {data.client.clientNumber ? ` (${data.client.clientNumber})` : ""} from the Agency side. To create or edit, open the record there.
            </Typography>
            <Stack direction="row" spacing={1.5}>
              <Button variant="outlined" onClick={() => navigate(`/app/clients/${data.client.id}`)}>Open in Agency</Button>
              {canManage && (
                <Button color="inherit" disabled={busy} onClick={() => window.confirm("Unlink this profile from the agency client?") && setLink(null)}>
                  Unlink
                </Button>
              )}
            </Stack>
          </Stack>

          <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 2 }}>
            {[
              { label: "Invoiced", cents: data.financial.totalInvoicedCents },
              { label: "Paid", cents: data.financial.totalPaidCents },
              { label: "Outstanding", cents: data.financial.outstandingCents },
              { label: "Overdue", cents: data.financial.overdueCents },
            ].map((k) => (
              <Card key={k.label}>
                <CardContent>
                  <Typography variant="overline" color="text.secondary">{k.label}</Typography>
                  <Typography variant="h5" fontWeight={700}>{formatMoney(k.cents, data.currency)}</Typography>
                </CardContent>
              </Card>
            ))}
          </Box>

          <TableContainer component={Card}>
            <Typography variant="h6" fontWeight={700} sx={{ px: 2, pt: 2 }}>Invoices</Typography>
            <Table>
              <TableHead>
                <TableRow><TableCell>Invoice</TableCell><TableCell>Status</TableCell><TableCell>Issued</TableCell><TableCell>Due</TableCell><TableCell align="right">Total</TableCell><TableCell align="right">Paid</TableCell></TableRow>
              </TableHead>
              <TableBody>
                {data.invoices.length === 0 && <TableRow><TableCell colSpan={6}><Typography color="text.secondary">No invoices yet.</Typography></TableCell></TableRow>}
                {data.invoices.map((inv) => {
                  const s = pill(INVOICE_STATUS, inv.status);
                  return (
                    <TableRow key={inv.id} hover sx={{ cursor: "pointer" }} onClick={() => navigate(`/app/invoices/${inv.id}`)}>
                      <TableCell><Typography fontWeight={600}>{inv.invoiceNumber}</Typography></TableCell>
                      <TableCell><StatusPill label={s.label} tone={s.tone} /></TableCell>
                      <TableCell>{day(inv.issueDate)}</TableCell>
                      <TableCell>{day(inv.dueDate)}</TableCell>
                      <TableCell align="right">{formatMoney(inv.totalCents, inv.currency)}</TableCell>
                      <TableCell align="right">{formatMoney(inv.amountPaidCents, inv.currency)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>

          <TableContainer component={Card}>
            <Typography variant="h6" fontWeight={700} sx={{ px: 2, pt: 2 }}>Quotes</Typography>
            <Table>
              <TableHead>
                <TableRow><TableCell>Quote</TableCell><TableCell>Title</TableCell><TableCell>Status</TableCell><TableCell>Issued</TableCell><TableCell align="right">Total</TableCell></TableRow>
              </TableHead>
              <TableBody>
                {data.quotes.length === 0 && <TableRow><TableCell colSpan={5}><Typography color="text.secondary">No quotes yet.</Typography></TableCell></TableRow>}
                {data.quotes.map((q) => {
                  const s = pill(QUOTE_STATUS, q.status);
                  return (
                    <TableRow key={q.id} hover sx={{ cursor: "pointer" }} onClick={() => navigate(`/app/quotes/${q.id}`)}>
                      <TableCell><Typography fontWeight={600}>{q.quoteNumber}</Typography></TableCell>
                      <TableCell>{q.title || "—"}</TableCell>
                      <TableCell><StatusPill label={s.label} tone={s.tone} /></TableCell>
                      <TableCell>{day(q.issueDate)}</TableCell>
                      <TableCell align="right">{formatMoney(q.totalCents, q.currency)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </>
      )}
    </Stack>
  );
}
