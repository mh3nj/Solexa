import test from "node:test";
import assert from "node:assert/strict";
import {
  analyzeLocalEvidence,
  createInvestigationRecord,
  getInvestigationGeoGraph,
  getInvestigationRealityDiff,
  ingestBrowserLocalDocument,
  type LocalModel,
  type SourcePolicyRule,
} from "./solexaEngine";
import {
  applyTimelineSnapshot,
  buildProofBundle,
  diffInvestigationRuns,
  getCrossInvestigationMemory,
  getGeoCaptureComparisons,
  getInvestigationTimeline,
  mergeMobilePinsIntoDiff,
  mergeMobilePinsIntoGraph,
  runAdversarialJury,
  simulateCounterfactualReality,
  simulatePolicyDryRun,
  verifyProofBundleJson,
} from "./solexaPowerFeatures";

const RULES: SourcePolicyRule[] = [
  {
    id: "r-flag",
    label: "Flag mirrors",
    scope: "global",
    targetType: "domain",
    pattern: "mirror.example",
    action: "flag",
    priority: 1,
    minTrustScore: 50,
    enabled: true,
  },
];

const MODELS: LocalModel[] = [
  {
    id: "deterministic-audit-a",
    name: "Audit Engine A",
    architecture: "Deterministic",
    quantization: "none",
    parameters: "n/a",
    fileSizeGb: 0,
    contextLength: 0,
    vramRequiredMb: 0,
    loaded: false,
    compatible: true,
    tokensPerSec: 0,
    ttftMs: 0,
  },
  {
    id: "deterministic-audit-b",
    name: "Audit Engine B",
    architecture: "Deterministic",
    quantization: "none",
    parameters: "n/a",
    fileSizeGb: 0,
    contextLength: 0,
    vramRequiredMb: 0,
    loaded: false,
    compatible: true,
    tokensPerSec: 0,
    ttftMs: 0,
  },
];

function buildFixture() {
  const base = createInvestigationRecord({
    name: "Evidence Audit",
    objective: "Verify deterministic evidence pipeline",
    profile: "Deep Verification",
    modelId: "deterministic-core",
    researchers: [],
  });
  const allowedA = ingestBrowserLocalDocument(
    base.id,
    "Primary Spec A",
    "nist.gov",
    "Cryptographic SHA-256 verification establishes 100% reproducible audit trails.",
    RULES
  );
  const allowedB = ingestBrowserLocalDocument(
    base.id,
    "Audit Spec B",
    "standards.org",
    "Independent SHA-256 verification confirms 95% audit replay coverage.",
    RULES
  );
  const flagged = ingestBrowserLocalDocument(
    base.id,
    "Mirror Report",
    "mirror.example",
    "Mirror report claims 420% verification speedup without metadata.",
    RULES
  );
  const sources = [allowedA, allowedB, flagged];
  const analyzed = analyzeLocalEvidence(base, sources);
  const diff = getInvestigationRealityDiff(analyzed, sources);
  const graph = getInvestigationGeoGraph(analyzed, sources);
  return { inv: analyzed, sources, diff, graph, flagged };
}

test("simulateCounterfactualReality recalculates divergence, findings, and linchpin rankings", () => {
  const { inv, diff, flagged } = buildFixture();
  assert.equal(inv.findings.length, 3);
  assert.ok(inv.contradictions.length >= 1);

  const baseline = simulateCounterfactualReality(inv, diff, []);
  assert.equal(baseline.adjustedScore, diff.divergenceScore);
  assert.equal(baseline.linchpins.length, diff.regionBreakdowns.length);

  // Quarantining the flagged source lowers divergence
  const flaggedNodeId = `node-src-${flagged.id}`;
  const quarantineFlagged = simulateCounterfactualReality(inv, diff, [flaggedNodeId]);
  assert.ok(quarantineFlagged.adjustedScore < diff.divergenceScore);
  assert.equal(quarantineFlagged.adjustedDiff.regionBreakdowns.some((r) => r.nodeId === flaggedNodeId), false);

  // Quarantining two positive anchor sources raises divergence and downgrades findings
  const positiveIds = diff.regionBreakdowns
    .filter((r) => r.sentiment === "positive")
    .map((r) => r.nodeId);
  assert.equal(positiveIds.length, 2);
  const quarantineAnchors = simulateCounterfactualReality(inv, diff, positiveIds);
  assert.ok(quarantineAnchors.adjustedScore > diff.divergenceScore);
  assert.ok(quarantineAnchors.adjustedFindings.some((f) => f.shifted));

  // No investigation selected stays empty
  const empty = simulateCounterfactualReality(null, diff, []);
  assert.equal(empty.adjustedFindings.length, 0);
});

test("runAdversarialJury reports deterministic audit verdicts for configured models only", () => {
  const { inv, diff } = buildFixture();
  const jury = runAdversarialJury(inv, MODELS, diff);

  assert.equal(jury.executionMode, "offline_deterministic");
  assert.equal(jury.verdicts.length, MODELS.length);
  assert.ok(jury.consensusPct > 0 && jury.consensusPct <= 100);
  assert.equal(jury.debates.length, 3);
  assert.ok(jury.debates.some((d) => d.modelDisagreement));
  assert.ok(jury.modelBlindSpots.length >= 1);

  // With no models configured there are no model verdicts
  const noModelsJury = runAdversarialJury(inv, [], diff);
  assert.equal(noModelsJury.verdicts.length, 0);
});

test("timeline has only the real frame and geo-capture has no sample data", () => {
  const { inv, diff, graph } = buildFixture();
  const timeline = getInvestigationTimeline(inv);
  assert.equal(timeline.length, 1);

  const snap = applyTimelineSnapshot(diff, graph, timeline[0]);
  assert.equal(snap.diff.divergenceScore, timeline[0].divergenceScore);
  assert.equal(snap.graph.nodes.length, timeline[0].activeNodeIds.length);

  assert.equal(getGeoCaptureComparisons(inv).length, 0);
  assert.equal(getInvestigationTimeline(null).length, 0);
});

test("buildProofBundle seals cryptographic Merkle root and detects 1-character tampering", () => {
  const { inv, diff } = buildFixture();
  const bundle = buildProofBundle(inv, diff, RULES);
  const raw = JSON.stringify(bundle, null, 2);

  const okResult = verifyProofBundleJson(raw);
  assert.equal(okResult.valid, true);
  assert.equal(okResult.expectedRoot, okResult.actualRoot);

  // Tamper with divergenceScore
  const tampered = raw.replace(
    `"divergenceScore": ${bundle.divergenceScore}`,
    `"divergenceScore": ${bundle.divergenceScore + 1}`
  );
  const badResult = verifyProofBundleJson(tampered);
  assert.equal(badResult.valid, false);
  assert.ok(badResult.mismatches.length > 0);
});

test("policy dry-run simulator, run-to-run diff, cross-audit memory, and mobile pin merge work cleanly", () => {
  const { inv, sources, diff, graph, flagged } = buildFixture();

  const dryRun = simulatePolicyDryRun(
    { pattern: "mirror.example", action: "allow", priority: 1 },
    RULES,
    sources,
    [inv]
  );
  assert.equal(dryRun.affectedSources.length, 1);
  assert.equal(dryRun.affectedSources[0].sourceId, flagged.id);
  assert.equal(dryRun.affectedSources[0].afterAction, "allow");
  assert.ok(dryRun.affectedFindingsCount >= 1);

  const otherBase = createInvestigationRecord({
    name: "Partial Run",
    objective: "Verify fewer sources",
    profile: "Deep Verification",
    modelId: "deterministic-core",
    researchers: [],
  });
  const partialSources = sources.slice(0, 2);
  const otherInv = analyzeLocalEvidence(otherBase, partialSources);
  const runDiff = diffInvestigationRuns(otherInv, inv, sources);
  assert.ok(runDiff.addedNodes.length >= 1);

  const memory = getCrossInvestigationMemory([inv], sources);
  assert.ok(memory.length >= 2);

  const pin = {
    id: "pin-mobile-1",
    label: "Field Hardware Probe",
    region: "Dubai, AE",
    lat: 25.2048,
    lon: 55.2708,
    note: "Captured QR attestation receipt",
    capturedAt: "17:15:00",
    e2eeSignature: "sig_9f41",
  };
  const mergedGraph = mergeMobilePinsIntoGraph(graph, [pin]);
  const mergedDiff = mergeMobilePinsIntoDiff(diff, [pin]);
  assert.equal(mergedGraph.nodes.length, graph.nodes.length + 1);
  assert.equal(mergedGraph.arcs.length, graph.arcs.length + 1);
  assert.equal(mergedDiff.regionBreakdowns.length, diff.regionBreakdowns.length + 1);
});
