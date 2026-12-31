import {
  PIPELINE_STAGES,
  bandForScore,
  computeRealityDivergenceLattice,
  evaluateSourceAgainstPolicies,
  getInvestigationGeoGraph,
  getInvestigationRealityDiff,
  type DivergenceBand,
  type EvidenceSource,
  type ExecutionMode,
  type Finding,
  type FindingConfidence,
  type GeoGraphData,
  type GeoNode,
  type Investigation,
  type LocalModel,
  type RealityDiffReport,
  type RegionSentiment,
  type SourcePolicyRule,
} from "./solexaEngine";
import { canonicalJsonCompact, sha256Hex } from "./sha256";

export interface LinchpinImpact {
  nodeId: string;
  code: string;
  regionName: string;
  impactScore: number;
  isLinchpin: boolean;
  dependentConsensusCount: number;
  dependentFindingCount: number;
  reason: string;
}

export interface CounterfactualResult {
  quarantinedNodeIds: string[];
  baselineScore: number;
  adjustedScore: number;
  adjustedBand: DivergenceBand;
  scoreDelta: number;
  adjustedDiff: RealityDiffReport;
  adjustedFindings: Array<Finding & { simulatedConfidence: FindingConfidence; shifted: boolean }>;
  linchpins: LinchpinImpact[];
}

export interface ModelVerdict {
  modelId: string;
  modelName: string;
  quantization: string;
  verdict: "verified" | "cautious" | "disputed";
  confidencePct: number;
  rationale: string;
}

export interface AdversarialDebate {
  findingId: string;
  findingTitle: string;
  prosecutorChallenge: string;
  defenderRebuttal: string;
  ruling: "upheld" | "downgraded" | "isolated";
  modelDisagreement: boolean;
}

export interface JuryResult {
  investigationId: string;
  consensusPct: number;
  modelBlindSpots: string[];
  verdicts: ModelVerdict[];
  debates: AdversarialDebate[];
}

export interface TimelineFrame {
  id: string;
  index: number;
  label: string;
  timestampLabel: string;
  summary: string;
  divergenceScore: number;
  stage: 0 | 1 | 2 | 3;
  activeNodeIds: string[];
  sentimentOverrides: Record<string, RealityDiffReport["regionBreakdowns"][number]["sentiment"]>;
  mutatedClaim: string;
}

export interface GeoCaptureComparison {
  id: string;
  primaryCode: string;
  primaryRegion: string;
  mirrorCode: string;
  mirrorRegion: string;
  url: string;
  verdict: "match" | "stealth_edit" | "cloaking_detected";
  visualDeltaPct: number;
  domHashPrimary: string;
  domHashMirror: string;
  viewport: string;
  diffLines: Array<{ kind: "same" | "add" | "remove"; text: string }>;
}

export interface ProofBundle {
  format: "solexa-proof-v1";
  hashAlgorithm: "sha256";
  investigationId: string;
  investigationName: string;
  generatedAt: string;
  stage: number;
  divergenceScore: number;
  policyCount: number;
  modelId: string;
  merkleRoot: string;
  payload: {
    findingsCount: number;
    consensusPoints: string[];
    blindSpots: string[];
    nodeDigests: Array<{ nodeId: string; code: string; digest: string }>;
    policySnapshot: Array<{ id: string; action: string; enabled: boolean }>;
  };
}

export interface ProofVerificationResult {
  valid: boolean;
  expectedRoot: string;
  actualRoot: string;
  mismatches: string[];
  bundleSummary?: string;
}

export interface RunDiffSummary {
  leftName: string;
  rightName: string;
  scoreDelta: number;
  leftScore: number;
  rightScore: number;
  newlyEstablishedFindings: string[];
  addedNodes: string[];
  resolvedBlindSpots: string[];
  newBlindSpots: string[];
}

export interface PolicyDryRunResult {
  pattern: string;
  action: SourcePolicyRule["action"];
  affectedSources: Array<{
    sourceId: string;
    title: string;
    domain: string;
    beforeAction: string;
    afterAction: string;
  }>;
  affectedFindingsCount: number;
  summary: string;
}

export interface CrossAuditMemoryHit {
  id: string;
  entityOrDomain: string;
  severity: "warning" | "info" | "ok";
  investigationNames: string[];
  note: string;
}

export interface MobileFieldPin {
  id: string;
  label: string;
  region: string;
  lat: number;
  lon: number;
  note: string;
  capturedAt: string;
  e2eeSignature: string;
}

export function computeDeterministicHash(input: string): string {
  return sha256Hex(input);
}

export function canonicalNodeDigest(
  nodeId: string,
  code: string,
  sentiment: RegionSentiment,
  headlineFraming: string,
  rawPayload: Record<string, unknown>
): string {
  return sha256Hex(
    `node|${nodeId}|${code}|${sentiment}|${headlineFraming}|${canonicalJsonCompact(rawPayload)}`
  );
}

export function computeCanonicalMerkleRoot(
  investigationId: string,
  investigationName: string,
  stage: number,
  divergenceScore: number,
  payload: ProofBundle["payload"]
): string {
  const lines = [
    "SOLEXA-PROOF-V1",
    `investigation_id:${investigationId}`,
    `investigation_name:${investigationName}`,
    `lifecycle_stage:${stage}`,
    `divergence_score:${divergenceScore}`,
  ];
  const nodes = [...payload.nodeDigests].sort((a, b) => a.nodeId.localeCompare(b.nodeId));
  for (const n of nodes) {
    lines.push(`node:${n.nodeId}|${n.code}|${n.digest}`);
  }
  const consensus = [...payload.consensusPoints].sort();
  for (const c of consensus) {
    lines.push(`consensus:${c}`);
  }
  const blinds = [...payload.blindSpots].sort();
  for (const b of blinds) {
    lines.push(`blind_spot:${b}`);
  }
  const policies = [...(payload.policySnapshot ?? [])].sort((a, b) => a.id.localeCompare(b.id));
  for (const p of policies) {
    lines.push(`policy:${p.id}:${p.enabled}:${p.action}`);
  }
  return sha256Hex(lines.join("\n"));
}

export function simulateCounterfactualReality(
  inv: Investigation | null | undefined,
  baseDiff: RealityDiffReport,
  quarantinedNodeIds: string[]
): CounterfactualResult {
  const qSet = new Set(quarantinedNodeIds);
  const keptRegions = baseDiff.regionBreakdowns.filter((r) => !qSet.has(r.nodeId));
  const keptCodes = new Set(keptRegions.map((r) => r.code));

  const adjustedConsensus = baseDiff.globalConsensus
    .map((c) => ({
      ...c,
      regions: c.regions.filter((code) => keptCodes.has(code)),
    }))
    .filter((c) => c.regions.length > 0);

  const adjustedBlinds = baseDiff.regionalBlindSpots
    .map((b) => ({
      ...b,
      regions: b.regions.filter((code) => keptCodes.has(code)),
    }))
    .filter((b) => b.regions.length > 0);

  // Quarantining a flagged node lowers divergence; quarantining a positive anchor raises it.
  const removedNegatives = baseDiff.regionBreakdowns.filter(
    (r) =>
      qSet.has(r.nodeId) &&
      (r.sentiment === "negative" || r.sentiment === "blocked" || r.sentiment === "skeptical")
  ).length;
  const removedPositives = baseDiff.regionBreakdowns.filter(
    (r) => qSet.has(r.nodeId) && r.sentiment === "positive"
  ).length;

  const delta = removedPositives * 9 - removedNegatives * 14;
  const adjustedScore =
    quarantinedNodeIds.length === 0
      ? baseDiff.divergenceScore
      : Math.max(6, Math.min(96, baseDiff.divergenceScore + delta));

  const adjustedDiff: RealityDiffReport = {
    ...baseDiff,
    divergenceScore: adjustedScore,
    divergenceBand: bandForScore(adjustedScore),
    globalConsensus: adjustedConsensus,
    regionalBlindSpots: adjustedBlinds,
    regionBreakdowns: keptRegions.length > 0 ? keptRegions : baseDiff.regionBreakdowns.slice(0, 1),
    summary:
      quarantinedNodeIds.length === 0
        ? baseDiff.summary
        : `Counterfactual simulation (${quarantinedNodeIds.length} node(s) quarantined): divergence shifted ${
            delta >= 0 ? `+${delta}` : delta
          } pts to ${adjustedScore}.`,
  };

  // Downgrade finding confidence when positive anchor nodes are quarantined.
  const nodeTrustLost = removedPositives;
  const findings = inv?.findings ?? [];
  const adjustedFindings = findings.map((f) => {
    let sim: FindingConfidence = f.confidence;
    if (nodeTrustLost >= 2 && f.confidence === "established") {
      sim = "disputed";
    } else if (nodeTrustLost === 1 && f.confidence === "established") {
      sim = "probable";
    } else if (nodeTrustLost >= 1 && f.confidence === "probable") {
      sim = "unverified";
    }
    return {
      ...f,
      simulatedConfidence: sim,
      shifted: sim !== f.confidence,
    };
  });

  // Rank linchpin sensitivity for every evidence node.
  const linchpins: LinchpinImpact[] = baseDiff.regionBreakdowns
    .map((r) => {
      const consensusDeps = baseDiff.globalConsensus.filter((c) => c.regions.includes(r.code)).length;
      const blindDeps = baseDiff.regionalBlindSpots.filter((b) => b.regions.includes(r.code)).length;
      const dependentFindingCount = findings.length;
      const impactScore = Math.min(
        100,
        consensusDeps * 22 + dependentFindingCount * 14 + blindDeps * 12
      );
      const isLinchpin = impactScore >= 60;
      const reason = isLinchpin
        ? `Load-bearing anchor across ${consensusDeps} consensus clusters and ${dependentFindingCount} findings.`
        : `Corroborating node across ${consensusDeps} consensus clusters.`;
      return {
        nodeId: r.nodeId,
        code: r.code,
        regionName: r.regionName,
        impactScore,
        isLinchpin,
        dependentConsensusCount: consensusDeps,
        dependentFindingCount,
        reason,
      };
    })
    .sort((a, b) => b.impactScore - a.impactScore);

  return {
    quarantinedNodeIds,
    baselineScore: baseDiff.divergenceScore,
    adjustedScore,
    adjustedBand: adjustedDiff.divergenceBand,
    scoreDelta: adjustedScore - baseDiff.divergenceScore,
    adjustedDiff,
    adjustedFindings,
    linchpins,
  };
}

export function runAdversarialJury(
  inv: Investigation,
  models: LocalModel[],
  diff: RealityDiffReport
): JuryResult & { executionMode: ExecutionMode } {
  const executed = inv.findings.length > 0;
  const avgScore = executed
    ? Math.round(
        inv.findings.reduce((acc, f) => acc + (f.confidenceScore ?? 65), 0) / inv.findings.length
      )
    : 0;
  const verdicts: ModelVerdict[] = executed
    ? models.slice(0, 3).map((m) => ({
        modelId: m.id,
        modelName: `${m.name} [Deterministic Audit]`,
        quantization: m.quantization,
        verdict: inv.contradictions.length > 0 ? "cautious" : "verified",
        confidencePct: avgScore,
        rationale: `Deterministic evaluator audited ${inv.findings.length} finding(s) across ${diff.regionBreakdowns.length} source node(s) with ${inv.contradictions.length} open contradiction(s).`,
      }))
    : [];

  const debates: AdversarialDebate[] = inv.findings.slice(0, 4).map((f) => ({
    findingId: f.id,
    findingTitle: f.title,
    prosecutorChallenge: `Challenges attribution sufficiency (${f.sourceIds.length} source link(s), confidence ${f.confidence}).`,
    defenderRebuttal: f.notes,
    ruling:
      f.confidence === "established"
        ? "upheld"
        : f.confidence === "probable"
          ? "downgraded"
          : "isolated",
    modelDisagreement: inv.contradictions.length > 0,
  }));

  return {
    investigationId: inv.id,
    executionMode: executed ? "offline_deterministic" : "unexecuted",
    consensusPct: avgScore,
    modelBlindSpots: !executed
      ? ["Investigation has zero attributed evidence sources ingested."]
      : inv.contradictions.map(
          (c) => `Unresolved contradiction (${c.topic}): ${c.claimA} vs ${c.claimB}`
        ),
    verdicts,
    debates,
  };
}

export function getInvestigationTimeline(inv?: Investigation | null): TimelineFrame[] {
  if (!inv) return [];
  return [
    {
      id: "t-live",
      index: 0,
      label:
        inv.findings.length > 0
          ? "T1 · Attributed Evidence Analysis"
          : "T0 · Investigation Initialized",
      timestampLabel: inv.lastActivity,
      summary: inv.executiveSummary,
      divergenceScore: inv.contradictions.length * 32,
      stage: (inv.pipelineStage ?? 0) as 0 | 1 | 2 | 3,
      activeNodeIds: [`node-local-${inv.id}`],
      sentimentOverrides: {},
      mutatedClaim: inv.conclusion,
    },
  ];
}

export function applyTimelineSnapshot(
  baseDiff: RealityDiffReport,
  baseGraph: GeoGraphData,
  frame: TimelineFrame
): { diff: RealityDiffReport; graph: GeoGraphData } {
  const activeSet = new Set(frame.activeNodeIds);
  const filteredRegions = baseDiff.regionBreakdowns
    .filter((r) => activeSet.has(r.nodeId))
    .map((r) => ({
      ...r,
      sentiment: frame.sentimentOverrides[r.nodeId] ?? r.sentiment,
    }));

  const safeRegions =
    filteredRegions.length > 0 ? filteredRegions : baseDiff.regionBreakdowns;
  const visibleNodes = baseGraph.nodes.filter((n) => activeSet.has(n.id));
  const finalNodes = visibleNodes.length > 0 ? visibleNodes : baseGraph.nodes;
  const visibleIds = new Set(finalNodes.map((n) => n.id));
  const visibleArcs = baseGraph.arcs.filter(
    (a) => visibleIds.has(a.fromId) && visibleIds.has(a.toId)
  );

  const stageInfo = PIPELINE_STAGES[frame.stage];
  const score = frame.divergenceScore;

  return {
    diff: {
      ...baseDiff,
      stage: frame.stage,
      stageName: `${frame.timestampLabel} · ${stageInfo.title}`,
      divergenceScore: score,
      divergenceBand: bandForScore(score),
      regionBreakdowns: safeRegions,
      summary: `${frame.summary} (${frame.mutatedClaim})`,
    },
    graph: {
      nodes: finalNodes,
      arcs: visibleArcs,
    },
  };
}

export function getGeoCaptureComparisons(
  _inv?: Investigation | null
): GeoCaptureComparison[] {
  // Geo-capture DOM diffing is not implemented yet. Return no captures instead of sample data.
  return [];
}

export function buildProofBundle(
  inv: Investigation,
  diff: RealityDiffReport,
  policyRules: SourcePolicyRule[],
  timestampIso = new Date().toISOString()
): ProofBundle {
  const payload: ProofBundle["payload"] = {
    findingsCount: inv.findings.length,
    consensusPoints: diff.globalConsensus.map((c) => c.point),
    blindSpots: diff.regionalBlindSpots.map((b) => b.point),
    nodeDigests: diff.regionBreakdowns.map((r) => ({
      nodeId: r.nodeId,
      code: r.code,
      digest: canonicalNodeDigest(
        r.nodeId,
        r.code,
        r.sentiment,
        r.headlineFraming,
        r.rawPayload
      ),
    })),
    policySnapshot: policyRules.map((p) => ({
      id: p.id,
      action: p.action,
      enabled: p.enabled,
    })),
  };

  const merkleRoot = computeCanonicalMerkleRoot(
    inv.id,
    inv.name,
    diff.stage,
    diff.divergenceScore,
    payload
  );

  return {
    format: "solexa-proof-v1",
    hashAlgorithm: "sha256",
    investigationId: inv.id,
    investigationName: inv.name,
    generatedAt: timestampIso,
    stage: diff.stage,
    divergenceScore: diff.divergenceScore,
    policyCount: policyRules.length,
    modelId: inv.modelId,
    merkleRoot,
    payload,
  };
}

export function verifyProofBundleJson(rawJson: string): ProofVerificationResult {
  try {
    const parsed = JSON.parse(rawJson) as Partial<ProofBundle>;
    if (
      parsed.format !== "solexa-proof-v1" ||
      !parsed.investigationId ||
      !parsed.investigationName ||
      parsed.stage === undefined ||
      parsed.divergenceScore === undefined ||
      !parsed.merkleRoot ||
      !parsed.payload
    ) {
      return {
        valid: false,
        expectedRoot: "solexa-proof-v1",
        actualRoot: String(parsed.format ?? "invalid"),
        mismatches: ["Missing required solexa-proof-v1 envelope fields."],
      };
    }

    const recomputed = computeCanonicalMerkleRoot(
      parsed.investigationId,
      parsed.investigationName,
      parsed.stage,
      parsed.divergenceScore,
      parsed.payload
    );
    const mismatches: string[] = [];
    if (recomputed !== parsed.merkleRoot) {
      mismatches.push("SHA-256 canonical Merkle root mismatch: payload or score was modified after sealing.");
    }

    return {
      valid: mismatches.length === 0,
      expectedRoot: parsed.merkleRoot,
      actualRoot: recomputed,
      mismatches,
      bundleSummary: `${parsed.investigationName} · Stage 0${parsed.stage ?? 0} · ${
        parsed.payload.nodeDigests?.length ?? 0
      } sealed nodes · SHA-256`,
    };
  } catch (err) {
    return {
      valid: false,
      expectedRoot: "valid-json",
      actualRoot: "parse-error",
      mismatches: [err instanceof Error ? err.message : "Invalid JSON syntax"],
    };
  }
}

export function diffInvestigationRuns(
  leftInv: Investigation,
  rightInv: Investigation,
  attachedSources: EvidenceSource[] = []
): RunDiffSummary {
  const leftDiff = getInvestigationRealityDiff(leftInv, attachedSources);
  const rightDiff = getInvestigationRealityDiff(rightInv, attachedSources);

  const leftEst = new Set(
    leftInv.findings.filter((f) => f.confidence === "established").map((f) => f.title)
  );
  const newlyEstablishedFindings = rightInv.findings
    .filter((f) => f.confidence === "established" && !leftEst.has(f.title))
    .map((f) => f.title);

  const leftNodes = new Set(leftDiff.regionBreakdowns.map((r) => `${r.code} (${r.regionName})`));
  const addedNodes = rightDiff.regionBreakdowns
    .map((r) => `${r.code} (${r.regionName})`)
    .filter((label) => !leftNodes.has(label));

  const leftBlinds = new Set(leftDiff.regionalBlindSpots.map((b) => b.point));
  const rightBlinds = new Set(rightDiff.regionalBlindSpots.map((b) => b.point));
  const resolvedBlindSpots = [...leftBlinds].filter((p) => !rightBlinds.has(p));
  const newBlindSpots = [...rightBlinds].filter((p) => !leftBlinds.has(p));

  return {
    leftName: leftInv.name,
    rightName: rightInv.name,
    scoreDelta: rightDiff.divergenceScore - leftDiff.divergenceScore,
    leftScore: leftDiff.divergenceScore,
    rightScore: rightDiff.divergenceScore,
    newlyEstablishedFindings,
    addedNodes,
    resolvedBlindSpots,
    newBlindSpots,
  };
}

export function simulatePolicyDryRun(
  draft: {
    pattern: string;
    action: SourcePolicyRule["action"];
    priority?: number;
  },
  existingRules: SourcePolicyRule[],
  sources: EvidenceSource[],
  investigations: Investigation[]
): PolicyDryRunResult {
  const cleanPattern = draft.pattern.trim();
  if (!cleanPattern) {
    return {
      pattern: "",
      action: draft.action,
      affectedSources: [],
      affectedFindingsCount: 0,
      summary: "Enter a domain or URL pattern to run a zero-risk policy sandbox preview.",
    };
  }

  const candidateRule: SourcePolicyRule = {
    id: "dry-run-candidate",
    label: "Dry-run preview rule",
    scope: "global",
    targetType: "domain",
    pattern: cleanPattern,
    action: draft.action,
    priority: draft.priority ?? 1,
    minTrustScore: 70,
    enabled: true,
  };

  const mergedRules = [candidateRule, ...existingRules];
  const affectedSources: PolicyDryRunResult["affectedSources"] = [];
  const affectedSourceIds = new Set<string>();

  for (const s of sources) {
    const before = evaluateSourceAgainstPolicies(s.domain, existingRules);
    const after = evaluateSourceAgainstPolicies(s.domain, mergedRules);
    if (before.action !== after.action) {
      affectedSourceIds.add(s.id);
      affectedSources.push({
        sourceId: s.id,
        title: s.title,
        domain: s.domain,
        beforeAction: before.action,
        afterAction: after.action,
      });
    }
  }

  let affectedFindingsCount = 0;
  for (const inv of investigations) {
    for (const f of inv.findings) {
      if (f.sourceIds.some((sid) => affectedSourceIds.has(sid))) {
        affectedFindingsCount++;
      }
    }
  }

  return {
    pattern: cleanPattern,
    action: draft.action,
    affectedSources,
    affectedFindingsCount,
    summary:
      affectedSources.length === 0
        ? `No existing indexed sources change verdict under "${cleanPattern}" (${draft.action}).`
        : `${affectedSources.length} source(s) and ${affectedFindingsCount} downstream finding(s) would shift verdict.`,
  };
}

export function getCrossInvestigationMemory(
  investigations: Investigation[],
  sources: EvidenceSource[]
): CrossAuditMemoryHit[] {
  const byDomain = new Map<string, { sources: EvidenceSource[]; invNames: Set<string> }>();
  for (const s of sources) {
    const entry = byDomain.get(s.domain) ?? { sources: [], invNames: new Set<string>() };
    entry.sources.push(s);
    const linkedInv = investigations.find(
      (inv) =>
        inv.id === s.investigationId ||
        inv.findings.some((f) => f.sourceIds.includes(s.id))
    );
    if (linkedInv) {
      entry.invNames.add(linkedInv.name);
    }
    byDomain.set(s.domain, entry);
  }

  const hits: CrossAuditMemoryHit[] = [];
  let idx = 1;
  for (const [domain, data] of byDomain.entries()) {
    const primary = data.sources[0];
    if (!primary) continue;
    const severity: CrossAuditMemoryHit["severity"] =
      primary.policyStatus !== "allow"
        ? "warning"
        : primary.reliability === "high"
          ? "ok"
          : "info";
    const invNames = [...data.invNames];
    hits.push({
      id: `mem-${idx++}`,
      entityOrDomain: domain,
      severity,
      investigationNames: invNames,
      note:
        primary.policyStatus === "flag"
          ? `Flagged under source policy: ${primary.extractedClaim}`
          : primary.policyStatus === "block"
            ? `Blocked source domain excluded from synthesis.`
            : `${primary.publisher} · ${primary.extractedClaim}`,
    });
  }
  return hits;
}

export function mergeMobilePinsIntoGraph(
  baseGraph: GeoGraphData,
  pins: MobileFieldPin[]
): GeoGraphData {
  if (pins.length === 0) return baseGraph;
  const hubId = baseGraph.nodes[0]?.id ?? "node-desktop-hub";
  const pinNodes: GeoNode[] = pins.map((p) => ({
    id: p.id,
    label: p.label,
    region: p.region,
    lat: p.lat,
    lon: p.lon,
    kind: "mobile",
    status: "probable",
    detail: `Mobile E2EE Field Capture · ${p.note}`,
    confidenceScore: 84,
  }));
  const pinArcs = pins.map((p, idx) => ({
    id: `arc-pin-${p.id}-${idx}`,
    fromId: hubId,
    toId: p.id,
    kind: "sync" as const,
    label: `E2EE mobile field relay: ${p.label}`,
  }));
  return {
    nodes: [...baseGraph.nodes, ...pinNodes],
    arcs: [...baseGraph.arcs, ...pinArcs],
  };
}

export function mergeMobilePinsIntoDiff(
  baseDiff: RealityDiffReport,
  pins: MobileFieldPin[]
): RealityDiffReport {
  if (pins.length === 0) return baseDiff;
  const extraRegions = pins.map((p, idx) => ({
    nodeId: p.id,
    code: `M${idx + 1}`,
    regionName: p.region,
    sentiment: "positive" as const,
    headlineFraming: `Mobile Field Capture: ${p.label}`,
    translatedTakeaways: [p.note, `E2EE Sig: ${p.e2eeSignature}`],
    keyEntities: ["Mobile Field Relay", "E2EE LAN Sync"],
    pricesOrSpecs: { transport: "Noise_XX", captured: p.capturedAt },
    sources: [
      {
        title: `Mobile Field Capture (${p.region})`,
        url: `solexa://mobile-pin/${p.id}`,
        reliability: "medium" as const,
      },
    ],
    rawPayload: {
      node: p.id,
      e2ee_signature: p.e2eeSignature,
      lat: p.lat,
      lon: p.lon,
      note: p.note,
    },
  }));

  const merged: RealityDiffReport = {
    ...baseDiff,
    regionBreakdowns: [...baseDiff.regionBreakdowns, ...extraRegions],
  };
  // Compute lattice check to ensure valid invariants
  computeRealityDivergenceLattice(merged);
  return merged;
}
