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
  TableSortLabel,
  Checkbox,
  Avatar,
  Tooltip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  LinearProgress,
} from "@mui/material";
import {
  Add as AddIcon,
  Edit,
  PictureAsPdf,
  Visibility,
  Search,
  Refresh,
  DeleteOutline,
  PaidOutlined,
  WarningAmber,
  Description,
  AccountBalanceWallet,
  PieChart,
} from "@mui/icons-material";
import { apiRequest, invoicePdfUrl } from "../utils/api";
import { StatusPill, type StatusPillTone } from "../components/StatusPill";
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

const statConfig: Record<InvoiceGroupId, { icon: React.ReactNode; color: string; bg: string; tone: StatusPillTone }> = {
  unpaid: { icon: <AccountBalanceWallet sx={{ fontSize: 22 }} />, color: "#1d4ed8", bg: "#dbeafe", tone: "blue" },
  paid: { icon: <PaidOutlined sx={{ fontSize: 22 }} />, color: "#15803d", bg: "#dcfce7", tone: "green" },
  partial: { icon: <PieChart sx={{ fontSize: 22 }} />, color: "#1d4ed8", bg: "#dbeafe", tone: "blue" },
  overdue: { icon: <WarningAmber sx={{ fontSize: 22 }} />, color: "#b91c1c", bg: "#fee2e2", tone: "red" },
  draft: { icon: <Description sx={{ fontSize: 22 }} />, color: "#475569", bg: "#eceff2", tone: "neutral" },
};

type SortKey = "invoiceNumber" | "client" | "status" | "amount" | "dueDate";
type SortState = { key: SortKey; dir: "asc" | "desc" };

/** Rank used to sort by status meaningfully (worst-first when descending). */
const STATUS_RANK: Record<InvoiceGroupId | "cancelled", number> = {
  overdue: 0,
  unpaid: 1,
  partial: 2,
  paid: 3,
  draft: 4,
  cancelled: 5,
};

export default function Invoices() {
  const navigate = useNavigate();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<InvoiceGroupId | "cancelled" | null>(null);
  const [sort, setSort] = useState<SortState>({ key: "invoiceNumber", dir: "desc" });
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
  // Converting a quote (or clicking "New Invoice") creates a draft, which lives on the
  // dedicated Drafts page — surface a count + link here so that isn't a dead end.
  const draftCount = invoices.length - nonDraftInvoices.length;

  const searched = useMemo(() => {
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

  const groupOf = useCallback((inv: Invoice): InvoiceGroupId | "cancelled" => {
    if (inv.status === "CANCELLED") return "cancelled";
    return classifyInvoice(inv) ?? "unpaid";
  }, []);

  const totals = useMemo(() => {
    const t: Record<InvoiceGroupId, number> = { unpaid: 0, paid: 0, partial: 0, overdue: 0, draft: 0 };
    for (const inv of invoices) {
      if (inv.status === "CANCELLED") continue;
      const g = classifyInvoice(inv);
      if (g) t[g] += 1;
    }
    return t;
  }, [invoices]);

  const cancelledCount = useMemo(() => searched.filter((inv) => inv.status === "CANCELLED").length, [searched]);

  // Cancelled invoices are tucked away by default (matches the old collapsed-accordion behavior)
  // unless the user explicitly filters to them.
  const filtered = useMemo(() => {
    return searched.filter((inv) => {
      const g = groupOf(inv);
      if (statusFilter) return g === statusFilter;
      return g !== "cancelled";
    });
  }, [searched, statusFilter, groupOf]);

  const sorted = useMemo(() => {
    const dirMul = sort.dir === "asc" ? 1 : -1;
    const rows = [...filtered];
    rows.sort((a, b) => {
      switch (sort.key) {
        case "invoiceNumber":
          return dirMul * a.invoiceNumber.localeCompare(b.invoiceNumber, undefined, { numeric: true });
        case "client":
          return dirMul * (a.client?.displayName || "").localeCompare(b.client?.displayName || "");
        case "status":
          return dirMul * (STATUS_RANK[groupOf(a)] - STATUS_RANK[groupOf(b)]);
        case "amount":
          return dirMul * (a.totalCents - b.totalCents);
        case "dueDate": {
          const da = new Date(a.dueDate || a.issueDate).getTime();
          const db = new Date(b.dueDate || b.issueDate).getTime();
          return dirMul * (da - db);
        }
        default:
          return 0;
      }
    });
    return rows;
  }, [filtered, sort, groupOf]);

  const toggleSort = (key: SortKey) => {
    setSort((prev) => (prev.key === key ? { key, dir: prev.dir === "asc" ? "desc" : "asc" } : { key, dir: "asc" }));
  };

  const toggleStatusFilter = (g: InvoiceGroupId | "cancelled") => {
    setStatusFilter((prev) => (prev === g ? null : g));
  };

  const openPdf = async (id: string) => {
    // Open the tab synchronously (on the click) so it isn't popup-blocked,
    // then redirect it once the short-lived download token resolves.
    // Do NOT use noopener — that nulls window.opener and blocks location assignment.
    const win = window.open("about:blank", "_blank");
    try {
      const url = await invoicePdfUrl(id);
      if (!url) {
        win?.close();
        setError("Please log in to download PDF");
        return;
      }
      if (win) win.location.href = url;
      else window.open(url, "_blank");
    } catch (e: any) {
      win?.close();
      setError(e?.message || "Failed to generate PDF");
    }
  };

  const fmt = (cents: number, currency: string) =>
    (cents / 100).toLocaleString("en-US", {
      style: "currency",
      currency: currency || "USD",
    });

  const toggleSelectOne = (id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const canDeleteInvoice = (inv: Invoice) => inv.status === "DRAFT" || inv.status === "CANCELLED";

  const toggleSelectAll = (checked: boolean) => {
    setSelectedIds(checked ? new Set(sorted.filter(canDeleteInvoice).map((r) => r.id)) : new Set());
  };

  const allChecked = sorted.length > 0 && sorted.every((r) => selectedIds.has(r.id));
  const someChecked = sorted.some((r) => selectedIds.has(r.id));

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

  const dueLabel = (inv: Invoice) => {
    if (!inv.dueDate) return "—";
    return new Date(inv.dueDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  };

  const statusCellFor = (inv: Invoice) => {
    const g = groupOf(inv);
    if (g === "cancelled") return <StatusPill label="Cancelled" tone="neutral" />;
    if (g === "draft") return <StatusPill label="Draft" tone="neutral" />;
    if (g === "paid") return <StatusPill label="Paid" tone="green" />;
    if (g === "overdue") return <StatusPill label="Overdue" tone="red" />;
    if (g === "partial") {
      const paid = inv.amountPaidCents ?? 0;
      const pct = inv.totalCents > 0 ? Math.round((paid / inv.totalCents) * 100) : 0;
      return (
        <Box sx={{ minWidth: 92 }}>
          <StatusPill label="Partial" tone="blue" />
          <Box sx={{ mt: 0.5, display: "flex", alignItems: "center", gap: 0.75 }}>
            <LinearProgress
              variant="determinate"
              value={pct}
              sx={{ width: 48, height: 4, borderRadius: 2, bgcolor: "#e2e8f0" }}
            />
            <Typography variant="caption" color="text.secondary" sx={{ fontSize: "0.65rem" }}>
              {pct}%
            </Typography>
          </Box>
        </Box>
      );
    }
    return <StatusPill label="Unpaid" tone="blue" />;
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
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
          {draftCount > 0 && (
            <Chip
              label={`${draftCount} draft${draftCount === 1 ? "" : "s"} awaiting review`}
              size="small"
              onClick={() => navigate("/app/drafts")}
              clickable
              sx={{ fontWeight: 600, bgcolor: "#ede9fe", color: "#5b21b6" }}
            />
          )}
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
        </Box>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {/* Summary cards double as filters — click one to narrow the table below, click again to clear. */}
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
          const count = totals[gid];
          const active = statusFilter === gid;
          return (
            <Paper
              key={gid}
              variant="outlined"
              onClick={() => toggleStatusFilter(gid)}
              sx={{
                p: 2,
                borderRadius: 2,
                borderColor: active ? cfg.color : "divider",
                borderWidth: active ? 2 : 1,
                bgcolor: active ? cfg.bg : "background.paper",
                display: "flex",
                alignItems: "center",
                gap: 2,
                cursor: "pointer",
                transition: "border-color 0.15s ease",
                "&:hover": { borderColor: cfg.color },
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
                  flexShrink: 0,
                }}
              >
                {cfg.icon}
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary" fontWeight={600} sx={{ textTransform: "uppercase", fontSize: "0.65rem", letterSpacing: "0.04em" }}>
                  {GROUP_LABELS[gid]}
                </Typography>
                <Typography variant="h6" fontWeight={700} sx={{ color: "text.primary", lineHeight: 1.2 }}>
                  {count}
                </Typography>
              </Box>
            </Paper>
          );
        })}
      </Box>

      {/* Toolbar */}
      <Paper variant="outlined" sx={{ borderRadius: 2, borderColor: "divider", mb: 2, px: 2, py: 1.5 }}>
        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1.5 }}>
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
          <IconButton size="small" onClick={() => loadInvoices()} sx={{ color: "text.secondary" }} title="Refresh">
            <Refresh />
          </IconButton>
          {cancelledCount > 0 && (
            <Chip
              label={`Cancelled (${cancelledCount})`}
              size="small"
              variant={statusFilter === "cancelled" ? "filled" : "outlined"}
              onClick={() => toggleStatusFilter("cancelled")}
              sx={{ fontWeight: 600 }}
            />
          )}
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
      ) : sorted.length === 0 && !loading ? (
        <Paper variant="outlined" sx={{ borderRadius: 2, p: 6, textAlign: "center", borderColor: "divider" }}>
          <Typography color="text.secondary" gutterBottom>
            {search ? "No invoices match your search." : "No invoices in this view."}
          </Typography>
          {search ? (
            <Button size="small" onClick={() => setSearch("")} sx={{ mt: 1, textTransform: "none" }}>
              Clear search
            </Button>
          ) : (
            <Button size="small" onClick={() => setStatusFilter(null)} sx={{ mt: 1, textTransform: "none" }}>
              Clear filter
            </Button>
          )}
        </Paper>
      ) : (
        <Paper variant="outlined" sx={{ borderRadius: 2, borderColor: "divider", overflow: "hidden" }}>
          <TableContainer sx={{ width: "100%", overflowX: "auto" }}>
            <Table size="small" sx={{ minWidth: 900 }}>
              <TableHead>
                <TableRow sx={{ bgcolor: "action.hover" }}>
                  <TableCell padding="checkbox">
                    <Checkbox
                      size="small"
                      checked={allChecked}
                      indeterminate={someChecked && !allChecked}
                      onChange={(e) => toggleSelectAll(e.target.checked)}
                      inputProps={{ "aria-label": "Select all invoices" }}
                    />
                  </TableCell>
                  <TableCell sortDirection={sort.key === "invoiceNumber" ? sort.dir : false}>
                    <TableSortLabel active={sort.key === "invoiceNumber"} direction={sort.dir} onClick={() => toggleSort("invoiceNumber")}>
                      Invoice
                    </TableSortLabel>
                  </TableCell>
                  <TableCell sortDirection={sort.key === "client" ? sort.dir : false}>
                    <TableSortLabel active={sort.key === "client"} direction={sort.dir} onClick={() => toggleSort("client")}>
                      Client
                    </TableSortLabel>
                  </TableCell>
                  <TableCell sortDirection={sort.key === "status" ? sort.dir : false}>
                    <TableSortLabel active={sort.key === "status"} direction={sort.dir} onClick={() => toggleSort("status")}>
                      Status
                    </TableSortLabel>
                  </TableCell>
                  <TableCell align="right" sortDirection={sort.key === "amount" ? sort.dir : false}>
                    <TableSortLabel active={sort.key === "amount"} direction={sort.dir} onClick={() => toggleSort("amount")}>
                      Amount
                    </TableSortLabel>
                  </TableCell>
                  <TableCell sortDirection={sort.key === "dueDate" ? sort.dir : false}>
                    <TableSortLabel active={sort.key === "dueDate"} direction={sort.dir} onClick={() => toggleSort("dueDate")}>
                      Due
                    </TableSortLabel>
                  </TableCell>
                  <TableCell>Tags</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {sorted.map((inv) => {
                  const name = inv.client?.displayName || "—";
                  const tagList = (inv.tags || "")
                    .split(",")
                    .map((t) => t.trim())
                    .filter(Boolean);
                  return (
                    <TableRow key={inv.id} hover sx={{ "& td": { py: 1.25, verticalAlign: "middle", borderColor: "#f1f5f9" } }}>
                      <TableCell padding="checkbox" onClick={(e) => e.stopPropagation()}>
                        <Checkbox
                          size="small"
                          disabled={!canDeleteInvoice(inv)}
                          checked={selectedIds.has(inv.id)}
                          onChange={(e) => toggleSelectOne(inv.id, e.target.checked)}
                          inputProps={{ "aria-label": `Select invoice ${inv.invoiceNumber}` }}
                        />
                      </TableCell>
                      <TableCell>
                        <Typography
                          fontWeight={600}
                          sx={{ cursor: "pointer", color: "#1e3a5f" }}
                          onClick={() => navigate(`/app/invoices/${inv.id}`)}
                          noWrap
                        >
                          #{inv.invoiceNumber}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Box sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0 }}>
                          <Avatar sx={{ width: 28, height: 28, fontSize: "0.7rem", bgcolor: "#1e3a5f", flexShrink: 0 }}>
                            {stringAvatar(name)}
                          </Avatar>
                          <Typography variant="body2" noWrap title={name}>
                            {name}
                          </Typography>
                        </Box>
                      </TableCell>
                      <TableCell>{statusCellFor(inv)}</TableCell>
                      <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                        <Typography fontWeight={600}>{fmt(inv.totalCents, inv.currency)}</Typography>
                      </TableCell>
                      <TableCell sx={{ whiteSpace: "nowrap" }}>
                        <Typography variant="body2">{dueLabel(inv)}</Typography>
                      </TableCell>
                      <TableCell>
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
                                sx={{ height: 20, fontSize: "0.65rem", fontWeight: 600, bgcolor: tagColor(i), color: "#334155" }}
                              />
                            ))
                          )}
                        </Box>
                      </TableCell>
                      <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                        <Tooltip title="Download PDF">
                          <IconButton size="small" onClick={() => openPdf(inv.id)}>
                            <PictureAsPdf fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title={inv.status === "DRAFT" ? "Edit" : "View"}>
                          <IconButton size="small" onClick={() => navigate(`/app/invoices/${inv.id}`)}>
                            {inv.status === "DRAFT" ? <Edit fontSize="small" /> : <Visibility fontSize="small" />}
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}

      <Dialog open={deleteDialogOpen} onClose={() => !deleting && setDeleteDialogOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Delete invoices?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            This will permanently delete {selectedIds.size} draft or cancelled invoice
            {selectedIds.size === 1 ? "" : "s"}. Issued and paid invoices cannot be deleted — cancel them
            instead.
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
