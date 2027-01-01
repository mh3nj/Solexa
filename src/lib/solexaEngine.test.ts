import test from "node:test";
import assert from "node:assert/strict";
import {
  advancePipelineStage,
  analyzeLocalEvidence,
  bandForScore,
  computeRealityDivergenceLattice,
  createInvestigationRecord,
  evaluateSourceAgainstPolicies,
  getInvestigationGeoGraph,
  getInvestigationRealityDiff,
  ingestBrowserLocalDocument,
  resolvePipelineStage,
  toggleRunAtStartup,
  toggleRunAtStartupInTray,
  transitionInvestigationStatus,
  type SourcePolicyRule,
} from "./solexaEngine";
import type { StartupMode } from "./themeStorage";

const TEST_RULES: SourcePolicyRule[] = [
  {
    id: "r-allow",
    label: "Allow national lab",
    scope: "global",
    targetType: "domain",
    pattern: "nist.gov",
    action: "allow",
    priority: 1,
    minTrustScore: 85,
    enabled: true,
  },
  {
    id: "r-flag",
    label: "Flag mirrors",
    scope: "global",
    targetType: "domain",
    pattern: "mirror.example",
    action: "flag",
    priority: 2,
    minTrustScore: 50,
    enabled: true,
  },
  {
    id: "r-block",
    label: "Block farms",
    scope: "global",
    targetType: "domain",
    pattern: "spam.example",
    action: "block",
    priority: 3,
    minTrustScore: 70,
    enabled: true,
  },
];

test("Desktop startup settings enforce mutual exclusivity between Run at startup and Run at startup in tray", () => {
  let mode: StartupMode = "off";

  // Enable "Run at startup"
  mode = toggleRunAtStartup(mode);
  assert.equal(mode, "app");

  // Enabling "Run at startup in tray" switches off "Run at startup"
  mode = toggleRunAtStartupInTray(mode);
  assert.equal(mode, "tray");

  // Clicking "Run at startup in tray" again disables both
  mode = toggleRunAtStartupInTray(mode);
  assert.equal(mode, "off");

  // Enabling "Run at startup" and clicking it again disables both
  mode = toggleRunAtStartup(mode);
  assert.equal(mode, "app");
  mode = toggleRunAtStartup(mode);
  assert.equal(mode, "off");
});

test("Source policy evaluator respects rule priority and returns allow/block/flag", () => {
  const allowed = evaluateSourceAgainstPolicies("https://csrc.nist.gov/pubs", TEST_RULES);
  assert.equal(allowed.action, "allow");
  assert.equal(allowed.matchedRule?.id, "r-allow");

  const flagged = evaluateSourceAgainstPolicies("https://mirror.example/v4", TEST_RULES);
  assert.equal(flagged.action, "flag");
  assert.equal(flagged.matchedRule?.id, "r-flag");

  const blocked = evaluateSourceAgainstPolicies("https://spam.example/post", TEST_RULES);
  assert.equal(blocked.action, "block");
  assert.equal(blocked.matchedRule?.id, "r-block");
});

test("Investigation creation and status transitions update progress and stage states", () => {
  const inv = createInvestigationRecord({
    name: "Audit Rust Workspace",
    objective: "Verify Tauri v2 IPC commands",
    profile: "Deep Verification",
    modelId: "deterministic-core",
    researchers: [],
  });
  const secondInv = createInvestigationRecord({
    name: "Second Investigation",
    objective: "Verify distinct investigation IDs",
    profile: "Deep Verification",
    modelId: "deterministic-core",
    researchers: [],
  });

  assert.notEqual(inv.id, secondInv.id);
  assert.equal(inv.status, "paused");
  assert.equal(inv.lifecycleStage, "CREATED");
  assert.equal(inv.executionMode, "unexecuted");
  assert.equal(inv.findings.length, 0);
  assert.equal(inv.stages.length, 3);
  assert.deepEqual(inv.researchers, ["Local Analysis Engine"]);

  const running = transitionInvestigationStatus(inv, "running");
  assert.equal(running.status, "running");

  const paused = transitionInvestigationStatus(running, "paused");
  assert.equal(paused.status, "paused");

  const completed = transitionInvestigationStatus(paused, "completed");
  assert.equal(completed.status, "completed");
  assert.equal(completed.progress, 100);
  assert.ok(completed.stages.every((s) => s.status === "completed"));
});

test("getInvestigationGeoGraph builds nodes only from the investigation and its ingested sources", () => {
  const inv = createInvestigationRecord({
    name: "Graph Check",
    objective: "Verify real source nodes",
    profile: "Deep Verification",
    modelId: "deterministic-core",
    researchers: [],
  });

  assert.equal(getInvestigationGeoGraph(undefined, []).nodes.length, 0);

  const emptyGraph = getInvestigationGeoGraph(inv, []);
  assert.equal(emptyGraph.nodes.length, 1);
  assert.equal(emptyGraph.nodes[0].status, "unexecuted");
  assert.equal(emptyGraph.arcs.length, 0);

  const source = ingestBrowserLocalDocument(
    inv.id,
    "Primary Spec",
    "nist.gov",
    "Cryptographic SHA-256 verification establishes reproducible audit trails.",
    TEST_RULES
  );
  const graph = getInvestigationGeoGraph(inv, [source]);
  assert.equal(graph.nodes.length, 2);
  assert.equal(graph.arcs.length, 1);

  const ids = new Set(graph.nodes.map((n) => n.id));
  for (const node of graph.nodes) {
    assert.ok(node.lat >= -90 && node.lat <= 90);
    assert.ok(node.lon >= -180 && node.lon <= 180);
  }
  for (const arc of graph.arcs) {
    assert.ok(ids.has(arc.fromId));
    assert.ok(ids.has(arc.toId));
  }
});

test("bandForScore classifies 0-30 consensus, 31-65 regional_shift, and 66-100 major_split", () => {
  assert.equal(bandForScore(0), "consensus");
  assert.equal(bandForScore(30), "consensus");
  assert.equal(bandForScore(31), "regional_shift");
  assert.equal(bandForScore(65), "regional_shift");
  assert.equal(bandForScore(66), "major_split");
  assert.equal(bandForScore(100), "major_split");
});

test("computeRealityDivergenceLattice derives drift and alignment from real sources", () => {
  const inv = createInvestigationRecord({
    name: "Lattice Check",
    objective: "Verify real-source lattice values",
    profile: "Deep Verification",
    modelId: "deterministic-core",
    researchers: [],
  });
  const allowed = ingestBrowserLocalDocument(
    inv.id,
    "Primary Spec",
    "nist.gov",
    "Cryptographic SHA-256 verification establishes 100% reproducible audit trails.",
    TEST_RULES
  );
  const flagged = ingestBrowserLocalDocument(
    inv.id,
    "Mirror Note",
    "mirror.example",
    "Mirror note omits 100% of verification metadata.",
    TEST_RULES
  );
  const analyzed = analyzeLocalEvidence(inv, [allowed, flagged]);
  const diff = getInvestigationRealityDiff(analyzed, [allowed, flagged]);
  assert.equal(diff.regionBreakdowns.length, 2);

  const lattice = computeRealityDivergenceLattice(diff);
  assert.equal(lattice.nodes.length, 2);
  const positive = lattice.nodes.find((n) => n.sentiment === "positive")!;
  const skeptical = lattice.nodes.find((n) => n.sentiment === "skeptical")!;
  assert.ok(positive.align > skeptical.align);
  assert.ok(skeptical.drift > positive.drift);

  // Verify blocked node yields drift === 1 and emits zero links
  const withBlocked = {
    ...diff,
    regionBreakdowns: diff.regionBreakdowns.map((r) =>
      r.sentiment === "skeptical" ? { ...r, sentiment: "blocked" as const } : r
    ),
  };
  const blockedLattice = computeRealityDivergenceLattice(withBlocked);
  const blockedNode = blockedLattice.nodes.find((n) => n.sentiment === "blocked")!;
  assert.equal(blockedNode.dead, true);
  assert.equal(blockedNode.drift, 1);
  assert.ok(blockedLattice.links.every((l) => l.a !== blockedNode.code && l.b !== blockedNode.code));
});

test("advancePipelineStage cycles stages 0->1->2->3->0 deterministically", () => {
  const created = createInvestigationRecord({
    name: "Stage Cycle",
    objective: "Verify stage cycling",
    profile: "Rapid Triage",
    modelId: "deterministic-core",
    researchers: [],
  });
  let inv = advancePipelineStage(created, 0);
  assert.equal(resolvePipelineStage(inv), 0);
  assert.equal(inv.status, "running");

  inv = advancePipelineStage(inv);
  assert.equal(resolvePipelineStage(inv), 1);

  inv = advancePipelineStage(inv);
  assert.equal(resolvePipelineStage(inv), 2);

  inv = advancePipelineStage(inv);
  assert.equal(resolvePipelineStage(inv), 3);
  assert.equal(inv.status, "completed");

  inv = advancePipelineStage(inv);
  assert.equal(resolvePipelineStage(inv), 0);
});
