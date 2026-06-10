import React from "react";
import { Box, IconButton, Paper, Stack, Typography } from "@mui/material";
import { ChevronLeft, ChevronRight, EventAvailable } from "@mui/icons-material";

export type AttendanceDayStatus = "present" | "absent" | "holiday" | "not_joined" | "future";

export type AttendanceDay = {
  day: number;
  status: AttendanceDayStatus;
};

type Props = {
  monthLabel: string;
  days: AttendanceDay[];
  onPrevMonth: () => void;
  onNextMonth: () => void;
};

const COLORS: Record<AttendanceDayStatus, { fill: string; dot: string; label: string }> = {
  present: {
    fill: "linear-gradient(180deg, rgba(52, 211, 153, 0.95) 0%, rgba(16, 185, 129, 0.95) 100%)",
    dot: "#34d399",
    label: "Present",
  },
  absent: {
    fill: "linear-gradient(180deg, rgba(251, 113, 133, 0.95) 0%, rgba(244, 63, 94, 0.95) 100%)",
    dot: "#fb7185",
    label: "Absent",
  },
  holiday: {
    fill: "linear-gradient(180deg, rgba(251, 191, 129, 0.32) 0%, rgba(217, 119, 6, 0.22) 100%)",
    dot: "rgba(251, 167, 92, 0.75)",
    label: "Holiday",
  },
  not_joined: {
    fill: "rgba(71, 85, 105, 0.45)",
    dot: "#64748b",
    label: "Not joined",
  },
  future: {
    fill: "rgba(30, 41, 59, 0.55)",
    dot: "#334155",
    label: "Future",
  },
};

export default function AttendanceLedger({ monthLabel, days, onPrevMonth, onNextMonth }: Props) {
  return (
    <Paper
      elevation={0}
      sx={{
        bgcolor: "#070b14",
        borderRadius: 4,
        border: "1px solid rgba(148,163,184,0.15)",
        p: { xs: 2, md: 3 },
      }}
    >
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
        <Stack direction="row" spacing={1} alignItems="center">
          <EventAvailable sx={{ color: "#637bff", fontSize: 18 }} />
          <Box>
            <Typography sx={{ color: "#f8fafc", fontWeight: 800, letterSpacing: "0.02em", fontSize: { xs: 16, md: 20 } }}>
              ATTENDANCE LEDGER
            </Typography>
            <Typography variant="caption" sx={{ color: "rgba(226,232,240,0.6)", fontWeight: 700, letterSpacing: "0.06em" }}>
              DAILY ACTIVITY LOG
            </Typography>
          </Box>
        </Stack>

        <Stack
          direction="row"
          spacing={1}
          alignItems="center"
          sx={{
            borderRadius: 999,
            px: 1,
            py: 0.5,
            bgcolor: "rgba(15,23,42,0.9)",
            border: "1px solid rgba(148,163,184,0.2)",
          }}
        >
          <IconButton size="small" onClick={onPrevMonth} sx={{ color: "rgba(226,232,240,0.7)" }}>
            <ChevronLeft fontSize="small" />
          </IconButton>
          <Typography sx={{ color: "#f8fafc", fontWeight: 700, letterSpacing: "0.08em", minWidth: 110, textAlign: "center" }}>
            {monthLabel}
          </Typography>
          <IconButton size="small" onClick={onNextMonth} sx={{ color: "rgba(226,232,240,0.7)" }}>
            <ChevronRight fontSize="small" />
          </IconButton>
        </Stack>
      </Stack>

      <Stack direction="row" spacing={0.9} sx={{ overflowX: "auto", pb: 2 }}>
        {days.map((d) => (
          <Box
            key={d.day}
            title={`Day ${d.day}: ${COLORS[d.status].label}`}
            sx={{
              width: 22,
              height: 56,
              borderRadius: 999,
              flexShrink: 0,
              bgcolor: "text.primary",
              border: "1px solid rgba(148,163,184,0.12)",
              background: COLORS[d.status].fill,
            }}
          />
        ))}
      </Stack>

      <Box sx={{ borderTop: "1px solid rgba(148,163,184,0.14)", pt: 2 }}>
        <Stack direction="row" spacing={3} flexWrap="wrap">
          {(Object.keys(COLORS) as AttendanceDayStatus[]).map((k) => (
            <Stack key={k} direction="row" spacing={0.8} alignItems="center">
              <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: COLORS[k].dot }} />
              <Typography variant="caption" sx={{ color: "rgba(226,232,240,0.75)", textTransform: "uppercase", fontWeight: 700 }}>
                {COLORS[k].label}
              </Typography>
            </Stack>
          ))}
        </Stack>
      </Box>
    </Paper>
  );
}
