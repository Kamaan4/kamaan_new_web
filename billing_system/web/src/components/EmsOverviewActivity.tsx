import React, { useMemo, useState, useCallback } from "react";
import { Box, Typography, Stack, IconButton, Button, LinearProgress } from "@mui/material";
import { PlayArrow, Code } from "@mui/icons-material";
import { Link as RouterLink } from "react-router-dom";
import { shortenAppKey } from "../utils/appKeyDisplay";
import type { EmsOverviewStats } from "../utils/api";
import { useFlowPage } from "../hooks/useFlowTheme";
import { flowGradient } from "../theme/flowUpTheme";

function formatHours(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return "0 HOURS";
  const h = sec / 3600;
  if (h < 0.1) return `${Math.round(sec)}s`;
  return `${h.toFixed(1)} HOURS`;
}

type Props = {
  stats: EmsOverviewStats;
  showSuperviseLink?: boolean;
};

export default function EmsOverviewActivity({ stats, showSuperviseLink = false }: Props) {
  const flowPage = useFlowPage();
  const hours = stats.activityTodayByHour ?? Array.from({ length: 24 }, () => 0);
  const topApps = (stats.topAppsToday ?? []).slice(0, 5);
  const maxAppSec = topApps.length ? Math.max(...topApps.map((a) => a.seconds), 1) : 1;

  const maxHourly = useMemo(() => Math.max(...hours, 1), [hours]);
  const totalTodaySec = useMemo(() => hours.reduce((a, b) => a + b, 0), [hours]);

  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const w = 920;
  const h = 320;
  const padL = 52;
  const padR = 28;
  const padT = 36;
  const padB = 48;
  const chartW = w - padL - padR;
  const chartH = h - padT - padB;

  const points = useMemo(
    () =>
      hours.map((v, i) => {
        const x = padL + (i / 23) * chartW;
        const y = padT + chartH - (v / maxHourly) * chartH;
        return { x, y, v, i };
      }),
    [hours, maxHourly, chartW, chartH, padL, padT]
  );

  const lineD = useMemo(() => {
    if (!points.length) return "";
    return points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
  }, [points]);

  const areaD = useMemo(() => {
    if (!points.length) return "";
    const baseY = padT + chartH;
    const first = points[0]!;
    const last = points[points.length - 1]!;
    return `${lineD} L ${last.x.toFixed(1)} ${baseY} L ${first.x.toFixed(1)} ${baseY} Z`;
  }, [lineD, points, padT, chartH]);

  const forecastPoints = useMemo(() => {
    const smooth = hours.map((v, i) => {
      const prev = hours[i - 1] ?? v;
      const next = hours[i + 1] ?? v;
      return (prev + v * 2 + next) / 4;
    });
    const maxF = Math.max(...smooth, 1);
    return smooth.map((v, i) => {
      const x = padL + (i / 23) * chartW;
      const y = padT + chartH - (v / maxF) * chartH * 0.92;
      return { x, y, i };
    });
  }, [hours, chartW, chartH, padL, padT]);

  const forecastD = useMemo(() => {
    if (!forecastPoints.length) return "";
    return forecastPoints.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
  }, [forecastPoints]);

  const onSvgMove = useCallback(
    (e: React.MouseEvent<SVGSVGElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const rx = ((e.clientX - rect.left) / rect.width) * w;
      const clamped = Math.max(padL, Math.min(padL + chartW, rx));
      const idx = Math.round(((clamped - padL) / chartW) * 23);
      setHoverIdx(Math.max(0, Math.min(23, idx)));
    },
    [w, padL, chartW]
  );

  const onSvgLeave = useCallback(() => setHoverIdx(null), []);

  const activeIdx = hoverIdx;
  const hoverPoint = activeIdx != null ? points[activeIdx] : null;

  const xLabels = [0, 3, 6, 9, 12, 15, 18, 21];
  const panelSx = {
    flex: 1,
    minWidth: 0,
    borderRadius: 4,
    bgcolor: flowPage.panel,
    border: `1px solid ${flowPage.border}`,
    p: { xs: 2, md: 3 },
    boxShadow: flowPage.shadow,
  };

  return (
    <Stack direction={{ xs: "column", lg: "row" }} spacing={2.5} alignItems="stretch">
      <Box sx={panelSx}>
        <Stack direction="row" justifyContent="space-between" alignItems="flex-start" sx={{ mb: 2 }} flexWrap="wrap" gap={2}>
          <Box>
            <Typography sx={{ color: flowPage.text, fontWeight: 900, letterSpacing: "0.06em", fontSize: { xs: "1.1rem", sm: "1.35rem" } }}>
              ACTIVITY CHART
            </Typography>
            <Typography
              sx={{
                color: flowPage.textMuted,
                fontWeight: 700,
                letterSpacing: "0.12em",
                fontSize: "0.7rem",
                mt: 0.75,
                fontStyle: "italic",
              }}
            >
              TODAY&apos;S ACTIVITY ACROSS THE DAY
            </Typography>
          </Box>
          <Stack direction="row" alignItems="center" spacing={1.5}>
            <IconButton
              size="small"
              sx={{ color: flowPage.textMuted, border: `1px solid ${flowPage.border}`, bgcolor: flowPage.panelMuted }}
            >
              <PlayArrow fontSize="small" />
            </IconButton>
            <Stack direction="row" spacing={2} alignItems="center">
              <Stack direction="row" spacing={0.75} alignItems="center">
                <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: flowPage.accent }} />
                <Typography variant="caption" sx={{ color: flowPage.textMuted, fontWeight: 700, letterSpacing: "0.06em" }}>
                  REAL OUTPUT
                </Typography>
              </Stack>
              <Stack direction="row" spacing={0.75} alignItems="center">
                <Box sx={{ width: 10, height: 10, borderRadius: "50%", border: `2px dashed ${flowPage.textSoft}` }} />
                <Typography variant="caption" sx={{ color: flowPage.textMuted, fontWeight: 700, letterSpacing: "0.06em" }}>
                  FORECAST
                </Typography>
              </Stack>
            </Stack>
          </Stack>
        </Stack>

        <Box sx={{ position: "relative", width: "100%", overflow: "hidden" }}>
          <svg
            width="100%"
            viewBox={`0 0 ${w} ${h}`}
            preserveAspectRatio="xMidYMid meet"
            onMouseMove={onSvgMove}
            onMouseLeave={onSvgLeave}
            style={{ display: "block" }}
          >
            <defs>
              <linearGradient id="emsAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={flowPage.accent} stopOpacity="0.45" />
                <stop offset="100%" stopColor={flowPage.accent} stopOpacity="0" />
              </linearGradient>
            </defs>
            {xLabels.map((hr) => {
              const x = padL + (hr / 23) * chartW;
              return (
                <g key={hr}>
                  <line x1={x} y1={padT} x2={x} y2={padT + chartH} stroke={flowPage.border} strokeWidth={1} />
                  <text x={x} y={h - 12} textAnchor="middle" fill={flowPage.textMuted} fontSize={11} fontWeight={600}>
                    {hr}:00
                  </text>
                </g>
              );
            })}
            <path d={areaD} fill="url(#emsAreaGrad)" />
            <path d={lineD} fill="none" stroke={flowPage.accent} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
            <path
              d={forecastD}
              fill="none"
              stroke={flowPage.textSoft}
              strokeWidth={1.5}
              strokeDasharray="6 4"
              strokeLinejoin="round"
            />
            {activeIdx != null && hoverPoint ? (
              <>
                <line
                  x1={hoverPoint.x}
                  y1={padT}
                  x2={hoverPoint.x}
                  y2={padT + chartH}
                  stroke={flowPage.textSoft}
                  strokeWidth={1}
                  strokeDasharray="4 4"
                />
                <circle cx={hoverPoint.x} cy={hoverPoint.y} r={7} fill={flowPage.panel} stroke={flowPage.accent} strokeWidth={2} />
              </>
            ) : null}
          </svg>

          {activeIdx != null && hoverPoint ? (
            <Box
              sx={{
                position: "absolute",
                left: `clamp(8px, ${(hoverPoint.x / w) * 100}% - 80px, calc(100% - 180px))`,
                top: 16,
                width: 200,
                borderRadius: 2,
                bgcolor: flowPage.panel,
                border: `1px solid ${flowPage.border}`,
                p: 1.5,
                pointerEvents: "none",
                boxShadow: flowPage.shadow,
              }}
            >
              <Typography variant="caption" sx={{ color: flowPage.accent, fontWeight: 800, letterSpacing: "0.08em" }}>
                SELECTED DAY AT {String(activeIdx).padStart(2, "0")}:00
              </Typography>
              <Box sx={{ borderTop: `1px solid ${flowPage.border}`, my: 1 }} />
              <Typography variant="caption" sx={{ color: flowPage.textMuted, fontWeight: 700, letterSpacing: "0.06em" }}>
                CONFIRMED ACTIVITY
              </Typography>
              <Typography sx={{ color: flowPage.text, fontWeight: 800, fontSize: "1.35rem", mt: 0.25 }}>
                {formatHours(hours[activeIdx] ?? 0)}
              </Typography>
            </Box>
          ) : null}
        </Box>

        <Typography variant="caption" sx={{ color: flowPage.textMuted, mt: 1.5, display: "block" }}>
          Company-wide focus time from agent syncs for{" "}
          <Box component="span" sx={{ color: flowPage.text, fontWeight: 700 }}>
            {stats.activityDateYmd ?? "selected day"}
          </Box>{" "}
          (server-local calendar). Total: {formatHours(totalTodaySec).toLowerCase()}.
        </Typography>
      </Box>

      <Box
        sx={{
          width: { xs: "100%", lg: 340 },
          flexShrink: 0,
          borderRadius: 4,
          bgcolor: flowPage.panel,
          border: `1px solid ${flowPage.border}`,
          p: { xs: 2, md: 3 },
          display: "flex",
          flexDirection: "column",
          boxShadow: flowPage.shadow,
        }}
      >
        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 2.5 }}>
          <Box
            sx={{
              width: 40,
              height: 40,
              borderRadius: 2,
              bgcolor: flowPage.accentSoft,
              border: `1px solid ${flowPage.accentBorder}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Code sx={{ color: flowPage.accent, fontSize: 22 }} />
          </Box>
          <Typography sx={{ color: flowPage.text, fontWeight: 900, letterSpacing: "0.06em", fontSize: "1rem" }}>
            MOST USED APPS
          </Typography>
        </Stack>

        <Stack spacing={2.25} sx={{ flex: 1 }}>
          {topApps.length === 0 ? (
            <Typography sx={{ color: flowPage.textMuted, fontSize: "0.875rem" }}>
              No app focus data yet today. Agents sync usage periodically.
            </Typography>
          ) : (
            topApps.map((app) => {
              const pct = Math.min(100, (app.seconds / maxAppSec) * 100);
              return (
                <Box key={app.key}>
                  <Stack direction="row" justifyContent="space-between" alignItems="baseline" sx={{ mb: 0.75 }}>
                    <Typography sx={{ color: flowPage.text, fontWeight: 700, fontSize: "0.95rem" }}>
                      {shortenAppKey(app.key)}
                    </Typography>
                  </Stack>
                  <Typography variant="caption" sx={{ color: flowPage.textMuted, fontWeight: 600, display: "block", mb: 0.75 }}>
                    {formatHours(app.seconds).replace(" HOURS", " HOURS TODAY")}
                  </Typography>
                  <LinearProgress
                    variant="determinate"
                    value={pct}
                    sx={{
                      height: 8,
                      borderRadius: 99,
                      bgcolor: flowPage.panelMuted,
                      "& .MuiLinearProgress-bar": { borderRadius: 99, background: flowGradient },
                    }}
                  />
                </Box>
              );
            })
          )}
        </Stack>

        {showSuperviseLink ? (
          <Button
            component={RouterLink}
            to="/app/ems/supervise"
            fullWidth
            sx={{
              mt: 3,
              py: 1.25,
              borderRadius: 3,
              color: flowPage.textMuted,
              fontWeight: 800,
              letterSpacing: "0.06em",
              bgcolor: flowPage.panelMuted,
              border: `1px solid ${flowPage.border}`,
              "&:hover": { bgcolor: flowPage.accentSoft, borderColor: flowPage.accentBorder },
            }}
          >
            VIEW ALL APPS
          </Button>
        ) : null}
      </Box>
    </Stack>
  );
}
