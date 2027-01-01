import type { StartupMode } from "./themeStorage";
import { sha256Hex } from "./sha256";

export type InvestigationStatus =
  | "running"
  | "paused"
  | "completed"
  | "stopped"
  | "archived";

export type LifecycleStage =
  | "CREATED"
  | "PLANNING"
  | "DISCOVERY"
  | "ACQUISITION"
  | "EXTRACTION"
  | "ANALYSIS"
  | "VERIFICATION"
  | "ADVERSARIAL_REVIEW"
  | "SYNTHESIS"
  | "COMPLETED"
  | "PAUSED"
  | "NEEDS_HUMAN_REVIEW"
  | "CANCELLED"
  | "FAILED"
  | "ARCHIVED";

export type EpistemicCategory =
  | "verified_fact"
  | "supported_claim"
  | "unverified_claim"
  | "hypothesis"
  | "assumption"
  | "contradiction"
  | "unknown";

export type ExecutionMode =
  | "unexecuted"
  | "live_provider"
  | "offline_deterministic"
  | "deterministic_fixture"
  | "preview_sandbox";

export type FindingConfidence =
  | "established"
  | "probable"
  | "disputed"
  | "unverified"
  | "unknown";

export type PolicyAction = "allow" | "block" | "flag";

export type ExtensionKind =
  | "custom_researcher"
  | "plugin"
  | "skill"
  | "mcp";

export type ConnectionMode = "standalone" | "connected" | "disconnected" | "reconnecting";

export interface ResearchStage {
  id: string;
  name: string;
  researcher: string;
  status: "completed" | "running" | "pending";
  progress: number;
  summary: string;
}

export interface Finding {
  id: string;
  title: string;
  claim: string;
  confidence: FindingConfidence;
  category?: EpistemicCategory;
  confidenceScore?: number;
  sourceIds: string[];
  notes: string;
}

export interface EvidenceSource {
  id: string;
  investigationId?: string;
  title: string;
  publisher: string;
  domain: string;
  originType?: "local_file" | "web_http" | "structured_dataset" | "field_pin" | "seed_fixture";
  locator?: string;
  contentSha256?: string;
  trustScore?: number;
  publishedAt: string;
  retrievedAt: string;
  language: string;
  relevance: number;
  reliability: "high" | "medium" | "low";
  policyStatus: PolicyAction;
  extractedClaim: string;
}

export interface Contradiction {
  id: string;
  topic: string;
  claimA: string;
  claimB: string;
  status: "open" | "resolved";
}

export interface RunSnapshot {
  id: string;
  timestamp: string;
  divergenceScore: number;
  findingsCount: number;
  establishedCount: number;
  probableCount: number;
  contradictionsCount: number;
  claim: string;
}

export type PipelineStageId = 0 | 1 | 2 | 3;

export type DivergenceBand = "consensus" | "regional_shift" | "major_split";

export type RegionSentiment = "positive" | "mixed" | "skeptical" | "negative" | "blocked";

export interface ConsensusPoint {
  point: string;
  regions: string[];
}

export interface BlindSpot {
  point: string;
  regions: string[];
  whyItMatters: string;
  sourceUrls: string[];
}

export interface RegionSourceRef {
  title: string;
  url: string;
  reliability: "high" | "medium" | "low";
}

export interface RegionAnalysis {
  nodeId: string;
  code: string;
  regionName: string;
  sentiment: RegionSentiment;
  headlineFraming: string;
  translatedTakeaways: string[];
  keyEntities: string[];
  pricesOrSpecs: Record<string, string>;
  sources: RegionSourceRef[];
  rawPayload: Record<string, unknown>;
  error?: string;
}

export interface ReasoningRecord {
  id: string;
  investigationId: string;
  stage: LifecycleStage;
  category: EpistemicCategory;
  statement: string;
  rationale: string;
  confidenceScore: number;
  uncertaintyNote: string;
  evidenceSourceIds: string[];
  executionMode: ExecutionMode;
  createdAt: string;
}

export interface RealityDiffReport {
  investigationId: string;
  stage: PipelineStageId;
  stageName: string;
  executionMode?: ExecutionMode;
  divergenceScore: number;
  divergenceBand: DivergenceBand;
  globalConsensus: ConsensusPoint[];
  regionalBlindSpots: BlindSpot[];
  regionBreakdowns: RegionAnalysis[];
  summary: string;
  stageNotes: string[];
}

export interface LatticeNode {
  code: string;
  nodeId: string;
  regionName: string;
  sentiment: RegionSentiment;
  drift: number;
  align: number;
  soloCount: number;
  dead: boolean;
}

export interface LatticeLink {
  a: string;
  b: string;
  affinity: number;
  kind: "sync" | "drift" | "split";
}

export interface LatticeGraph {
  nodes: LatticeNode[];
  links: LatticeLink[];
}

export interface Investigation {
  id: string;
  name: string;
  objective: string;
  instructions: string;
  profile: "Deep Verification" | "Rapid Triage" | "Compliance Audit";
  status: InvestigationStatus;
  lifecycleStage?: LifecycleStage;
  executionMode?: ExecutionMode;
  progress: number;
  pipelineStage?: PipelineStageId;
  lastActivity: string;
  modelId: string;
  researchers: string[];
  tags: string[];
  stages: ResearchStage[];
  findings: Finding[];
  contradictions: Contradiction[];
  unresolvedQuestions: string[];
  runHistory?: RunSnapshot[];
  hypotheses?: string[];
  assumptions?: string[];
  reasoningRecords?: ReasoningRecord[];
  executiveSummary: string;
  conclusion: string;
}

export interface SourcePolicyRule {
  id: string;
  label: string;
  scope: "global" | "investigation";
  targetType: "domain" | "url" | "publisher" | "keyword" | "language";
  pattern: string;
  action: PolicyAction;
  priority: number;
  minTrustScore: number;
  enabled: boolean;
}

export interface Researcher {
  id: string;
  name: string;
  description: string;
  capabilities: string[];
  version: string;
  status: "active" | "idle" | "paused";
  dependencies: string[];
  permissions: string[];
  memoryMb: number;
}

export interface ExtensionItem {
  id: string;
  name: string;
  kind: ExtensionKind;
  version: string;
  compatible: boolean;
  enabled: boolean;
  description: string;
  permissions: string[];
  sensitivePermissions: boolean;
  dependencies: string[];
  updateAvailable?: string;
}

export interface LocalModel {
  id: string;
  name: string;
  architecture: string;
  quantization: string;
  parameters: string;
  fileSizeGb: number;
  contextLength: number;
  vramRequiredMb: number;
  loaded: boolean;
  compatible: boolean;
  tokensPerSec: number;
  ttftMs: number;
}

export interface ActivityEvent {
  id: string;
  category: "investigation" | "researcher" | "policy" | "extension" | "model" | "security";
  severity: "info" | "ok" | "warning" | "error";
  title: string;
  detail: string;
  timestamp: string;
}

export interface SystemResources {
  cpuPct: number;
  ramUsedGb: number;
  ramTotalGb: number;
  gpuPct: number;
  vramUsedGb: number;
  vramTotalGb: number;
  storageUsedGb: number;
  storageTotalGb: number;
  activeModel: string;
  queueDepth: number;
}

export interface GeoNode {
  id: string;
  label: string;
  region: string;
  lat: number;
  lon: number;
  kind: "core" | "source" | "finding" | "contradiction" | "mobile";
  status: "established" | "probable" | "disputed" | "active" | "unexecuted";
  detail: string;
  confidenceScore: number;
}

export interface GeoArc {
  id: string;
  fromId: string;
  toId: string;
  kind: "corroboration" | "contradiction" | "sync";
  label: string;
}

export interface GeoGraphData {
  nodes: GeoNode[];
  arcs: GeoArc[];
}

/**
 * Enforces mutual exclusivity between:
 * 1. Run at startup (`app`)
 * 2. Run at startup in tray (`tray`)
 * Only one can be enabled, or neither (`off`).
 */
export function toggleRunAtStartup(current: StartupMode): StartupMode {
  return current === "app" ? "off" : "app";
}

export function toggleRunAtStartupInTray(current: StartupMode): StartupMode {
  return current === "tray" ? "off" : "tray";
}

export function evaluateSourceAgainstPolicies(
  domainOrUrl: string,
  rules: SourcePolicyRule[]
): { action: PolicyAction; matchedRule: SourcePolicyRule | null } {
  const needle = domainOrUrl.trim().toLowerCase();
  const sorted = [...rules]
    .filter((r) => r.enabled)
    .sort((a, b) => a.priority - b.priority);

  for (const rule of sorted) {
    const pattern = rule.pattern.trim().toLowerCase();
    if (!pattern) continue;
    if (needle.includes(pattern)) {
      return { action: rule.action, matchedRule: rule };
    }
  }
  return { action: "allow", matchedRule: null };
}

export function createInvestigationRecord(input: {
  name: string;
  objective: string;
  instructions?: string;
  profile: Investigation["profile"];
  modelId: string;
  researchers: string[];
}): Investigation {
  const cleanName = input.name.trim() || "Untitled Investigation";
  const cleanObjective = input.objective.trim();
  const id = `inv-${Date.now()}-${investigationIdSequence++}`;
  return {
    id,
    name: cleanName,
    objective: cleanObjective,
    instructions: input.instructions?.trim() || "Verify primary claims with policy-compliant sources.",
    profile: input.profile,
    status: "paused",
    lifecycleStage: "CREATED",
    executionMode: "unexecuted",
    progress: 0,
    pipelineStage: 0,
    lastActivity: "Created · Awaiting evidence",
    modelId: input.modelId,
    researchers: input.researchers.length > 0 ? input.researchers : ["Local Analysis Engine"],
    tags: [input.profile.toLowerCase().replace(/\s+/g, "-"), "local-first"],
    stages: [
      {
        id: `${id}-s1`,
        name: "01. Planning & Scope Check",
        researcher: input.researchers[0] || "Local Analysis Engine",
        status: "pending",
        progress: 0,
        summary: "Decompose objective and verify source policies before ingestion.",
      },
      {
        id: `${id}-s2`,
        name: "02. Source Acquisition & Hashing",
        researcher: input.researchers[1] || input.researchers[0] || "Local Analysis Engine",
        status: "pending",
        progress: 0,
        summary: "Attach local documents or policy-approved URLs with SHA-256 provenance.",
      },
      {
        id: `${id}-s3`,
        name: "03. Claim Synthesis & Adversarial Review",
        researcher: input.researchers[0] || "Local Analysis Engine",
        status: "pending",
        progress: 0,
        summary: "Score confidence and detect contradictions strictly from attributed evidence.",
      },
    ],
    findings: [],
    contradictions: [],
    unresolvedQuestions: [
      `Which primary local or policy-approved sources establish ground truth for "${cleanName}"?`,
    ],
    hypotheses: [`Primary attributed artifacts directly address: ${cleanObjective}`],
    assumptions: ["Zero fabricated findings will be emitted prior to evidence ingestion."],
    reasoningRecords: [],
    executiveSummary: `Investigation "${cleanName}" is initialized in CREATED stage. Ingest local text/files or policy-approved URLs and run analysis to compute attributed findings.`,
    conclusion: "Not yet executed: zero attributed sources processed.",
  };
}

let investigationIdSequence = 0;

export function ingestBrowserLocalDocument(
  investigationId: string,
  title: string,
  domainOrOrigin: string,
  rawText: string,
  rules: SourcePolicyRule[]
): EvidenceSource {
  const cleanTitle = title.trim() || "Workspace Document";
  const cleanDomain = domainOrOrigin.trim() || "workspace.local";
  const evalRes = evaluateSourceAgainstPolicies(cleanDomain, rules);
  const cleanText = rawText.replace(/\s+/g, " ").trim();
  const firstSentence =
    cleanText.split(/[.!?]/).find((s) => s.trim().length >= 20)?.trim() ??
    cleanText.slice(0, 220);

  return {
    id: `src-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    investigationId,
    title: cleanTitle,
    publisher: cleanDomain === "workspace.local" ? "Local Workspace" : cleanDomain,
    domain: cleanDomain,
    originType: cleanDomain.includes(".") && cleanDomain !== "workspace.local" ? "web_http" : "local_file",
    locator: cleanDomain === "workspace.local" ? `workspace://${cleanTitle}` : cleanDomain,
    contentSha256: sha256Hex(rawText),
    trustScore: evalRes.action === "allow" ? 84 : evalRes.action === "flag" ? 45 : 0,
    publishedAt: new Date().toISOString().slice(0, 10),
    retrievedAt: new Date().toISOString(),
    language: "en",
    relevance: firstSentence.length > 24 ? 90 : 65,
    reliability: evalRes.action === "allow" ? "high" : "low",
    policyStatus: evalRes.action,
    extractedClaim: firstSentence || "No extractable textual claim.",
  };
}

export interface ExtractedQuantity {
  value: number;
  unit: string;
  normalized: string;
}

const STOPWORDS = new Set([
  "about",
  "after",
  "again",
  "against",
  "because",
  "before",
  "being",
  "between",
  "could",
  "every",
  "their",
  "there",
  "these",
  "thing",
  "those",
  "through",
  "under",
  "where",
  "which",
  "while",
  "would",
  "without",
  "other",
  "should",
  "still",
  "claim",
  "claims",
  "report",
  "reports",
  "according",
]);

export function significantTokens(text: string): Set<string> {
  const tokens = text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((t) => t.length >= 4 && !STOPWORDS.has(t) && !/^\d+$/.test(t));
  return new Set(tokens);
}

function normalizeUnit(unit: string): string {
  const u = unit.toLowerCase().trim();
  if (!u) return "";
  if (u === "percent" || u === "percentage" || u === "%") return "%";
  if (u === "seconds" || u === "second" || u === "sec" || u === "s") return "s";
  if (u === "ms" || u === "millisecond" || u === "milliseconds") return "ms";
  if (u === "minutes" || u === "minute" || u === "min") return "min";
  if (u === "hours" || u === "hour") return "h";
  if (u === "kb" || u === "mb" || u === "gb" || u === "tb") return u;
  if (u === "kg" || u === "km" || u === "m" || u === "v" || u === "w" || u === "ghz" || u === "mhz") return u;
  if (u === "degrees" || u === "°c" || u === "celsius") return "c";
  if (u === "usd" || u === "dollar" || u === "dollars") return "usd";
  return u;
}

export function extractQuantities(text: string): ExtractedQuantity[] {
  const results: ExtractedQuantity[] = [];
  const seen = new Set<string>();
  const regex =
    /(?:\$|€|£)\s?(\d+(?:[.,]\d+)?)|(\d+(?:[.,]\d+)?)\s?(%|seconds?|sec|ms|s|minutes?|min|hours?|h|kb|mb|gb|tb|ghz|mhz|kg|km|°c|v|w)(?![a-zA-Z])/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const rawValue = match[1] ?? match[2] ?? "";
    const value = Number(rawValue.replace(",", "."));
    if (!Number.isFinite(value)) continue;
    let unit = normalizeUnit(match[3] ?? "");
    if (match[1]) unit = unit ? unit : "usd";
    const normalized = `${value}${unit}`;
    if (seen.has(normalized)) continue;
    seen.add(normalized);
    results.push({ value, unit, normalized });
  }
  return results;
}

const MONTHS: Record<string, string> = {
  january: "01",
  jan: "01",
  february: "02",
  feb: "02",
  march: "03",
  mar: "03",
  april: "04",
  apr: "04",
  may: "05",
  june: "06",
  jun: "06",
  july: "07",
  jul: "07",
  august: "08",
  aug: "08",
  september: "09",
  sep: "09",
  sept: "09",
  october: "10",
  oct: "10",
  november: "11",
  nov: "11",
  december: "12",
  dec: "12",
};

export function extractDates(text: string): string[] {
  const found = new Set<string>();
  const iso = /\b(19|20)\d{2}[-/.](\d{1,2})[-/.](\d{1,2})\b/g;
  let m: RegExpExecArray | null;
  while ((m = iso.exec(text)) !== null) {
    const year = m[0].slice(0, 4);
    found.add(`${year}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`);
  }
  const monthDay = /\b(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\.?\s+(\d{1,2}),?\s+((?:19|20)\d{2})\b/gi;
  while ((m = monthDay.exec(text)) !== null) {
    const month = MONTHS[m[1].toLowerCase()];
    if (month) found.add(`${m[3]}-${month}-${m[2].padStart(2, "0")}`);
  }
  const dayMonth = /\b(\d{1,2})\s+(January|February|March|April|May|June|July|August|September|October|November|December)\s+((?:19|20)\d{2})\b/gi;
  while ((m = dayMonth.exec(text)) !== null) {
    const month = MONTHS[m[2].toLowerCase()];
    if (month) found.add(`${m[3]}-${month}-${m[1].padStart(2, "0")}`);
  }
  return [...found];
}

function hasNegation(text: string): boolean {
  return /\b(no|not|never|failed|without|false|denied|refuted)\b/i.test(text);
}

export function detectContradictions(
  investigationId: string,
  sources: EvidenceSource[]
): Contradiction[] {
  const usable = sources.filter((s) => s.policyStatus !== "block");
  const contradictions: Contradiction[] = [];
  for (let i = 0; i < usable.length; i++) {
    for (let j = i + 1; j < usable.length; j++) {
      const a = usable[i];
      const b = usable[j];
      if (!a.extractedClaim.trim() || !b.extractedClaim.trim()) continue;
      const tokensA = significantTokens(a.extractedClaim);
      const tokensB = significantTokens(b.extractedClaim);
      const shared = [...tokensA].filter((t) => tokensB.has(t));
      if (shared.length === 0) continue;

      const qtyA = extractQuantities(a.extractedClaim).map((q) => q.normalized).sort();
      const qtyB = extractQuantities(b.extractedClaim).map((q) => q.normalized).sort();
      const datesA = extractDates(a.extractedClaim).sort();
      const datesB = extractDates(b.extractedClaim).sort();
      const negA = hasNegation(a.extractedClaim);
      const negB = hasNegation(b.extractedClaim);

      const qtyConflict =
        qtyA.length > 0 && qtyB.length > 0 && qtyA.join(",") !== qtyB.join(",");
      const dateConflict =
        datesA.length > 0 && datesB.length > 0 && datesA.join(",") !== datesB.join(",");
      const polarityConflict = negA !== negB && shared.length >= 2;

      if (!qtyConflict && !dateConflict && !polarityConflict) continue;
      contradictions.push({
        id: `${investigationId}-con-${contradictions.length + 1}`,
        topic: `${a.domain} vs ${b.domain} (topic: ${shared[0]})`,
        claimA: a.extractedClaim,
        claimB: b.extractedClaim,
        status: "open",
      });
      break;
    }
  }
  return contradictions;
}

export function createRunSnapshot(
  inv: Investigation,
  sources: EvidenceSource[],
  timestampIso = new Date().toISOString()
): RunSnapshot {
  const diff = getInvestigationRealityDiff(inv, sources);
  return {
    id: `run-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    timestamp: timestampIso,
    divergenceScore: diff.divergenceScore,
    findingsCount: inv.findings.length,
    establishedCount: inv.findings.filter((f) => f.confidence === "established").length,
    probableCount: inv.findings.filter((f) => f.confidence === "probable").length,
    contradictionsCount: inv.contradictions.length,
    claim: inv.executiveSummary,
  };
}

export function analyzeLocalEvidence(
  inv: Investigation,
  attachedSources: EvidenceSource[]
): Investigation {
  const usable = attachedSources.filter((s) => s.policyStatus !== "block");
  if (usable.length === 0) {
    return {
      ...inv,
      executionMode: "unexecuted",
      lifecycleStage: "NEEDS_HUMAN_REVIEW",
      status: "paused",
      progress: 15,
      lastActivity: "Awaiting admissible sources",
      findings: [],
      contradictions: [],
      executiveSummary:
        "No allowed EvidenceSource records attached. Ingest workspace documents or approved URLs first.",
      conclusion: "Analysis unexecuted until at least one non-blocked source is ingested.",
    };
  }

  const domainMap = new Map<string, Set<string>>();
  for (const s of usable) {
    for (const tok of s.extractedClaim.toLowerCase().split(/[^a-z0-9]+/)) {
      if (tok.length < 5) continue;
      if (!domainMap.has(tok)) domainMap.set(tok, new Set());
      domainMap.get(tok)!.add(s.domain);
    }
  }

  const findings: Finding[] = usable.map((src, idx) => {
    let maxDomains = 1;
    for (const tok of src.extractedClaim.toLowerCase().split(/[^a-z0-9]+/)) {
      if (tok.length < 5) continue;
      maxDomains = Math.max(maxDomains, domainMap.get(tok)?.size ?? 1);
    }
    const flagged = src.policyStatus === "flag";
    const trust = src.trustScore ?? (src.reliability === "high" ? 84 : 52);
    const confidence: FindingConfidence =
      !flagged && maxDomains >= 2 && trust >= 70
        ? "established"
        : !flagged && trust >= 60
          ? "probable"
          : "unverified";

    const category: EpistemicCategory =
      confidence === "established"
        ? "verified_fact"
        : confidence === "probable"
          ? "supported_claim"
          : "unverified_claim";

    return {
      id: `${inv.id}-f${idx + 1}`,
      title: src.title,
      claim: src.extractedClaim,
      confidence,
      category,
      confidenceScore: trust,
      sourceIds: [src.id],
      notes: `Origin: ${src.domain} | SHA-256: ${(src.contentSha256 ?? sha256Hex(src.extractedClaim)).slice(0, 12)} | Policy: ${src.policyStatus}`,
    };
  });

  const contradictions = detectContradictions(inv.id, usable);

  return {
    ...inv,
    executionMode: "offline_deterministic",
    lifecycleStage: contradictions.length > 0 ? "NEEDS_HUMAN_REVIEW" : "SYNTHESIS",
    status: contradictions.length > 0 ? "paused" : "running",
    progress: contradictions.length > 0 ? 76 : 90,
    pipelineStage: 2,
    lastActivity: "Analyzed attributed sources",
    findings,
    contradictions,
    unresolvedQuestions:
      usable.length < 2
        ? ["Only one allowed source analyzed; add a second independent domain to verify."]
        : [],
    executiveSummary: `Analyzed ${usable.length} admissible source(s), producing ${findings.length} finding(s) and ${contradictions.length} open contradiction(s).`,
    conclusion:
      contradictions.length > 0
        ? "Contradiction detected between ingested sources; resolve before final lock."
        : `All ${findings.length} finding(s) consistent across ingested artifacts.`,
    stages: inv.stages.map((st) => ({ ...st, status: "completed", progress: 100 })),
  };
}

export const PIPELINE_STAGES: Array<{
  id: PipelineStageId;
  code: string;
  title: string;
  subtitle: string;
}> = [
  {
    id: 0,
    code: "00",
    title: "Baseline Local",
    subtitle: "Offline SQLite WAL snapshot & policy gate",
  },
  {
    id: 1,
    code: "01",
    title: "Geo-Search & Metadata",
    subtitle: "Regional node discovery & provenance crawl",
  },
  {
    id: 2,
    code: "02",
    title: "Deep Markdown & Size Diff",
    subtitle: "Cross-source spec & contradiction extraction",
  },
  {
    id: 3,
    code: "03",
    title: "Vision + Screenshots",
    subtitle: "Rendered proof verification & final consensus lock",
  },
];

export function bandForScore(score: number): DivergenceBand {
  const s = Math.max(0, Math.min(100, Math.round(score)));
  if (s <= 30) return "consensus";
  if (s <= 65) return "regional_shift";
  return "major_split";
}

export function resolvePipelineStage(inv: Investigation): PipelineStageId {
  if (inv.pipelineStage !== undefined) return inv.pipelineStage;
  if (inv.progress >= 95 || inv.status === "completed") return 3;
  if (inv.progress >= 65) return 2;
  if (inv.progress >= 35) return 1;
  return 0;
}

export function advancePipelineStage(
  inv: Investigation,
  explicitStage?: PipelineStageId
): Investigation {
  const current = resolvePipelineStage(inv);
  const nextStage: PipelineStageId =
    explicitStage !== undefined
      ? explicitStage
      : ((current >= 3 ? 0 : current + 1) as PipelineStageId);

  const stageProgressMap: Record<PipelineStageId, number> = {
    0: 25,
    1: 52,
    2: 78,
    3: 100,
  };
  const nextProgress = stageProgressMap[nextStage];
  const nextStatus: InvestigationStatus = nextStage === 3 ? "completed" : "running";

  const updatedStages = inv.stages.map((st, idx) => {
    const threshold = idx;
    if (nextStage === 3 || threshold < nextStage) {
      return { ...st, status: "completed" as const, progress: 100 };
    }
    if (threshold === nextStage) {
      return { ...st, status: "running" as const, progress: Math.min(92, nextProgress) };
    }
    return { ...st, status: "pending" as const, progress: 0 };
  });

  return {
    ...inv,
    pipelineStage: nextStage,
    progress: nextProgress,
    status: nextStatus,
    lastActivity: "Just now",
    stages: updatedStages,
  };
}

export function transitionInvestigationStatus(
  inv: Investigation,
  nextStatus: InvestigationStatus
): Investigation {
  if (nextStatus === "completed") {
    return {
      ...inv,
      status: "completed",
      progress: 100,
      pipelineStage: 3,
      lastActivity: "Just now",
      stages: inv.stages.map((s) => ({ ...s, status: "completed", progress: 100 })),
    };
  }
  return {
    ...inv,
    status: nextStatus,
    lastActivity: "Just now",
  };
}

export function computeRealityDivergenceLattice(diff: RealityDiffReport): LatticeGraph {
  const regions = diff.regionBreakdowns;
  const consensus = diff.globalConsensus;
  const blindSpots = diff.regionalBlindSpots;
  const totalConsensus = Math.max(1, consensus.length);

  const regionMap = new Map<string, RegionAnalysis>();
  for (const r of regions) {
    regionMap.set(r.code, r);
  }

  const consensusByCode = new Map<string, Set<number>>();
  const blindByCode = new Map<string, Set<number>>();
  const soloByCode = new Map<string, number>();

  for (const r of regions) {
    consensusByCode.set(r.code, new Set());
    blindByCode.set(r.code, new Set());
    soloByCode.set(r.code, 0);
  }

  consensus.forEach((point, idx) => {
    for (const c of point.regions) {
      consensusByCode.get(c)?.add(idx);
    }
  });

  blindSpots.forEach((b, idx) => {
    if (b.regions.length === 1) {
      const only = b.regions[0];
      soloByCode.set(only, (soloByCode.get(only) ?? 0) + 1);
    }
    for (const c of b.regions) {
      blindByCode.get(c)?.add(idx);
    }
  });

  const nodes: LatticeNode[] = regions.map((r) => {
    const dead = r.sentiment === "blocked" || Boolean(r.error);
    const align = (consensusByCode.get(r.code)?.size ?? 0) / totalConsensus;
    const soloCount = soloByCode.get(r.code) ?? 0;
    const soloShare = Math.min(1, soloCount / 3);
    const drift = dead ? 1 : Math.min(1, Math.max(0, 0.65 * (1 - align) + 0.35 * soloShare));

    return {
      code: r.code,
      nodeId: r.nodeId,
      regionName: r.regionName,
      sentiment: r.sentiment,
      drift: Number(drift.toFixed(4)),
      align: Number(align.toFixed(4)),
      soloCount,
      dead,
    };
  });

  const links: LatticeLink[] = [];
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const na = nodes[i];
      const nb = nodes[j];
      if (na.dead || nb.dead) continue;

      const cA = consensusByCode.get(na.code) ?? new Set<number>();
      const cB = consensusByCode.get(nb.code) ?? new Set<number>();
      let sharedC = 0;
      for (const idx of cA) {
        if (cB.has(idx)) sharedC++;
      }

      const bA = blindByCode.get(na.code) ?? new Set<number>();
      const bB = blindByCode.get(nb.code) ?? new Set<number>();
      let sharedB = 0;
      for (const idx of bA) {
        if (bB.has(idx)) sharedB++;
      }

      const ra = regionMap.get(na.code);
      const rb = regionMap.get(nb.code);
      const sameSentiment = ra && rb && ra.sentiment === rb.sentiment ? 1 : 0;

      const entA = new Set((ra?.keyEntities ?? []).map((e) => e.toLowerCase()));
      const entB = new Set((rb?.keyEntities ?? []).map((e) => e.toLowerCase()));
      let sharedEnt = 0;
      for (const e of entA) {
        if (entB.has(e)) sharedEnt++;
      }
      const unionEnt = Math.max(1, entA.size + entB.size - sharedEnt);
      const entOverlap = sharedEnt / unionEnt;

      const rawAffinity =
        0.55 * (sharedC / totalConsensus) +
        0.15 * (sharedB / Math.max(1, blindSpots.length)) +
        0.15 * sameSentiment +
        0.15 * entOverlap;

      const affinity = Math.min(1, Math.max(0, Number(rawAffinity.toFixed(4))));
      const kind: LatticeLink["kind"] =
        affinity >= 0.66 ? "sync" : affinity >= 0.42 ? "drift" : "split";

      links.push({ a: na.code, b: nb.code, affinity, kind });
    }
  }

  return { nodes, links };
}

export function getInvestigationRealityDiff(
  inv: Investigation | null | undefined,
  attachedSources: EvidenceSource[] = []
): RealityDiffReport {
  if (!inv) {
    return {
      investigationId: "",
      stage: 0,
      stageName: "00 · No Investigation",
      executionMode: "unexecuted",
      divergenceScore: 0,
      divergenceBand: "consensus",
      globalConsensus: [],
      regionalBlindSpots: [],
      regionBreakdowns: [],
      summary:
        "Create an investigation to begin. SOLEXA starts empty and generates nothing until you add your own sources.",
      stageNotes: [],
    };
  }

  const invSources = attachedSources.filter((s) => s.investigationId === inv.id);
  if (invSources.length === 0 && inv.findings.length === 0) {
    return {
      investigationId: inv.id,
      stage: resolvePipelineStage(inv),
      stageName: "00 · Unexecuted (Awaiting Sources)",
      executionMode: "unexecuted",
      divergenceScore: 0,
      divergenceBand: "consensus",
      globalConsensus: [],
      regionalBlindSpots: [
        {
          point: "No attributed evidence sources ingested yet.",
          regions: ["LOCAL"],
          whyItMatters:
            "SOLEXA does not fabricate provenance nodes or confidence scores before evidence is ingested.",
          sourceUrls: [],
        },
      ],
      regionBreakdowns: [
        {
          nodeId: `node-local-${inv.id}`,
          code: "LOCAL",
          regionName: "Local Workspace",
          sentiment: "mixed",
          headlineFraming: `${inv.name}: awaiting evidence ingestion`,
          translatedTakeaways: [
            "Open the Sources tab to ingest local text/documents or URLs and run deterministic analysis.",
          ],
          keyEntities: [],
          pricesOrSpecs: { execution_mode: "unexecuted" },
          sources: [],
          rawPayload: {
            investigationId: inv.id,
            executionMode: "unexecuted",
            sourcesCount: 0,
          },
        },
      ],
      summary:
        "Not yet executed: ingest workspace text/files or policy-approved URLs in the Sources tab to generate attributed evidence nodes.",
      stageNotes: inv.unresolvedQuestions,
    };
  }

  const breakdowns: RegionAnalysis[] = invSources.map((s, idx) => ({
    nodeId: `node-src-${s.id}`,
    code: `S${String(idx + 1).padStart(2, "0")}`,
    regionName: s.domain,
    sentiment:
      s.policyStatus === "block"
        ? "blocked"
        : s.policyStatus === "flag"
          ? "skeptical"
          : (s.trustScore ?? 75) >= 70
            ? "positive"
            : "mixed",
    headlineFraming: s.extractedClaim,
    translatedTakeaways: [
      `SHA-256: ${(s.contentSha256 ?? "").slice(0, 12)} | Policy: ${s.policyStatus}`,
    ],
    keyEntities: [s.publisher, s.domain],
    pricesOrSpecs: { policy: s.policyStatus, trust: String(s.trustScore ?? 75) },
    sources: [{ title: s.title, url: s.locator ?? s.domain, reliability: s.reliability }],
    rawPayload: {
      sourceId: s.id,
      sha256: s.contentSha256,
      policyStatus: s.policyStatus,
    },
  }));

  const flagged = breakdowns.filter(
    (b) => b.sentiment === "skeptical" || b.sentiment === "blocked" || b.sentiment === "negative"
  ).length;
  const score = Math.min(95, (flagged + inv.contradictions.length) * 32);
  return {
    investigationId: inv.id,
    stage: resolvePipelineStage(inv),
    stageName: inv.lifecycleStage ?? "02 · Attributed Evidence Analysis",
    executionMode: inv.executionMode ?? "offline_deterministic",
    divergenceScore: score,
    divergenceBand: bandForScore(score),
    globalConsensus: inv.findings
      .filter((f) => f.confidence === "established" || f.confidence === "probable")
      .map((f) => ({
        point: f.claim,
        regions: breakdowns
          .filter((b) => f.sourceIds.some((sid) => b.nodeId === `node-src-${sid}`))
          .map((b) => b.code),
      })),
    regionalBlindSpots: inv.contradictions.map((c) => ({
      point: c.topic,
      regions: ["DIFF"],
      whyItMatters: `${c.claimA} vs ${c.claimB}`,
      sourceUrls: [],
    })),
    regionBreakdowns: breakdowns,
    summary: inv.executiveSummary,
    stageNotes: inv.unresolvedQuestions,
  };
}

export function getInvestigationGeoGraph(
  inv: Investigation | null | undefined,
  attachedSources: EvidenceSource[] = []
): GeoGraphData {
  if (!inv) {
    return { nodes: [], arcs: [] };
  }

  const hubId = `node-local-${inv.id}`;
  const invSources = attachedSources.filter((s) => s.investigationId === inv.id);
  const hub: GeoNode = {
    id: hubId,
    label: inv.name,
    region: "Local Workspace",
    lat: 0,
    lon: 0,
    kind: "core",
    status:
      inv.findings.length > 0 ? "active" : invSources.length > 0 ? "probable" : "unexecuted",
    detail:
      invSources.length === 0
        ? "Awaiting local document or URL ingestion"
        : `${invSources.length} attributed source(s) · ${inv.findings.length} finding(s)`,
    confidenceScore: inv.findings.length > 0 ? 84 : 0,
  };
  const nodes: GeoNode[] = [hub];
  const arcs: GeoArc[] = [];
  invSources.forEach((s, idx) => {
    const nodeId = `node-src-${s.id}`;
    nodes.push({
      id: nodeId,
      label: s.title,
      region: s.domain,
      lat: ((idx * 29) % 100) - 45,
      lon: ((idx * 63) % 280) - 140,
      kind: s.policyStatus === "block" ? "contradiction" : "source",
      status: s.policyStatus === "allow" ? "established" : "disputed",
      detail: s.extractedClaim,
      confidenceScore: s.trustScore ?? 75,
    });
    arcs.push({
      id: `arc-real-${idx}`,
      fromId: nodeId,
      toId: hubId,
      kind: s.policyStatus === "allow" ? "corroboration" : "contradiction",
      label: s.domain,
    });
  });
  return { nodes, arcs };
}
