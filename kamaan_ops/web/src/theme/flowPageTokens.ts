import type { ColorMode } from "./colorMode";
import { ember, flowColors } from "./flowUpTheme";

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

// Ember dark look — see `ember` in flowUpTheme.ts.
const dark: FlowPageTokens = {
  bg: ember.page,
  panel: ember.glass,
  panelMuted: "rgba(255, 255, 255, 0.03)",
  border: ember.border,
  borderStrong: ember.borderStrong,
  text: ember.text,
  textMuted: ember.textSecondary,
  textSoft: ember.textMuted,
  accent: flowColors.primaryLight,
  accentSoft: "rgba(255, 77, 28, 0.14)",
  accentBorder: "rgba(255, 77, 28, 0.30)",
  shadow: ember.cardShadow,
};

export function getFlowPage(mode: ColorMode): FlowPageTokens {
  return mode === "dark" ? dark : light;
}

/** @deprecated Use getFlowPage(mode) or useFlowPage() — light tokens only */
export const flowPage = light;
