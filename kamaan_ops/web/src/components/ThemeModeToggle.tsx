import React from "react";
import { IconButton, Tooltip } from "@mui/material";
import { DarkMode, LightMode } from "@mui/icons-material";
import { useColorMode } from "../context/ColorModeContext";

export default function ThemeModeToggle({ size = "small" }: { size?: "small" | "medium" }) {
  const { isDark, toggleMode } = useColorMode();
  return (
    <Tooltip title={isDark ? "Light mode" : "Dark mode"}>
      <IconButton size={size} onClick={toggleMode} aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"} color="inherit">
        {isDark ? <LightMode fontSize="small" /> : <DarkMode fontSize="small" />}
      </IconButton>
    </Tooltip>
  );
}
