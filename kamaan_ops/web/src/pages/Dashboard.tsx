import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box,
  Typography,
  CircularProgress,
  Alert,
  Paper,
  Chip,
  Stack,
  LinearProgress,
  Divider,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from "@mui/material";
import {
  TrendingUp,
  Receipt,
  AccountBalanceWallet,
  WarningAmber,
  FolderOpen,
  Schedule,
  Groups,
  Timeline,
} from "@mui/icons-material";
import { apiRequest } from "../utils/api";
import { useFlowPage } from "../hooks/useFlowTheme";
import { flowGradient } from "../theme/flowUpTheme";
import { StatusPill } from "../components/StatusPill";
import { GoogleLoginBanners } from "../components/GoogleLoginBanners";

interface DashboardActivityRow {
  id: string;
  kind: string;
  summary?: string | null;
  fromStatus?: string | null;
  toStatus?: string | null;
  metadata?: unknown;
  invoiceId?: string | null;
  quoteId?: string | null;
  clientId?: string | null;
  clientName?: string | null;
  userEmail?: string | null;
  createdAt: string;
}

interface DashboardData {
  clients: number;
  activeProjects?: number;
  ops?: {
    utilizationPct: number;
    openTimers: number;
    hoursLoggedThisWeek: number;
  };
  invoices: {
    total: number;
    overdueCount: number;
    byStatus: Record<string, { count: number; totalCents: number }>;
  };
  amounts: {
    currency: string;
    totalBilledCents: number;
    unpaidCents: number;
    collectedCents?: number;
  };
  activity?: DashboardActivityRow[];
  charts?: {
    revenueVsCostMonthly: Array<{
      key: string;
      month: string;
      revenueCents: number;
      costCents: number;
    }>;
    topClientsByRevenue: Array<{
      clientId: string;
      clientName: string;
      revenueCents: number;
    }>;
    projectMarginRagStatus: Array<{
      clientId: string;
      clientName: string;
      revenueCents: number;
      costCents: number;
      marginPct: number | null;
      rag: "GREEN" | "AMBER" | "RED" | "GREY";
    }>;
  };
  overdueInvoices?: Array<{
    id: string;
    invoiceNumber: string;
    clientId: string | null;
    clientName: string | null;
    dueDate: string | null;
    balanceCents: number;
    daysOverdue: number;
  }>;
  aging?: {
    current: number;
    d1_30: number;
    d31_60: number;
    d61_90: number;
    d90_plus: number;
  };
  quotePipeline?: Record<"draft" | "sent" | "accepted" | "declined" | "expired", { count: number; totalCents: number }>;
  upcomingRenewals?: Array<{
    id: string;
    clientId: string;
    clientName: string;
    type: string;
    frequency: string;
    amountCents: number;
    nextDate: string;
    billed?: boolean;
  }>;
}

function fmtMoney(currency: string, cents: number) {
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency: currency || "USD" }).format(cents / 100);
  } catch {
    return `${currency} ${(cents / 100).toLocaleString(undefined, { minimumFractionDigits: 2 })}`;
  }
}

function formatFeedTime(iso: string) {
  return new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

const RAG_COLORS: Record<string, string> = {
  GREEN: "#10b981",
  AMBER: "#f59e0b",
  RED: "#ef4444",
  GREY: "#94a3b8",
};

type KpiCardProps = {
  label: string;
  value: string;
  sub?: string;
  icon: React.ReactNode;
  accent?: string;
  trend?: string;
};

function KpiCard({ label, value, sub, icon, accent, trend }: KpiCardProps) {
  const flowPage = useFlowPage();
  const accentColor = accent ?? flowPage.accent;
  return (
    <Paper
      elevation={0}
      sx={{
        p: 2.25,
        borderRadius: 3,
        bgcolor: flowPage.panel,
        border: `1px solid ${flowPage.border}`,
        boxShadow: flowPage.shadow,
        height: "100%",
      }}
    >
      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
        <Box
          sx={{
            width: 44,
            height: 44,
            borderRadius: 2,
            bgcolor: flowPage.accentSoft,
            color: accentColor,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {icon}
        </Box>
        {trend ? (
          <Chip
            size="small"
            label={trend}
            sx={{ bgcolor: flowPage.accentSoft, color: flowPage.accent, fontWeight: 700, fontSize: "0.7rem" }}
          />
        ) : null}
      </Stack>
      <Typography variant="body2" sx={{ color: flowPage.textMuted, mt: 2, fontWeight: 600 }}>
        {label}
      </Typography>
      <Typography
        variant="h5"
        sx={{
          color: flowPage.text,
          fontFamily: '"DM Sans", system-ui, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
          fontVariantNumeric: "tabular-nums",
          fontWeight: 800,
          mt: 0.5,
          letterSpacing: "-0.01em",
        }}
      >
        {value}
      </Typography>
      {sub ? (
        <Typography variant="caption" sx={{ color: flowPage.textSoft, mt: 0.5, display: "block" }}>
          {sub}
        </Typography>
      ) : null}
    </Paper>
  );
}

function RevenueVsCostChart({
  rows,
  currency,
  fmt,
}: {
  rows: NonNullable<DashboardData["charts"]>["revenueVsCostMonthly"];
  currency: string;
  fmt: (cents: number) => string;
}) {
  const flowPage = useFlowPage();
  const w = 640;
  const h = 220;
  const padL = 48;
  const padR = 16;
  const padT = 24;
  const padB = 40;
  const chartW = w - padL - padR;
  const chartH = h - padT - padB;
  const maxVal = Math.max(1, ...rows.flatMap((r) => [r.revenueCents, r.costCents]));
  const groupW = rows.length ? chartW / rows.length : chartW;
  const barW = Math.min(28, groupW * 0.32);

  if (rows.length === 0) {
    return (
      <Typography variant="body2" sx={{ color: flowPage.textMuted, py: 4, textAlign: "center" }}>
        No monthly revenue data yet.
      </Typography>
    );
  }

  return (
    <Box>
      <Stack direction="row" spacing={2} sx={{ mb: 1.5 }}>
        <Stack direction="row" spacing={0.75} alignItems="center">
          <Box sx={{ width: 10, height: 10, borderRadius: 0.5, bgcolor: flowPage.accent }} />
          <Typography variant="caption" sx={{ color: flowPage.textMuted, fontWeight: 600 }}>
            Revenue
          </Typography>
        </Stack>
        <Stack direction="row" spacing={0.75} alignItems="center">
          <Box sx={{ width: 10, height: 10, borderRadius: 0.5, bgcolor: "#f59e0b" }} />
          <Typography variant="caption" sx={{ color: flowPage.textMuted, fontWeight: 600 }}>
            Cost
          </Typography>
        </Stack>
      </Stack>
      <svg width="100%" viewBox={`0 0 ${w} ${h}`} style={{ display: "block" }}>
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const y = padT + chartH * (1 - t);
          return (
            <g key={t}>
              <line x1={padL} y1={y} x2={padL + chartW} y2={y} stroke={flowPage.border} strokeWidth={1} />
              <text x={padL - 8} y={y + 4} textAnchor="end" fill={flowPage.textSoft} fontSize={10}>
                {fmt(maxVal * t)}
              </text>
            </g>
          );
        })}
        {rows.map((row, i) => {
          const cx = padL + groupW * i + groupW / 2;
          const revH = (row.revenueCents / maxVal) * chartH;
          const costH = (row.costCents / maxVal) * chartH;
          const baseY = padT + chartH;
          return (
            <g key={row.key}>
              <rect
                x={cx - barW - 2}
                y={baseY - revH}
                width={barW}
                height={Math.max(revH, 2)}
                rx={4}
                fill={flowPage.accent}
              />
              <rect
                x={cx + 2}
                y={baseY - costH}
                width={barW}
                height={Math.max(costH, 2)}
                rx={4}
                fill="#f59e0b"
              />
              <text x={cx} y={h - 10} textAnchor="middle" fill={flowPage.textMuted} fontSize={10} fontWeight={600}>
                {row.month.slice(0, 3)}
              </text>
            </g>
          );
        })}
      </svg>
    </Box>
  );
}

function TopClientsChart({
  rows,
  currency,
  fmt,
}: {
  rows: NonNullable<DashboardData["charts"]>["topClientsByRevenue"];
  currency: string;
  fmt: (cents: number) => string;
}) {
  const flowPage = useFlowPage();
  const max = Math.max(1, ...rows.map((r) => r.revenueCents));

  if (rows.length === 0) {
    return (
      <Typography variant="body2" sx={{ color: flowPage.textMuted, py: 4, textAlign: "center" }}>
        No client revenue ranked yet.
      </Typography>
    );
  }

  return (
    <Stack spacing={1.75}>
      {rows.slice(0, 6).map((row, idx) => (
        <Box key={row.clientId}>
          <Stack direction="row" justifyContent="space-between" alignItems="baseline" sx={{ mb: 0.5 }}>
            <Typography variant="body2" sx={{ fontWeight: 600, color: flowPage.text }} noWrap>
              {idx + 1}. {row.clientName}
            </Typography>
            <Typography variant="caption" sx={{ color: flowPage.textMuted, fontWeight: 700 }}>
              {fmtMoney(currency, row.revenueCents)}
            </Typography>
          </Stack>
          <LinearProgress
            variant="determinate"
            value={Math.min(100, (row.revenueCents / max) * 100)}
            sx={{
              height: 8,
              borderRadius: 99,
              bgcolor: flowPage.accentSoft,
              "& .MuiLinearProgress-bar": { borderRadius: 99, background: flowGradient },
            }}
          />
        </Box>
      ))}
    </Stack>
  );
}

function RagStatusChart({ rows }: { rows: NonNullable<DashboardData["charts"]>["projectMarginRagStatus"] }) {
  const flowPage = useFlowPage();
  const counts = useMemo(() => {
    const c = { GREEN: 0, AMBER: 0, RED: 0, GREY: 0 };
    rows.forEach((r) => {
      c[r.rag] = (c[r.rag] || 0) + 1;
    });
    return c;
  }, [rows]);

  const total = rows.length || 1;
  const segments = (["GREEN", "AMBER", "RED", "GREY"] as const).filter((k) => counts[k] > 0);

  if (rows.length === 0) {
    return (
      <Typography variant="body2" sx={{ color: flowPage.textMuted, py: 4, textAlign: "center" }}>
        No project margin data yet.
      </Typography>
    );
  }

  return (
    <Stack spacing={2}>
      <Box sx={{ display: "flex", height: 12, borderRadius: 99, overflow: "hidden", bgcolor: flowPage.panelMuted }}>
        {segments.map((rag) => (
          <Box
            key={rag}
            sx={{
              width: `${(counts[rag] / total) * 100}%`,
              bgcolor: RAG_COLORS[rag],
              minWidth: counts[rag] > 0 ? 8 : 0,
            }}
          />
        ))}
      </Box>
      <Stack direction="row" flexWrap="wrap" gap={1}>
        {(["GREEN", "AMBER", "RED", "GREY"] as const).map((rag) => (
          <Chip
            key={rag}
            size="small"
            label={`${rag} · ${counts[rag]}`}
            sx={{
              bgcolor: `${RAG_COLORS[rag]}18`,
              color: RAG_COLORS[rag],
              fontWeight: 700,
            }}
          />
        ))}
      </Stack>
      <Divider />
      <Stack spacing={1.25} sx={{ maxHeight: 200, overflow: "auto" }}>
        {rows.slice(0, 5).map((row) => (
          <Stack key={row.clientId} direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="body2" noWrap sx={{ fontWeight: 600, color: flowPage.text }}>
                {row.clientName}
              </Typography>
              <Typography variant="caption" sx={{ color: flowPage.textSoft }}>
                Margin {row.marginPct == null ? "N/A" : `${row.marginPct}%`}
              </Typography>
            </Box>
            <Chip
              size="small"
              label={row.rag}
              sx={{ bgcolor: `${RAG_COLORS[row.rag]}18`, color: RAG_COLORS[row.rag], fontWeight: 700 }}
            />
          </Stack>
        ))}
      </Stack>
    </Stack>
  );
}

function ActivityFeedPanel({
  activity,
  recentTimeEntries,
  pendingCount,
  dealStageMovements,
}: {
  activity: DashboardActivityRow[];
  recentTimeEntries: number;
  pendingCount: number;
  dealStageMovements: number;
}) {
  const flowPage = useFlowPage();
  const getActivityFeedRows = (itemText: string) => {
    if (itemText === "Recent time entries") {
      return activity.filter((a) => a.kind.toLowerCase().includes("time")).slice(0, 3);
    }
    if (itemText === "Invoices pending / overdue") {
      return activity.filter((a) => a.kind.includes("INVOICE") || a.kind.includes("PAYMENT")).slice(0, 3);
    }
    if (itemText === "Milestones due (14 days)") {
      return activity.filter((a) => a.kind.toLowerCase().includes("milestone")).slice(0, 3);
    }
    if (itemText === "Deal stage movements") {
      return activity
        .filter((a) => a.kind.toLowerCase().includes("deal") || a.kind === "CLIENT_STATUS_CHANGED")
        .slice(0, 3);
    }
    return [];
  };

  const sections = [
    { label: "Recent time entries", count: recentTimeEntries, color: "#f59e0b" },
    { label: "Invoices pending / overdue", count: pendingCount, color: "#ef4444" },
    { label: "Milestones due (14 days)", count: null as number | null, color: "#f59e0b" },
    { label: "Deal stage movements", count: dealStageMovements, color: flowPage.accent },
  ];

  return (
    <Stack spacing={2}>
      {sections.map((sec) => {
        const rows = getActivityFeedRows(sec.label);
        return (
          <Box key={sec.label}>
            <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 0.75 }}>
              <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: sec.color }} />
              <Typography variant="body2" sx={{ fontWeight: 700, color: flowPage.text, flex: 1 }}>
                {sec.label}
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 800, color: flowPage.text }}>
                {sec.count == null ? "—" : sec.count}
              </Typography>
            </Stack>
            {rows.length > 0 ? (
              <Stack spacing={0.5} sx={{ pl: 2 }}>
                {rows.map((row) => (
                  <Typography key={row.id} variant="caption" sx={{ color: flowPage.textMuted, display: "block" }}>
                    {row.summary || row.kind} · {formatFeedTime(row.createdAt)}
                  </Typography>
                ))}
              </Stack>
            ) : (
              <Typography variant="caption" sx={{ color: flowPage.textSoft, pl: 2 }}>
                No recent activity
              </Typography>
            )}
          </Box>
        );
      })}
    </Stack>
  );
}

function OverdueInvoicesTable({
  rows,
  currency,
}: {
  rows: NonNullable<DashboardData["overdueInvoices"]>;
  currency: string;
}) {
  const flowPage = useFlowPage();
  const navigate = useNavigate();

  if (rows.length === 0) {
    return (
      <Typography variant="body2" sx={{ color: flowPage.textMuted, py: 3, textAlign: "center" }}>
        Nothing overdue — you're all caught up.
      </Typography>
    );
  }

  return (
    <TableContainer>
      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell sx={{ fontWeight: 700, color: flowPage.textMuted, fontSize: "0.72rem" }}>Invoice</TableCell>
            <TableCell sx={{ fontWeight: 700, color: flowPage.textMuted, fontSize: "0.72rem" }}>Client</TableCell>
            <TableCell align="right" sx={{ fontWeight: 700, color: flowPage.textMuted, fontSize: "0.72rem" }}>
              Balance
            </TableCell>
            <TableCell align="right" sx={{ fontWeight: 700, color: flowPage.textMuted, fontSize: "0.72rem" }}>
              Overdue by
            </TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((inv) => (
            <TableRow key={inv.id} hover sx={{ cursor: "pointer" }} onClick={() => navigate(`/app/invoices/${inv.id}`)}>
              <TableCell sx={{ fontWeight: 600, color: flowPage.text }}>#{inv.invoiceNumber}</TableCell>
              <TableCell sx={{ color: flowPage.textMuted }}>{inv.clientName ?? "—"}</TableCell>
              <TableCell align="right" sx={{ fontWeight: 700, color: flowPage.text }}>
                {fmtMoney(currency, inv.balanceCents)}
              </TableCell>
              <TableCell align="right">
                <StatusPill label={`${inv.daysOverdue}d`} tone="red" />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

function AgingBucketsBar({ aging, currency }: { aging: NonNullable<DashboardData["aging"]>; currency: string }) {
  const flowPage = useFlowPage();
  const buckets = [
    { key: "current", label: "Not yet due", value: aging.current, color: flowPage.accent },
    { key: "d1_30", label: "1–30 days", value: aging.d1_30, color: "#f59e0b" },
    { key: "d31_60", label: "31–60 days", value: aging.d31_60, color: "#f97316" },
    { key: "d61_90", label: "61–90 days", value: aging.d61_90, color: "#ef4444" },
    { key: "d90_plus", label: "90+ days", value: aging.d90_plus, color: "#b91c1c" },
  ];
  const total = buckets.reduce((s, b) => s + b.value, 0);

  if (total === 0) {
    return (
      <Typography variant="body2" sx={{ color: flowPage.textMuted, py: 3, textAlign: "center" }}>
        No outstanding balance right now.
      </Typography>
    );
  }

  return (
    <Stack spacing={1.5}>
      <Box sx={{ display: "flex", height: 12, borderRadius: 99, overflow: "hidden", bgcolor: flowPage.panelMuted }}>
        {buckets
          .filter((b) => b.value > 0)
          .map((b) => (
            <Box key={b.key} sx={{ width: `${(b.value / total) * 100}%`, bgcolor: b.color, minWidth: 4 }} />
          ))}
      </Box>
      <Stack spacing={1}>
        {buckets.map((b) => (
          <Stack key={b.key} direction="row" justifyContent="space-between" alignItems="center">
            <Stack direction="row" spacing={1} alignItems="center">
              <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: b.color }} />
              <Typography variant="caption" sx={{ color: flowPage.textMuted, fontWeight: 600 }}>
                {b.label}
              </Typography>
            </Stack>
            <Typography variant="body2" sx={{ fontWeight: 700, color: flowPage.text }}>
              {fmtMoney(currency, b.value)}
            </Typography>
          </Stack>
        ))}
      </Stack>
    </Stack>
  );
}

function QuotePipelinePanel({
  pipeline,
  currency,
}: {
  pipeline: NonNullable<DashboardData["quotePipeline"]>;
  currency: string;
}) {
  const flowPage = useFlowPage();
  const stages: Array<{ key: keyof typeof pipeline; label: string; tone: "neutral" | "blue" | "green" | "red" }> = [
    { key: "draft", label: "Draft", tone: "neutral" },
    { key: "sent", label: "Awaiting response", tone: "blue" },
    { key: "accepted", label: "Accepted", tone: "green" },
    { key: "declined", label: "Declined", tone: "red" },
  ];
  const openValue = (pipeline.sent?.totalCents || 0) + (pipeline.draft?.totalCents || 0);

  return (
    <Stack spacing={1.75}>
      {stages.map((s) => (
        <Stack key={s.key} direction="row" justifyContent="space-between" alignItems="center">
          <StatusPill label={s.label} tone={s.tone} />
          <Typography variant="body2" sx={{ fontWeight: 700, color: flowPage.text }}>
            {pipeline[s.key]?.count ?? 0}
          </Typography>
        </Stack>
      ))}
      <Divider />
      <Stack direction="row" justifyContent="space-between">
        <Typography variant="caption" sx={{ color: flowPage.textMuted, fontWeight: 600 }}>
          Open pipeline value
        </Typography>
        <Typography variant="body2" sx={{ fontWeight: 800, color: flowPage.text }}>
          {fmtMoney(currency, openValue)}
        </Typography>
      </Stack>
    </Stack>
  );
}

function UpcomingRenewalsList({
  rows,
  currency,
}: {
  rows: NonNullable<DashboardData["upcomingRenewals"]>;
  currency: string;
}) {
  const flowPage = useFlowPage();

  if (rows.length === 0) {
    return (
      <Typography variant="body2" sx={{ color: flowPage.textMuted, py: 3, textAlign: "center" }}>
        Nothing renewing in the next 30 days.
      </Typography>
    );
  }

  return (
    <Stack spacing={1.5}>
      {rows.map((r) => (
        <Stack key={r.id} direction="row" justifyContent="space-between" alignItems="center">
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="body2" sx={{ fontWeight: 600, color: flowPage.text }} noWrap>
              {r.clientName}
            </Typography>
            <Typography variant="caption" sx={{ color: flowPage.textSoft }}>
              {r.type.replace("_", " ").toLowerCase()} ·{" "}
              {new Date(r.nextDate).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
              {r.billed ? " · billed" : " · not yet billed"}
            </Typography>
          </Box>
          <Typography variant="body2" sx={{ fontWeight: 700, color: flowPage.text, flexShrink: 0 }}>
            {r.amountCents > 0 ? fmtMoney(currency, r.amountCents) : "—"}
          </Typography>
        </Stack>
      ))}
    </Stack>
  );
}

export default function Dashboard() {
  const flowPage = useFlowPage();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const result = await apiRequest<DashboardData>("/dashboard");
        setData(result);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Failed to load dashboard");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading && !data) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 10 }}>
        <CircularProgress sx={{ color: flowPage.accent }} />
      </Box>
    );
  }

  if (error) {
    return (
      <Alert severity="error" sx={{ mb: 3 }}>
        {error}
      </Alert>
    );
  }

  if (!data) return null;

  const currency = data.amounts.currency || "USD";
  const fmt = (cents: number) => (cents / 100).toLocaleString(undefined, { minimumFractionDigits: 2 });
  const paid = data.invoices.byStatus["PAID"]?.totalCents || 0;
  // Real cash collected (includes partial payments on still-open invoices); falls back to fully-paid totals.
  const collectedCents = data.amounts.collectedCents ?? paid;
  const pendingCount = (data.invoices.byStatus["SENT"]?.count || 0) + data.invoices.overdueCount;
  const recentTimeEntries = (data.activity || []).filter((a) => a.kind.toLowerCase().includes("time")).length;
  const dealStageMovements = (data.activity || []).filter((a) => a.kind.toLowerCase().includes("deal")).length;
  const activity = data.activity || [];
  const monthly = data.charts?.revenueVsCostMonthly || [];
  const topClients = data.charts?.topClientsByRevenue || [];
  const ragRows = data.charts?.projectMarginRagStatus || [];

  const collectionPct =
    data.amounts.totalBilledCents > 0
      ? `${Math.round((collectedCents / data.amounts.totalBilledCents) * 100)}% collected`
      : "No billing yet";

  const overdueInvoices = data.overdueInvoices || [];
  const aging = data.aging;
  const quotePipeline = data.quotePipeline;
  const upcomingRenewals = data.upcomingRenewals || [];

  return (
    <Box sx={{ width: "100%", maxWidth: "100%", minWidth: 0, pb: 3 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" flexWrap="wrap" gap={2} sx={{ mb: 3 }}>
        <Box>
          <Typography variant="h4" fontWeight={800} sx={{ color: flowPage.text, letterSpacing: "-0.03em" }}>
            Dashboard
          </Typography>
          <Typography variant="body2" sx={{ color: flowPage.textMuted, mt: 0.5 }}>
            Agency overview — revenue, invoices, and project health
          </Typography>
        </Box>
      </Stack>

      <GoogleLoginBanners />

      {/* Financial KPIs */}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", lg: "repeat(4, 1fr)" },
          gap: 2,
          mb: 2,
        }}
      >
        <KpiCard
          label="Total billed"
          value={fmtMoney(currency, data.amounts.totalBilledCents)}
          sub="All issued invoices (sent, paid, overdue)"
          icon={<TrendingUp />}
        />
        <KpiCard
          label="Billed vs. collected"
          value={`${fmt(data.amounts.totalBilledCents)} / ${fmt(collectedCents)}`}
          sub={collectionPct}
          icon={<Receipt />}
          accent="#0ea5e9"
        />
        <KpiCard
          label="Outstanding AR balance"
          value={fmtMoney(currency, data.amounts.unpaidCents)}
          sub="Unpaid invoice total"
          icon={<AccountBalanceWallet />}
          accent="#8b5cf6"
        />
        <KpiCard
          label="Overdue invoices"
          value={String(data.invoices.overdueCount)}
          sub={`${pendingCount} pending / overdue total`}
          icon={<WarningAmber />}
          accent="#ef4444"
          trend={data.invoices.overdueCount > 0 ? "Action needed" : undefined}
        />
      </Box>

      {/* Operations KPIs */}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", lg: "repeat(4, 1fr)" },
          gap: 2,
          mb: 3,
        }}
      >
        <KpiCard
          label="Active clients"
          value={String(data.clients)}
          sub="Clients in workspace"
          icon={<FolderOpen />}
          accent="#6366f1"
        />
        <KpiCard
          label="Active projects"
          value={String(data.activeProjects ?? 0)}
          sub="Status = ACTIVE"
          icon={<WarningAmber />}
          accent="#f59e0b"
        />
        <KpiCard
          label="Team utilization"
          value={`${data.ops?.utilizationPct ?? 0}%`}
          sub={`${data.ops?.hoursLoggedThisWeek ?? 0}h logged this week`}
          icon={<Groups />}
          accent="#14b8a6"
        />
        <KpiCard
          label="Open timers"
          value={String(data.ops?.openTimers ?? 0)}
          sub="Running time entries"
          icon={<Schedule />}
          accent="#64748b"
        />
      </Box>

      {/* Promo / quick insight banner */}
      <Paper
        elevation={0}
        sx={{
          mb: 3,
          p: { xs: 2, md: 2.5 },
          borderRadius: 3,
          background: flowGradient,
          color: "#fff",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 2,
        }}
      >
        <Box>
          <Typography variant="subtitle1" sx={{ fontWeight: 800, letterSpacing: "0.02em" }}>
            Financial snapshot
          </Typography>
          <Typography variant="body2" sx={{ opacity: 0.92, mt: 0.5, maxWidth: 480 }}>
            {fmtMoney(currency, data.amounts.totalBilledCents)} billed · {fmtMoney(currency, data.amounts.unpaidCents)}{" "}
            outstanding · {data.invoices.total} invoices in system
          </Typography>
        </Box>
        <Chip
          icon={<Timeline sx={{ color: "#fff !important" }} />}
          label={`${monthly.length} months charted`}
          sx={{ bgcolor: "rgba(255,255,255,0.2)", color: "#fff", fontWeight: 700 }}
        />
      </Paper>

      {/* Overdue invoices — the single most actionable item on the board */}
      <Paper
        elevation={0}
        sx={{
          p: 2.5,
          mb: 2,
          borderRadius: 3,
          bgcolor: flowPage.panel,
          border: `1px solid ${flowPage.border}`,
          boxShadow: flowPage.shadow,
        }}
      >
        <Typography variant="h6" sx={{ fontWeight: 800, color: flowPage.text, mb: 0.5 }}>
          Overdue invoices
        </Typography>
        <Typography variant="caption" sx={{ color: flowPage.textMuted, display: "block", mb: 1 }}>
          Sorted oldest-first — click a row to open the invoice
        </Typography>
        <OverdueInvoicesTable rows={overdueInvoices} currency={currency} />
      </Paper>

      {/* Aging, quote pipeline, upcoming renewals — the rest of "what needs my attention" */}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", lg: "repeat(3, 1fr)" },
          gap: 2,
          mb: 2,
        }}
      >
        <Paper
          elevation={0}
          sx={{ p: 2.5, borderRadius: 3, bgcolor: flowPage.panel, border: `1px solid ${flowPage.border}`, boxShadow: flowPage.shadow }}
        >
          <Typography variant="h6" sx={{ fontWeight: 800, color: flowPage.text, mb: 0.5 }}>
            AR aging
          </Typography>
          <Typography variant="caption" sx={{ color: flowPage.textMuted, display: "block", mb: 2 }}>
            Outstanding balance by how overdue it is
          </Typography>
          {aging ? <AgingBucketsBar aging={aging} currency={currency} /> : null}
        </Paper>

        <Paper
          elevation={0}
          sx={{ p: 2.5, borderRadius: 3, bgcolor: flowPage.panel, border: `1px solid ${flowPage.border}`, boxShadow: flowPage.shadow }}
        >
          <Typography variant="h6" sx={{ fontWeight: 800, color: flowPage.text, mb: 0.5 }}>
            Quote pipeline
          </Typography>
          <Typography variant="caption" sx={{ color: flowPage.textMuted, display: "block", mb: 2 }}>
            Estimates in play right now
          </Typography>
          {quotePipeline ? <QuotePipelinePanel pipeline={quotePipeline} currency={currency} /> : null}
        </Paper>

        <Paper
          elevation={0}
          sx={{ p: 2.5, borderRadius: 3, bgcolor: flowPage.panel, border: `1px solid ${flowPage.border}`, boxShadow: flowPage.shadow }}
        >
          <Typography variant="h6" sx={{ fontWeight: 800, color: flowPage.text, mb: 0.5 }}>
            Upcoming renewals
          </Typography>
          <Typography variant="caption" sx={{ color: flowPage.textMuted, display: "block", mb: 2 }}>
            Retainers due in the next 30 days (estimated)
          </Typography>
          <UpcomingRenewalsList rows={upcomingRenewals} currency={currency} />
        </Paper>
      </Box>

      {/* Charts row */}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", xl: "1.4fr 1fr" },
          gap: 2,
          mb: 2,
        }}
      >
        <Paper
          elevation={0}
          sx={{
            p: 2.5,
            borderRadius: 3,
            bgcolor: flowPage.panel,
            border: `1px solid ${flowPage.border}`,
            boxShadow: flowPage.shadow,
          }}
        >
          <Typography variant="h6" sx={{ fontWeight: 800, color: flowPage.text, mb: 0.5 }}>
            Revenue vs. cost (monthly)
          </Typography>
          <Typography variant="caption" sx={{ color: flowPage.textMuted, display: "block", mb: 2 }}>
            Side-by-side bars per month — revenue vs. tracked cost
          </Typography>
          <RevenueVsCostChart rows={monthly} currency={currency} fmt={fmt} />
        </Paper>

        <Paper
          elevation={0}
          sx={{
            p: 2.5,
            borderRadius: 3,
            bgcolor: flowPage.panel,
            border: `1px solid ${flowPage.border}`,
            boxShadow: flowPage.shadow,
          }}
        >
          <Typography variant="h6" sx={{ fontWeight: 800, color: flowPage.text, mb: 0.5 }}>
            Top clients by revenue
          </Typography>
          <Typography variant="caption" sx={{ color: flowPage.textMuted, display: "block", mb: 2 }}>
            Ranked by billed revenue
          </Typography>
          <TopClientsChart rows={topClients} currency={currency} fmt={fmt} />
        </Paper>
      </Box>

      {/* RAG + Activity */}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", lg: "1fr 1fr" },
          gap: 2,
        }}
      >
        <Paper
          elevation={0}
          sx={{
            p: 2.5,
            borderRadius: 3,
            bgcolor: flowPage.panel,
            border: `1px solid ${flowPage.border}`,
            boxShadow: flowPage.shadow,
          }}
        >
          <Typography variant="h6" sx={{ fontWeight: 800, color: flowPage.text, mb: 0.5 }}>
            Project margin RAG status
          </Typography>
          <Typography variant="caption" sx={{ color: flowPage.textMuted, display: "block", mb: 2 }}>
            Green · amber · red health across clients
          </Typography>
          <RagStatusChart rows={ragRows} />
        </Paper>

        <Paper
          elevation={0}
          sx={{
            p: 2.5,
            borderRadius: 3,
            bgcolor: flowPage.panel,
            border: `1px solid ${flowPage.border}`,
            boxShadow: flowPage.shadow,
          }}
        >
          <Typography variant="h6" sx={{ fontWeight: 800, color: flowPage.text, mb: 0.5 }}>
            Activity feed
          </Typography>
          <Typography variant="caption" sx={{ color: flowPage.textMuted, display: "block", mb: 2 }}>
            Recent time entries, invoices, milestones, and deal updates
          </Typography>
          <ActivityFeedPanel
            activity={activity}
            recentTimeEntries={recentTimeEntries}
            pendingCount={pendingCount}
            dealStageMovements={dealStageMovements}
          />
        </Paper>
      </Box>
    </Box>
  );
}
