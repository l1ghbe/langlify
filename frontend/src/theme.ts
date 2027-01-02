/**
 * Light or dark. Like motion, it belongs to the device: the same person may read a laptop by day and
 * a phone in bed. "auto" follows the system.
 */
export const THEME_SETTINGS = ["auto", "light", "dark"] as const;
export type ThemeSetting = (typeof THEME_SETTINGS)[number];

const KEY = "theme";
const isSetting = (value: string | null): value is ThemeSetting =>
  (THEME_SETTINGS as readonly (string | null)[]).includes(value);

export function themeSetting(): ThemeSetting {
  try {
    const saved = localStorage.getItem(KEY);
    return isSetting(saved) ? saved : "auto";
  } catch {
    // Storage can be closed by the browser. The app works without it.
    return "auto";
  }
}

const systemIsLight = () => window.matchMedia?.("(prefers-color-scheme: light)");

/** phone.css looks only at this attribute. A wide screen has one look for now. */
function apply(setting: ThemeSetting) {
  const isLight = setting === "auto" ? Boolean(systemIsLight()?.matches) : setting === "light";
  document.documentElement.dataset.theme = isLight ? "light" : "dark";
}

export function setTheme(setting: ThemeSetting) {
  try {
    localStorage.setItem(KEY, setting);
  } catch {
    // It still works until the page is closed.
  }
  apply(setting);
}

/** Called once, before the first screen, so that nothing flashes in the wrong colours. */
export function startTheme() {
  apply(themeSetting());
  systemIsLight()?.addEventListener("change", () => apply(themeSetting()));
}
