import { useMemo } from "react";
import { useColorMode } from "../context/ColorModeContext";
import { getFlowPage } from "../theme/flowPageTokens";
import { getShellTokens } from "../theme/flowUpTheme";

export function useFlowPage() {
  const { mode } = useColorMode();
  return useMemo(() => getFlowPage(mode), [mode]);
}

export function useShellTokens() {
  const { mode } = useColorMode();
  return useMemo(() => getShellTokens(mode), [mode]);
}
