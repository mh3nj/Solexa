import { DEFAULT_THEME_ID, sanitizeTheme, type Theme } from "./theme";

const KEY_ACTIVE_THEME = "solexa.activeThemeId.v1";
const KEY_CUSTOM_THEMES = "solexa.customThemes.v1";
const KEY_DESKTOP_SETTINGS = "solexa.desktopSettings.v1";
const KEY_LANGUAGE = "solexa.language.v1";

export type StartupMode = "off" | "app" | "tray";

export interface DesktopSettings {
  startupMode: StartupMode;
  closeToTray: boolean;
}

export const DEFAULT_DESKTOP_SETTINGS: DesktopSettings = {
  startupMode: "off",
  closeToTray: true,
};

export function loadActiveThemeId(): string {
  try {
    return localStorage.getItem(KEY_ACTIVE_THEME) || DEFAULT_THEME_ID;
  } catch {
    return DEFAULT_THEME_ID;
  }
}

export function saveActiveThemeId(id: string): void {
  try {
    localStorage.setItem(KEY_ACTIVE_THEME, id);
  } catch {
    // Ignore storage quota errors
  }
}

export function loadCustomThemes(): Theme[] {
  try {
    const raw = localStorage.getItem(KEY_CUSTOM_THEMES);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => sanitizeTheme(item))
      .filter((item): item is Theme => item !== null);
  } catch {
    return [];
  }
}

export function saveCustomThemes(themes: Theme[]): void {
  try {
    localStorage.setItem(KEY_CUSTOM_THEMES, JSON.stringify(themes));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadDesktopSettings(): DesktopSettings {
  try {
    const raw = localStorage.getItem(KEY_DESKTOP_SETTINGS);
    if (!raw) return DEFAULT_DESKTOP_SETTINGS;
    const parsed = JSON.parse(raw);
    const startupMode: StartupMode =
      parsed?.startupMode === "app" || parsed?.startupMode === "tray"
        ? parsed.startupMode
        : "off";
    const closeToTray =
      typeof parsed?.closeToTray === "boolean"
        ? parsed.closeToTray
        : DEFAULT_DESKTOP_SETTINGS.closeToTray;
    return { startupMode, closeToTray };
  } catch {
    return DEFAULT_DESKTOP_SETTINGS;
  }
}

export function saveDesktopSettings(settings: DesktopSettings): void {
  try {
    localStorage.setItem(KEY_DESKTOP_SETTINGS, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadLanguage(): string {
  try {
    return localStorage.getItem(KEY_LANGUAGE) || "en";
  } catch {
    return "en";
  }
}

export function saveLanguage(lang: string): void {
  try {
    localStorage.setItem(KEY_LANGUAGE, lang);
  } catch {
    // Ignore storage quota errors
  }
}
