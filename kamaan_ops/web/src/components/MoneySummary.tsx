import React, { useEffect, useState } from "react";
import { Box, Typography } from "@mui/material";
import { apiRequest } from "../utils/api";
import { ArcGauge, CardHeader, GlassCard, GlowRing, Tag, ember } from "./ember";

type Summary = {
  amounts: { currency: string; totalBilledCents: number; unpaidCents: number; collectedCents?: number };
  aging?: { current: number; d1_30: number; d31_60: number; d61_90: number; d90_plus: number };
};

function money(currency: string, cents: number) {
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency: currency || "USD", maximumFractionDigits: 0 }).format(cents / 100);
  } catch {
    return `${currency} ${Math.round(cents / 100).toLocaleString()}`;
  }
}

/**
 * Top of the Money (Invoices) page: how much of what you billed has come in, and
 * who still owes what, by how late it is. Uses the same totals as Home.
 */
export default function MoneySummary() {
  const [data, setData] = useState<Summary | null>(null);

  useEffect(() => {
    let alive = true;
    apiRequest<Summary>("/dashboard")
      .then((r) => alive && setData(r))
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  if (!data) return null;
  const { currency, totalBilledCents, unpaidCents } = data.amounts;
  const collected = data.amounts.collectedCents ?? 0;
  const pct = totalBilledCents > 0 ? Math.round((collected / totalBilledCents) * 100) : 0;
  const a = data.aging || { current: 0, d1_30: 0, d31_60: 0, d61_90: 0, d90_plus: 0 };
  const late60 = a.d61_90 + a.d90_plus;

  return (
    <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1.75, mb: 2.5 }}>
      <GlassCard sx={{ flex: "1 1 320px", display: "flex", flexDirection: "column", overflow: "hidden" }}>
        <Box
          aria-hidden
          sx={{ position: "absolute", inset: 0, background: "radial-gradient(60% 55% at 50% 55%, rgba(255,77,28,0.22), rgba(255,77,28,0) 70%)", pointerEvents: "none" }}
        />
        <Box sx={{ position: "relative" }}>
          <CardHeader title="Collected so far" subtitle="Out of everything you've invoiced" />
        </Box>
        <Box sx={{ position: "relative", my: 2.5 }}>
          <GlowRing
            pct={pct}
            value={`${pct}%`}
            label={pct >= 85 ? "Healthy" : pct >= 65 ? "Okay" : "Slow"}
            ariaLabel={`${pct} percent of invoiced money collected`}
          />
        </Box>
        <Box sx={{ position: "relative", display: "flex", gap: 1, flexWrap: "wrap", justifyContent: "center" }}>
          <Tag tone="up">{money(currency, collected)} in</Tag>
          <Tag tone="mute">{money(currency, totalBilledCents)} billed</Tag>
        </Box>
      </GlassCard>

      <GlassCard sx={{ flex: "1.4 1 420px" }}>
        <CardHeader
          title="Who owes what"
          subtitle="Unpaid money, by how late it is"
          action={late60 > 0 ? <Tag tone="dn">{money(currency, late60)} over 60 days</Tag> : undefined}
        />
        <ArcGauge
          center={money(currency, unpaidCents)}
          centerLabel="Owed to you"
          ariaLabel={`${money(currency, unpaidCents)} owed: ${money(currency, a.current)} not due yet, ${money(currency, a.d1_30)} 1 to 30 days late, ${money(currency, a.d31_60)} 31 to 60 days late, ${money(currency, late60)} over 60 days late`}
          segments={[
            { label: "Not due yet", value: a.current, color: ember.mint, display: money(currency, a.current) },
            { label: "1–30 days late", value: a.d1_30, color: ember.sky, display: money(currency, a.d1_30) },
            { label: "31–60 days late", value: a.d31_60, color: "#bbac97", display: money(currency, a.d31_60) },
            { label: "60+ days late", value: late60, color: ember.orange, display: money(currency, late60) },
          ]}
        />
        {unpaidCents === 0 ? (
          <Typography sx={{ mt: 1.5, textAlign: "center", color: ember.textSecondary, fontSize: "0.875rem" }}>
            Nobody owes you anything right now.
          </Typography>
        ) : null}
      </GlassCard>
    </Box>
  );
}
