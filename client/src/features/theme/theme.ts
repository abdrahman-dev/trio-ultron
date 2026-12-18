export type Theme = "light" | "dark";

const STORAGE_KEY = "trio-theme";
const DARK_THEME_COLOR = "#0b1322";
const LIGHT_THEME_COLOR = "#004eeb";

export function readStoredTheme(): Theme {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

export function storeTheme(theme: Theme): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Storage can be unavailable in private modes; the theme still applies for this session.
  }
}

export function applyTheme(theme: Theme): void {
  const themeColor = document.querySelector('meta[name="theme-color"]');

  if (themeColor) {
    themeColor.setAttribute("content", theme === "dark" ? DARK_THEME_COLOR : LIGHT_THEME_COLOR);
  }
}
