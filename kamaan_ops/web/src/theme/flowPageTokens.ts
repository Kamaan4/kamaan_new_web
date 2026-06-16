import type { ColorMode } from "./colorMode";
import { flowColors } from "./flowUpTheme";

export type FlowPageTokens = {
  bg: string;
  panel: string;
  panelMuted: string;
  border: string;
  borderStrong: string;
  text: string;
  textMuted: string;
  textSoft: string;
  accent: string;
  accentSoft: string;
  accentBorder: string;
  shadow: string;
};

const light: FlowPageTokens = {
  bg: flowColors.pageBg,
  panel: "#ffffff",
  panelMuted: "#f8fafc",
  border: flowColors.border,
  borderStrong: flowColors.borderStrong,
  text: flowColors.navy,
  textMuted: flowColors.textMuted,
  textSoft: flowColors.textSoft,
  accent: flowColors.primary,
  accentSoft: "rgba(37, 99, 235, 0.1)",
  accentBorder: "rgba(37, 99, 235, 0.25)",
  shadow: "0 1px 3px rgba(15, 23, 42, 0.06), 0 8px 24px rgba(15, 23, 42, 0.04)",
};

const dark: FlowPageTokens = {
  bg: "#0b0f14",
  panel: "#151b26",
  panelMuted: "#1a2230",
  border: "rgba(148, 163, 184, 0.14)",
  borderStrong: "rgba(148, 163, 184, 0.22)",
  text: "#f1f5f9",
  textMuted: "#94a3b8",
  textSoft: "#64748b",
  accent: flowColors.primaryLight,
  accentSoft: "rgba(59, 130, 246, 0.18)",
  accentBorder: "rgba(59, 130, 246, 0.35)",
  shadow: "0 4px 24px rgba(0, 0, 0, 0.35)",
};

export function getFlowPage(mode: ColorMode): FlowPageTokens {
  return mode === "dark" ? dark : light;
}

/** @deprecated Use getFlowPage(mode) or useFlowPage() — light tokens only */
export const flowPage = light;
