import test from "node:test";
import assert from "node:assert/strict";
import { sha256Hex, canonicalJsonCompact } from "../src/lib/sha256";
import {
  analyzeLocalEvidence,
  createInvestigationRecord,
  getInvestigationGeoGraph,
  getInvestigationRealityDiff,
  ingestBrowserLocalDocument,
  type SourcePolicyRule,
} from "../src/lib/solexaEngine";
import {
  buildProofBundle,
  computeCanonicalMerkleRoot,
  getCrossInvestigationMemory,
  getGeoCaptureComparisons,
  getInvestigationTimeline,
  runAdversarialJury,
  verifyProofBundleJson,
} from "../src/lib/solexaPowerFeatures";

const RULES: SourcePolicyRule[] = [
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
];

test("FIPS 180-4 SHA-256 matches reference vectors byte-for-byte", () => {
  assert.equal(
    sha256Hex(""),
    "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
  );
  assert.equal(
    sha256Hex("abc"),
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
  );
  assert.equal(
    canonicalJsonCompact({ b: 2, a: { z: 1, m: "x" } }),
    '{"a":{"m":"x","z":1},"b":2}'
  );
});

test("New investigations initialize unexecuted with zero fabricated findings or placeholder prose", () => {
  const created = createInvestigationRecord({
    name: "Zero Hallucination Check",
    objective: "Verify no placeholder claims are emitted before ingestion.",
    profile: "Deep Verification",
    modelId: "deterministic-core",
    researchers: [],
  });

  assert.equal(created.lifecycleStage, "CREATED");
  assert.equal(created.executionMode, "unexecuted");
  assert.equal(created.findings.length, 0);
  assert.equal(created.contradictions.length, 0);

  const diff = getInvestigationRealityDiff(created, []);
  assert.equal(diff.executionMode, "unexecuted");
  assert.equal(diff.divergenceScore, 0);
  assert.equal(diff.globalConsensus.length, 0);
  assert.ok(!JSON.stringify(diff).includes("4.2x"));

  const graph = getInvestigationGeoGraph(created, []);
  assert.equal(graph.nodes.length, 1);
  assert.equal(graph.nodes[0].status, "unexecuted");
  assert.equal(graph.arcs.length, 0);

  assert.equal(getGeoCaptureComparisons(created).length, 0);
  assert.equal(getInvestigationTimeline(created).length, 1);

  const jury = runAdversarialJury(created, [], diff);
  assert.equal(jury.executionMode, "unexecuted");
  assert.equal(jury.verdicts.length, 0);
});

test("Real ingestion + deterministic analysis produces SHA-256 provenance, corroboration, and contradiction detection", () => {
  const inv = createInvestigationRecord({
    name: "Audit Telemetry Consistency",
    objective: "Verify latency claims across workspace specs.",
    profile: "Deep Verification",
    modelId: "deterministic-core",
    researchers: [],
  });

  const srcA = ingestBrowserLocalDocument(
    inv.id,
    "Primary Benchmark Spec",
    "nist.gov",
    "Cryptographic replay establishes 100% deterministic verification latency under offline workload.",
    RULES
  );
  const srcB = ingestBrowserLocalDocument(
    inv.id,
    "Mirror Forum Report",
    "mirror.example",
    "Unofficial benchmark shows 420% deterministic verification speedup without latency metadata.",
    RULES
  );

  assert.equal(srcA.policyStatus, "allow");
  assert.equal(srcB.policyStatus, "flag");
  assert.equal(srcA.contentSha256?.length, 64);

  const analyzed = analyzeLocalEvidence(inv, [srcA, srcB]);
  assert.equal(analyzed.executionMode, "offline_deterministic");
  assert.equal(analyzed.findings.length, 2);
  assert.equal(analyzed.contradictions.length, 1);

  const diff = getInvestigationRealityDiff(analyzed, [srcA, srcB]);
  assert.equal(diff.regionBreakdowns.length, 2);
  assert.ok(diff.divergenceScore > 0);
});

test("SOLEXA-PROOF-V1 SHA-256 Merkle root is deterministic across invocations and catches 1-char tampering", () => {
  const inv = createInvestigationRecord({
    name: "Proof Bundle Check",
    objective: "Verify Merkle sealing over real evidence.",
    profile: "Deep Verification",
    modelId: "deterministic-core",
    researchers: [],
  });
  const src = ingestBrowserLocalDocument(
    inv.id,
    "Primary Spec",
    "nist.gov",
    "SHA-256 verification confirms deterministic audit replay.",
    RULES
  );
  const analyzed = analyzeLocalEvidence(inv, [src]);
  const diff = getInvestigationRealityDiff(analyzed, [src]);
  const bundle = buildProofBundle(analyzed, diff, RULES, "2026-12-17T00:00:00.000Z");

  assert.equal(bundle.hashAlgorithm, "sha256");
  assert.equal(bundle.merkleRoot.length, 64);

  const directRoot = computeCanonicalMerkleRoot(
    bundle.investigationId,
    bundle.investigationName,
    bundle.stage,
    bundle.divergenceScore,
    bundle.payload
  );
  assert.equal(directRoot, bundle.merkleRoot);

  const raw = JSON.stringify(bundle);
  assert.equal(verifyProofBundleJson(raw).valid, true);

  const tampered = raw.replace(
    `"divergenceScore":${bundle.divergenceScore}`,
    `"divergenceScore":${bundle.divergenceScore + 1}`
  );
  const res = verifyProofBundleJson(tampered);
  assert.equal(res.valid, false);
  assert.ok(res.mismatches.length > 0);
});

test("getCrossInvestigationMemory does not invent memories when source list is empty", () => {
  const inv = createInvestigationRecord({
    name: "Empty Memory Check",
    objective: "Verify no invented memories.",
    profile: "Deep Verification",
    modelId: "deterministic-core",
    researchers: [],
  });
  const hits = getCrossInvestigationMemory([inv], []);
  assert.equal(hits.length, 0);
});
