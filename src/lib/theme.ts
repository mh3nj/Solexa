import { BUILTIN_THEMES, type BuiltinTheme } from "../themes/defaults";

export type ThemeKind = "dark" | "light";

export interface Theme {
  id: string;
  name: string;
  kind: ThemeKind;
  builtin?: boolean;
  source?: string;
  bg: string;
  panel: string;
  line: string;
  ink: string;
  muted: string;
  accent: string;
  ok: string;
  danger: string;
}

export const THEME_TOKENS = [
  "bg",
  "panel",
  "line",
  "ink",
  "muted",
  "accent",
  "ok",
  "danger",
] as const;

export type ThemeToken = (typeof THEME_TOKENS)[number];

export const TOKEN_META: Record<ThemeToken, { label: string; hint: string }> = {
  bg: { label: "Background", hint: "Primary app canvas" },
  panel: { label: "Panels", hint: "Cards, sidebars, drawers" },
  line: { label: "Borders", hint: "Hairline dividers and frames" },
  ink: { label: "Text", hint: "Primary readable typography" },
  muted: { label: "Secondary text", hint: "Labels and quiet metadata" },
  accent: { label: "Accent", hint: "Primary buttons and active marks" },
  ok: { label: "Success", hint: "Verified states and confirmations" },
  danger: { label: "Danger", hint: "Errors and destructive actions" },
};

export const GRAPHITE_THEME: Theme = {
  id: "solexa-graphite",
  name: "SOLEXA Graphite",
  kind: "dark",
  builtin: true,
  source: "SOLEXA Core",
  bg: "#12151b",
  panel: "#1a1f28",
  line: "#2a3140",
  ink: "#e7e9ee",
  muted: "#8a93a6",
  accent: "#e3a857",
  ok: "#4fd1c5",
  danger: "#e1616b",
};

export const BUILTIN: Theme[] = [
  GRAPHITE_THEME,
  ...(BUILTIN_THEMES as BuiltinTheme[]).map((t) => ({
    ...t,
    source: "mh3nj-themes",
  })),
];

export const DEFAULT_THEME_ID = GRAPHITE_THEME.id;

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const HEX_WITH_ALPHA = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i;

export function isHexColor(value: string): boolean {
  return HEX.test(value.trim());
}

export function normalizeHex(hex: string): string {
  const raw = hex.trim();
  if (/^#[0-9a-f]{3}$/i.test(raw)) {
    const [, c] = raw.split("#");
    return (
      "#" +
      c
        .split("")
        .map((ch) => ch + ch)
        .join("")
        .toLowerCase()
    );
  }
  const match = raw.match(HEX_WITH_ALPHA);
  if (match) {
    return `#${match[1].toLowerCase()}`;
  }
  return raw;
}

export function channels(hex: string): [number, number, number] {
  let digits = hex.trim().replace(/^#/, "");
  if (digits.length === 3) {
    digits = digits
      .split("")
      .map((ch) => ch + ch)
      .join("");
  }
  if (digits.length < 6) return [0, 0, 0];
  return [
    parseInt(digits.slice(0, 2), 16),
    parseInt(digits.slice(2, 4), 16),
    parseInt(digits.slice(4, 6), 16),
  ];
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = channels(hex).map((value) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function readableInk(hex: string): string {
  return relativeLuminance(hex) > 0.42 ? "#12151b" : "#ffffff";
}

export function findTheme(id: string | undefined, custom: Theme[]): Theme {
  if (id) {
    const found = [...BUILTIN, ...custom].find((theme) => theme.id === id);
    if (found) return found;
  }
  return GRAPHITE_THEME;
}

export function applyTheme(theme: Theme): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  for (const token of THEME_TOKENS) {
    root.style.setProperty(`--t-${token}`, normalizeHex(theme[token]));
  }
  root.style.setProperty("--t-on-accent", readableInk(theme.accent));
  root.dataset.themeKind = theme.kind;
  root.style.colorScheme = theme.kind;
}

export function themeStyle(theme: Theme): Record<string, string> {
  const style: Record<string, string> = {};
  for (const token of THEME_TOKENS) {
    style[`--t-${token}`] = normalizeHex(theme[token]);
  }
  style["--t-on-accent"] = readableInk(theme.accent);
  return style;
}

export function sanitizeTheme(candidate: Partial<Theme>): Theme | null {
  const hasAll = THEME_TOKENS.every((token) => {
    const value = candidate[token];
    return typeof value === "string" && isHexColor(value);
  });
  if (!hasAll) return null;
  const kind: ThemeKind = candidate.kind === "light" ? "light" : "dark";
  return {
    id: candidate.id && candidate.id.trim() ? candidate.id.trim() : `custom-${Date.now()}`,
    name: (candidate.name ?? "").trim() || "Untitled theme",
    kind,
    builtin: false,
    source: candidate.source ?? "Custom",
    bg: normalizeHex(candidate.bg!),
    panel: normalizeHex(candidate.panel!),
    line: normalizeHex(candidate.line!),
    ink: normalizeHex(candidate.ink!),
    muted: normalizeHex(candidate.muted!),
    accent: normalizeHex(candidate.accent!),
    ok: normalizeHex(candidate.ok!),
    danger: normalizeHex(candidate.danger!),
  };
}

function pickHex(colors: Record<string, unknown>, keys: string[], fallback: string): string {
  for (const k of keys) {
    const v = colors[k];
    if (typeof v === "string") {
      const normalized = normalizeHex(v);
      if (isHexColor(normalized)) return normalized;
    }
  }
  return fallback;
}

/**
 * Parses either a Solexa 8-token theme JSON or a VS Code theme JSON
 * (including raw files from https://github.com/mh3nj/mh3nj-themes).
 */
export function parseThemeJson(rawJson: string): { theme: Theme | null; error: string | null } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { theme: null, error: "Invalid JSON syntax." };
  }

  if (!parsed || typeof parsed !== "object") {
    return { theme: null, error: "Theme JSON must be an object." };
  }

  const obj = parsed as Record<string, unknown>;

  // Case 1: Direct Solexa theme JSON
  if (typeof obj.bg === "string" && typeof obj.panel === "string" && typeof obj.accent === "string") {
    const sanitized = sanitizeTheme({
      ...(obj as Partial<Theme>),
      id: `custom-${Date.now()}`,
      builtin: false,
      source: "Imported JSON",
    });
    if (!sanitized) {
      return { theme: null, error: "All 8 color tokens must be valid hex colors." };
    }
    return { theme: sanitized, error: null };
  }

  // Case 2: VS Code theme JSON (mh3nj-themes format)
  if (obj.colors && typeof obj.colors === "object") {
    const colors = obj.colors as Record<string, unknown>;
    const typeStr = typeof obj.type === "string" ? obj.type.toLowerCase() : "";
    const rawBg = pickHex(colors, ["editor.background", "sideBar.background"], "#12151b");
    const inferredKind: ThemeKind =
      typeStr === "light" || typeStr === "dark"
        ? (typeStr as ThemeKind)
        : relativeLuminance(rawBg) > 0.35
          ? "light"
          : "dark";

    const defaults =
      inferredKind === "light"
        ? {
            bg: "#efece7",
            panel: "#e6e1d8",
            line: "#cfc7b9",
            ink: "#171108",
            muted: "#423d35",
            accent: "#995d29",
            ok: "#148545",
            danger: "#c3281d",
          }
        : {
            bg: "#12151b",
            panel: "#1a1f28",
            line: "#2a3140",
            ink: "#e7e9ee",
            muted: "#8a93a6",
            accent: "#e3a857",
            ok: "#4fd1c5",
            danger: "#e1616b",
          };

    const bg = pickHex(colors, ["editor.background", "workbench.background"], defaults.bg);
    const panel = pickHex(colors, ["sideBar.background", "panel.background", "editorWidget.background"], defaults.panel);
    const line = pickHex(colors, ["panel.border", "sideBar.border", "editorGroup.border", "input.border"], defaults.line);
    const ink = pickHex(colors, ["editor.foreground", "foreground"], defaults.ink);
    const muted = pickHex(colors, ["descriptionForeground", "tab.inactiveForeground", "sideBarTitle.foreground"], defaults.muted);
    const accent = pickHex(
      colors,
      ["activityBarBadge.background", "button.background", "textLink.foreground", "focusBorder"],
      defaults.accent
    );
    const ok = pickHex(colors, ["charts.green", "terminal.ansiGreen", "gitDecoration.addedResourceForeground"], defaults.ok);
    const danger = pickHex(colors, ["errorForeground", "charts.red", "terminal.ansiRed"], defaults.danger);

    const name = typeof obj.name === "string" && obj.name.trim() ? obj.name.trim() : "Imported VS Code Theme";

    const sanitized = sanitizeTheme({
      id: `custom-${Date.now()}`,
      name,
      kind: inferredKind,
      builtin: false,
      source: "VS Code Import",
      bg,
      panel,
      line,
      ink,
      muted,
      accent,
      ok,
      danger,
    });

    if (!sanitized) {
      return { theme: null, error: "Could not extract valid hex colors from theme JSON." };
    }
    return { theme: sanitized, error: null };
  }

  return { theme: null, error: "Unrecognized theme JSON structure." };
}

export function createBlankDraft(base?: Theme): Theme {
  const source = base ?? GRAPHITE_THEME;
  return {
    ...source,
    id: `custom-${Date.now()}`,
    name: base ? `${base.name} Copy` : "Custom Studio",
    builtin: false,
    source: "Custom",
  };
}

export function upsertCustomTheme(list: Theme[], theme: Theme): Theme[] {
  const clean: Theme = { ...theme, builtin: false };
  const idx = list.findIndex((item) => item.id === clean.id);
  if (idx >= 0) {
    const next = [...list];
    next[idx] = clean;
    return next;
  }
  return [clean, ...list];
}

export function removeCustomTheme(list: Theme[], id: string): Theme[] {
  return list.filter((item) => item.id !== id);
}

export function themeToCssVariables(theme: Theme): string {
  return `:root {\n${THEME_TOKENS.map((t) => `  --t-${t}: ${normalizeHex(theme[t])};`).join("\n")}\n  --t-on-accent: ${readableInk(theme.accent)};\n}`;
}
