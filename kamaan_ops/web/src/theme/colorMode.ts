export type ColorMode = "light" | "dark";

export const COLOR_MODE_STORAGE_KEY = "billing-color-mode";

/** The ops app is dark-only (Ember look). Light mode is no longer offered. */
export function readStoredColorMode(): ColorMode {
  return "dark";
}

export function persistColorMode(mode: ColorMode) {
  try {
    localStorage.setItem(COLOR_MODE_STORAGE_KEY, mode);
  } catch {
    /* ignore */
  }
}
