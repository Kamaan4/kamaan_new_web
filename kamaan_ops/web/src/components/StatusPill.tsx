import React from "react";
import { Box } from "@mui/material";

/**
 * Shared status vocabulary across Billing screens (Invoices, Quotes, Client status).
 * Kept to a small palette on purpose — more tones than this reads as noise, not signal.
 */
export type StatusPillTone = "neutral" | "blue" | "green" | "red" | "amber";

const TONE_STYLES: Record<StatusPillTone, { bg: string; color: string }> = {
  neutral: { bg: "#eceff2", color: "#475569" },
  blue: { bg: "#dbeafe", color: "#1d4ed8" },
  green: { bg: "#dcfce7", color: "#15803d" },
  red: { bg: "#fee2e2", color: "#b91c1c" },
  amber: { bg: "#ffedd5", color: "#c2410c" },
};

export function StatusPill({ label, tone }: { label: string; tone: StatusPillTone }) {
  const s = TONE_STYLES[tone];
  return (
    <Box
      component="span"
      sx={{
        display: "inline-flex",
        alignItems: "center",
        px: 1.1,
        py: 0.3,
        borderRadius: 999,
        bgcolor: s.bg,
        color: s.color,
        fontSize: "0.72rem",
        fontWeight: 700,
        lineHeight: 1.5,
        whiteSpace: "nowrap",
      }}
    >
      {label}
    </Box>
  );
}
