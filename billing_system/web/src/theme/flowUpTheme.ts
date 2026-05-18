import { alpha, createTheme, type Theme } from "@mui/material/styles";
import type { ColorMode } from "./colorMode";

/** Shared brand colors (mode-independent). */
export const flowColors = {
  primary: "#2563eb",
  primaryDark: "#1d4ed8",
  primaryLight: "#3b82f6",
  navy: "#0f172a",
  pageBg: "#f4f6fb",
  border: "#e8ecf3",
  borderStrong: "#dde3ee",
  textMuted: "#64748b",
  textSoft: "#94a3b8",
  success: "#10b981",
  warning: "#f59e0b",
  error: "#ef4444",
};

export const flowGradient = `linear-gradient(135deg, ${flowColors.primaryLight} 0%, ${flowColors.primary} 55%, ${flowColors.primaryDark} 100%)`;
export const flowGradientHover = `linear-gradient(135deg, #60a5fa 0%, ${flowColors.primary} 55%, #1e40af 100%)`;

export type ShellTokens = {
  sidebarBg: string;
  sidebarBorder: string;
  navActiveBg: string;
  navActiveColor: string;
  navMuted: string;
  navHoverBg: string;
  pageBg: string;
  headerBg: string;
  searchBg: string;
  taskRailBg: string;
  taskRailBorder: string;
  taskRailActive: string;
  taskRailActiveColor: string;
  taskRailMuted: string;
};

const shellLight: ShellTokens = {
  sidebarBg: "#ffffff",
  sidebarBorder: `1px solid ${flowColors.border}`,
  navActiveBg: flowColors.navy,
  navActiveColor: "#ffffff",
  navMuted: flowColors.textMuted,
  navHoverBg: "#f1f5f9",
  pageBg: flowColors.pageBg,
  headerBg: "#ffffff",
  searchBg: "#f1f5f9",
  taskRailBg: "#f8fafc",
  taskRailBorder: flowColors.border,
  taskRailActive: alpha(flowColors.primary, 0.12),
  taskRailActiveColor: flowColors.primary,
  taskRailMuted: flowColors.textMuted,
};

const shellDark: ShellTokens = {
  sidebarBg: "#111827",
  sidebarBorder: "1px solid rgba(148, 163, 184, 0.12)",
  navActiveBg: flowColors.primary,
  navActiveColor: "#ffffff",
  navMuted: "#94a3b8",
  navHoverBg: "rgba(255, 255, 255, 0.06)",
  pageBg: "#0b0f14",
  headerBg: "#151b26",
  searchBg: "#1a2230",
  taskRailBg: "#111827",
  taskRailBorder: "rgba(148, 163, 184, 0.12)",
  taskRailActive: alpha(flowColors.primaryLight, 0.2),
  taskRailActiveColor: flowColors.primaryLight,
  taskRailMuted: "#94a3b8",
};

export function getShellTokens(mode: ColorMode): ShellTokens {
  return mode === "dark" ? shellDark : shellLight;
}

/** @deprecated Use getShellTokens(mode) or useShellTokens() */
export const shellTokens = shellLight;

function paletteForMode(mode: ColorMode) {
  const isDark = mode === "dark";
  return {
    mode: mode as "light" | "dark",
    primary: {
      main: flowColors.primary,
      light: flowColors.primaryLight,
      dark: flowColors.primaryDark,
      contrastText: "#ffffff",
    },
    secondary: {
      main: "#0ea5e9",
      light: "#38bdf8",
      dark: "#0284c7",
      contrastText: "#ffffff",
    },
    background: {
      default: isDark ? shellDark.pageBg : flowColors.pageBg,
      paper: isDark ? shellDark.headerBg : "#ffffff",
    },
    text: {
      primary: isDark ? "#f1f5f9" : flowColors.navy,
      secondary: isDark ? "#94a3b8" : flowColors.textMuted,
    },
    divider: isDark ? "rgba(148, 163, 184, 0.14)" : flowColors.border,
    success: { main: flowColors.success },
    warning: { main: flowColors.warning },
    error: { main: flowColors.error },
  };
}

function componentOverrides(mode: ColorMode) {
  const isDark = mode === "dark";
  const border = isDark ? "rgba(148, 163, 184, 0.14)" : flowColors.border;
  const borderStrong = isDark ? "rgba(148, 163, 184, 0.22)" : flowColors.borderStrong;
  const paper = isDark ? "#151b26" : "#ffffff";
  const tableHeadBg = isDark ? "#1a2230" : "#f8fafc";
  const inputBg = isDark ? "#1a2230" : "#ffffff";
  const textPrimary = isDark ? "#f1f5f9" : flowColors.navy;

  return {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          backgroundColor: isDark ? shellDark.pageBg : flowColors.pageBg,
          color: textPrimary,
        },
        "#root": {
          minHeight: "100vh",
        },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 10,
          padding: "9px 20px",
          boxShadow: "none",
          fontWeight: 600,
        },
        contained: {
          background: flowGradient,
          color: "#fff",
          "&:hover": {
            background: flowGradientHover,
            boxShadow: "0 8px 20px rgba(37, 99, 235, 0.28)",
          },
        },
        containedPrimary: {
          background: flowGradient,
          "&:hover": { background: flowGradientHover },
        },
        outlined: {
          borderColor: borderStrong,
          color: textPrimary,
          "&:hover": {
            borderColor: flowColors.primary,
            backgroundColor: alpha(flowColors.primary, isDark ? 0.12 : 0.04),
          },
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: 16,
          border: `1px solid ${border}`,
          boxShadow: isDark ? "0 4px 24px rgba(0,0,0,0.25)" : "0 1px 3px rgba(15, 23, 42, 0.06), 0 8px 24px rgba(15, 23, 42, 0.04)",
          backgroundImage: "none",
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          borderRadius: 16,
          backgroundImage: "none",
          backgroundColor: paper,
        },
        outlined: {
          borderColor: border,
        },
      },
    },
    MuiTableContainer: {
      styleOverrides: {
        root: {
          borderRadius: 16,
          border: `1px solid ${border}`,
          boxShadow: isDark ? "none" : "0 1px 3px rgba(15, 23, 42, 0.05)",
        },
      },
    },
    MuiTableHead: {
      styleOverrides: {
        root: {
          "& .MuiTableCell-head": {
            fontWeight: 600,
            color: isDark ? "#94a3b8" : flowColors.textMuted,
            backgroundColor: tableHeadBg,
            borderBottom: `1px solid ${border}`,
          },
        },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        root: {
          borderBottom: `1px solid ${border}`,
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: { fontWeight: 600, borderRadius: 8 },
        colorPrimary: {
          backgroundColor: alpha(flowColors.primary, isDark ? 0.2 : 0.1),
          color: isDark ? flowColors.primaryLight : flowColors.primaryDark,
        },
      },
    },
    MuiTextField: {
      styleOverrides: {
        root: {
          "& .MuiOutlinedInput-root": {
            borderRadius: 10,
            backgroundColor: inputBg,
            "& fieldset": { borderColor: borderStrong },
            "&:hover fieldset": { borderColor: isDark ? "#64748b" : flowColors.textSoft },
            "&.Mui-focused fieldset": { borderColor: flowColors.primary },
          },
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: 16,
          border: `1px solid ${border}`,
          backgroundColor: paper,
        },
      },
    },
    MuiAlert: {
      styleOverrides: {
        root: { borderRadius: 12 },
      },
    },
    MuiListItemButton: {
      styleOverrides: {
        root: {
          borderRadius: 10,
          "&.Mui-selected": {
            backgroundColor: alpha(flowColors.primary, isDark ? 0.2 : 0.1),
            color: isDark ? flowColors.primaryLight : flowColors.primaryDark,
            "&:hover": { backgroundColor: alpha(flowColors.primary, isDark ? 0.26 : 0.14) },
          },
        },
      },
    },
    MuiToggleButton: {
      styleOverrides: {
        root: {
          color: isDark ? "#94a3b8" : flowColors.textMuted,
          borderColor: border,
          "&.Mui-selected": {
            backgroundColor: alpha(flowColors.primary, isDark ? 0.2 : 0.1),
            color: isDark ? flowColors.primaryLight : flowColors.primary,
          },
        },
      },
    },
    MuiAccordion: {
      styleOverrides: {
        root: {
          backgroundColor: paper,
          border: `1px solid ${border}`,
          "&:before": { display: "none" },
        },
      },
    },
  };
}

export function createFlowTheme(mode: ColorMode): Theme {
  return createTheme({
    palette: paletteForMode(mode),
    typography: {
      fontFamily: '"Inter", "Segoe UI", "Roboto", "Helvetica", "Arial", sans-serif',
      h4: { fontWeight: 700, letterSpacing: "-0.03em" },
      h5: { fontWeight: 700, letterSpacing: "-0.02em" },
      h6: { fontWeight: 600, letterSpacing: "-0.01em" },
      subtitle1: { fontWeight: 600 },
      button: { textTransform: "none", fontWeight: 600 },
    },
    shape: { borderRadius: 12 },
    components: componentOverrides(mode),
  });
}

/** Default light theme (back-compat). */
export const flowUpTheme = createFlowTheme("light");
