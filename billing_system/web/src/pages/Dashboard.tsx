import React, { useEffect, useMemo, useState } from "react";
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
}

function fmtMoney(currency: string, cents: number) {
  return `${currency} ${(cents / 100).toLocaleString(undefined, { minimumFractionDigits: 2 })}`;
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
      <Typography variant="h5" sx={{ color: flowPage.text, fontWeight: 800, mt: 0.5, letterSpacing: "-0.02em" }}>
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
          label="Active projects count"
          value={String(data.clients)}
          sub="Clients / projects in workspace"
          icon={<FolderOpen />}
          accent="#6366f1"
        />
        <KpiCard
          label="At-risk / over-budget flags"
          value="—"
          sub="Connect project budgets to enable"
          icon={<WarningAmber />}
          accent="#f59e0b"
        />
        <KpiCard
          label="Team utilization rate"
          value="—"
          sub="Timesheet data required"
          icon={<Groups />}
          accent="#14b8a6"
        />
        <KpiCard
          label="Unsubmitted timesheets"
          value="—"
          sub="No pending submissions tracked"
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
