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
/**
 * "Ember" dark look: near-black page with an orange glow at the top, see-through
 * glass cards, pill buttons. Colour roles: orange = brand / needs action,
 * mint = good, sky = in progress, gold = partial.
 */
export const ember = {
  page: "#09090a",
  glass: "rgba(21, 21, 23, 0.80)",
  glassSolid: "#161618",
  border: "rgba(255, 255, 255, 0.07)",
  borderStrong: "rgba(255, 255, 255, 0.14)",
  hover: "rgba(255, 255, 255, 0.06)",
  soft: "rgba(255, 255, 255, 0.04)",
  text: "#f4f1ea",
  textSecondary: "#b3aea4",
  textMuted: "#8e8a82",
  orange: "#ff4d1c",
  orangeText: "#ff8a66",
  mint: "#74f9d5",
  sky: "#8bd0ff",
  gold: "#d8cbb6",
  violet: "#c8b6ff",
  glow:
    "radial-gradient(55% 70% at 22% -5%, rgba(255,77,28,0.40), rgba(255,77,28,0.10) 45%, rgba(255,77,28,0) 72%), radial-gradient(35% 45% at 88% 0%, rgba(232,64,48,0.20), rgba(232,64,48,0) 70%)",
  buttonGradient: "linear-gradient(180deg, #ff7a47 0%, #ff4d1c 100%)",
  buttonShadow: "0 10px 32px rgba(255, 77, 28, 0.40), inset 0 1px 0 rgba(255, 255, 255, 0.35)",
  cardShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.05)",
  mono: '"IBM Plex Mono", ui-monospace, monospace',
};

const darkInk = {
  page: ember.page, // base canvas
  raised1: "#111113", // header / rails
  raised2: ember.glassSolid, // menus / dialogs
  raised3: "#1f1f22", // inputs / hover surfaces
  borderSoft: ember.border,
  borderStrong: ember.borderStrong,
  hover: ember.hover,
  textPrimary: ember.text,
  textSecondary: ember.textSecondary,
  textMuted: ember.textMuted,
};

const shellDark: ShellTokens = {
  sidebarBg: "transparent", // sits over the page glow, like the cards
  sidebarBorder: `1px solid ${darkInk.borderSoft}`,
  navActiveBg: "rgba(255, 255, 255, 0.12)",
  navActiveColor: "#ffffff",
  navMuted: darkInk.textSecondary,
  navHoverBg: darkInk.hover,
  pageBg: darkInk.page,
  headerBg: darkInk.raised1,
  searchBg: ember.soft,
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
  const inputBg = isDark ? ember.soft : "#ffffff";
  const textPrimary = isDark ? darkInk.textPrimary : flowColors.navy;
  // Cards in dark mode are see-through "glass" over the page glow.
  const glassCard = isDark
    ? {
        backgroundColor: ember.glass,
        backdropFilter: "blur(20px)",
        WebkitBackdropFilter: "blur(20px)",
        boxShadow: ember.cardShadow,
      }
    : {};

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
        ...(isDark
          ? {
              "*::-webkit-scrollbar": { width: 10, height: 10 },
              "*::-webkit-scrollbar-thumb": {
                background: "rgba(255,255,255,0.10)",
                borderRadius: 999,
                border: "2px solid transparent",
                backgroundClip: "padding-box",
              },
              "*::-webkit-scrollbar-track": { background: "transparent" },
            }
          : {}),
      },
    },
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: isDark ? 999 : 10,
          padding: isDark ? "8px 18px" : "9px 20px",
          boxShadow: "none",
          fontWeight: 600,
        },
        contained: isDark
          ? {
              background: ember.buttonGradient,
              color: "#1a0802",
              boxShadow: ember.buttonShadow,
              "&:hover": { background: ember.buttonGradient, filter: "brightness(1.08)", boxShadow: ember.buttonShadow },
              "&.Mui-disabled": { background: "rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.35)", boxShadow: "none" },
            }
          : {
              background: flowGradient,
              color: "#ffffff",
              "&:hover": {
                background: flowGradientHover,
                boxShadow: "0 8px 22px rgba(255, 77, 28, 0.30)",
              },
            },
        containedPrimary: isDark
          ? { background: ember.buttonGradient, color: "#1a0802" }
          : { background: flowGradient, "&:hover": { background: flowGradientHover } },
        outlined: isDark
          ? {
              borderColor: "rgba(255,255,255,0.12)",
              backgroundColor: ember.soft,
              color: ember.text,
              "&:hover": { borderColor: "rgba(255,255,255,0.22)", backgroundColor: "rgba(255,255,255,0.09)" },
            }
          : {
              borderColor: borderStrong,
              color: textPrimary,
              "&:hover": {
                borderColor: flowColors.primary,
                backgroundColor: alpha(flowColors.primary, 0.06),
              },
            },
        text: {
          color: isDark ? ember.orangeText : flowColors.primaryDark,
          "&:hover": { backgroundColor: alpha(flowColors.primary, isDark ? 0.12 : 0.06) },
        },
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: isDark ? { "&:hover": { backgroundColor: ember.hover } } : {},
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: isDark ? 22 : 16,
          border: `1px solid ${border}`,
          boxShadow: isDark
            ? ember.cardShadow
            : "0 1px 3px rgba(15, 23, 42, 0.06), 0 8px 24px rgba(15, 23, 42, 0.04)",
          backgroundImage: "none",
          backgroundColor: paper,
          ...glassCard,
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          borderRadius: isDark ? 20 : 16,
          backgroundImage: "none",
          backgroundColor: paper,
        },
        // Flat page panels (elevation 0 / outlined) become glass cards; menus and
        // dialogs keep a solid surface so text stays readable.
        elevation0: isDark ? { ...glassCard, border: `1px solid ${border}` } : {},
        outlined: {
          borderColor: border,
          ...glassCard,
        },
      },
    },
    MuiMenu: {
      styleOverrides: {
        paper: isDark ? { border: `1px solid ${borderStrong}`, borderRadius: 16 } : {},
      },
    },
    MuiTableContainer: {
      styleOverrides: {
        root: {
          borderRadius: isDark ? 20 : 16,
          border: `1px solid ${border}`,
          boxShadow: isDark ? "none" : "0 1px 3px rgba(15, 23, 42, 0.05)",
          ...(isDark ? { backgroundColor: ember.glass } : {}),
        },
      },
    },
    MuiTableHead: {
      styleOverrides: {
        root: {
          "& .MuiTableCell-head": isDark
            ? {
                fontFamily: ember.mono,
                fontSize: "0.68rem",
                fontWeight: 500,
                letterSpacing: "0.1em",
                textTransform: "uppercase",
                color: ember.textMuted,
                backgroundColor: "transparent",
                borderBottom: `1px solid ${border}`,
              }
            : {
                fontWeight: 700,
                letterSpacing: "0.02em",
                color: flowColors.textMuted,
                backgroundColor: "#f4f6fb",
                borderBottom: `1px solid ${borderStrong}`,
              },
        },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        root: {
          borderBottom: `1px solid ${isDark ? "rgba(255,255,255,0.05)" : border}`,
        },
      },
    },
    MuiTableRow: {
      styleOverrides: {
        root: isDark ? { "&.MuiTableRow-hover:hover": { backgroundColor: "rgba(255,255,255,0.03)" } } : {},
      },
    },
    MuiChip: {
      styleOverrides: {
        root: { fontWeight: 600, borderRadius: 8 },
        colorPrimary: {
          backgroundColor: alpha(flowColors.primary, isDark ? 0.14 : 0.12),
          color: isDark ? ember.orangeText : flowColors.primaryDark,
          ...(isDark ? { border: "1px solid rgba(255,77,28,0.28)" } : {}),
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
            borderRadius: isDark ? 12 : 10,
            backgroundColor: inputBg,
            "& fieldset": { borderColor: isDark ? "rgba(255,255,255,0.10)" : borderStrong },
            "&:hover fieldset": { borderColor: isDark ? "rgba(255,255,255,0.22)" : flowColors.textSoft },
            "&.Mui-focused fieldset": { borderColor: flowColors.primary, borderWidth: isDark ? 1 : 2 },
          },
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: isDark ? { borderRadius: 12, backgroundColor: inputBg } : {},
        notchedOutline: isDark ? { borderColor: "rgba(255,255,255,0.10)" } : {},
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: isDark ? 22 : 16,
          border: `1px solid ${borderStrong}`,
          backgroundColor: paper,
          backgroundImage: "none",
        },
      },
    },
    MuiAlert: {
      styleOverrides: {
        root: { borderRadius: 14 },
      },
    },
    MuiTab: {
      styleOverrides: {
        root: { textTransform: "none", fontWeight: 600 },
      },
    },
    MuiTabs: {
      styleOverrides: {
        indicator: isDark ? { backgroundColor: flowColors.primary, height: 2, borderRadius: 2 } : {},
      },
    },
    MuiLinearProgress: {
      styleOverrides: {
        root: isDark ? { backgroundColor: "rgba(255,255,255,0.08)", borderRadius: 99 } : {},
      },
    },
    MuiListItemButton: {
      styleOverrides: {
        root: {
          borderRadius: 10,
          "&.Mui-selected": {
            backgroundColor: isDark ? "rgba(255,255,255,0.10)" : alpha(flowColors.primary, 0.1),
            color: isDark ? "#ffffff" : flowColors.primaryDark,
            "&:hover": { backgroundColor: isDark ? "rgba(255,255,255,0.14)" : alpha(flowColors.primary, 0.14) },
          },
        },
      },
    },
    MuiToggleButton: {
      styleOverrides: {
        root: {
          color: isDark ? darkInk.textSecondary : flowColors.textMuted,
          borderColor: isDark ? "rgba(255,255,255,0.10)" : borderStrong,
          "&.Mui-selected": {
            backgroundColor: isDark ? "rgba(255,255,255,0.12)" : alpha(flowColors.primary, 0.12),
            color: isDark ? "#ffffff" : flowColors.primaryDark,
            "&:hover": { backgroundColor: isDark ? "rgba(255,255,255,0.16)" : alpha(flowColors.primary, 0.16) },
          },
        },
      },
    },
    MuiAccordion: {
      styleOverrides: {
        root: {
          backgroundColor: isDark ? ember.glass : paper,
          backgroundImage: "none",
          border: `1px solid ${border}`,
          "&:before": { display: "none" },
        },
      },
    },
    MuiTooltip: {
      styleOverrides: {
        tooltip: isDark
          ? { backgroundColor: "rgba(40,40,44,0.96)", border: `1px solid ${borderStrong}`, borderRadius: 10, fontSize: "0.75rem" }
          : {},
      },
    },
  };
}

export function createFlowTheme(mode: ColorMode): Theme {
  const isDark = mode === "dark";
  // Dark (Ember) uses one clean sans for everything; light keeps the old serif titles.
  const titleFont = isDark
    ? { fontFamily: '"DM Sans", system-ui, sans-serif', fontWeight: 500 }
    : { fontFamily: '"Playfair Display", Georgia, serif', fontWeight: 700 };
  return createTheme({
    palette: paletteForMode(mode),
    typography: {
      fontFamily: '"DM Sans", system-ui, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
      h4: { ...titleFont, letterSpacing: "-0.02em" },
      h5: { ...titleFont, letterSpacing: "-0.01em" },
      h6: { fontWeight: isDark ? 500 : 700, letterSpacing: "-0.01em" },
      overline: { fontFamily: '"IBM Plex Mono", monospace', letterSpacing: "0.12em", fontWeight: isDark ? 500 : 600 },
      subtitle1: { fontWeight: 600 },
      button: { textTransform: "none", fontWeight: 600 },
    },
    shape: { borderRadius: 12 },
    components: componentOverrides(mode),
  });
}

/** Default light theme (back-compat). */
export const flowUpTheme = createFlowTheme("light");
