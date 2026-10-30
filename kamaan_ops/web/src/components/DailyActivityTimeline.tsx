import React from "react";
import { Box, Paper, Stack, Tooltip, Typography } from "@mui/material";
import { Language, Chat, WorkOutline, Apps, Monitor } from "@mui/icons-material";
import type { HourColumn, TimelineCategory } from "../utils/agentActivityTimeline";
import { formatDurationSeconds } from "../utils/appKeyDisplay";
import { useFlowPage } from "../hooks/useFlowTheme";

const CATEGORY_STYLES: Record<
  TimelineCategory,
  { bg: string; border: string; iconColor: string; text: string; icon: React.ReactNode }
> = {
  browser: {
    bg: "rgba(37, 99, 235, 0.12)",
    border: "rgba(37, 99, 235, 0.35)",
    iconColor: "#2563eb",
    text: "#8bd0ff",
    icon: <Language sx={{ fontSize: 18 }} />,
  },
  communication: {
    bg: "rgba(100, 116, 139, 0.12)",
    border: "rgba(100, 116, 139, 0.35)",
    iconColor: "#475569",
    text: "#e6e2d9",
    icon: <Chat sx={{ fontSize: 18 }} />,
  },
  productivity: {
    bg: "rgba(16, 185, 129, 0.12)",
    border: "rgba(16, 185, 129, 0.35)",
    iconColor: "#059669",
    text: "#74f9d5",
    icon: <WorkOutline sx={{ fontSize: 18 }} />,
  },
  other: {
    bg: "rgba(148, 163, 184, 0.15)",
    border: "rgba(148, 163, 184, 0.4)",
    iconColor: "#64748b",
    text: "#b3aea4",
    icon: <Apps sx={{ fontSize: 18 }} />,
  },
};

const COLUMN_WIDTH = 148;
const EMPTY_COLUMN_WIDTH = 56;

type Props = {
  columns: HourColumn[];
  selectedYmd: string;
  personLabel: string;
};

function formatSubtitleYmd(ymd: string): string {
  const p = ymd.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!p) return ymd;
  const d = new Date(Number(p[1]), Number(p[2]) - 1, Number(p[3]));
  return d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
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

function columnBodyMinHeight(segmentCount: number): number {
  if (segmentCount <= 0) return 48;
  return Math.min(420, Math.max(96, segmentCount * 52 + 28));
}

export default function DailyActivityTimeline({ columns, selectedYmd, personLabel }: Props) {
  const flowPage = useFlowPage();
  const hasActivity = columns.some((c) => c.segments.length > 0);

  const firstActive = columns.findIndex((c) => c.segments.length > 0);
  const lastActive = [...columns].reverse().findIndex((c) => c.segments.length > 0);
  const lastActiveIdx = lastActive >= 0 ? columns.length - 1 - lastActive : -1;
  const displayColumns =
    firstActive >= 0 && lastActiveIdx >= 0
      ? columns.slice(Math.max(0, firstActive - 1), Math.min(columns.length, lastActiveIdx + 2))
      : columns;

  const totalWidth = displayColumns.reduce(
    (sum, col) => sum + (col.segments.length > 0 ? COLUMN_WIDTH : EMPTY_COLUMN_WIDTH),
    0
  );

  return (
    <Paper
      elevation={0}
      sx={{
        bgcolor: flowPage.panel,
        borderRadius: 3,
        border: `1px solid ${flowPage.border}`,
        boxShadow: flowPage.shadow,
        overflow: "hidden",
      }}
    >
      <Box sx={{ px: 2.5, pt: 2.5, pb: hasActivity ? 2 : 2.5 }}>
        <Stack direction="row" spacing={1.25} alignItems="flex-start" sx={{ mb: 0.5 }}>
          <Box
            component="span"
            sx={{
              width: 40,
              height: 40,
              borderRadius: 1.5,
              bgcolor: flowPage.accentSoft,
              border: `1px solid ${flowPage.accentBorder}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: flowPage.accent,
              flexShrink: 0,
            }}
          >
            <Monitor sx={{ fontSize: 22 }} />
          </Box>
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 700, letterSpacing: "-0.02em", color: flowPage.text }}>
              Daily Activity Timeline
            </Typography>
            <Typography variant="body2" sx={{ color: flowPage.textMuted, mt: 0.25 }}>
              {personLabel} — {formatSubtitleYmd(selectedYmd)}
            </Typography>
            <Typography variant="caption" sx={{ color: flowPage.textSoft, mt: 0.75, display: "block", maxWidth: 720 }}>
              Each app appears in the hour when the sync period ended (local time). The view focuses on hours with
              recorded activity.
            </Typography>
          </Box>
        </Stack>
      </Box>

      {!hasActivity ? (
        <Box
          sx={{
            mx: 2.5,
            mb: 2.5,
            py: 4,
            px: 2,
            borderRadius: 2,
            bgcolor: flowPage.panelMuted,
            border: `1px dashed ${flowPage.borderStrong}`,
            textAlign: "center",
          }}
        >
          <Typography variant="body2" sx={{ color: flowPage.textMuted, fontWeight: 600 }}>
            No agent activity recorded for this day.
          </Typography>
          <Typography variant="caption" sx={{ color: flowPage.textSoft, mt: 0.75, display: "block" }}>
            Try another date, or confirm the desktop agent has synced stats for {personLabel}.
          </Typography>
        </Box>
      ) : (
        <Box sx={{ overflowX: "auto", pb: 2, px: 1.5 }}>
          <Stack direction="row" spacing={0} sx={{ minWidth: totalWidth }}>
            {displayColumns.map((col) => {
              const totalSec = col.segments.reduce((s, x) => s + x.seconds, 0);
              const maxSec = col.segments.length ? Math.max(...col.segments.map((s) => s.seconds), 1) : 1;
              const isEmptyHour = col.segments.length === 0;
              const bodyMinH = columnBodyMinHeight(col.segments.length);

              return (
                <Box
                  key={col.hour}
                  sx={{
                    width: isEmptyHour ? EMPTY_COLUMN_WIDTH : COLUMN_WIDTH,
                    flexShrink: 0,
                    px: 0.5,
                    borderRight: `1px solid ${flowPage.border}`,
                    "&:last-of-type": { borderRight: "none" },
                  }}
                >
                  <Stack alignItems="center" spacing={0.5} sx={{ mb: 1 }}>
                    <Box
                      sx={{
                        width: 6,
                        height: 6,
                        borderRadius: "50%",
                        bgcolor: isEmptyHour ? flowPage.borderStrong : flowPage.accent,
                      }}
                    />
                    <Typography
                      variant="caption"
                      sx={{ fontWeight: 700, color: flowPage.textMuted, fontVariantNumeric: "tabular-nums" }}
                    >
                      {String(col.hour).padStart(2, "0")}:00
                    </Typography>
                  </Stack>
                  <Stack
                    sx={{
                      minHeight: bodyMinH,
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "stretch",
                      gap: 0.5,
                    }}
                  >
                    {isEmptyHour ? (
                      <Typography variant="caption" textAlign="center" sx={{ color: flowPage.textSoft, py: 1 }}>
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
                                  bgcolor: flowPage.text,
                                  border: `1px solid ${flowPage.border}`,
                                  borderRadius: 1.5,
                                  px: 1.25,
                                  py: 1,
                                  minWidth: 156,
                                  boxShadow: flowPage.shadow,
                                },
                              },
                            }}
                            title={
                              <Stack spacing={0.65}>
                                <Typography variant="caption" sx={{ fontWeight: 800, color: "#f8fafc" }}>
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
                                <Box sx={{ color: style.iconColor, display: "flex", flexShrink: 0 }}>{style.icon}</Box>
                                <Box
                                  sx={{
                                    width: 18,
                                    height: 18,
                                    borderRadius: "50%",
                                    bgcolor: "rgba(255,255,255,0.85)",
                                    border: `1px solid ${style.border}`,
                                    color: style.text,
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
                                    color: style.text,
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
                              <Typography variant="caption" sx={{ color: style.iconColor, fontWeight: 600, pl: 3.25 }}>
                                {formatDurationSeconds(seg.seconds)}
                              </Typography>
                            </Box>
                          </Tooltip>
                        );
                      })
                    )}
                    {totalSec > 0 ? (
                      <Typography
                        variant="caption"
                        textAlign="center"
                        sx={{ color: flowPage.textSoft, mt: "auto", pt: 0.5, fontWeight: 600 }}
                      >
                        Σ {formatDurationSeconds(totalSec)}
                      </Typography>
                    ) : null}
                  </Stack>
                </Box>
              );
            })}
          </Stack>
        </Box>
      )}
    </Paper>
  );
}
