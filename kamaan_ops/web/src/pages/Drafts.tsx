import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box,
  Typography,
  Button,
  Chip,
  Alert,
  CircularProgress,
  TextField,
  InputAdornment,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  IconButton,
  Tooltip,
  Stack,
} from "@mui/material";
import {
  Search,
  Refresh,
  Edit,
  Description,
  Receipt,
} from "@mui/icons-material";
import { apiRequest, quotesApi } from "../utils/api";
import { isInvoiceDraft } from "../utils/invoiceGrouping";

interface InvoiceRow {
  id: string;
  invoiceNumber: string;
  status: string;
  totalCents: number;
  currency: string;
  updatedAt: string;
  client: { displayName: string } | null;
}

interface QuoteRow {
  id: string;
  quoteNumber: string;
  title: string;
  status: string;
  totalCents: number;
  currency: string;
  updatedAt: string;
  issueDate: string;
  client: { id: string; displayName: string } | null;
}

type DraftKind = "invoice" | "quote";

interface UnifiedDraft {
  kind: DraftKind;
  id: string;
  updatedAt: string;
  label: string;
  subtitle: string;
  clientName: string;
  totalCents: number;
  currency: string;
}

export default function Drafts() {
  const navigate = useNavigate();
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [quotes, setQuotes] = useState<QuoteRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [invData, quoteData] = await Promise.all([
        apiRequest<InvoiceRow[]>("/invoices"),
        quotesApi.list() as Promise<QuoteRow[]>,
      ]);
      setInvoices(invData);
      setQuotes(quoteData);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load drafts");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const rows = useMemo((): UnifiedDraft[] => {
    const invDrafts: UnifiedDraft[] = invoices
      .filter((inv) => isInvoiceDraft(inv))
      .map((inv) => ({
        kind: "invoice",
        id: inv.id,
        updatedAt: inv.updatedAt,
        label: inv.invoiceNumber,
        subtitle: "Invoice draft",
        clientName: inv.client?.displayName ?? "—",
        totalCents: inv.totalCents,
        currency: inv.currency,
      }));

    const quoteDrafts: UnifiedDraft[] = quotes
      .filter((q) => q.status === "DRAFT")
      .map((q) => ({
        kind: "quote",
        id: q.id,
        updatedAt: q.updatedAt,
        label: q.title?.trim() || q.quoteNumber,
        subtitle: q.quoteNumber,
        clientName: q.client?.displayName ?? "—",
        totalCents: q.totalCents,
        currency: q.currency,
      }));

    const merged = [...invDrafts, ...quoteDrafts];
    merged.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    return merged;
  }, [invoices, quotes]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => {
      const blob = [r.label, r.subtitle, r.clientName, r.kind].join(" ").toLowerCase();
      return blob.includes(q);
    });
  }, [rows, search]);

  const fmt = (cents: number, currency: string) =>
    (cents / 100).toLocaleString("en-US", {
      style: "currency",
      currency: currency || "USD",
    });

  const openDraft = (r: UnifiedDraft) => {
    if (r.kind === "invoice") navigate(`/app/invoices/${r.id}`);
    else navigate(`/app/quotes/${r.id}`);
  };

  if (loading && invoices.length === 0 && quotes.length === 0) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 10 }}>
        <CircularProgress sx={{ color: "#1e3a5f" }} />
      </Box>
    );
  }

  return (
    <Box sx={{ width: "100%", maxWidth: "100%", minWidth: 0, boxSizing: "border-box" }}>
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          flexWrap: "wrap",
          gap: 2,
          mb: 3,
        }}
      >
        <Box>
          <Typography variant="h4" fontWeight={700} sx={{ color: "text.primary", letterSpacing: "-0.02em" }}>
            Drafts
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Invoice and quote drafts in one place
          </Typography>
        </Box>
        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
          <Tooltip title="Refresh">
            <IconButton onClick={() => load()} aria-label="Refresh" size="small" sx={{ color: "text.secondary" }}>
              <Refresh />
            </IconButton>
          </Tooltip>
          <Button
            variant="outlined"
            startIcon={<Description />}
            onClick={() => navigate("/app/quotes/new")}
            sx={{ textTransform: "none", fontWeight: 600, borderColor: "divider", color: "#1e3a5f" }}
          >
            New quote
          </Button>
          <Button
            variant="contained"
            startIcon={<Receipt />}
            onClick={() => navigate("/app/invoices/new")}
            sx={{
              textTransform: "none",
              fontWeight: 600,
              px: 2.5,
              bgcolor: "#1e3a5f",
              boxShadow: "none",
              "&:hover": { bgcolor: "#152a45", boxShadow: "none" },
            }}
          >
            New invoice
          </Button>
        </Stack>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <Paper variant="outlined" sx={{ borderRadius: 2, borderColor: "divider", overflow: "hidden" }}>
        <Box sx={{ p: 2, borderBottom: "1px solid #e8eaed", bgcolor: "action.hover" }}>
          <TextField
            size="small"
            placeholder="Search drafts…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Search sx={{ color: "text.secondary", fontSize: 20 }} />
                </InputAdornment>
              ),
            }}
            sx={{ maxWidth: 360, bgcolor: "background.paper" }}
            fullWidth
          />
        </Box>
        <TableContainer>
          <Table size="small" sx={{ tableLayout: "fixed" }}>
            <colgroup>
              <col style={{ width: "12%" }} />
              <col style={{ width: "28%" }} />
              <col style={{ width: "22%" }} />
              <col style={{ width: "14%" }} />
              <col style={{ width: "12%" }} />
              <col style={{ width: "12%" }} />
            </colgroup>
            <TableHead>
              <TableRow sx={{ bgcolor: "action.hover" }}>
                <TableCell sx={{ fontWeight: 600, fontSize: "0.75rem", color: "text.secondary" }}>Type</TableCell>
                <TableCell sx={{ fontWeight: 600, fontSize: "0.75rem", color: "text.secondary" }}>Document</TableCell>
                <TableCell sx={{ fontWeight: 600, fontSize: "0.75rem", color: "text.secondary" }}>Customer</TableCell>
                <TableCell sx={{ fontWeight: 600, fontSize: "0.75rem", color: "text.secondary" }}>Last updated</TableCell>
                <TableCell align="right" sx={{ fontWeight: 600, fontSize: "0.75rem", color: "text.secondary" }}>
                  Amount
                </TableCell>
                <TableCell align="right" sx={{ fontWeight: 600, fontSize: "0.75rem", color: "text.secondary" }}>
                  {" "}
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6}>
                    <Typography variant="body2" color="text.secondary" sx={{ py: 3 }}>
                      {rows.length === 0
                        ? "No drafts yet. Create a new invoice or quote to get started."
                        : "No drafts match your search."}
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((r) => (
                  <TableRow
                    key={`${r.kind}-${r.id}`}
                    hover
                    sx={{ cursor: "pointer", "&:last-child td": { borderBottom: 0 } }}
                    onClick={() => openDraft(r)}
                  >
                    <TableCell>
                      <Chip
                        size="small"
                        label={r.kind === "invoice" ? "Invoice" : "Quote"}
                        sx={{
                          fontWeight: 600,
                          fontSize: "0.7rem",
                          height: 24,
                          bgcolor: r.kind === "invoice" ? "#ede9fe" : "#e0f2fe",
                          color: r.kind === "invoice" ? "#5b21b6" : "#0369a1",
                        }}
                      />
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" fontWeight={600} noWrap title={r.label}>
                        {r.label}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" noWrap display="block" title={r.subtitle}>
                        {r.subtitle}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" color="text.secondary" noWrap>
                        {r.clientName}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" color="text.secondary">
                        {new Date(r.updatedAt).toLocaleString(undefined, {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </Typography>
                    </TableCell>
                    <TableCell align="right">
                      <Typography variant="body2" fontWeight={600}>
                        {fmt(r.totalCents, r.currency)}
                      </Typography>
                    </TableCell>
                    <TableCell align="right" onClick={(e) => e.stopPropagation()}>
                      <Tooltip title="Edit">
                        <IconButton size="small" onClick={() => openDraft(r)} aria-label="Edit draft">
                          <Edit fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
    </Box>
  );
}
