import test from "node:test";
import assert from "node:assert/strict";
import {
  BUILTIN,
  GRAPHITE_THEME,
  contrastRatio,
  createBlankDraft,
  findTheme,
  isHexColor,
  normalizeHex,
  parseThemeJson,
  readableInk,
  removeCustomTheme,
  sanitizeTheme,
  upsertCustomTheme,
} from "./theme";

test("BUILTIN includes SOLEXA Graphite plus all 34 mh3nj-themes", () => {
  assert.equal(BUILTIN.length, 35);
  assert.equal(BUILTIN[0].id, "solexa-graphite");
  const darkCount = BUILTIN.filter((t) => t.kind === "dark").length;
  const lightCount = BUILTIN.filter((t) => t.kind === "light").length;
  assert.equal(darkCount, 18); // Graphite + 17 mh3nj dark
  assert.equal(lightCount, 17); // 17 mh3nj light
  assert.ok(BUILTIN.some((t) => t.id === "anar-dark"));
  assert.ok(BUILTIN.some((t) => t.id === "zafaran-light"));
});

test("hex validation and normalization handle 3-digit, 6-digit, and 8-digit values", () => {
  assert.equal(isHexColor("#abc"), true);
  assert.equal(isHexColor("#1a1f28"), true);
  assert.equal(isHexColor("1a1f28"), false);
  assert.equal(normalizeHex("#ABC"), "#aabbcc");
  assert.equal(normalizeHex("#ef809333"), "#ef8093");
});

test("readableInk and contrastRatio return accessible contrast", () => {
  assert.equal(readableInk("#f2e8e9"), "#12151b");
  assert.equal(readableInk("#1d1113"), "#ffffff");
  const ratio = contrastRatio(GRAPHITE_THEME.ink, GRAPHITE_THEME.bg);
  assert.ok(ratio > 10, `Expected high contrast on Graphite, got ${ratio}`);
});

test("parseThemeJson imports both Solexa JSON and VS Code mh3nj-themes JSON", () => {
  const vsCodePayload = JSON.stringify({
    name: "Anar Dark",
    type: "dark",
    colors: {
      "editor.background": "#43262b",
      "sideBar.background": "#3d2227",
      "panel.border": "#1d1113",
      "editor.foreground": "#f2e8e9",
      descriptionForeground: "#cfc1c3",
      "activityBarBadge.background": "#ef8093",
      "charts.green": "#6ed9b9",
      errorForeground: "#ea9485",
    },
  });

  const parsedVs = parseThemeJson(vsCodePayload);
  assert.equal(parsedVs.error, null);
  assert.ok(parsedVs.theme);
  assert.equal(parsedVs.theme.name, "Anar Dark");
  assert.equal(parsedVs.theme.bg, "#43262b");
  assert.equal(parsedVs.theme.accent, "#ef8093");

  const solexaPayload = JSON.stringify({
    name: "Studio Amber",
    kind: "dark",
    bg: "#101216",
    panel: "#181c22",
    line: "#282e38",
    ink: "#eef0f4",
    muted: "#8b92a0",
    accent: "#f59e0b",
    ok: "#34d399",
    danger: "#f87171",
  });
  const parsedSolexa = parseThemeJson(solexaPayload);
  assert.equal(parsedSolexa.error, null);
  assert.equal(parsedSolexa.theme?.name, "Studio Amber");
});

test("custom theme add, edit, delete, and fallback lookup work deterministically", () => {
  const draft = createBlankDraft(GRAPHITE_THEME);
  draft.name = "Crimson Slate";
  draft.accent = "#e11d48";
  const clean = sanitizeTheme(draft);
  assert.ok(clean);

  let list = upsertCustomTheme([], clean);
  assert.equal(list.length, 1);
  assert.equal(findTheme(clean.id, list).name, "Crimson Slate");

  const updated = { ...clean, name: "Crimson Slate v2" };
  list = upsertCustomTheme(list, updated);
  assert.equal(list.length, 1);
  assert.equal(findTheme(clean.id, list).name, "Crimson Slate v2");

  list = removeCustomTheme(list, clean.id);
  assert.equal(list.length, 0);
  assert.equal(findTheme(clean.id, list).id, GRAPHITE_THEME.id);
});
