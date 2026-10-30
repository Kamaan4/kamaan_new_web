import React, { createContext, useCallback, useContext, useMemo, useState } from "react";
import { ColorMode, persistColorMode, readStoredColorMode } from "../theme/colorMode";

type ColorModeContextValue = {
  mode: ColorMode;
  setMode: (mode: ColorMode) => void;
  toggleMode: () => void;
  isDark: boolean;
};

const ColorModeContext = createContext<ColorModeContextValue | null>(null);

export function ColorModeProvider({ children }: { children: React.ReactNode }) {
  // Dark-only: the mode is fixed. setMode/toggleMode stay for older callers but do nothing.
  const [mode] = useState<ColorMode>(() => readStoredColorMode());

  const setMode = useCallback((_next: ColorMode) => {
    persistColorMode("dark");
  }, []);

  const toggleMode = useCallback(() => {}, []);

  React.useEffect(() => {
    document.documentElement.setAttribute("data-color-mode", mode);
  }, [mode]);

  const value = useMemo(
    () => ({
      mode,
      setMode,
      toggleMode,
      isDark: mode === "dark",
    }),
    [mode, setMode, toggleMode]
  );

  return <ColorModeContext.Provider value={value}>{children}</ColorModeContext.Provider>;
}

export function useColorMode(): ColorModeContextValue {
  const ctx = useContext(ColorModeContext);
  if (!ctx) throw new Error("useColorMode must be used within ColorModeProvider");
  return ctx;
}
