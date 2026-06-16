import React, { useMemo } from "react";
import { CssBaseline, ThemeProvider } from "@mui/material";
import { useColorMode } from "../context/ColorModeContext";
import { createFlowTheme } from "../theme/flowUpTheme";

export default function BillingThemeProvider({ children }: { children: React.ReactNode }) {
  const { mode } = useColorMode();
  const theme = useMemo(() => createFlowTheme(mode), [mode]);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      {children}
    </ThemeProvider>
  );
}
