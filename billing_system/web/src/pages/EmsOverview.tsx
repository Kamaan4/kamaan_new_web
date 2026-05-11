import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Box, Typography, CircularProgress, Alert, Stack, Chip, IconButton, Button, Avatar } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import {
  People,
  Schedule,
  WorkOutline,
  TrendingUp,
  Sensors,
  CalendarMonth,
  ChevronLeft,
  ChevronRight,
  AccessTime,
  PersonAdd,
  Groups,
  ShowChart,
  TrackChanges,
  Domain,
} from "@mui/icons-material";
import { emsApi, type EmsOverviewStats } from "../utils/api";
import EmsOverviewActivity from "../components/EmsOverviewActivity";
import { useAuth } from "../context/AuthContext";
import { shortenAppKey } from "../utils/appKeyDisplay";

const PAGE_BG = "#121212";
const ACCENT = "#3b82f6";
const PANEL = "#161a22";
const PANEL_BORDER = "rgba(148,163,184,0.14)";

function localYmd(d = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function parseYmd(ymd: string): Date {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

function addDaysYmd(ymd: string, delta: number): string {
  const x = parseYmd(ymd);
  x.setDate(x.getDate() + delta);
  return localYmd(x);
}

function formatChangeDateLong(ymd: string): string {
  const d = parseYmd(ymd);
  return d.toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" }).toUpperCase();
}

function formatClock(t: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(t.getHours())}:${pad(t.getMinutes())}:${pad(t.getSeconds())}`;
}

export default function EmsOverview() {
  const { user, company } = useAuth();
  const canSupervise = user?.role === "OWNER" || user?.role === "ADMIN";
  const [selectedYmd, setSelectedYmd] = useState(() => localYmd());
  const [stats, setStats] = useState<EmsOverviewStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [clock, setClock] = useState(() => new Date());

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await emsApi.overview({ date: selectedYmd });
      setStats(data);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load overview");
    } finally {
      setLoading(false);
    }
  }, [selectedYmd]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const id = window.setInterval(() => setClock(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const stageTotal = useMemo(
    () => (stats ? Object.values(stats.candidateStageCounts).reduce((a, b) => a + b, 0) : 0),
    [stats]
  );

  const orgName = (company?.name ?? "Organization").toUpperCase();
  const authorityLine = useMemo(() => {
    const r = (user?.role ?? "USER").toLowerCase();
    const who = user?.name?.trim() || user?.email || "—";
    return `${r}: ${who}`;
  }, [user]);

  const totalFocusSec = stats?.organizationTotalFocusSecondsToday ?? 0;
  const totalHours = totalFocusSec / 3600;
  const topAppLabel = stats?.topAppsToday?.[0] ? shortenAppKey(stats.topAppsToday[0].key) : "—";
  const standbyLabel = (stats?.shiftsActiveNow ?? 0) > 0 ? "OPERATIONS ACTIVE" : "ORGANIZATION STANDBY";

  if (loading && !stats) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 8, bgcolor: PAGE_BG, minHeight: "60vh" }}>
        <CircularProgress sx={{ color: ACCENT }} />
      </Box>
    );
  }

  if (error || !stats) {
    return (
      <Box sx={{ bgcolor: PAGE_BG, p: 2, minHeight: "60vh" }}>
        <Alert severity="error">{error || "No data"}</Alert>
      </Box>
    );
  }

  const bigStat = (opts: {
    icon: React.ReactNode;
    category: string;
    value: React.ReactNode;
    footer: string;
  }) => (
    <Stack
      sx={{
        p: 2.25,
        borderRadius: 3,
        bgcolor: "rgba(12,14,20,0.95)",
        border: `1px solid ${PANEL_BORDER}`,
        minHeight: 140,
        boxShadow: "0 0 0 1px rgba(59,130,246,0.04)",
      }}
    >
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
        <Box sx={{ color: ACCENT, display: "flex", filter: "drop-shadow(0 0 10px rgba(59,130,246,0.35))" }}>{opts.icon}</Box>
        <Typography variant="caption" sx={{ color: ACCENT, fontWeight: 800, letterSpacing: "0.1em" }}>
          {opts.category}
        </Typography>
      </Stack>
      <Typography sx={{ color: "#fff", fontWeight: 900, fontSize: "1.85rem", lineHeight: 1.15, letterSpacing: "-0.02em" }}>
        {opts.value}
      </Typography>
      <Typography variant="caption" sx={{ color: "rgba(148,163,184,0.85)", fontWeight: 700, letterSpacing: "0.12em", mt: "auto", pt: 1.5 }}>
        {opts.footer}
      </Typography>
    </Stack>
  );

  return (
    <Box sx={{ bgcolor: PAGE_BG, color: "#e2e8f0", pb: 4, mx: { xs: -2, sm: -3 }, px: { xs: 2, sm: 3 }, pt: { xs: 1, sm: 0 } }}>
      {/* Top bar */}
      <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={2} sx={{ mb: 2.5 }}>
        <Stack
          direction="row"
          alignItems="center"
          spacing={1}
          sx={{
            borderRadius: 999,
            px: 0.5,
            py: 0.5,
            bgcolor: "rgba(22,26,34,0.95)",
            border: `1px solid ${PANEL_BORDER}`,
          }}
        >
          <IconButton size="small" onClick={() => setSelectedYmd((d) => addDaysYmd(d, -1))} sx={{ color: "#e2e8f0" }} aria-label="Previous day">
            <ChevronLeft />
          </IconButton>
          <Stack direction="row" alignItems="center" spacing={1} sx={{ px: 1.5 }}>
            <CalendarMonth sx={{ color: ACCENT, fontSize: 22 }} />
            <Typography variant="body2" sx={{ fontWeight: 800, letterSpacing: "0.04em", color: "#f8fafc" }}>
              CHANGE DATE: {formatChangeDateLong(selectedYmd)}
            </Typography>
          </Stack>
          <IconButton size="small" onClick={() => setSelectedYmd((d) => addDaysYmd(d, 1))} sx={{ color: "#e2e8f0" }} aria-label="Next day">
            <ChevronRight />
          </IconButton>
        </Stack>

        <Stack direction="row" alignItems="center" spacing={1.5} flexWrap="wrap">
          <Stack
            direction="row"
            alignItems="center"
            spacing={1}
            sx={{
              px: 1.75,
              py: 0.75,
              borderRadius: 999,
              bgcolor: "rgba(127,29,29,0.35)",
              border: "1px solid rgba(248,113,113,0.35)",
            }}
          >
            <AccessTime sx={{ color: "#fca5a5", fontSize: 20 }} />
            <Typography sx={{ color: "#fecaca", fontWeight: 800, fontVariantNumeric: "tabular-nums", letterSpacing: "0.06em" }}>
              {formatClock(clock)}
            </Typography>
          </Stack>
          <Button
            component={RouterLink}
            to="/app/team/users"
            variant="outlined"
            startIcon={<PersonAdd />}
            sx={{
              borderRadius: 999,
              px: 2,
              fontWeight: 800,
              letterSpacing: "0.06em",
              color: "#f8fafc",
              borderColor: "rgba(248,250,252,0.35)",
              "&:hover": { borderColor: "#fff", bgcolor: "rgba(255,255,255,0.06)" },
            }}
          >
            ADD STAFF MEMBER
          </Button>
          <Avatar
            sx={{
              width: 44,
              height: 44,
              bgcolor: "rgba(45,212,191,0.25)",
              color: "#5eead4",
              fontWeight: 900,
              border: "1px solid rgba(45,212,191,0.45)",
            }}
          >
            {(user?.name || user?.email || "?").slice(0, 1).toUpperCase()}
          </Avatar>
        </Stack>
      </Stack>

      {/* Hero + 2x2 stats */}
      <Box
        sx={{
          borderRadius: 4,
          bgcolor: PANEL,
          border: `1px solid ${PANEL_BORDER}`,
          p: { xs: 2.5, md: 3.5 },
          mb: 3,
          boxShadow: "0 24px 60px rgba(0,0,0,0.45)",
        }}
      >
        <Stack direction={{ xs: "column", md: "row" }} spacing={3} alignItems="flex-start" sx={{ mb: 3 }}>
          <Box
            sx={{
              width: 88,
              height: 88,
              borderRadius: 3,
              flexShrink: 0,
              background: `linear-gradient(145deg, ${ACCENT} 0%, #1d4ed8 100%)`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: `0 0 40px rgba(59,130,246,0.45)`,
              border: "1px solid rgba(147,197,253,0.35)",
            }}
          >
            <Domain sx={{ fontSize: 48, color: "#fff", opacity: 0.95 }} />
          </Box>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Chip
              size="small"
              label={
                <Stack direction="row" alignItems="center" spacing={0.75}>
                  <Box sx={{ width: 7, height: 7, borderRadius: "50%", bgcolor: ACCENT }} />
                  <span>{standbyLabel}</span>
                </Stack>
              }
              sx={{
                mb: 1.5,
                bgcolor: "rgba(59,130,246,0.15)",
                color: "#93c5fd",
                border: "1px solid rgba(59,130,246,0.35)",
                fontWeight: 800,
                letterSpacing: "0.08em",
                "& .MuiChip-label": { px: 1.25 },
              }}
            />
            <Typography
              sx={{
                color: "#fff",
                fontWeight: 900,
                fontSize: { xs: "1.75rem", sm: "2.35rem", md: "2.75rem" },
                letterSpacing: "0.02em",
                lineHeight: 1.1,
                wordBreak: "break-word",
              }}
            >
              {orgName}
            </Typography>
            <Typography variant="caption" sx={{ color: "rgba(148,163,184,0.95)", fontWeight: 700, letterSpacing: "0.14em", display: "block", mt: 1 }}>
              ACCOUNT AUTHORITY
            </Typography>
            <Typography sx={{ color: "#fff", fontWeight: 800, fontSize: "1.05rem", mt: 0.5 }}>{authorityLine}</Typography>
            {stats.primaryOwner && user?.role !== "OWNER" ? (
              <Typography variant="body2" sx={{ color: "rgba(148,163,184,0.85)", mt: 0.75 }}>
                Primary owner: {stats.primaryOwner.name?.trim() || stats.primaryOwner.email}
              </Typography>
            ) : null}
          </Box>
        </Stack>

        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)" },
            gap: 2,
          }}
        >
          {bigStat({
            icon: <Groups sx={{ fontSize: 28 }} />,
            category: "WORKFORCE TOTAL",
            value: stats.userCount,
            footer: "REGISTERED STAFF",
          })}
          {bigStat({
            icon: <Schedule sx={{ fontSize: 28 }} />,
            category: "DAILY OUTPUT",
            value: `${totalHours.toFixed(1)}h`,
            footer: "ORGANIZATION TOTAL (ALL USERS)",
          })}
          {bigStat({
            icon: <ShowChart sx={{ fontSize: 28 }} />,
            category: "LIVE OPERATIONS",
            value: stats.shiftsActiveNow ?? 0,
            footer: "ON-SHIFT NOW",
          })}
          {bigStat({
            icon: <TrackChanges sx={{ fontSize: 28 }} />,
            category: "DAILY TOP APP",
            value: topAppLabel.length > 18 ? `${topAppLabel.slice(0, 16)}…` : topAppLabel,
            footer: "MOST USED (SELECTED DAY)",
          })}
        </Box>
      </Box>

      {/* Legacy compact strip — hiring / devices snapshot */}
      <Stack direction="row" flexWrap="wrap" gap={1.5} sx={{ mb: 3 }}>
        <Stack
          direction="row"
          spacing={1.25}
          alignItems="center"
          sx={{ flex: "1 1 160px", py: 1.25, px: 1.5, borderRadius: 3, bgcolor: "rgba(22,26,34,0.9)", border: `1px solid ${PANEL_BORDER}` }}
        >
          <WorkOutline sx={{ color: ACCENT, fontSize: "small" }} />
          <Box>
            <Typography variant="caption" sx={{ color: "rgba(148,163,184,0.9)", fontWeight: 700 }}>
              OPEN REQUISITIONS
            </Typography>
            <Typography sx={{ color: "#fff", fontWeight: 800 }}>{stats.openRequisitions}</Typography>
          </Box>
        </Stack>
        <Stack
          direction="row"
          spacing={1.25}
          alignItems="center"
          sx={{ flex: "1 1 160px", py: 1.25, px: 1.5, borderRadius: 3, bgcolor: "rgba(22,26,34,0.9)", border: `1px solid ${PANEL_BORDER}` }}
        >
          <Sensors sx={{ color: ACCENT, fontSize: "small" }} />
          <Box>
            <Typography variant="caption" sx={{ color: "rgba(148,163,184,0.9)", fontWeight: 700 }}>
              AGENTS ONLINE
            </Typography>
            <Typography sx={{ color: "#fff", fontWeight: 800 }}>{stats.trackedDevicesOnline ?? 0}</Typography>
          </Box>
        </Stack>
        <Stack
          direction="row"
          spacing={1.25}
          alignItems="center"
          sx={{ flex: "1 1 160px", py: 1.25, px: 1.5, borderRadius: 3, bgcolor: "rgba(22,26,34,0.9)", border: `1px solid ${PANEL_BORDER}` }}
        >
          <TrendingUp sx={{ color: ACCENT, fontSize: "small" }} />
          <Box>
            <Typography variant="caption" sx={{ color: "rgba(148,163,184,0.9)", fontWeight: 700 }}>
              CANDIDATES
            </Typography>
            <Typography sx={{ color: "#fff", fontWeight: 800 }}>{stageTotal}</Typography>
          </Box>
        </Stack>
        <Stack
          direction="row"
          spacing={1.25}
          alignItems="center"
          sx={{ flex: "1 1 160px", py: 1.25, px: 1.5, borderRadius: 3, bgcolor: "rgba(22,26,34,0.9)", border: `1px solid ${PANEL_BORDER}` }}
        >
          <People sx={{ color: ACCENT, fontSize: "small" }} />
          <Box>
            <Typography variant="caption" sx={{ color: "rgba(148,163,184,0.9)", fontWeight: 700 }}>
              ACTIVE PROFILES
            </Typography>
            <Typography sx={{ color: "#fff", fontWeight: 800 }}>{stats.activeProfiles}</Typography>
          </Box>
        </Stack>
      </Stack>

      <EmsOverviewActivity stats={stats} showSuperviseLink={canSupervise} />

      <Typography variant="subtitle1" fontWeight={800} sx={{ mt: 4, mb: 1.5, color: "#fff", letterSpacing: "0.04em" }}>
        Quick links
      </Typography>
      <Stack direction="row" flexWrap="wrap" gap={1}>
        {canSupervise ? (
          <Chip
            component={RouterLink}
            to="/app/ems/supervise"
            clickable
            label="Supervise"
            sx={{ bgcolor: "rgba(59,130,246,0.15)", color: "#93c5fd", borderColor: "rgba(59,130,246,0.4)", fontWeight: 700 }}
            variant="outlined"
          />
        ) : null}
        <Chip
          component={RouterLink}
          to="/app/ems/shifts"
          clickable
          label="Shift"
          sx={{ bgcolor: "rgba(59,130,246,0.15)", color: "#93c5fd", borderColor: "rgba(59,130,246,0.4)", fontWeight: 700 }}
          variant="outlined"
        />
        <Chip
          component={RouterLink}
          to="/app/ems/calendar"
          clickable
          label="Calendar"
          sx={{ bgcolor: "rgba(59,130,246,0.15)", color: "#93c5fd", borderColor: "rgba(59,130,246,0.4)", fontWeight: 700 }}
          variant="outlined"
        />
        <Chip
          component={RouterLink}
          to="/app/ems/hiring"
          clickable
          label="Hiring pipeline"
          sx={{ bgcolor: "rgba(59,130,246,0.15)", color: "#93c5fd", borderColor: "rgba(59,130,246,0.4)", fontWeight: 700 }}
          variant="outlined"
        />
        <Chip
          component={RouterLink}
          to="/app/team"
          clickable
          label="Team roster"
          sx={{ bgcolor: "rgba(59,130,246,0.15)", color: "#93c5fd", borderColor: "rgba(59,130,246,0.4)", fontWeight: 700 }}
          variant="outlined"
        />
      </Stack>
    </Box>
  );
}
