export type ColorMode = "light" | "dark";

export const COLOR_MODE_STORAGE_KEY = "billing-color-mode";

export function readStoredColorMode(): ColorMode {
  try {
    const v = localStorage.getItem(COLOR_MODE_STORAGE_KEY);
    if (v === "dark" || v === "light") return v;
  } catch {
    /* ignore */
  }
  if (typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches) {
    return "dark";
  }
  return "light";
}

export function persistColorMode(mode: ColorMode) {
  try {
    localStorage.setItem(COLOR_MODE_STORAGE_KEY, mode);
  } catch {
    /* ignore */
  }
}
