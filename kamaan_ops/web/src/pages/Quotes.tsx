import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box,
  Typography,
  Button,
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
import { Search, Refresh, Add as AddIcon, Edit } from "@mui/icons-material";
import { quotesApi } from "../utils/api";
import { formatMoney } from "../utils/invoiceCurrency";
import { StatusPill, type StatusPillTone } from "../components/StatusPill";

interface QuoteRow {
  id: string;
  quoteNumber: string;
  title: string;
  status: "DRAFT" | "SENT" | "ACCEPTED" | "DECLINED" | "EXPIRED";
  totalCents: number;
  currency: string;
  updatedAt: string;
  convertedInvoiceId?: string | null;
  client: { id: string; displayName: string } | null;
}

const STATUS_STYLE: Record<string, { tone: StatusPillTone; label: string }> = {
  DRAFT: { tone: "neutral", label: "Draft" },
  SENT: { tone: "blue", label: "Sent" },
  ACCEPTED: { tone: "green", label: "Accepted" },
  DECLINED: { tone: "red", label: "Declined" },
  EXPIRED: { tone: "neutral", label: "Expired" },
};

export default function Quotes() {
  const navigate = useNavigate();
  const [quotes, setQuotes] = useState<QuoteRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = (await quotesApi.list()) as QuoteRow[];
      setQuotes(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load quotes");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return quotes;
    return quotes.filter((row) =>
      [row.quoteNumber, row.title, row.client?.displayName, row.status].join(" ").toLowerCase().includes(q)
    );
  }, [quotes, search]);

  if (loading && quotes.length === 0) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 10 }}>
        <CircularProgress sx={{ color: "#1e3a5f" }} />
      </Box>
    );
  }

  return (
    <Box sx={{ width: "100%", maxWidth: "100%", minWidth: 0, boxSizing: "border-box" }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 2, mb: 3 }}>
        <Box>
          <Typography variant="h4" fontWeight={700} sx={{ color: "text.primary", letterSpacing: "-0.02em" }}>
            Quotes
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Estimates you send to clients — accept and convert them into invoices
          </Typography>
        </Box>
        <Stack direction="row" spacing={1} alignItems="center">
          <Tooltip title="Refresh">
            <IconButton onClick={() => load()} size="small" sx={{ color: "text.secondary" }}>
              <Refresh />
            </IconButton>
          </Tooltip>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => navigate("/app/quotes/new")}
            sx={{
              textTransform: "none",
              fontWeight: 600,
              px: 2.5,
              bgcolor: "#1e3a5f",
              boxShadow: "none",
              "&:hover": { bgcolor: "#152a45", boxShadow: "none" },
            }}
          >
            New quote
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
            placeholder="Search quotes…"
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
              <col style={{ width: "28%" }} />
              <col style={{ width: "22%" }} />
              <col style={{ width: "14%" }} />
              <col style={{ width: "16%" }} />
              <col style={{ width: "12%" }} />
              <col style={{ width: "8%" }} />
            </colgroup>
            <TableHead>
              <TableRow sx={{ bgcolor: "action.hover" }}>
                <TableCell sx={{ fontWeight: 600, fontSize: "0.75rem", color: "text.secondary" }}>Quote</TableCell>
                <TableCell sx={{ fontWeight: 600, fontSize: "0.75rem", color: "text.secondary" }}>Customer</TableCell>
                <TableCell sx={{ fontWeight: 600, fontSize: "0.75rem", color: "text.secondary" }}>Status</TableCell>
                <TableCell sx={{ fontWeight: 600, fontSize: "0.75rem", color: "text.secondary" }}>Last updated</TableCell>
                <TableCell align="right" sx={{ fontWeight: 600, fontSize: "0.75rem", color: "text.secondary" }}>
                  Total
                </TableCell>
                <TableCell align="right" sx={{ fontWeight: 600, fontSize: "0.75rem", color: "text.secondary" }} />
              </TableRow>
            </TableHead>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6}>
                    <Typography variant="body2" color="text.secondary" sx={{ py: 3 }}>
                      {quotes.length === 0
                        ? "No quotes yet. Create a new quote to send a client an estimate."
                        : "No quotes match your search."}
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((row) => {
                  const s = STATUS_STYLE[row.status] ?? STATUS_STYLE.DRAFT;
                  return (
                    <TableRow
                      key={row.id}
                      hover
                      sx={{ cursor: "pointer", "&:last-child td": { borderBottom: 0 } }}
                      onClick={() => navigate(`/app/quotes/${row.id}`)}
                    >
                      <TableCell>
                        <Typography variant="body2" fontWeight={600} noWrap title={row.title || row.quoteNumber}>
                          {row.title?.trim() || row.quoteNumber}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" noWrap display="block">
                          {row.quoteNumber}
                          {row.convertedInvoiceId ? (
                            <>
                              {" · "}
                              <Box
                                component="span"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  navigate(`/app/invoices/${row.convertedInvoiceId}`);
                                }}
                                sx={{ color: "primary.main", textDecoration: "underline", cursor: "pointer" }}
                              >
                                converted → view invoice
                              </Box>
                            </>
                          ) : (
                            ""
                          )}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" color="text.secondary" noWrap>
                          {row.client?.displayName ?? "—"}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <StatusPill label={s.label} tone={s.tone} />
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" color="text.secondary">
                          {new Date(row.updatedAt).toLocaleDateString(undefined, { dateStyle: "medium" } as Intl.DateTimeFormatOptions)}
                        </Typography>
                      </TableCell>
                      <TableCell align="right">
                        <Typography variant="body2" fontWeight={600}>
                          {formatMoney(row.totalCents, row.currency)}
                        </Typography>
                      </TableCell>
                      <TableCell align="right" onClick={(e) => e.stopPropagation()}>
                        <Tooltip title="Open">
                          <IconButton size="small" onClick={() => navigate(`/app/quotes/${row.id}`)} aria-label="Open quote">
                            <Edit fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
    </Box>
  );
}
