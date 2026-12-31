import test from "node:test";
import assert from "node:assert/strict";
import { LANGUAGES, translate } from "./i18n";
import {
  AI_PROVIDER_CATALOG,
  createProviderConfig,
  probeProvider,
} from "./aiProviders";
import { readDocumentFile } from "./documentReaders";
import { createBackupFile, parseBackupFile } from "./backup";
import {
  analyzeLocalEvidence,
  createInvestigationRecord,
  createRunSnapshot,
  detectContradictions,
  extractDates,
  extractQuantities,
  ingestBrowserLocalDocument,
  type SourcePolicyRule,
} from "./solexaEngine";

const RULES: SourcePolicyRule[] = [];

test("every offered language has complete translation coverage for new keys", () => {
  const keys = [
    "info.title",
    "info.tooltip",
    "info.credit",
    "ai.tab",
    "ai.subtitle",
    "ai.local",
    "ai.online",
    "ai.endpoint",
    "ai.apiKey",
    "ai.model",
    "ai.save",
    "ai.delete",
    "ai.test",
    "ai.connected",
    "ai.failed",
    "ai.saved",
    "ai.enabled",
    "ai.disabled",
    "ai.keyNote",
    "ai.promptLabel",
    "ai.send",
    "ai.response",
    "ai.sending",
    "ai.optionalNote",
    "aiTools.title",
    "aiTools.note",
    "aiTools.folder",
    "aiTools.noFolder",
    "aiTools.pickFolder",
    "aiTools.folderRule",
    "aiTools.searchTitle",
    "aiTools.searchNone",
    "aiTools.searchLocal",
    "aiTools.searchTavily",
    "aiTools.searchBrave",
    "aiTools.searchSerper",
    "aiTools.searchKey",
    "aiTools.localUrl",
    "aiTools.localHint",
    "aiTools.toolLog",
    "data.tab",
    "data.exportBackup",
    "data.importBackup",
    "data.importBackupHint",
    "data.imported",
    "data.importFailed",
    "data.exported",
    "data.clear",
    "data.clearConfirm",
    "data.cleared",
    "shortcuts.title",
    "shortcuts.new",
    "shortcuts.search",
    "shortcuts.run",
    "shortcuts.tabs",
    "shortcuts.help",
    "shortcuts.close",
    "docs.loadFile",
    "docs.fileTypes",
    "docs.fileLoaded",
    "docs.fileFailed",
    "history.title",
    "history.empty",
    "history.runAt",
    "common.close",
  ];
  for (const lang of LANGUAGES) {
    for (const key of keys) {
      const text = translate(lang.code, key);
      assert.ok(text && text !== key, `${lang.code} missing ${key}`);
      assert.ok(!text.includes("—"), `${lang.code} ${key} contains em dash`);
    }
  }
  assert.equal(translate("fa", "info.credit").includes("محسن جعفری"), true);
  assert.equal(translate("de", "ai.tab"), "KI-Anbieter");
});

test("AI provider catalog covers local and online providers", () => {
  const ids = new Set(AI_PROVIDER_CATALOG.map((p) => p.id));
  for (const id of [
    "ollama",
    "lmstudio",
    "vllm",
    "atomic-chat",
    "openrouter",
    "openai",
    "anthropic",
    "gemini",
    "groq",
    "mistral",
    "deepseek",
    "together",
    "xai",
    "perplexity",
    "fireworks",
    "cohere",
    "azure-openai",
    "custom-online",
    "custom-local",
  ]) {
    assert.ok(ids.has(id), `missing provider ${id}`);
  }
  for (const preset of AI_PROVIDER_CATALOG) {
    assert.ok(preset.defaultEndpoint.startsWith("http"));
    assert.ok(preset.defaultModel.length > 0);
    assert.ok(preset.notes.length > 0);
    const cfg = createProviderConfig(preset.id);
    assert.ok(cfg);
    assert.equal(cfg?.presetId, preset.id);
  }
});

test("provider probe rejects an empty endpoint without a network call", async () => {
  const cfg = createProviderConfig("ollama");
  assert.ok(cfg);
  cfg!.endpoint = "   ";
  const result = await probeProvider(cfg!);
  assert.equal(result.ok, false);
  assert.equal(result.models.length, 0);
});

test("document reader extracts CSV, HTML and plain text files", async () => {
  const csv = new File(["name,score\nAlpha,95\nBeta,88\n"], "scores.csv", { type: "text/csv" });
  const csvDoc = await readDocumentFile(csv);
  assert.ok(csvDoc.text.includes("name: Alpha"));
  assert.ok(csvDoc.text.includes("score: 95"));

  const html = new File(["<html><body><h1>Title</h1><p>Hello &amp; welcome</p><script>x()</script></body></html>"], "page.html", {
    type: "text/html",
  });
  const htmlDoc = await readDocumentFile(html);
  assert.ok(htmlDoc.text.includes("Title"));
  assert.ok(htmlDoc.text.includes("Hello & welcome"));
  assert.ok(!htmlDoc.text.includes("x()"));

  const md = new File(["Primary claim text here."], "notes.md");
  const mdDoc = await readDocumentFile(md);
  assert.equal(mdDoc.text, "Primary claim text here.");
});

test("backup file roundtrip keeps data and rejects foreign files", () => {
  const backup = createBackupFile({
    investigations: [],
    sources: [],
    policyRules: [],
    activity: [],
    aiProviders: [],
    workspaceLayouts: { "inv-1": { workspaceId: "investigation", tab: "earth", updatedAt: "2026-01-01T00:00:00Z" } },
  });
  const parsed = parseBackupFile(JSON.stringify(backup));
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.backup.workspaceLayouts["inv-1"].tab, "earth");
  }
  const bad = parseBackupFile('{"format":"other"}');
  assert.equal(bad.ok, false);
});

test("quantity and date extraction plus topic-aware contradiction detection", () => {
  const qty = extractQuantities("Latency is 45 ms with 100% coverage and $12 cost.");
  assert.ok(qty.some((q) => q.normalized === "45ms"));
  assert.ok(qty.some((q) => q.normalized === "100%"));
  assert.ok(qty.some((q) => q.normalized === "12usd"));

  const dates = extractDates("Released October 5, 2026 and updated 2026-10-07.");
  assert.ok(dates.includes("2026-10-05"));
  assert.ok(dates.includes("2026-10-07"));

  const inv = createInvestigationRecord({
    name: "Contradiction Check",
    objective: "Verify topic aware detection",
    profile: "Deep Verification",
    modelId: "deterministic-core",
    researchers: [],
  });
  const a = ingestBrowserLocalDocument(
    inv.id,
    "Spec A",
    "nist.gov",
    "Battery runtime reaches 18 hours on the standard load.",
    RULES
  );
  const b = ingestBrowserLocalDocument(
    inv.id,
    "Spec B",
    "lab.example",
    "Battery runtime reaches 9 hours on the standard load.",
    RULES
  );
  const unrelated = ingestBrowserLocalDocument(
    inv.id,
    "Unrelated",
    "news.example",
    "The ship carried 240 containers across the ocean route.",
    RULES
  );
  const contradictions = detectContradictions(inv.id, [a, b, unrelated]);
  assert.equal(contradictions.length, 1);
  assert.ok(contradictions[0].topic.includes("battery") || contradictions[0].topic.includes("runtime"));

  const analyzed = analyzeLocalEvidence(inv, [a, b, unrelated]);
  const snapshot = createRunSnapshot(analyzed, [a, b, unrelated]);
  assert.equal(snapshot.findingsCount, 3);
  assert.equal(snapshot.contradictionsCount, 1);
  assert.ok(snapshot.divergenceScore > 0);
});
