import React, { useMemo, useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box,
  Typography,
  Button,
  Chip,
  IconButton,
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
  Checkbox,
  Avatar,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Tooltip,
  Stack,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from "@mui/material";
import {
  Add as AddIcon,
  Edit,
  PictureAsPdf,
  Visibility,
  Search,
  FilterList,
  Refresh,
  FileDownload,
  MoreHoriz,
  ExpandMore,
  PaidOutlined,
  WarningAmber,
  Description,
  AccountBalanceWallet,
  PieChart,
  DeleteOutline,
} from "@mui/icons-material";
import { apiRequest, invoicePdfUrl } from "../utils/api";
import {
  classifyInvoice,
  isInvoiceDraft,
  GROUP_ORDER,
  GROUP_LABELS,
  type InvoiceGroupId,
} from "../utils/invoiceGrouping";

/** Drafts have a dedicated page, so the Invoices list shows only finalized statuses. */
const DISPLAY_GROUPS: InvoiceGroupId[] = GROUP_ORDER.filter((g) => g !== "draft");

interface ContactRow {
  id?: string;
  firstName: string;
  lastName: string;
  email: string;
  isPrimaryContact?: boolean;
}

interface Client {
  id: string;
  displayName: string;
  contacts?: ContactRow[];
}

interface InvoiceItem {
  id: string;
  sortOrder: number;
  description: string;
  quantity: number;
  unitPriceCents: number;
  lineTotalCents: number;
}

interface Invoice {
  id: string;
  invoiceNumber: string;
  issueDate: string;
  dueDate: string | null;
  status: "DRAFT" | "SENT" | "PAID" | "OVERDUE" | "CANCELLED";
  currency: string;
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
  amountPaidCents?: number;
  tags?: string | null;
  client: Client | null;
  items: InvoiceItem[];
}

function stringAvatar(name: string) {
  const parts = name.trim().split(/\s+/);
  const s = parts.length >= 2 ? `${parts[0][0]}${parts[1][0]}` : name.slice(0, 2).toUpperCase();
  return s.toUpperCase();
}

function tagColor(i: number) {
  const colors = ["#fce7f3", "#dcfce7", "#dbeafe", "#ffedd5", "#f3e8ff"];
  return colors[i % colors.length];
}

/** Shared column geometry so every status table aligns on the page (table-layout: fixed + colgroup). */
const INVOICE_TABLE_MIN_WIDTH = 1120;

function InvoiceTableColgroup() {
  /* Percentages sum to 100% so every accordion table shares identical column alignment. */
  return (
    <colgroup>
      <col style={{ width: "3%" }} />
      <col style={{ width: "11%" }} />
      <col style={{ width: "15%" }} />
      <col style={{ width: "16%" }} />
      <col style={{ width: "14%" }} />
      <col style={{ width: "10%" }} />
      <col style={{ width: "8%" }} />
      <col style={{ width: "14%" }} />
      <col style={{ width: "9%" }} />
    </colgroup>
  );
}

const headCellSx = { fontWeight: 600, fontSize: "0.75rem", color: "text.secondary" };

const statConfig: Record<
  InvoiceGroupId,
  { icon: React.ReactNode; color: string; bg: string }
> = {
  unpaid: { icon: <AccountBalanceWallet sx={{ fontSize: 22 }} />, color: "#2563eb", bg: "#eff6ff" },
  paid: { icon: <PaidOutlined sx={{ fontSize: 22 }} />, color: "#0d9488", bg: "#ccfbf1" },
  partial: { icon: <PieChart sx={{ fontSize: 22 }} />, color: "#16a34a", bg: "#dcfce7" },
  overdue: { icon: <WarningAmber sx={{ fontSize: 22 }} />, color: "#ea580c", bg: "#ffedd5" },
  draft: { icon: <Description sx={{ fontSize: 22 }} />, color: "#7c3aed", bg: "#ede9fe" },
};

export default function Invoices() {
  const navigate = useNavigate();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<Record<InvoiceGroupId, boolean>>({
    unpaid: true,
    paid: true,
    partial: true,
    overdue: true,
    draft: true,
  });
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadInvoices = useCallback(async () => {
    try {
      setLoading(true);
      const data = await apiRequest<Invoice[]>("/invoices");
      setInvoices(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load invoices");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInvoices();
  }, [loadInvoices]);

  // Drafts live on the dedicated Drafts page; never show them on the Invoices list.
  const nonDraftInvoices = useMemo(() => invoices.filter((inv) => !isInvoiceDraft(inv)), [invoices]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return nonDraftInvoices;
    return nonDraftInvoices.filter((inv) => {
      const num = inv.invoiceNumber.toLowerCase();
      const client = inv.client?.displayName?.toLowerCase() ?? "";
      const email =
        inv.client?.contacts?.find((c) => c.isPrimaryContact)?.email ||
        inv.client?.contacts?.[0]?.email ||
        "";
      const tags = (inv.tags || "").toLowerCase();
      return num.includes(q) || client.includes(q) || email.toLowerCase().includes(q) || tags.includes(q);
    });
  }, [nonDraftInvoices, search]);

  const { grouped, cancelled } = useMemo(() => {
    const map: Record<InvoiceGroupId, Invoice[]> = {
      unpaid: [],
      paid: [],
      partial: [],
      overdue: [],
      draft: [],
    };
    const can: Invoice[] = [];
    for (const inv of filtered) {
      if (inv.status === "CANCELLED") {
        can.push(inv);
        continue;
      }
      const g = classifyInvoice(inv);
      if (g) map[g].push(inv);
    }
    return { grouped: map, cancelled: can };
  }, [filtered]);

  const totals = useMemo(() => {
    const t: Record<InvoiceGroupId, number> = {
      unpaid: 0,
      paid: 0,
      partial: 0,
      overdue: 0,
      draft: 0,
    };
    for (const inv of invoices) {
      if (inv.status === "CANCELLED") continue;
      const g = classifyInvoice(inv);
      if (g) t[g] += 1;
    }
    return t;
  }, [invoices]);

  const openPdf = async (id: string) => {
    // Open the tab synchronously (on the click) so it isn't popup-blocked,
    // then redirect it once the short-lived download token resolves.
    const win = window.open("", "_blank", "noopener,noreferrer");
    const url = await invoicePdfUrl(id);
    if (!url) {
      win?.close();
      setError("Please log in to download PDF");
      return;
    }
    if (win) win.location.href = url;
    else window.open(url, "_blank", "noopener,noreferrer");
  };

  const fmt = (cents: number, currency: string) =>
    (cents / 100).toLocaleString("en-US", {
      style: "currency",
      currency: currency || "USD",
    });

  const copyEmail = (email: string) => {
    navigator.clipboard.writeText(email).catch(() => {});
  };

  const toggleSelectOne = (id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const toggleSelectGroup = (rows: Invoice[], checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const inv of rows) {
        if (checked) next.add(inv.id);
        else next.delete(inv.id);
      }
      return next;
    });
  };

  const groupCheckboxState = (rows: Invoice[]) => {
    if (rows.length === 0) return { checked: false, indeterminate: false };
    const n = rows.filter((r) => selectedIds.has(r.id)).length;
    return {
      checked: n === rows.length,
      indeterminate: n > 0 && n < rows.length,
    };
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    try {
      setDeleting(true);
      setError(null);
      await apiRequest<{ deleted: number }>("/invoices/bulk-delete", {
        method: "POST",
        body: JSON.stringify({ ids: Array.from(selectedIds) }),
      });
      setSelectedIds(new Set());
      setDeleteDialogOpen(false);
      await loadInvoices();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to delete invoices");
    } finally {
      setDeleting(false);
    }
  };

  const primaryEmail = (inv: Invoice) => {
    const c = inv.client?.contacts;
    if (!c?.length) return "—";
    const p = c.find((x) => x.isPrimaryContact) || c[0];
    return p?.email || "—";
  };

  const dateRange = (inv: Invoice) => {
    const start = new Date(inv.issueDate);
    const end = inv.dueDate ? new Date(inv.dueDate) : null;
    const opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", year: "numeric" };
    if (!end) return start.toLocaleDateString("en-US", opts);
    return `${start.toLocaleDateString("en-US", opts)} – ${end.toLocaleDateString("en-US", opts)}`;
  };

  if (loading && invoices.length === 0) {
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
            Invoices
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Manage and track all invoices
          </Typography>
        </Box>
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Tooltip title="Coming soon">
            <span>
              <Button variant="outlined" disabled sx={{ textTransform: "none", borderColor: "divider", color: "text.secondary" }}>
                Batch Payment
              </Button>
            </span>
          </Tooltip>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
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
            New Invoice
          </Button>
        </Stack>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {/* Summary cards */}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr 1fr", sm: "repeat(2, 1fr)", lg: "repeat(4, 1fr)" },
          gap: 2,
          mb: 3,
        }}
      >
        {DISPLAY_GROUPS.map((gid) => {
          const cfg = statConfig[gid];
          const count = grouped[gid].length;
          const total = totals[gid];
          const ratio =
            total > 0 ? `${String(count).padStart(2, "0")}/${String(total).padStart(2, "0")}` : `${String(count).padStart(2, "0")}/00`;
          return (
            <Paper
              key={gid}
              variant="outlined"
              sx={{
                p: 2,
                borderRadius: 2,
                borderColor: "divider",
                bgcolor: "background.paper",
                display: "flex",
                alignItems: "center",
                gap: 2,
              }}
            >
              <Box
                sx={{
                  width: 44,
                  height: 44,
                  borderRadius: 2,
                  bgcolor: cfg.bg,
                  color: cfg.color,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {cfg.icon}
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary" fontWeight={600} sx={{ textTransform: "uppercase", fontSize: "0.65rem", letterSpacing: "0.04em" }}>
                  {GROUP_LABELS[gid]}
                </Typography>
                <Typography variant="h6" fontWeight={700} sx={{ color: "text.primary", lineHeight: 1.2 }}>
                  {ratio}
                </Typography>
              </Box>
            </Paper>
          );
        })}
      </Box>

      {/* Toolbar */}
      <Paper variant="outlined" sx={{ borderRadius: 2, borderColor: "divider", mb: 2, px: 2, py: 1.5 }}>
        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1.5 }}>
          <Button size="small" startIcon={<FileDownload />} disabled sx={{ textTransform: "none", color: "text.secondary" }}>
            Export
          </Button>
          {selectedIds.size > 0 && (
            <Button
              size="small"
              color="error"
              variant="outlined"
              startIcon={<DeleteOutline />}
              onClick={() => setDeleteDialogOpen(true)}
              sx={{ textTransform: "none", fontWeight: 600 }}
            >
              Delete ({selectedIds.size})
            </Button>
          )}
          <IconButton size="small" onClick={() => loadInvoices()} sx={{ color: "text.secondary" }}>
            <Refresh />
          </IconButton>
          <Box sx={{ flex: 1 }} />
          <TextField
            size="small"
            placeholder="Search invoices"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            sx={{ minWidth: 220, "& .MuiOutlinedInput-root": { borderRadius: 2, bgcolor: "action.hover" } }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Search sx={{ fontSize: 20, color: "text.secondary" }} />
                </InputAdornment>
              ),
            }}
          />
          <Button size="small" startIcon={<FilterList />} disabled sx={{ textTransform: "none" }}>
            Filter
          </Button>
          <IconButton size="small">
            <MoreHoriz />
          </IconButton>
        </Box>
      </Paper>

      {nonDraftInvoices.length === 0 && !loading ? (
        <Paper variant="outlined" sx={{ borderRadius: 2, p: 6, textAlign: "center", borderColor: "divider" }}>
          <Typography color="text.secondary" gutterBottom>
            No finalized invoices yet
          </Typography>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => navigate("/app/invoices/new")}
            sx={{ mt: 2, bgcolor: "#1e3a5f", textTransform: "none" }}
          >
            Create your first invoice
          </Button>
        </Paper>
      ) : filtered.length === 0 && !loading ? (
        <Paper variant="outlined" sx={{ borderRadius: 2, p: 6, textAlign: "center", borderColor: "divider" }}>
          <Typography color="text.secondary" gutterBottom>
            No invoices match your search.
          </Typography>
          <Button size="small" onClick={() => setSearch("")} sx={{ mt: 1, textTransform: "none" }}>
            Clear search
          </Button>
        </Paper>
      ) : (
        <Stack spacing={1}>
          {DISPLAY_GROUPS.map((gid) => {
            const rows = grouped[gid];
            const label = GROUP_LABELS[gid];
            return (
              <Accordion
                key={gid}
                expanded={expanded[gid]}
                onChange={(_, v) => setExpanded((e) => ({ ...e, [gid]: v }))}
                disableGutters
                elevation={0}
                sx={{
                  border: "1px solid", borderColor: "divider",
                  borderRadius: "12px !important",
                  overflow: "hidden",
                  "&:before": { display: "none" },
                }}
              >
                <AccordionSummary expandIcon={<ExpandMore />} sx={{ bgcolor: "action.hover", minHeight: 52, px: 2 }}>
                  <Typography fontWeight={600} sx={{ flex: 1, color: "text.primary" }}>
                    {label}
                  </Typography>
                  <Chip label={rows.length} size="small" sx={{ fontWeight: 700, bgcolor: "#e8eaed" }} />
                </AccordionSummary>
                <AccordionDetails sx={{ p: 0 }}>
                  {rows.length === 0 ? (
                    <Box sx={{ py: 4, px: 2, textAlign: "center" }}>
                      <Typography variant="body2" color="text.secondary">
                        No {label.toLowerCase()} invoices
                      </Typography>
                    </Box>
                  ) : (
                    <TableContainer sx={{ width: "100%", overflowX: "auto" }}>
                      <Table
                        size="small"
                        sx={{
                          tableLayout: "fixed",
                          width: "100%",
                          minWidth: INVOICE_TABLE_MIN_WIDTH,
                        }}
                      >
                        <InvoiceTableColgroup />
                        <TableHead>
                          <TableRow sx={{ bgcolor: "action.hover" }}>
                            <TableCell padding="checkbox" sx={{ ...headCellSx, borderBottomColor: "#e8eaed" }}>
                              {(() => {
                                const { checked, indeterminate } = groupCheckboxState(rows);
                                return (
                                  <Checkbox
                                    size="small"
                                    checked={checked}
                                    indeterminate={indeterminate}
                                    onChange={(e) => toggleSelectGroup(rows, e.target.checked)}
                                    inputProps={{ "aria-label": `Select all ${label}` }}
                                  />
                                );
                              })()}
                            </TableCell>
                            <TableCell sx={{ ...headCellSx, borderBottomColor: "#e8eaed" }}>Invoice</TableCell>
                            <TableCell sx={{ ...headCellSx, borderBottomColor: "#e8eaed" }}>Customer</TableCell>
                            <TableCell sx={{ ...headCellSx, borderBottomColor: "#e8eaed" }}>Email</TableCell>
                            <TableCell sx={{ ...headCellSx, borderBottomColor: "#e8eaed" }}>Create &amp; end date</TableCell>
                            <TableCell align="right" sx={{ ...headCellSx, borderBottomColor: "#e8eaed" }}>
                              Amount
                            </TableCell>
                            <TableCell align="right" sx={{ ...headCellSx, borderBottomColor: "#e8eaed" }}>
                              Total tax
                            </TableCell>
                            <TableCell sx={{ ...headCellSx, borderBottomColor: "#e8eaed" }}>Tags</TableCell>
                            <TableCell align="right" sx={{ ...headCellSx, borderBottomColor: "#e8eaed" }}>
                              Actions
                            </TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {rows.map((inv) => {
                            const name = inv.client?.displayName || "—";
                            const email = primaryEmail(inv);
                            const tagList = (inv.tags || "")
                              .split(",")
                              .map((t) => t.trim())
                              .filter(Boolean);
                            return (
                              <TableRow
                                key={inv.id}
                                hover
                                sx={{
                                  "& td": {
                                    py: 1.5,
                                    verticalAlign: "middle",
                                    borderColor: "#f1f5f9",
                                  },
                                }}
                              >
                                <TableCell padding="checkbox" onClick={(e) => e.stopPropagation()}>
                                  <Checkbox
                                    size="small"
                                    checked={selectedIds.has(inv.id)}
                                    onChange={(e) => toggleSelectOne(inv.id, e.target.checked)}
                                    inputProps={{ "aria-label": `Select invoice ${inv.invoiceNumber}` }}
                                  />
                                </TableCell>
                                <TableCell sx={{ overflow: "hidden" }}>
                                  <Typography
                                    fontWeight={600}
                                    sx={{ cursor: "pointer", color: "#1e3a5f" }}
                                    onClick={() => navigate(`/app/invoices/${inv.id}`)}
                                    title={inv.invoiceNumber}
                                    noWrap
                                  >
                                    #{inv.invoiceNumber}
                                  </Typography>
                                </TableCell>
                                <TableCell sx={{ overflow: "hidden" }}>
                                  <Box sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0 }}>
                                    <Avatar
                                      sx={{
                                        width: 32,
                                        height: 32,
                                        fontSize: "0.75rem",
                                        bgcolor: "#1e3a5f",
                                        flexShrink: 0,
                                      }}
                                    >
                                      {stringAvatar(name)}
                                    </Avatar>
                                    <Typography variant="body2" noWrap title={name}>
                                      {name}
                                    </Typography>
                                  </Box>
                                </TableCell>
                                <TableCell sx={{ overflow: "hidden" }}>
                                  <Typography variant="body2" noWrap title={email !== "—" ? email : undefined}>
                                    {email}
                                  </Typography>
                                  {email !== "—" && (
                                    <Button size="small" onClick={() => copyEmail(email)} sx={{ textTransform: "none", p: 0, minWidth: 0, fontSize: "0.7rem", display: "block" }}>
                                      Copy
                                    </Button>
                                  )}
                                </TableCell>
                                <TableCell sx={{ overflow: "hidden" }}>
                                  <Typography variant="body2" sx={{ whiteSpace: "nowrap" }}>
                                    {dateRange(inv)}
                                  </Typography>
                                </TableCell>
                                <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                                  <Typography fontWeight={600}>{fmt(inv.totalCents, inv.currency)}</Typography>
                                </TableCell>
                                <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>{fmt(inv.taxCents, inv.currency)}</TableCell>
                                <TableCell sx={{ overflow: "hidden" }}>
                                  <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5 }}>
                                    {tagList.length === 0 ? (
                                      <Typography variant="caption" color="text.secondary">
                                        —
                                      </Typography>
                                    ) : (
                                      tagList.map((t, i) => (
                                        <Chip
                                          key={t + i}
                                          label={t}
                                          size="small"
                                          sx={{
                                            height: 22,
                                            fontSize: "0.65rem",
                                            fontWeight: 600,
                                            bgcolor: tagColor(i),
                                            color: "#334155",
                                          }}
                                        />
                                      ))
                                    )}
                                  </Box>
                                </TableCell>
                                <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                                  <IconButton size="small" onClick={() => openPdf(inv.id)} title="PDF">
                                    <PictureAsPdf fontSize="small" />
                                  </IconButton>
                                  <IconButton
                                    size="small"
                                    onClick={() => navigate(`/app/invoices/${inv.id}`)}
                                    title={inv.status === "DRAFT" ? "Edit" : "View"}
                                  >
                                    {inv.status === "DRAFT" ? <Edit fontSize="small" /> : <Visibility fontSize="small" />}
                                  </IconButton>
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  )}
                </AccordionDetails>
              </Accordion>
            );
          })}
          {cancelled.length > 0 && (
            <Accordion
              defaultExpanded={false}
              disableGutters
              elevation={0}
              sx={{
                border: "1px solid", borderColor: "divider",
                borderRadius: "12px !important",
                overflow: "hidden",
                "&:before": { display: "none" },
              }}
            >
              <AccordionSummary expandIcon={<ExpandMore />} sx={{ bgcolor: "action.hover", minHeight: 52, px: 2 }}>
                <Typography fontWeight={600} sx={{ flex: 1, color: "text.primary" }}>
                  Cancelled
                </Typography>
                <Chip label={cancelled.length} size="small" sx={{ fontWeight: 700, bgcolor: "#e8eaed" }} />
              </AccordionSummary>
              <AccordionDetails sx={{ p: 0 }}>
                <TableContainer sx={{ width: "100%", overflowX: "auto" }}>
                  <Table
                    size="small"
                    sx={{
                      tableLayout: "fixed",
                      width: "100%",
                      minWidth: INVOICE_TABLE_MIN_WIDTH,
                    }}
                  >
                    <InvoiceTableColgroup />
                    <TableHead>
                      <TableRow sx={{ bgcolor: "action.hover" }}>
                        <TableCell padding="checkbox" sx={{ ...headCellSx, borderBottomColor: "#e8eaed" }}>
                          {(() => {
                            const { checked, indeterminate } = groupCheckboxState(cancelled);
                            return (
                              <Checkbox
                                size="small"
                                checked={checked}
                                indeterminate={indeterminate}
                                onChange={(e) => toggleSelectGroup(cancelled, e.target.checked)}
                                inputProps={{ "aria-label": "Select all cancelled" }}
                              />
                            );
                          })()}
                        </TableCell>
                        <TableCell sx={{ ...headCellSx, borderBottomColor: "#e8eaed" }}>Invoice</TableCell>
                        <TableCell sx={{ ...headCellSx, borderBottomColor: "#e8eaed" }}>Customer</TableCell>
                        <TableCell sx={{ ...headCellSx, borderBottomColor: "#e8eaed" }}>Email</TableCell>
                        <TableCell sx={{ ...headCellSx, borderBottomColor: "#e8eaed" }}>Create &amp; end date</TableCell>
                        <TableCell align="right" sx={{ ...headCellSx, borderBottomColor: "#e8eaed" }}>
                          Amount
                        </TableCell>
                        <TableCell align="right" sx={{ ...headCellSx, borderBottomColor: "#e8eaed" }}>
                          Total tax
                        </TableCell>
                        <TableCell sx={{ ...headCellSx, borderBottomColor: "#e8eaed" }}>Tags</TableCell>
                        <TableCell align="right" sx={{ ...headCellSx, borderBottomColor: "#e8eaed" }}>
                          Actions
                        </TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {cancelled.map((inv) => {
                        const name = inv.client?.displayName || "—";
                        const email = primaryEmail(inv);
                        const tagList = (inv.tags || "")
                          .split(",")
                          .map((t) => t.trim())
                          .filter(Boolean);
                        return (
                          <TableRow
                            key={inv.id}
                            hover
                            sx={{
                              "& td": {
                                py: 1.5,
                                verticalAlign: "middle",
                                borderColor: "#f1f5f9",
                              },
                            }}
                          >
                            <TableCell padding="checkbox" onClick={(e) => e.stopPropagation()}>
                              <Checkbox
                                size="small"
                                checked={selectedIds.has(inv.id)}
                                onChange={(e) => toggleSelectOne(inv.id, e.target.checked)}
                                inputProps={{ "aria-label": `Select invoice ${inv.invoiceNumber}` }}
                              />
                            </TableCell>
                            <TableCell sx={{ overflow: "hidden" }}>
                              <Typography
                                fontWeight={600}
                                sx={{ cursor: "pointer", color: "#1e3a5f" }}
                                onClick={() => navigate(`/app/invoices/${inv.id}`)}
                                title={inv.invoiceNumber}
                                noWrap
                              >
                                #{inv.invoiceNumber}
                              </Typography>
                            </TableCell>
                            <TableCell sx={{ overflow: "hidden" }}>
                              <Box sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0 }}>
                                <Avatar sx={{ width: 32, height: 32, fontSize: "0.75rem", bgcolor: "text.secondary", flexShrink: 0 }}>
                                  {stringAvatar(name)}
                                </Avatar>
                                <Typography variant="body2" noWrap title={name}>
                                  {name}
                                </Typography>
                              </Box>
                            </TableCell>
                            <TableCell sx={{ overflow: "hidden" }}>
                              <Typography variant="body2" noWrap>
                                {email}
                              </Typography>
                            </TableCell>
                            <TableCell sx={{ overflow: "hidden" }}>
                              <Typography variant="body2" sx={{ whiteSpace: "nowrap" }}>
                                {dateRange(inv)}
                              </Typography>
                            </TableCell>
                            <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                              <Typography fontWeight={600}>{fmt(inv.totalCents, inv.currency)}</Typography>
                            </TableCell>
                            <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                              {fmt(inv.taxCents, inv.currency)}
                            </TableCell>
                            <TableCell sx={{ overflow: "hidden" }}>
                              <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5 }}>
                                {tagList.length === 0 ? (
                                  <Typography variant="caption" color="text.secondary">
                                    —
                                  </Typography>
                                ) : (
                                  tagList.map((t, i) => (
                                    <Chip
                                      key={t + i}
                                      label={t}
                                      size="small"
                                      sx={{
                                        height: 22,
                                        fontSize: "0.65rem",
                                        fontWeight: 600,
                                        bgcolor: tagColor(i),
                                        color: "#334155",
                                      }}
                                    />
                                  ))
                                )}
                              </Box>
                            </TableCell>
                            <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                              <IconButton size="small" onClick={() => navigate(`/app/invoices/${inv.id}`)}>
                                <Visibility fontSize="small" />
                              </IconButton>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </TableContainer>
              </AccordionDetails>
            </Accordion>
          )}
        </Stack>
      )}

      <Dialog open={deleteDialogOpen} onClose={() => !deleting && setDeleteDialogOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Delete invoices?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            This will permanently delete {selectedIds.size} invoice
            {selectedIds.size === 1 ? "" : "s"} (including line items and payment records). This cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setDeleteDialogOpen(false)} disabled={deleting} sx={{ textTransform: "none" }}>
            Cancel
          </Button>
          <Button
            onClick={() => void handleBulkDelete()}
            color="error"
            variant="contained"
            disabled={deleting}
            sx={{ textTransform: "none" }}
          >
            {deleting ? "Deleting…" : "Delete"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
