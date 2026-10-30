import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Box, Typography, CircularProgress, Alert, Button } from "@mui/material";
import { Payments, AccountBalanceWallet, RequestQuote, People } from "@mui/icons-material";
import { apiRequest } from "../utils/api";
import { useAuth } from "../context/AuthContext";
import { GoogleLoginBanners } from "../components/GoogleLoginBanners";
import {
  ArcGauge,
  CardHeader,
  DotChart,
  GlassCard,
  LetterAvatar,
  ListRow,
  PageHeading,
  PillLink,
  StatCard,
  Tag,
  ember,
} from "../components/ember";

interface DashboardActivityRow {
  id: string;
  kind: string;
  summary?: string | null;
  invoiceId?: string | null;
  quoteId?: string | null;
  clientId?: string | null;
  clientName?: string | null;
  createdAt: string;
}

interface DashboardData {
  clients: number;
  activeProjects?: number;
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
    revenueVsCostMonthly: Array<{ key: string; month: string; revenueCents: number; costCents: number }>;
    topClientsByRevenue: Array<{ clientId: string; clientName: string; revenueCents: number }>;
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

function money(currency: string, cents: number) {
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency: currency || "USD", maximumFractionDigits: 0 }).format(cents / 100);
  } catch {
    return `${currency} ${Math.round(cents / 100).toLocaleString()}`;
  }
}

function moneyShort(currency: string, cents: number) {
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: currency || "USD",
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(cents / 100);
  } catch {
    return money(currency, cents);
  }
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

function humanKind(kind: string) {
  const s = kind.replace(/_/g, " ").toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function timeAgo(iso: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

const shortDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });

export default function Dashboard() {
  const navigate = useNavigate();
  const { user, company } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    apiRequest<DashboardData>("/dashboard")
      .then((r) => alive && setData(r))
      .catch((err: unknown) => alive && setError(err instanceof Error ? err.message : "Failed to load dashboard"))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, []);

  const derived = useMemo(() => {
    if (!data) return null;
    const currency = data.amounts.currency || "USD";
    const monthly = data.charts?.revenueVsCostMonthly || [];
    const thisMonth = monthly[monthly.length - 1];
    const lastMonth = monthly[monthly.length - 2];
    const change =
      thisMonth && lastMonth && lastMonth.revenueCents > 0
        ? Math.round(((thisMonth.revenueCents - lastMonth.revenueCents) / lastMonth.revenueCents) * 100)
        : null;
    const sixMonthTotal = monthly.reduce((s, m) => s + m.revenueCents, 0);
    const soon = Date.now() + 30 * 86_400_000;
    const renewalsToBill = (data.upcomingRenewals || []).filter((r) => !r.billed && new Date(r.nextDate).getTime() <= soon);
    return { currency, monthly, thisMonth, lastMonth, change, sixMonthTotal, renewalsToBill };
  }, [data]);

  if (loading && !data) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 10 }}>
        <CircularProgress sx={{ color: ember.orange }} />
      </Box>
    );
  }
  if (error) return <Alert severity="error" sx={{ mb: 3 }}>{error}</Alert>;
  if (!data || !derived) return null;

  const { currency, monthly, thisMonth, lastMonth, change, sixMonthTotal, renewalsToBill } = derived;
  const overdue = data.overdueInvoices || [];
  const quotes = data.quotePipeline;
  const firstName = (user?.name || "").trim().split(/\s+/)[0];
  const today = new Date().toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
  const activity = (data.activity || []).slice(0, 6);
  const topClients = (data.charts?.topClientsByRevenue || []).slice(0, 4);
  const topTotal = (data.charts?.topClientsByRevenue || []).reduce((s, c) => s + c.revenueCents, 0);
  const needsCount = overdue.length + renewalsToBill.length;
  // Gauge: the top three clients, then everyone else in the top list together.
  const ranked = data.charts?.topClientsByRevenue || [];
  const gaugeColors = [ember.orange, ember.mint, ember.sky];
  const revenueSegments = [
    ...ranked.slice(0, 3).map((c, i) => ({ label: c.clientName, value: c.revenueCents, color: gaugeColors[i], display: money(currency, c.revenueCents) })),
    ...(ranked.length > 3
      ? [{
          label: "Others",
          value: ranked.slice(3).reduce((s, c) => s + c.revenueCents, 0),
          color: "rgba(255,255,255,0.3)",
          display: money(currency, ranked.slice(3).reduce((s, c) => s + c.revenueCents, 0)),
        }]
      : []),
  ];

  return (
    <Box sx={{ width: "100%", minWidth: 0, pb: 3, display: "flex", flexDirection: "column", gap: 2 }}>
      <PageHeading
        title={`${greeting()}${firstName ? `, ${firstName}` : ""}`}
        subtitle={`Here's how ${company?.name || "the business"} is doing · ${today}`}
        actions={
          <>
            <Button variant="outlined" onClick={() => navigate("/app/invoices/new")} sx={{ minHeight: 44 }}>
              New invoice
            </Button>
            {data.invoices.overdueCount > 0 ? (
              <Button variant="contained" onClick={() => navigate("/app/invoices")} sx={{ minHeight: 44 }}>
                Chase {data.invoices.overdueCount} overdue
              </Button>
            ) : null}
          </>
        }
      />

      <GoogleLoginBanners />

      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: 1.75 }}>
        <StatCard
          label={`Billed · ${thisMonth?.month?.slice(0, 3) || "this month"}`}
          value={money(currency, thisMonth?.revenueCents || 0)}
          icon={<Payments />}
          color={ember.mint}
          tag={
            change === null
              ? undefined
              : change === 0
                ? { text: "Same", tone: "mute" }
                : { text: `${change > 0 ? "▲" : "▼"} ${Math.abs(change)}%`, tone: change > 0 ? "up" : "dn" }
          }
          note={lastMonth ? `vs ${lastMonth.month.slice(0, 3)}` : undefined}
          to="/app/invoices"
        />
        <StatCard
          label="Owed to you"
          value={money(currency, data.amounts.unpaidCents)}
          icon={<AccountBalanceWallet />}
          color={ember.sky}
          tag={data.invoices.overdueCount > 0 ? { text: `${data.invoices.overdueCount} overdue`, tone: "dn" } : { text: "None late", tone: "up" }}
          note={`${money(currency, data.amounts.collectedCents ?? 0)} collected so far`}
          to="/app/invoices"
        />
        <StatCard
          label="Quotes waiting"
          value={money(currency, quotes?.sent.totalCents || 0)}
          icon={<RequestQuote />}
          color={ember.orangeText}
          tag={{ text: `${quotes?.sent.count || 0} sent`, tone: "info" }}
          note={quotes?.draft.count ? `${quotes.draft.count} still in draft` : undefined}
          to="/app/quotes"
        />
        <StatCard
          label="Active clients"
          value={String(data.clients)}
          icon={<People />}
          color={ember.gold}
          note={data.activeProjects ? `${data.activeProjects} active projects` : undefined}
          to="/app/clients"
        />
      </Box>

      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1.75 }}>
        <GlassCard sx={{ flex: "1.7 1 520px" }}>
          <CardHeader
            title="Billed by month"
            subtitle="Invoices issued in each of the last 6 months"
            action={
              <Box sx={{ textAlign: "right" }}>
                <Typography sx={{ fontSize: "0.75rem", color: ember.textMuted }}>6-month total</Typography>
                <Typography sx={{ fontSize: "1.2rem", color: "#fff", fontWeight: 500 }}>{money(currency, sixMonthTotal)}</Typography>
              </Box>
            }
          />
          {monthly.length ? (
            <DotChart
              columns={monthly.map((m) => ({
                label: m.month.slice(0, 3),
                value: m.revenueCents,
                tooltip: (
                  <>
                    {m.month}
                    <br />
                    <Box component="span" sx={{ fontSize: "0.95rem", color: "#fff", fontWeight: 500 }}>{money(currency, m.revenueCents)}</Box>
                  </>
                ),
              }))}
              formatUnit={(v) => moneyShort(currency, v)}
              ariaLabel={`Amount billed per month: ${monthly.map((m) => `${m.month} ${money(currency, m.revenueCents)}`).join(", ")}`}
            />
          ) : (
            <Typography sx={{ color: ember.textSecondary, py: 6, textAlign: "center" }}>No invoices in the last 6 months.</Typography>
          )}
        </GlassCard>

        <GlassCard sx={{ flex: "1 1 320px", display: "flex", flexDirection: "column" }}>
          <CardHeader title="Revenue by client" subtitle="Who your billed money comes from" />
          <ArcGauge
            center={moneyShort(currency, topTotal)}
            centerLabel="top clients, to date"
            ariaLabel={`Revenue by client: ${revenueSegments.map((s) => `${s.label} ${s.display}`).join(", ")}`}
            segments={revenueSegments}
          />
        </GlassCard>
      </Box>

      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1.75 }}>
        <GlassCard sx={{ flex: "1 1 440px" }}>
          <CardHeader
            title="Needs you"
            subtitle={needsCount ? `${needsCount} item${needsCount === 1 ? "" : "s"}` : "All clear"}
            action={<PillLink to="/app/invoices">Invoices</PillLink>}
          />
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1, mt: 2 }}>
            {overdue.slice(0, 5).map((inv) => (
              <ListRow
                key={inv.id}
                to={`/app/invoices/${inv.id}`}
                lead={<LetterAvatar name={inv.clientName || "?"} color={ember.orangeText} />}
                title={`${inv.clientName || "A client"} is ${inv.daysOverdue} day${inv.daysOverdue === 1 ? "" : "s"} late`}
                sub={`#${inv.invoiceNumber} · ${money(currency, inv.balanceCents)}`}
                right={<Tag tone="dn">Overdue</Tag>}
              />
            ))}
            {renewalsToBill.slice(0, 3).map((r) => (
              <ListRow
                key={r.id}
                to={`/app/clients/${r.clientId}/billing-plans`}
                lead={<LetterAvatar name={r.clientName} />}
                title={`Bill ${r.clientName} for ${r.type.replace(/_/g, " ").toLowerCase()}`}
                sub={`Due ${shortDate(r.nextDate)}${r.amountCents > 0 ? ` · ${money(currency, r.amountCents)}` : ""}`}
                right={<Tag tone="info">Renewal</Tag>}
              />
            ))}
            {needsCount === 0 ? (
              <Typography sx={{ color: ember.textSecondary, py: 3, textAlign: "center" }}>
                Nothing late and no renewals to bill. You're all caught up.
              </Typography>
            ) : null}
          </Box>
        </GlassCard>

        <GlassCard sx={{ flex: "1.2 1 480px" }}>
          <CardHeader title="Recent activity" subtitle="Invoices, quotes and client updates" />
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1, mt: 2 }}>
            {activity.map((a) => (
              <ListRow
                key={a.id}
                to={a.invoiceId ? `/app/invoices/${a.invoiceId}` : a.quoteId ? `/app/quotes/${a.quoteId}` : a.clientId ? `/app/clients/${a.clientId}` : undefined}
                lead={<LetterAvatar name={a.clientName || "Kamaan"} />}
                title={a.summary || humanKind(a.kind)}
                sub={`${a.clientName ? `${a.clientName} · ` : ""}${timeAgo(a.createdAt)}`}
              />
            ))}
            {activity.length === 0 ? (
              <Typography sx={{ color: ember.textSecondary, py: 3, textAlign: "center" }}>No recent activity yet.</Typography>
            ) : null}
          </Box>
        </GlassCard>
      </Box>

      {topClients.length ? (
        <GlassCard>
          <CardHeader title="Top clients by revenue" subtitle="Everything billed to date" action={<PillLink to="/app/clients">All clients</PillLink>} />
          <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 1.5, mt: 2 }}>
            {topClients.map((c, rank) => {
              const share = topTotal > 0 ? Math.round((c.revenueCents / topTotal) * 100) : 0;
              return (
                <Box
                  key={c.clientId}
                  sx={{
                    border: `1px solid ${ember.border}`,
                    bgcolor: "rgba(255,255,255,0.02)",
                    borderRadius: "18px",
                    p: 2.25,
                    display: "flex",
                    flexDirection: "column",
                    gap: 1.75,
                    minWidth: 0,
                  }}
                >
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, minWidth: 0 }}>
                    <LetterAvatar name={c.clientName} size={38} square />
                    <Typography sx={{ fontSize: "1.05rem", color: "#fff", fontWeight: 500 }} noWrap>{c.clientName}</Typography>
                  </Box>
                  <Typography sx={{ fontSize: "1.8rem", color: "#fff", fontWeight: 500, letterSpacing: "-0.02em" }}>
                    {money(currency, c.revenueCents)}
                  </Typography>
                  <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5, fontSize: "0.8125rem", color: ember.textSecondary }}>
                    <span>#{rank + 1} by revenue</span>
                    <span>{share}% of your billed money</span>
                  </Box>
                  <Button variant="outlined" fullWidth onClick={() => navigate(`/app/clients/${c.clientId}`)}>
                    Open client
                  </Button>
                </Box>
              );
            })}
          </Box>
        </GlassCard>
      ) : null}
    </Box>
  );
}
