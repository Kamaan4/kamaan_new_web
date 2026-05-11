import React, { useEffect, useState } from "react";
import {
  Box,
  Typography,
  CircularProgress,
  Alert,
  Paper,
  Chip,
} from "@mui/material";
import { apiRequest } from "../utils/api";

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
    byStatus: Record<
      string,
      {
        count: number;
        totalCents: number;
      }
    >;
  };
  amounts: {
    currency: string;
    totalBilledCents: number;
    unpaidCents: number;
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

export default function Dashboard() {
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
        <CircularProgress sx={{ color: "#1e3a5f" }} />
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

  const collectedCents = paid;
  const pendingCount = (data.invoices.byStatus["SENT"]?.count || 0) + data.invoices.overdueCount;
  const recentTimeEntries = (data.activity || []).filter((a) => a.kind.toLowerCase().includes("time")).length;
  const dealStageMovements = (data.activity || []).filter((a) => a.kind.toLowerCase().includes("deal")).length;
  const maxRevenue = Math.max(1, ...(data.charts?.revenueVsCostMonthly || []).map((m) => m.revenueCents));
  const maxTopClientRevenue = Math.max(1, ...(data.charts?.topClientsByRevenue || []).map((c) => c.revenueCents));
  const formatFeedTime = (iso: string) =>
    new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

  const getActivityFeedRows = (itemText: string) => {
    const all = data.activity || [];
    if (itemText === "Recent time entries") {
      return all.filter((a) => a.kind.toLowerCase().includes("time")).slice(0, 2);
    }
    if (itemText === "Invoices pending / overdue") {
      return all.filter((a) => a.kind.includes("INVOICE") || a.kind.includes("PAYMENT")).slice(0, 2);
    }
    if (itemText === "Milestones due (14 days)") {
      return all.filter((a) => a.kind.toLowerCase().includes("milestone")).slice(0, 2);
    }
    if (itemText === "Deal stage movements") {
      return all
        .filter((a) => a.kind.toLowerCase().includes("deal") || a.kind === "CLIENT_STATUS_CHANGED")
        .slice(0, 2);
    }
    return [];
  };

  const agencyOverviewColumns = [
    {
      title: "Financial Strip",
      items: [
        { text: "Total revenue this month", color: "#ef4444" },
        { text: "Billed vs. collected", color: "#ef4444" },
        { text: "Outstanding AR balance", color: "#ef4444" },
        { text: "Overdue invoices count", color: "#d97706" },
      ],
    },
    {
      title: "Operations Strip",
      items: [
        { text: "Active projects count", color: "#ef4444" },
        { text: "At-risk / over-budget flags", color: "#ef4444" },
        { text: "Team utilization rate", color: "#d97706" },
        { text: "Unsubmitted timesheets", color: "#d97706" },
      ],
    },
    {
      title: "Activity Feed",
      items: [
        { text: "Recent time entries", color: "#d97706" },
        { text: "Invoices pending / overdue", color: "#ef4444" },
        { text: "Milestones due (14 days)", color: "#d97706" },
        { text: "Deal stage movements", color: "#3b82f6" },
      ],
    },
    {
      title: "Charts",
      items: [
        { text: "Revenue vs. cost (monthly)", color: "#ef4444" },
        { text: "Top clients by revenue", color: "#d97706" },
        { text: "Project margin RAG status", color: "#d97706" },
      ],
    },
  ];

  return (
    <Box sx={{ width: "100%", maxWidth: "100%", minWidth: 0, boxSizing: "border-box" }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 2, mb: 3 }}>
        <Box>
          <Typography variant="h4" fontWeight={700} sx={{ color: "#0f172a", letterSpacing: "-0.02em" }}>
            Dashboard
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Agency overview
          </Typography>
        </Box>
      </Box>

      <Paper variant="outlined" sx={{ borderRadius: 2, borderColor: "#e8eaed", bgcolor: "#fff", mb: 3, overflow: "hidden" }}>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", lg: "220px 1fr" },
            borderBottom: "1px solid #e8eaed",
          }}
        >
          <Box sx={{ p: 1.5, borderRight: { lg: "1px solid #e8eaed" } }}>
            <Typography variant="caption" sx={{ color: "text.secondary", fontWeight: 700, letterSpacing: "0.06em" }}>
              MAIN VIEW
            </Typography>
          </Box>
          <Box sx={{ p: 1.5, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 2 }}>
            <Typography variant="h6" sx={{ fontWeight: 700, color: "#0f172a" }}>
              Agency overview
            </Typography>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              Default landing on login
            </Typography>
          </Box>
        </Box>

        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "repeat(2, 1fr)", xl: "repeat(4, 1fr)" } }}>
          {agencyOverviewColumns.map((column) => (
            <Box key={column.title} sx={{ borderRight: { xl: "1px solid #e8eaed" }, "&:last-child": { borderRight: "none" } }}>
              <Box sx={{ p: 1.5, borderBottom: "1px solid #e8eaed" }}>
                <Typography variant="subtitle2" sx={{ color: "#334155", textTransform: "uppercase", letterSpacing: "0.03em", fontWeight: 700 }}>
                  {column.title}
                </Typography>
              </Box>
              {column.items.map((item) => (
                <Box key={item.text} sx={{ p: 1.5, borderBottom: "1px solid #eef2f7", display: "flex", alignItems: "flex-start", gap: 1 }}>
                  <Box sx={{ width: 9, height: 9, borderRadius: "50%", bgcolor: item.color, mt: "6px", flexShrink: 0 }} />
                  <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Box sx={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 1 }}>
                      <Typography variant="body2" sx={{ color: "#1f2937" }}>
                        {item.text}
                      </Typography>
                      <Typography variant="body2" sx={{ color: "#0f172a", fontWeight: 700, whiteSpace: "nowrap" }}>
                        {item.text === "Total revenue this month" ? `${currency} ${fmt(data.amounts.totalBilledCents)}` : null}
                        {item.text === "Billed vs. collected" ? `${currency} ${fmt(data.amounts.totalBilledCents)} / ${currency} ${fmt(collectedCents)}` : null}
                        {item.text === "Outstanding AR balance" ? `${currency} ${fmt(data.amounts.unpaidCents)}` : null}
                        {item.text === "Overdue invoices count" ? data.invoices.overdueCount : null}
                        {item.text === "Active projects count" ? data.clients : null}
                        {item.text === "At-risk / over-budget flags" ? "—" : null}
                        {item.text === "Team utilization rate" ? "—" : null}
                        {item.text === "Unsubmitted timesheets" ? "—" : null}
                        {item.text === "Recent time entries" ? recentTimeEntries : null}
                        {item.text === "Invoices pending / overdue" ? pendingCount : null}
                        {item.text === "Milestones due (14 days)" ? "—" : null}
                        {item.text === "Deal stage movements" ? dealStageMovements : null}
                        {item.text === "Revenue vs. cost (monthly)" ? (data.charts?.revenueVsCostMonthly?.length || 0) : null}
                        {item.text === "Top clients by revenue" ? (data.charts?.topClientsByRevenue?.length || 0) : null}
                        {item.text === "Project margin RAG status" ? (data.charts?.projectMarginRagStatus?.length || 0) : null}
                      </Typography>
                    </Box>
                    {column.title === "Activity Feed" ? (
                      <Box sx={{ mt: 0.5 }}>
                        {getActivityFeedRows(item.text).length > 0 ? (
                          getActivityFeedRows(item.text).map((row) => (
                            <Typography key={`${item.text}-${row.id}`} variant="caption" sx={{ color: "text.secondary", display: "block", mt: 0.25 }}>
                              {row.summary || row.kind} · {formatFeedTime(row.createdAt)}
                            </Typography>
                          ))
                        ) : (
                          <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mt: 0.25 }}>
                            No recent activity
                          </Typography>
                        )}
                      </Box>
                    ) : null}
                  </Box>
                </Box>
              ))}
            </Box>
          ))}
        </Box>
      </Paper>

      <Paper variant="outlined" sx={{ borderRadius: 2, borderColor: "#e8eaed", bgcolor: "#fff", mb: 3, overflow: "hidden" }}>
        <Box sx={{ p: 1.5, borderBottom: "1px solid #e8eaed" }}>
          <Typography variant="subtitle2" sx={{ color: "#334155", textTransform: "uppercase", letterSpacing: "0.03em", fontWeight: 700 }}>
            Financial Strip
          </Typography>
        </Box>
        {[
          { text: "Total revenue this month", color: "#ef4444", value: `${currency} ${fmt(data.amounts.totalBilledCents)}` },
          { text: "Billed vs. collected", color: "#ef4444", value: `${currency} ${fmt(data.amounts.totalBilledCents)} / ${currency} ${fmt(collectedCents)}` },
          { text: "Outstanding AR balance", color: "#ef4444", value: `${currency} ${fmt(data.amounts.unpaidCents)}` },
          { text: "Overdue invoices count", color: "#d97706", value: String(data.invoices.overdueCount) },
        ].map((item) => (
          <Box key={`financial-view-${item.text}`} sx={{ p: 1.5, borderBottom: "1px solid #eef2f7", display: "flex", alignItems: "center", gap: 1.25 }}>
            <Box sx={{ width: 9, height: 9, borderRadius: "50%", bgcolor: item.color, flexShrink: 0 }} />
            <Typography variant="body2" sx={{ color: "#1f2937", flex: 1 }}>
              {item.text}
            </Typography>
            <Typography variant="body2" sx={{ color: "#0f172a", fontWeight: 700, whiteSpace: "nowrap" }}>
              {item.value}
            </Typography>
          </Box>
        ))}
      </Paper>

      <Paper variant="outlined" sx={{ borderRadius: 2, borderColor: "#e8eaed", bgcolor: "#fff", mb: 3, overflow: "hidden" }}>
        <Box sx={{ p: 1.5, borderBottom: "1px solid #e8eaed" }}>
          <Typography variant="subtitle2" sx={{ color: "#334155", textTransform: "uppercase", letterSpacing: "0.03em", fontWeight: 700 }}>
            Activity Feed
          </Typography>
        </Box>
        {[
          { text: "Recent time entries", color: "#d97706", value: String(recentTimeEntries) },
          { text: "Invoices pending / overdue", color: "#ef4444", value: String(pendingCount) },
          { text: "Milestones due (14 days)", color: "#d97706", value: "—" },
          { text: "Deal stage movements", color: "#3b82f6", value: String(dealStageMovements) },
        ].map((item) => (
          <Box key={`activity-view-${item.text}`} sx={{ p: 1.5, borderBottom: "1px solid #eef2f7", display: "flex", alignItems: "flex-start", gap: 1.25 }}>
            <Box sx={{ width: 9, height: 9, borderRadius: "50%", bgcolor: item.color, mt: "6px", flexShrink: 0 }} />
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Box sx={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 1 }}>
                <Typography variant="body2" sx={{ color: "#1f2937" }}>
                  {item.text}
                </Typography>
                <Typography variant="body2" sx={{ color: "#0f172a", fontWeight: 700, whiteSpace: "nowrap" }}>
                  {item.value}
                </Typography>
              </Box>
              <Box sx={{ mt: 0.5 }}>
                {getActivityFeedRows(item.text).length > 0 ? (
                  getActivityFeedRows(item.text).map((row) => (
                    <Typography key={`separate-activity-${item.text}-${row.id}`} variant="caption" sx={{ color: "text.secondary", display: "block", mt: 0.25 }}>
                      {row.summary || row.kind} · {formatFeedTime(row.createdAt)}
                    </Typography>
                  ))
                ) : (
                  <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mt: 0.25 }}>
                    No recent activity
                  </Typography>
                )}
              </Box>
            </Box>
          </Box>
        ))}
      </Paper>

      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", xl: "repeat(3, 1fr)" }, gap: 2 }}>
        <Paper variant="outlined" sx={{ borderRadius: 2, borderColor: "#e8eaed", p: 2 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>
            Revenue vs. cost (monthly)
          </Typography>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1.25 }}>
            {(data.charts?.revenueVsCostMonthly || []).map((row) => (
              <Box key={row.key}>
                <Box sx={{ display: "flex", justifyContent: "space-between", mb: 0.4 }}>
                  <Typography variant="caption" color="text.secondary">
                    {row.month}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {currency} {fmt(row.revenueCents)} / {currency} {fmt(row.costCents)}
                  </Typography>
                </Box>
                <Box sx={{ height: 10, borderRadius: 999, bgcolor: "#eef2ff", overflow: "hidden", position: "relative" }}>
                  <Box sx={{ height: "100%", width: `${Math.max(3, (row.revenueCents / maxRevenue) * 100)}%`, bgcolor: "#4f46e5" }} />
                  <Box sx={{ height: "100%", width: `${Math.max(2, (row.costCents / maxRevenue) * 100)}%`, bgcolor: "#f59e0b", opacity: 0.9, position: "absolute", top: 0, left: 0 }} />
                </Box>
              </Box>
            ))}
          </Box>
        </Paper>

        <Paper variant="outlined" sx={{ borderRadius: 2, borderColor: "#e8eaed", p: 2 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>
            Top clients by revenue
          </Typography>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1.1 }}>
            {(data.charts?.topClientsByRevenue || []).map((row, idx) => (
              <Box key={row.clientId}>
                <Box sx={{ display: "flex", justifyContent: "space-between", mb: 0.35 }}>
                  <Typography variant="body2">{`${idx + 1}. ${row.clientName}`}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {currency} {fmt(row.revenueCents)}
                  </Typography>
                </Box>
                <Box sx={{ height: 8, borderRadius: 999, bgcolor: "#eff6ff" }}>
                  <Box sx={{ height: "100%", width: `${Math.max(3, (row.revenueCents / maxTopClientRevenue) * 100)}%`, borderRadius: 999, bgcolor: "#2563eb" }} />
                </Box>
              </Box>
            ))}
          </Box>
        </Paper>

        <Paper variant="outlined" sx={{ borderRadius: 2, borderColor: "#e8eaed", p: 2 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>
            Project margin RAG status
          </Typography>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
            {(data.charts?.projectMarginRagStatus || []).map((row) => {
              const ragColor =
                row.rag === "GREEN" ? "#16a34a" : row.rag === "AMBER" ? "#d97706" : row.rag === "RED" ? "#dc2626" : "#6b7280";
              return (
                <Box key={row.clientId} sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 1 }}>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="body2" noWrap>
                      {row.clientName}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" noWrap>
                      Margin: {row.marginPct == null ? "N/A" : `${row.marginPct}%`}
                    </Typography>
                  </Box>
                  <Chip
                    size="small"
                    label={row.rag}
                    sx={{ bgcolor: `${ragColor}1A`, color: ragColor, fontWeight: 700, minWidth: 68 }}
                  />
                </Box>
              );
            })}
          </Box>
        </Paper>
      </Box>
    </Box>
  );
}
