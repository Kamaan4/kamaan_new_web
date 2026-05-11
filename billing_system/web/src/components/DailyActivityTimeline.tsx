import React from "react";
import { Box, Paper, Stack, Tooltip, Typography } from "@mui/material";
import { Language, Chat, WorkOutline, Apps, Monitor } from "@mui/icons-material";
import type { HourColumn, TimelineCategory } from "../utils/agentActivityTimeline";
import { formatDurationSeconds } from "../utils/appKeyDisplay";

const CATEGORY_STYLES: Record<
  TimelineCategory,
  { bg: string; border: string; icon: React.ReactNode }
> = {
  browser: {
    bg: "rgba(37, 99, 235, 0.35)",
    border: "rgba(96, 165, 250, 0.5)",
    icon: <Language sx={{ fontSize: 18 }} />,
  },
  communication: {
    bg: "rgba(30, 41, 59, 0.85)",
    border: "rgba(148, 163, 184, 0.35)",
    icon: <Chat sx={{ fontSize: 18 }} />,
  },
  productivity: {
    bg: "rgba(5, 150, 105, 0.35)",
    border: "rgba(52, 211, 153, 0.45)",
    icon: <WorkOutline sx={{ fontSize: 18 }} />,
  },
  other: {
    bg: "rgba(71, 85, 105, 0.45)",
    border: "rgba(148, 163, 184, 0.3)",
    icon: <Apps sx={{ fontSize: 18 }} />,
  },
};

const COLUMN_WIDTH = 148;
const EMPTY_COLUMN_WIDTH = 64;
const COLUMN_BODY_MIN_HEIGHT = 520;

type Props = {
  columns: HourColumn[];
  /** YYYY-MM-DD for subtitle */
  selectedYmd: string;
  /** Display name for subtitle (e.g. employee name) */
  personLabel: string;
};

function formatSubtitleYmd(ymd: string): string {
  const p = ymd.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!p) return ymd;
  const d = new Date(Number(p[1]), Number(p[2]) - 1, Number(p[3]));
  return d.toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" });
}

function appInitial(label: string): string {
  const t = label.trim();
  if (!t) return "?";
  const m = t.match(/[a-z0-9]/i);
  return (m ? m[0] : t[0]).toUpperCase();
}

function fmtCount(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return "0";
  return String(Math.round(n));
}

export default function DailyActivityTimeline({ columns, selectedYmd, personLabel }: Props) {
  const firstActive = columns.findIndex((c) => c.segments.length > 0);
  const lastActive = [...columns].reverse().findIndex((c) => c.segments.length > 0);
  const lastActiveIdx = lastActive >= 0 ? columns.length - 1 - lastActive : -1;
  const displayColumns =
    firstActive >= 0 && lastActiveIdx >= 0
      ? columns.slice(Math.max(0, firstActive - 1), Math.min(columns.length, lastActiveIdx + 2))
      : columns;
  const totalWidth = displayColumns.reduce((sum, col) => sum + (col.segments.length > 0 ? COLUMN_WIDTH : EMPTY_COLUMN_WIDTH), 0);
  return (
    <Paper
      elevation={0}
      sx={{
        bgcolor: "#0f1115",
        color: "#e5e7eb",
        borderRadius: 2,
        border: "1px solid rgba(255,255,255,0.08)",
        overflow: "hidden",
      }}
    >
      <Box sx={{ px: 2.5, pt: 2.5, pb: 2 }}>
        <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 0.5 }}>
          <Box
            component="span"
            sx={{
              width: 36,
              height: 36,
              borderRadius: 1,
              bgcolor: "rgba(99, 102, 241, 0.25)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#a5b4fc",
            }}
          >
            <Monitor sx={{ fontSize: 22 }} />
          </Box>
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 700, letterSpacing: "-0.02em", color: "#f9fafb" }}>
              Daily Activity Timeline
            </Typography>
            <Typography variant="body2" sx={{ color: "rgba(229, 231, 235, 0.65)", mt: 0.25 }}>
              {personLabel} — {formatSubtitleYmd(selectedYmd)}
            </Typography>
            <Typography variant="caption" sx={{ color: "rgba(229, 231, 235, 0.45)", mt: 0.75, display: "block", maxWidth: 720 }}>
              Each app appears in the hour when the sync period ended (local time), so short sessions are not duplicated
              across two columns. Timeline auto-focuses around active hours to use space better.
            </Typography>
          </Box>
        </Stack>
      </Box>

      <Box sx={{ overflowX: "auto", pb: 2, px: 1.5 }}>
        <Stack direction="row" spacing={0} sx={{ minWidth: totalWidth }}>
          {displayColumns.map((col) => {
            const totalSec = col.segments.reduce((s, x) => s + x.seconds, 0);
            const maxSec = col.segments.length ? Math.max(...col.segments.map((s) => s.seconds), 1) : 1;
            const isEmptyHour = col.segments.length === 0;
            return (
              <Box
                key={col.hour}
                sx={{
                  width: isEmptyHour ? EMPTY_COLUMN_WIDTH : COLUMN_WIDTH,
                  flexShrink: 0,
                  px: 0.5,
                  borderRight: "1px solid rgba(255,255,255,0.06)",
                  "&:last-of-type": { borderRight: "none" },
                }}
              >
                <Stack alignItems="center" spacing={0.5} sx={{ mb: 1 }}>
                  <Box sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: "#60a5fa" }} />
                  <Typography variant="caption" sx={{ fontWeight: 700, color: "#94a3b8", fontVariantNumeric: "tabular-nums" }}>
                    {String(col.hour).padStart(2, "0")}:00
                  </Typography>
                </Stack>
                <Stack
                  sx={{
                    minHeight: isEmptyHour ? Math.round(COLUMN_BODY_MIN_HEIGHT * 0.72) : COLUMN_BODY_MIN_HEIGHT,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "stretch",
                    gap: 0.5,
                  }}
                >
                  {isEmptyHour ? (
                    <Typography variant="caption" textAlign="center" sx={{ color: "rgba(148,163,184,0.5)", py: 2 }}>
                      —
                    </Typography>
                  ) : (
                    col.segments.map((seg) => {
                      const style = CATEGORY_STYLES[seg.category];
                      const flexGrow = Math.max(0.15, seg.seconds / maxSec);
                      return (
                        <Tooltip
                          key={seg.appKey}
                          arrow
                          placement="top"
                          slotProps={{
                            tooltip: {
                              sx: {
                                bgcolor: "rgba(15, 23, 42, 0.96)",
                                border: "1px solid rgba(148,163,184,0.35)",
                                borderRadius: 1.5,
                                px: 1.25,
                                py: 1,
                                minWidth: 156,
                                boxShadow: "0 12px 30px rgba(2,6,23,0.45)",
                              },
                            },
                            arrow: {
                              sx: {
                                color: "rgba(15, 23, 42, 0.96)",
                              },
                            },
                          }}
                          title={
                            <Stack spacing={0.65}>
                              <Typography variant="caption" sx={{ fontWeight: 800, color: "#f8fafc", letterSpacing: "0.02em" }}>
                                {seg.label}
                              </Typography>
                              <Stack direction="row" justifyContent="space-between" spacing={1.5}>
                                <Typography variant="caption" sx={{ color: "rgba(148,163,184,0.95)", fontWeight: 700 }}>
                                  Time
                                </Typography>
                                <Typography variant="caption" sx={{ color: "#e2e8f0", fontWeight: 700 }}>
                                  {formatDurationSeconds(seg.seconds)}
                                </Typography>
                              </Stack>
                              <Stack direction="row" justifyContent="space-between" spacing={1.5}>
                                <Typography variant="caption" sx={{ color: "rgba(148,163,184,0.95)", fontWeight: 700 }}>
                                  Clicks
                                </Typography>
                                <Typography variant="caption" sx={{ color: "#e2e8f0", fontWeight: 700 }}>
                                  {fmtCount(seg.clicks)}
                                </Typography>
                              </Stack>
                              <Stack direction="row" justifyContent="space-between" spacing={1.5}>
                                <Typography variant="caption" sx={{ color: "rgba(148,163,184,0.95)", fontWeight: 700 }}>
                                  Keystrokes
                                </Typography>
                                <Typography variant="caption" sx={{ color: "#e2e8f0", fontWeight: 700 }}>
                                  {fmtCount(seg.keystrokes)}
                                </Typography>
                              </Stack>
                            </Stack>
                          }
                        >
                          <Box
                            sx={{
                              flexGrow,
                              flexBasis: 0,
                              minHeight: 42,
                              borderRadius: 1.5,
                              bgcolor: style.bg,
                              border: `1px solid ${style.border}`,
                              px: 1,
                              py: 0.75,
                              display: "flex",
                              flexDirection: "column",
                              justifyContent: "center",
                              gap: 0.25,
                              cursor: "help",
                            }}
                          >
                            <Stack direction="row" spacing={0.75} alignItems="center" sx={{ minWidth: 0 }}>
                              <Box sx={{ color: "#e2e8f0", display: "flex", flexShrink: 0 }}>{style.icon}</Box>
                              <Box
                                sx={{
                                  width: 18,
                                  height: 18,
                                  borderRadius: "50%",
                                  bgcolor: "rgba(255,255,255,0.12)",
                                  border: "1px solid rgba(255,255,255,0.2)",
                                  color: "#f8fafc",
                                  fontSize: "0.65rem",
                                  fontWeight: 800,
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  flexShrink: 0,
                                  textTransform: "uppercase",
                                }}
                                title={seg.sourceKey}
                              >
                                {appInitial(seg.label)}
                              </Box>
                              <Typography
                                variant="caption"
                                sx={{
                                  fontWeight: 600,
                                  color: "#f1f5f9",
                                  lineHeight: 1.25,
                                  overflow: "hidden",
                                  textOverflow: "ellipsis",
                                  whiteSpace: "nowrap",
                                }}
                                title={seg.sourceKey}
                              >
                                {seg.label}
                              </Typography>
                            </Stack>
                            <Typography variant="caption" sx={{ color: "rgba(226,232,240,0.85)", fontWeight: 600, pl: 3.25 }}>
                              {formatDurationSeconds(seg.seconds)}
                            </Typography>
                          </Box>
                        </Tooltip>
                      );
                    })
                  )}
                  {totalSec > 0 ? (
                    <Typography variant="caption" textAlign="center" sx={{ color: "rgba(148,163,184,0.55)", mt: "auto", pt: 0.5 }}>
                      Σ {formatDurationSeconds(totalSec)}
                    </Typography>
                  ) : null}
                </Stack>
              </Box>
            );
          })}
        </Stack>
      </Box>
    </Paper>
  );
}
