import { alpha, createTheme, type Theme } from "@mui/material/styles";
import type { ColorMode } from "./colorMode";

/**
 * Kamaan brand theme.
 * Foundation: Ink Black + warm Ivory, Brand Navy for structure, Signal Orange as the accent.
 * Light mode = cool & corporate (navy on mist). Dark mode = warm ink with ivory text.
 * Keys here are kept stable for back-compat with existing consumers.
 */
export const flowColors = {
  primary: "#ff4d1c", // Signal Orange — the brand accent / action colour
  primaryDark: "#e84030",
  primaryLight: "#ff6a42",
  navy: "#10213e", // Midnight — primary text / structure on light
  pageBg: "#f7f8fc", // Page Mist
  border: "#e6eaf2",
  borderStrong: "#d6dcea",
  textMuted: "#5d6b85", // Slate (slightly darkened for AA contrast)
  textSoft: "#8a94a8",
  success: "#1aa179",
  warning: "#e0871a",
  error: "#e4452f",
};

/** Solid-orange button fills (brand: orange for buttons/CTAs). */
export const flowGradient = `linear-gradient(135deg, ${flowColors.primaryLight} 0%, ${flowColors.primary} 55%, ${flowColors.primaryDark} 100%)`;
export const flowGradientHover = `linear-gradient(135deg, #ff7a52 0%, ${flowColors.primaryDark} 60%, #c9341f 100%)`;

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
  navActiveBg: flowColors.navy, // solid navy pill = clear, on-brand selection
  navActiveColor: "#ffffff",
  navMuted: flowColors.textMuted,
  navHoverBg: "#eef1f7",
  pageBg: flowColors.pageBg,
  headerBg: "#ffffff",
  searchBg: "#eef1f7",
  taskRailBg: "#f8fafc",
  taskRailBorder: flowColors.border,
  taskRailActive: alpha(flowColors.primary, 0.12),
  taskRailActiveColor: flowColors.primaryDark,
  taskRailMuted: flowColors.textMuted,
};

/**
 * Dark surface ladder — each layer is a clearly distinct step (page → raised → card →
 * control) so panels separate cleanly instead of blurring together. Warm near-black with
 * ivory-tinted borders/text for a premium, on-brand feel.
 */
const darkInk = {
  page: "#0d0c0b", // base canvas
  raised1: "#161412", // sidebar / header / rails
  raised2: "#1d1a16", // cards / paper / dialogs
  raised3: "#272320", // inputs / table heads / hover surfaces
  borderSoft: "rgba(255, 248, 232, 0.10)",
  borderStrong: "rgba(255, 248, 232, 0.18)",
  hover: "rgba(255, 248, 232, 0.06)",
  textPrimary: "#f3efe6", // warm ivory
  textSecondary: "#b6ad9d",
  textMuted: "#8c8478",
};

const shellDark: ShellTokens = {
  sidebarBg: darkInk.raised1,
  sidebarBorder: `1px solid ${darkInk.borderSoft}`,
  navActiveBg: flowColors.primary, // solid Signal Orange pill — the one "pop"
  navActiveColor: "#1a0d07",
  navMuted: darkInk.textSecondary,
  navHoverBg: darkInk.hover,
  pageBg: darkInk.page,
  headerBg: darkInk.raised1,
  searchBg: darkInk.raised3,
  taskRailBg: darkInk.raised1,
  taskRailBorder: darkInk.borderSoft,
  taskRailActive: alpha(flowColors.primary, 0.18),
  taskRailActiveColor: flowColors.primaryLight,
  taskRailMuted: darkInk.textSecondary,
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
      contrastText: isDark ? "#1a0d07" : "#ffffff",
    },
    secondary: {
      main: isDark ? "#8bd0ff" : "#0a2a6d", // Sky in dark, Brand Navy in light
      light: "#a9dcff",
      dark: "#0a2a6d",
      contrastText: isDark ? "#08233a" : "#ffffff",
    },
    background: {
      default: isDark ? darkInk.page : flowColors.pageBg,
      paper: isDark ? darkInk.raised2 : "#ffffff",
    },
    text: {
      primary: isDark ? darkInk.textPrimary : flowColors.navy,
      secondary: isDark ? darkInk.textSecondary : flowColors.textMuted,
    },
    divider: isDark ? darkInk.borderSoft : flowColors.border,
    success: { main: flowColors.success },
    warning: { main: flowColors.warning },
    error: { main: flowColors.error },
  };
}

function componentOverrides(mode: ColorMode) {
  const isDark = mode === "dark";
  const border = isDark ? darkInk.borderSoft : flowColors.border;
  const borderStrong = isDark ? darkInk.borderStrong : flowColors.borderStrong;
  const paper = isDark ? darkInk.raised2 : "#ffffff";
  const tableHeadBg = isDark ? darkInk.raised3 : "#f4f6fb";
  const inputBg = isDark ? darkInk.raised3 : "#ffffff";
  const textPrimary = isDark ? darkInk.textPrimary : flowColors.navy;

  return {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          backgroundColor: isDark ? darkInk.page : flowColors.pageBg,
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
          color: "#ffffff",
          "&:hover": {
            background: flowGradientHover,
            boxShadow: "0 8px 22px rgba(255, 77, 28, 0.30)",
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
            backgroundColor: alpha(flowColors.primary, isDark ? 0.14 : 0.06),
          },
        },
        text: {
          color: isDark ? flowColors.primaryLight : flowColors.primaryDark,
          "&:hover": { backgroundColor: alpha(flowColors.primary, isDark ? 0.12 : 0.06) },
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: 16,
          border: `1px solid ${border}`,
          boxShadow: isDark
            ? "0 1px 0 rgba(255,248,232,0.04) inset, 0 10px 30px rgba(0,0,0,0.45)"
            : "0 1px 3px rgba(15, 23, 42, 0.06), 0 8px 24px rgba(15, 23, 42, 0.04)",
          backgroundImage: "none",
          backgroundColor: paper,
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
            fontWeight: 700,
            letterSpacing: "0.02em",
            color: isDark ? darkInk.textSecondary : flowColors.textMuted,
            backgroundColor: tableHeadBg,
            borderBottom: `1px solid ${borderStrong}`,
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
          backgroundColor: alpha(flowColors.primary, isDark ? 0.22 : 0.12),
          color: isDark ? flowColors.primaryLight : flowColors.primaryDark,
        },
        outlined: {
          borderColor: borderStrong,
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
            "&:hover fieldset": { borderColor: isDark ? "#6f675b" : flowColors.textSoft },
            "&.Mui-focused fieldset": { borderColor: flowColors.primary, borderWidth: 2 },
          },
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: 16,
          border: `1px solid ${borderStrong}`,
          backgroundColor: paper,
          backgroundImage: "none",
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
          color: isDark ? darkInk.textSecondary : flowColors.textMuted,
          borderColor: borderStrong,
          "&.Mui-selected": {
            backgroundColor: alpha(flowColors.primary, isDark ? 0.2 : 0.12),
            color: isDark ? flowColors.primaryLight : flowColors.primaryDark,
            "&:hover": { backgroundColor: alpha(flowColors.primary, isDark ? 0.26 : 0.16) },
          },
        },
      },
    },
    MuiAccordion: {
      styleOverrides: {
        root: {
          backgroundColor: paper,
          backgroundImage: "none",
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
      fontFamily: '"DM Sans", system-ui, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
      // Editorial serif for page titles — echoes the Kamaan logo.
      h4: { fontFamily: '"Playfair Display", Georgia, serif', fontWeight: 700, letterSpacing: "-0.02em" },
      h5: { fontFamily: '"Playfair Display", Georgia, serif', fontWeight: 700, letterSpacing: "-0.01em" },
      h6: { fontWeight: 700, letterSpacing: "-0.01em" },
      overline: { fontFamily: '"IBM Plex Mono", monospace', letterSpacing: "0.12em", fontWeight: 600 },
      subtitle1: { fontWeight: 600 },
      button: { textTransform: "none", fontWeight: 600 },
    },
    shape: { borderRadius: 12 },
    components: componentOverrides(mode),
  });
}

/** Default light theme (back-compat). */
export const flowUpTheme = createFlowTheme("light");
