import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type { Theme } from "../lib/theme";
import {
  PIPELINE_STAGES,
  evaluateSourceAgainstPolicies,
  getInvestigationGeoGraph,
  getInvestigationRealityDiff,
  type ActivityEvent,
  type EvidenceSource,
  type ExtensionItem,
  type FindingConfidence,
  type Investigation,
  type LocalModel,
  type PipelineStageId,
  type PolicyAction,
  type Researcher,
  type SourcePolicyRule,
  type SystemResources,
} from "../lib/solexaEngine";
import { EarthGraphCanvas } from "./EarthGraphCanvas";
import { DivergenceReactor } from "./DivergenceReactor";
import { RealityDiffPanel } from "./RealityDiffPanel";
import { JurySimulationPanel, ProofVaultPanel } from "./PowerCommandTabs";
import {
  applyTimelineSnapshot,
  getGeoCaptureComparisons,
  getInvestigationTimeline,
  mergeMobilePinsIntoDiff,
  mergeMobilePinsIntoGraph,
  simulateCounterfactualReality,
  simulatePolicyDryRun,
  type MobileFieldPin,
} from "../lib/solexaPowerFeatures";
import type { IngestSourceInput } from "../App";
import { DOCUMENT_FILE_ACCEPT, readDocumentFile } from "../lib/documentReaders";
import { translate } from "../lib/i18n";
import type { WorkspaceLayout } from "../lib/backup";
import { SolexaLogoHorizontal } from "./SolexaBrand";
import { AboutInfoButton } from "./InfoButton";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Cpu,
  FileText,
  FlaskConical,
  Globe2,
  Keyboard,
  LayoutGrid,
  Pause,
  Play,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  SplitSquareHorizontal,
  Square,
  Trash2,
  Upload,
  Volume2,
  X,
} from "lucide-react";

type WorkspaceTab =
  | "earth"
  | "diff"
  | "jury"
  | "vault"
  | "findings"
  | "stages"
  | "sources"
  | "policies"
  | "report";

type WorkspacePresetId = "investigation" | "evidence" | "verification" | "full";

interface WorkspacePreset {
  id: WorkspacePresetId;
  label: string;
  hint: string;
  tabs: WorkspaceTab[];
  defaultTab: WorkspaceTab;
}

// Workspace presets (like Illustrator workspaces): each one shows the panels a task needs.
const WORKSPACES: WorkspacePreset[] = [
  {
    id: "investigation",
    label: "Investigation",
    hint: "3D Earth & Graph, Findings, Stages and Report",
    tabs: ["earth", "findings", "stages", "report"],
    defaultTab: "earth",
  },
  {
    id: "evidence",
    label: "Evidence",
    hint: "Sources, Source Policies, Findings and Report",
    tabs: ["sources", "policies", "findings", "report"],
    defaultTab: "sources",
  },
  {
    id: "verification",
    label: "Verification",
    hint: "Reality Diff, Jury & Simulation, Proof Vault and Findings",
    tabs: ["diff", "jury", "vault", "findings"],
    defaultTab: "diff",
  },
  {
    id: "full",
    label: "All Panels",
    hint: "Every panel in one workspace",
    tabs: ["earth", "diff", "jury", "vault", "findings", "stages", "sources", "policies", "report"],
    defaultTab: "earth",
  },
];

const WORKSPACE_STORAGE_KEY = "solexa.workspace.v1";

export function SolexaWorkspace({
  language = "en",
  activeTheme,
  isNativeDesktop = false,
  investigations,
  activeInvestigationId,
  onSelectInvestigation,
  onCreateInvestigation,
  onTransitionInvestigation,
  onAdvanceStage,
  sources,
  onIngestSource,
  onRunAnalysis,
  policyRules,
  onAddPolicyRule,
  onTogglePolicyRule,
  onDeletePolicyRule,
  researchers,
  extensions,
  onToggleExtension,
  models,
  resources,
  activity,
  mobileFieldPins = [],
  workspaceLayouts = {},
  onLayoutChange,
  onOpenThemeStudio,
  onOpenSettings,
}: {
  language?: string;
  activeTheme: Theme;
  isNativeDesktop?: boolean;
  investigations: Investigation[];
  activeInvestigationId: string;
  onSelectInvestigation: (id: string) => void;
  onCreateInvestigation: (input: {
    name: string;
    objective: string;
    instructions: string;
    profile: Investigation["profile"];
    modelId: string;
    researchers: string[];
  }) => void;
  onTransitionInvestigation: (id: string, status: Investigation["status"]) => void;
  onAdvanceStage: (id: string, stage?: PipelineStageId) => void;
  sources: EvidenceSource[];
  onIngestSource?: (
    input: IngestSourceInput
  ) => Promise<{ ok: boolean; error?: string; source?: EvidenceSource }>;
  onRunAnalysis?: (investigationId: string) => void | Promise<void>;
  policyRules: SourcePolicyRule[];
  onAddPolicyRule: (rule: Omit<SourcePolicyRule, "id">) => void;
  onTogglePolicyRule: (id: string) => void;
  onDeletePolicyRule: (id: string) => void;
  researchers: Researcher[];
  extensions: ExtensionItem[];
  onToggleExtension: (id: string) => void;
  models: LocalModel[];
  resources: SystemResources;
  activity: ActivityEvent[];
  mobileFieldPins?: MobileFieldPin[];
  workspaceLayouts?: Record<string, WorkspaceLayout>;
  onLayoutChange?: (investigationId: string, workspaceId: string, tab: string) => void;
  onOpenThemeStudio: () => void;
  onOpenSettings?: () => void;
}) {
  const t = (key: string, vars?: Record<string, string | number>) =>
    translate(language, key, vars);
  const [workspaceId, setWorkspaceId] = useState<WorkspacePresetId>(() => {
    if (typeof window === "undefined") return "investigation";
    const saved = window.localStorage.getItem(WORKSPACE_STORAGE_KEY);
    return WORKSPACES.some((w) => w.id === saved)
      ? (saved as WorkspacePresetId)
      : "investigation";
  });
  const activeWorkspace = WORKSPACES.find((w) => w.id === workspaceId) ?? WORKSPACES[0];
  const [tab, setTab] = useState<WorkspaceTab>(activeWorkspace.defaultTab);
  const [globeExpanded, setGlobeExpanded] = useState(false);
  const [splitCompare, setSplitCompare] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedArcId, setSelectedArcId] = useState<string | null>(null);
  const [quarantinedNodeIds, setQuarantinedNodeIds] = useState<string[]>([]);
  const [timelineIdx, setTimelineIdx] = useState<number>(0);
  const [isTimelineLive, setIsTimelineLive] = useState<boolean>(true);
  const [searchInv, setSearchInv] = useState("");
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [newObjective, setNewObjective] = useState("");
  const [newProfile, setNewProfile] = useState<Investigation["profile"]>("Deep Verification");
  const [createError, setCreateError] = useState<string | null>(null);

  const [ingestMode, setIngestMode] = useState<IngestSourceInput["mode"]>("local_text");
  const [ingestTitle, setIngestTitle] = useState("");
  const [ingestOrigin, setIngestOrigin] = useState("workspace.local");
  const [ingestBody, setIngestBody] = useState("");
  const [ingestFeedback, setIngestFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const [evalUrl, setEvalUrl] = useState("https://example.com");
  const [ruleLabel, setRuleLabel] = useState("");
  const [rulePattern, setRulePattern] = useState("");
  const [ruleAction, setRuleAction] = useState<PolicyAction>("flag");

  const [speaking, setSpeaking] = useState(false);
  const [confirmExtId, setConfirmExtId] = useState<string | null>(null);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const searchRef = useRef<HTMLInputElement | null>(null);

  const activeInv =
    investigations.find((i) => i.id === activeInvestigationId) ?? investigations[0];

  // Restore the saved panel layout for the selected investigation.
  useEffect(() => {
    if (!activeInv) return;
    const saved = workspaceLayouts[activeInv.id];
    if (!saved) return;
    const preset = WORKSPACES.find((w) => w.id === saved.workspaceId);
    if (preset) {
      setWorkspaceId(preset.id);
      if (preset.tabs.includes(saved.tab as WorkspaceTab)) {
        setTab(saved.tab as WorkspaceTab);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeInv?.id]);

  // Keyboard shortcuts for fast navigation. Typing inside fields is never intercepted.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "?") {
        e.preventDefault();
        setShowShortcuts((v) => !v);
        return;
      }
      if (e.key === "n") {
        e.preventDefault();
        setCreating((v) => !v);
        return;
      }
      if (!activeInv) return;
      if (e.key === "s" || e.key === "/") {
        e.preventDefault();
        searchRef.current?.focus();
        return;
      }
      if (e.key === "r" && onRunAnalysis) {
        e.preventDefault();
        void onRunAnalysis(activeInv.id);
        return;
      }
      if (/^[1-9]$/.test(e.key)) {
        const idx = Number(e.key) - 1;
        const nextTab = activeWorkspace.tabs[idx];
        if (nextTab) {
          setTab(nextTab);
          onLayoutChange?.(activeInv.id, workspaceId, nextTab);
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeInv?.id, activeWorkspace, workspaceId, onRunAnalysis]);

  const visibleSources = useMemo(() => {
    if (!activeInv) return [];
    return sources.filter((s) => s.investigationId === activeInv.id);
  }, [activeInv, sources]);

  const baseGeoGraph = useMemo(
    () => mergeMobilePinsIntoGraph(getInvestigationGeoGraph(activeInv, sources), mobileFieldPins),
    [activeInv, sources, mobileFieldPins]
  );
  const baseRealityDiff = useMemo(
    () => mergeMobilePinsIntoDiff(getInvestigationRealityDiff(activeInv, sources), mobileFieldPins),
    [activeInv, sources, mobileFieldPins]
  );

  const timelineFrames = useMemo(() => getInvestigationTimeline(activeInv), [activeInv]);
  const activeFrame = timelineFrames[timelineIdx] ?? timelineFrames[timelineFrames.length - 1];

  const timelineSnapshot = useMemo(() => {
    if (isTimelineLive || !activeFrame) {
      return { diff: baseRealityDiff, graph: baseGeoGraph };
    }
    return applyTimelineSnapshot(baseRealityDiff, baseGeoGraph, activeFrame);
  }, [isTimelineLive, activeFrame, baseRealityDiff, baseGeoGraph]);

  const baselineSnapshot = useMemo(
    () =>
      timelineFrames[0]
        ? applyTimelineSnapshot(baseRealityDiff, baseGeoGraph, timelineFrames[0])
        : { diff: baseRealityDiff, graph: baseGeoGraph },
    [baseRealityDiff, baseGeoGraph, timelineFrames]
  );

  const counterfactualResult = useMemo(
    () => simulateCounterfactualReality(activeInv, timelineSnapshot.diff, quarantinedNodeIds),
    [activeInv, timelineSnapshot.diff, quarantinedNodeIds]
  );

  const geoGraph = timelineSnapshot.graph;
  const realityDiff = counterfactualResult.adjustedDiff;
  const geoCaptures = useMemo(() => getGeoCaptureComparisons(activeInv), [activeInv]);

  function handleSelectWorkspace(id: WorkspacePresetId) {
    const next = WORKSPACES.find((w) => w.id === id);
    if (!next) return;
    setWorkspaceId(id);
    const nextTab = next.tabs.includes(tab) ? tab : next.defaultTab;
    if (!next.tabs.includes(tab)) {
      setTab(nextTab);
    }
    if (activeInv) {
      onLayoutChange?.(activeInv.id, id, nextTab);
    }
    try {
      window.localStorage.setItem(WORKSPACE_STORAGE_KEY, id);
    } catch {
      // Ignore storage errors
    }
  }

  function handleSelectTab(nextTab: WorkspaceTab) {
    setTab(nextTab);
    if (activeInv) {
      onLayoutChange?.(activeInv.id, workspaceId, nextTab);
    }
  }

  async function handleDocumentFile(file: File) {
    try {
      const res = await readDocumentFile(file);
      setIngestMode("local_text");
      setIngestTitle(res.title);
      setIngestOrigin("workspace.local");
      setIngestBody(res.text);
      setIngestFeedback({
        ok: true,
        message: t("docs.fileLoaded", { name: res.title, chars: res.text.length }),
      });
    } catch (err) {
      setIngestFeedback({
        ok: false,
        message: t("docs.fileFailed", {
          error: err instanceof Error ? err.message : String(err),
        }),
      });
    }
  }

  function handleToggleQuarantineNode(nodeId: string) {
    setQuarantinedNodeIds((prev) =>
      prev.includes(nodeId) ? prev.filter((id) => id !== nodeId) : [...prev, nodeId]
    );
  }

  const filteredInvestigations = useMemo(() => {
    const q = searchInv.trim().toLowerCase();
    return investigations.filter(
      (inv) =>
        inv.status !== "archived" &&
        (!q ||
          inv.name.toLowerCase().includes(q) ||
          inv.objective.toLowerCase().includes(q))
    );
  }, [investigations, searchInv]);

  const policyEval = useMemo(
    () => evaluateSourceAgainstPolicies(evalUrl, policyRules),
    [evalUrl, policyRules]
  );

  const policyDryRun = useMemo(
    () =>
      simulatePolicyDryRun(
        {
          pattern: rulePattern,
          action: ruleAction,
          priority: policyRules.length + 1,
        },
        policyRules,
        sources,
        investigations
      ),
    [rulePattern, ruleAction, policyRules, sources, investigations]
  );

  function handleCreateSubmit(e: FormEvent) {
    e.preventDefault();
    if (!newName.trim() || !newObjective.trim()) {
      setCreateError("Provide both an investigation name and objective.");
      return;
    }
    onCreateInvestigation({
      name: newName,
      objective: newObjective,
      instructions: "Gather primary evidence and score factual confidence.",
      profile: newProfile,
      modelId: models[0]?.id || "deterministic-core",
      researchers: researchers.slice(0, 2).map((r) => r.name),
    });
    setNewName("");
    setNewObjective("");
    setCreateError(null);
    setCreating(false);
  }

  async function handleIngestSubmit(e: FormEvent) {
    e.preventDefault();
    if (!onIngestSource || !activeInv) return;
    setIngestFeedback(null);
    const res = await onIngestSource({
      investigationId: activeInv.id,
      mode: ingestMode,
      title: ingestTitle,
      originOrUrl: ingestOrigin,
      rawText: ingestBody,
    });
    if (!res.ok) {
      setIngestFeedback({ ok: false, message: res.error ?? "Ingestion rejected." });
      return;
    }
    setIngestTitle("");
    setIngestBody("");
    setIngestFeedback({
      ok: true,
      message: `Ingested "${res.source?.title}" (SHA-256 ${(res.source?.contentSha256 ?? "").slice(0, 12)}, policy: ${res.source?.policyStatus}).`,
    });
  }

  function handleRuleFormAdd(e: FormEvent) {
    e.preventDefault();
    if (!ruleLabel.trim() || !rulePattern.trim()) return;
    onAddPolicyRule({
      label: ruleLabel.trim(),
      scope: "global",
      targetType: "domain",
      pattern: rulePattern.trim(),
      action: ruleAction,
      priority: policyRules.length + 1,
      minTrustScore: 70,
      enabled: true,
    });
    setRuleLabel("");
    setRulePattern("");
  }

  function toggleSpeech(text: string) {
    if (speaking) {
      window.speechSynthesis?.cancel?.();
      setSpeaking(false);
      return;
    }
    setSpeaking(true);
    try {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        const utter = new SpeechSynthesisUtterance(text);
        utter.onend = () => setSpeaking(false);
        utter.onerror = () => setSpeaking(false);
        window.speechSynthesis.speak(utter);
      }
    } catch {
      // Headless fallback
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 lg:flex-row">
      {/* Left Rail: Spatial Investigation Navigator */}
      <aside className="solexa-surface flex w-full shrink-0 flex-col gap-3.5 rounded-2xl p-4 lg:w-72">
        <div className="flex items-center justify-between gap-2 border-b border-line/70 pb-3">
          <SolexaLogoHorizontal className="h-5 w-auto" />
        </div>
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold tracking-tight text-ink">
              Investigations
            </div>
            <div className="truncate text-[11px] text-muted tabular-nums">
              {filteredInvestigations.length} active · local audit
            </div>
          </div>
          <button
            type="button"
            onClick={() => setCreating((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg bg-amber px-2.5 py-1.5 text-xs font-semibold text-onaccent whitespace-nowrap shadow-sm transition-opacity hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5" />
            New
          </button>
        </div>

        <div className="relative">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            ref={searchRef}
            type="search"
            value={searchInv}
            onChange={(e) => setSearchInv(e.target.value)}
            placeholder="Search investigations..."
            aria-label="Search investigations"
            className="solexa-inset w-full rounded-lg py-1.5 pl-8 pr-2.5 text-xs text-ink placeholder:text-muted/60"
          />
        </div>

        <div className="flex max-h-60 flex-col gap-2 overflow-y-auto pr-0.5 lg:max-h-none lg:flex-1">
          {filteredInvestigations.length === 0 ? (
            <div className="solexa-inset rounded-xl p-3 text-[11px] leading-relaxed text-muted">
              No investigations yet. Click <span className="font-semibold text-amber">New</span> to create your first one.
            </div>
          ) : null}
          {filteredInvestigations.map((inv) => {
            const isSelected = activeInv?.id === inv.id;
            return (
              <button
                key={inv.id}
                type="button"
                onClick={() => onSelectInvestigation(inv.id)}
                aria-pressed={isSelected}
                className={`rounded-xl border p-3 text-left transition-all ${
                  isSelected
                    ? "border-amber/70 bg-amber/10 shadow-sm"
                    : "solexa-inset hover:border-line hover:bg-panel/60"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-semibold text-ink">{inv.name}</span>
                  <span
                    className={`shrink-0 font-mono text-[10px] capitalize ${statusColor(inv.status)}`}
                  >
                    {inv.status}
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-muted">
                  {inv.objective}
                </p>
                <div className="mt-2.5 space-y-1.5">
                  <div className="h-1 w-full overflow-hidden rounded-full bg-graphite">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${inv.progress}%`,
                        backgroundColor:
                          inv.status === "completed" ? "var(--t-ok)" : "var(--t-accent)",
                      }}
                    />
                  </div>
                  <div className="flex items-center justify-between font-mono text-[10px] text-muted tabular-nums">
                    <span>{inv.progress}%</span>
                    <span>{inv.lastActivity}</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="border-t border-line/70 pt-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-muted">Active researchers</span>
            <span className="font-mono text-ink tabular-nums">
              {researchers.filter((r) => r.status === "active").length}/{researchers.length}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5 border-t border-line/70 pt-3">
          {onOpenSettings ? (
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Settings"
              className="solexa-inset inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-ink transition-colors hover:border-amber hover:text-amber"
            >
              <Settings className="h-3.5 w-3.5 text-amber" />
              Settings
            </button>
          ) : null}
          <AboutInfoButton language={language} />
        </div>
      </aside>

      {/* Center Stage: 2026 Spatial Investigation Command Center */}
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        {creating ? (
          <form
            onSubmit={handleCreateSubmit}
            className="solexa-elevated rounded-2xl p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-ink">Create Investigation</h2>
              <button
                type="button"
                onClick={() => setCreating(false)}
                className="text-xs text-muted hover:text-ink"
              >
                Cancel
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-xs text-muted">Investigation title</span>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Firmware Signature Audit"
                  className="solexa-inset w-full rounded-lg px-3 py-1.5 text-xs text-ink"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-muted">Verification profile</span>
                <select
                  value={newProfile}
                  onChange={(e) => setNewProfile(e.target.value as Investigation["profile"])}
                  className="solexa-inset w-full rounded-lg px-3 py-1.5 text-xs text-ink"
                >
                  <option value="Deep Verification">Deep Verification</option>
                  <option value="Rapid Triage">Rapid Triage</option>
                  <option value="Compliance Audit">Compliance Audit</option>
                </select>
              </label>
            </div>
            <label className="block space-y-1">
              <span className="text-xs text-muted">Objective</span>
              <textarea
                rows={2}
                value={newObjective}
                onChange={(e) => setNewObjective(e.target.value)}
                placeholder="State the core question and verification criteria..."
                className="solexa-inset w-full rounded-lg px-3 py-1.5 text-xs text-ink"
              />
            </label>
            {createError ? <p className="text-xs text-rose">{createError}</p> : null}
            <div className="flex justify-end">
              <button
                type="submit"
                className="rounded-lg bg-amber px-4 py-1.5 text-xs font-semibold text-onaccent shadow-sm hover:opacity-90"
              >
                Launch investigation
              </button>
            </div>
          </form>
        ) : null}

        {!activeInv && !creating ? (
          <div className="solexa-surface flex flex-1 flex-col items-center justify-center gap-3 rounded-2xl p-8 text-center">
            <ShieldCheck className="h-8 w-8 text-amber" aria-hidden="true" />
            <h2 className="text-base font-semibold text-ink">No investigations yet</h2>
            <p className="max-w-md text-xs leading-relaxed text-muted">
              SOLEXA starts empty. Nothing is shown until you create an investigation and add your own evidence sources.
            </p>
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber px-3.5 py-2 text-xs font-semibold text-onaccent shadow-sm hover:opacity-90"
            >
              <Plus className="h-3.5 w-3.5" />
              New Investigation
            </button>
          </div>
        ) : null}

        {activeInv ? (
          <>
            {/* Investigation Header & Spatial Navigation Bar */}
            <div className="solexa-surface rounded-2xl p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
                <div className="min-w-0 w-full sm:w-auto sm:flex-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h1 className="text-base font-semibold tracking-tight text-ink">
                      {activeInv.name}
                    </h1>
                    <span
                      className={`font-mono text-[11px] font-medium capitalize ${statusColor(
                        activeInv.status
                      )}`}
                    >
                      {activeInv.status}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted">{activeInv.objective}</p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                    <span>{activeInv.profile}</span>
                    <span className="font-mono text-ink tabular-nums">
                      {activeInv.progress}% complete
                    </span>
                    <span className="min-w-0">{activeInv.researchers.join(", ")}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {activeInv.status === "running" ? (
                    <button
                      type="button"
                      onClick={() => onTransitionInvestigation(activeInv.id, "paused")}
                      className="solexa-inset inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-ink hover:border-amber"
                    >
                      <Pause className="h-3.5 w-3.5" />
                      Pause
                    </button>
                  ) : activeInv.status !== "completed" ? (
                    <button
                      type="button"
                      onClick={() => onTransitionInvestigation(activeInv.id, "running")}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-amber px-3 py-1.5 text-xs font-semibold text-onaccent shadow-sm hover:opacity-90"
                    >
                      <Play className="h-3.5 w-3.5" />
                      Resume
                    </button>
                  ) : null}

                  {activeInv.status !== "completed" ? (
                    <button
                      type="button"
                      onClick={() => onTransitionInvestigation(activeInv.id, "completed")}
                      className="solexa-inset inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-teal hover:border-teal"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Mark complete
                    </button>
                  ) : null}

                  {activeInv.status === "running" ? (
                    <button
                      type="button"
                      onClick={() => onTransitionInvestigation(activeInv.id, "stopped")}
                      className="solexa-inset inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-rose hover:border-rose"
                    >
                      <Square className="h-3.5 w-3.5" />
                      Stop
                    </button>
                  ) : null}
                </div>
              </div>

              {/* Workspace Presets: swap the visible panels for the current task */}
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-muted">
                  <LayoutGrid className="h-3.5 w-3.5 text-amber" aria-hidden="true" />
                  Workspace
                </span>
                <div className="flex flex-wrap gap-1" role="tablist" aria-label="Workspace presets">
                  {WORKSPACES.map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      role="tab"
                      title={w.hint}
                      aria-selected={workspaceId === w.id}
                      onClick={() => handleSelectWorkspace(w.id)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                        workspaceId === w.id
                          ? "border border-amber/70 bg-amber/10 text-amber"
                          : "border border-transparent text-muted hover:bg-panel/60 hover:text-ink"
                      }`}
                    >
                      {w.label}
                    </button>
                  ))}
                </div>
                <span className="hidden text-[11px] text-muted md:inline">{activeWorkspace.hint}</span>
                <button
                  type="button"
                  onClick={() => setShowShortcuts(true)}
                  className="solexa-inset ml-auto inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-muted hover:border-amber hover:text-amber"
                >
                  <Keyboard className="h-3.5 w-3.5 text-amber" aria-hidden="true" />
                  {t("shortcuts.button")}
                </button>
              </div>

              {/* Workspace Sub-tabs (filtered by the active workspace preset) */}
              <div className="solexa-inset mt-2 flex flex-wrap gap-1 rounded-xl p-1">
                {(
                  [
                    { id: "earth", label: "3D Earth & Graph", icon: Globe2 },
                    { id: "diff", label: "Reality Diff & Payloads", icon: Activity },
                    { id: "jury", label: "Jury & Simulation", icon: FlaskConical },
                    { id: "vault", label: "Proof Vault & Diff", icon: ShieldCheck },
                    { id: "findings", label: `Findings (${activeInv.findings.length})` },
                    { id: "stages", label: `Stages (${activeInv.stages.length})` },
                    { id: "sources", label: `Sources (${visibleSources.length})` },
                    { id: "policies", label: `Source Policies (${policyRules.length})` },
                    { id: "report", label: "Report & Speech" },
                  ] as Array<{ id: WorkspaceTab; label: string; icon?: typeof Globe2 }>
                )
                  .filter((item) => activeWorkspace.tabs.includes(item.id))
                  .map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectTab(item.id)}
                      aria-pressed={tab === item.id}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-all ${
                        tab === item.id
                          ? "bg-amber text-onaccent shadow-sm"
                          : "text-muted hover:bg-panel/60 hover:text-ink"
                      }`}
                    >
                      {Icon ? <Icon className="h-3.5 w-3.5" /> : null}
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Workspace Stage */}
            {tab === "earth" ? (
              <div className="flex flex-1 flex-col gap-4">
                {splitCompare ? (
                  <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
                    <EarthGraphCanvas
                      theme={activeTheme}
                      graph={baselineSnapshot.graph}
                      selectedNodeId={selectedNodeId}
                      onSelectNodeId={setSelectedNodeId}
                      compact
                      title="Baseline T0"
                    />
                    <EarthGraphCanvas
                      theme={activeTheme}
                      graph={geoGraph}
                      selectedNodeId={selectedNodeId}
                      onSelectNodeId={setSelectedNodeId}
                      quarantinedNodeIds={quarantinedNodeIds}
                      selectedArcId={selectedArcId}
                      onSelectArcId={setSelectedArcId}
                      compact
                      title={
                        quarantinedNodeIds.length > 0
                          ? `Counterfactual (${quarantinedNodeIds.length})`
                          : isTimelineLive
                            ? "Live Telemetry"
                            : activeFrame?.id.toUpperCase() ?? "Frame"
                      }
                    />
                  </div>
                ) : (
                  <EarthGraphCanvas
                    theme={activeTheme}
                    graph={geoGraph}
                    selectedNodeId={selectedNodeId}
                    onSelectNodeId={setSelectedNodeId}
                    quarantinedNodeIds={quarantinedNodeIds}
                    selectedArcId={selectedArcId}
                    onSelectArcId={setSelectedArcId}
                    expanded={globeExpanded}
                    onToggleExpand={() => setGlobeExpanded((v) => !v)}
                  />
                )}

                {/* 4D Time-Travel Narrative Scrubber + Split Compare Bar */}
                <section className="solexa-surface rounded-2xl p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Clock3 className="h-4 w-4 text-amber" aria-hidden="true" />
                      <span className="text-xs font-semibold text-ink">
                        4D Time-Travel Narrative Scrubber
                      </span>
                      <span className="font-mono text-[11px] text-teal tabular-nums">
                        {isTimelineLive ? "Live Telemetry" : activeFrame?.label}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setIsTimelineLive(true)}
                        aria-pressed={isTimelineLive}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap ${
                          isTimelineLive
                            ? "border-teal bg-teal/10 text-teal"
                            : "border-line text-muted hover:text-ink"
                        }`}
                      >
                        Live Lock
                      </button>
                      <button
                        type="button"
                        onClick={() => setSplitCompare((v) => !v)}
                        aria-pressed={splitCompare}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap ${
                          splitCompare
                            ? "border-amber bg-amber/12 text-amber"
                            : "border-line text-ink hover:border-amber"
                        }`}
                      >
                        <SplitSquareHorizontal className="h-3.5 w-3.5" />
                        {splitCompare ? "Single Globe" : "Split Compare"}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
                    {timelineFrames.map((frame) => {
                      const active = !isTimelineLive && timelineIdx === frame.index;
                      return (
                        <button
                          key={frame.id}
                          type="button"
                          onClick={() => {
                            setIsTimelineLive(false);
                            setTimelineIdx(frame.index);
                          }}
                          aria-pressed={active}
                          className={`rounded-lg border px-2.5 py-1.5 text-left transition-colors ${
                            active
                              ? "border-amber bg-amber/12"
                              : "solexa-inset hover:border-amber/60"
                          }`}
                        >
                          <div className="flex items-center justify-between font-mono text-[10px] tabular-nums">
                            <span className={active ? "font-semibold text-amber" : "text-ink"}>
                              {frame.id.toUpperCase()}
                            </span>
                            <span
                              className={
                                frame.divergenceScore >= 65
                                  ? "text-rose"
                                  : frame.divergenceScore >= 35
                                    ? "text-amber"
                                    : "text-teal"
                              }
                            >
                              {frame.divergenceScore}
                            </span>
                          </div>
                          <div className="truncate text-[10px] text-muted">{frame.timestampLabel}</div>
                        </button>
                      );
                    })}
                  </div>

                  {!isTimelineLive && activeFrame ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line/70 pt-2 text-[11px] text-muted">
                      <span>{activeFrame.summary}</span>
                      <span className="font-mono text-[10px] text-amber">{activeFrame.mutatedClaim}</span>
                    </div>
                  ) : null}
                </section>

                {/* Divergence Reactor + Live Stage & Consensus Snapshot */}
                <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                  <DivergenceReactor
                    diff={realityDiff}
                    selectedNodeId={selectedNodeId}
                    onSelectNodeId={setSelectedNodeId}
                    layout="stacked"
                  />

                  <div className="solexa-surface flex flex-col justify-between rounded-2xl p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h2 className="text-xs font-semibold tracking-tight text-ink">
                          Pipeline Stage &amp; Divergence Snapshot
                        </h2>
                        <p className="font-mono text-[10px] text-muted tabular-nums">
                          {realityDiff.stageName} · {realityDiff.globalConsensus.length} consensus ·{" "}
                          {realityDiff.regionalBlindSpots.length} blind spots
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onAdvanceStage(activeInv.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-amber px-2.5 py-1.5 text-xs font-semibold text-onaccent whitespace-nowrap shadow-sm hover:opacity-90"
                      >
                        <Play className="h-3 w-3" />
                        {realityDiff.stage >= 3 ? "Replay Stage 00" : `Execute Stage 0${realityDiff.stage + 1}`}
                      </button>
                    </div>

                    {/* Interactive Stage Bar */}
                    <div className="grid grid-cols-2 gap-2">
                      {PIPELINE_STAGES.map((st) => {
                        const active = realityDiff.stage === st.id;
                        const done = realityDiff.stage > st.id;
                        return (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => onAdvanceStage(activeInv.id, st.id)}
                            aria-pressed={active}
                            className={`rounded-lg border px-2 py-1.5 text-left transition-colors ${
                              active
                                ? "border-amber bg-amber/12"
                                : done
                                  ? "solexa-inset border-teal/50"
                                  : "solexa-inset opacity-75 hover:opacity-100"
                            }`}
                          >
                            <div
                              className={`font-mono text-[10px] tabular-nums ${
                                active ? "font-semibold text-amber" : done ? "text-teal" : "text-muted"
                              }`}
                            >
                              {st.code}
                            </div>
                            <div className="truncate text-[11px] font-medium text-ink">
                              {st.title}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {/* Key Consensus & Top Blind Spot Preview */}
                    <div className="space-y-2 border-t border-line/70 pt-2.5 text-xs">
                      {realityDiff.globalConsensus[0] ? (
                        <div>
                          <span className="font-mono text-[10px] font-semibold text-teal">
                            CONSENSUS · {realityDiff.globalConsensus[0].regions.join(" · ")}
                          </span>
                          <p className="mt-0.5 text-[11px] text-ink">
                            {realityDiff.globalConsensus[0].point}
                          </p>
                        </div>
                      ) : null}
                      {realityDiff.regionalBlindSpots[0] ? (
                        <div>
                          <span className="font-mono text-[10px] font-semibold text-rose">
                            BLIND SPOT · {realityDiff.regionalBlindSpots[0].regions.join(" · ")}
                          </span>
                          <p className="mt-0.5 text-[11px] text-muted">
                            {realityDiff.regionalBlindSpots[0].point}
                          </p>
                        </div>
                      ) : null}
                    </div>

                    <div className="flex items-center justify-between border-t border-line/70 pt-2 text-xs">
                      <button
                        type="button"
                        onClick={() => setTab("diff")}
                        className="font-medium text-amber hover:underline"
                      >
                        Inspect Blind Spots &amp; Raw JSON Payloads
                      </button>
                      <button
                        type="button"
                        onClick={() => setTab("findings")}
                        className="font-medium text-muted hover:text-ink"
                      >
                        All Findings ({activeInv.findings.length})
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : tab === "diff" ? (
              <div className="flex flex-1 flex-col gap-4">
                <DivergenceReactor
                  diff={realityDiff}
                  selectedNodeId={selectedNodeId}
                  onSelectNodeId={(nid) => {
                    setSelectedNodeId(nid);
                  }}
                />
                <RealityDiffPanel
                  diff={realityDiff}
                  geoCaptures={geoCaptures}
                  selectedNodeId={selectedNodeId}
                  onSelectNodeId={setSelectedNodeId}
                  onStepStage={() => onAdvanceStage(activeInv.id)}
                  onSelectStage={(stage) => onAdvanceStage(activeInv.id, stage)}
                />
              </div>
            ) : tab === "jury" ? (
              <JurySimulationPanel
                investigation={activeInv}
                investigations={investigations}
                diff={timelineSnapshot.diff}
                models={models}
                sources={sources}
                quarantinedNodeIds={quarantinedNodeIds}
                onToggleQuarantineNode={handleToggleQuarantineNode}
                onResetQuarantine={() => setQuarantinedNodeIds([])}
              />
            ) : tab === "vault" ? (
              <ProofVaultPanel
                language={language}
                investigation={activeInv}
                investigations={investigations}
                diff={realityDiff}
                policyRules={policyRules}
                sources={sources}
              />
            ) : (
              <div className="solexa-surface flex-1 rounded-2xl p-4">
                {tab === "findings" ? (
                  <div className="space-y-4">
                    {activeInv.findings.length === 0 ? (
                      <div className="solexa-inset rounded-xl p-4 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-semibold text-amber">
                            {activeInv.lifecycleStage ?? "CREATED"} · Unexecuted
                          </span>
                          <span className="font-mono text-[11px] text-muted">0 findings</span>
                        </div>
                        <p className="text-xs leading-relaxed text-muted">
                          No findings have been emitted yet. SOLEXA refuses to fabricate placeholder claims prior to ingesting attributed sources.
                        </p>
                        <button
                          type="button"
                          onClick={() => setTab("sources")}
                          className="rounded-lg bg-amber px-3 py-1.5 text-xs font-semibold text-onaccent shadow-sm hover:opacity-90"
                        >
                          Ingest Evidence &amp; Run Analysis
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {activeInv.findings.map((finding) => (
                          <div key={finding.id} className="solexa-inset rounded-xl p-3.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <h3 className="text-sm font-medium text-ink">{finding.title}</h3>
                              <div className="flex items-center gap-2">
                                {finding.category ? (
                                  <span className="rounded border border-line px-1.5 py-0.5 font-mono text-[10px] text-muted">
                                    {finding.category.replace("_", " ")}
                                  </span>
                                ) : null}
                                <span
                                  className={`font-mono text-xs capitalize ${confidenceColor(
                                    finding.confidence
                                  )}`}
                                >
                                  {finding.confidence}
                                  {finding.confidenceScore !== undefined
                                    ? ` (${finding.confidenceScore}%)`
                                    : ""}
                                </span>
                              </div>
                            </div>
                            <p className="mt-1 text-xs leading-relaxed text-ink/90">
                              {finding.claim}
                            </p>
                            <p className="mt-1.5 text-[11px] text-muted">
                              {finding.notes} · {finding.sourceIds.length} supporting source(s)
                            </p>
                          </div>
                        ))}
                      </div>
                    )}

                    {activeInv.contradictions.length > 0 ? (
                      <div className="border-t border-line pt-4">
                        <h3 className="mb-2 text-xs font-semibold text-ink">
                          Contradictions ({activeInv.contradictions.length})
                        </h3>
                        {activeInv.contradictions.map((c) => (
                          <div key={c.id} className="solexa-inset rounded-xl p-3 text-xs space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="font-medium text-ink">{c.topic}</span>
                              <span className="font-mono text-amber">{c.status}</span>
                            </div>
                            <p className="text-muted">Claim A: {c.claimA}</p>
                            <p className="text-muted">Claim B: {c.claimB}</p>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ) : null}

                {tab === "stages" ? (
                  <div className="space-y-2.5">
                    {activeInv.stages.map((st) => (
                      <div key={st.id} className="solexa-inset rounded-xl p-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-ink">{st.name}</span>
                          <span
                            className={`font-mono text-xs capitalize tabular-nums ${
                              st.status === "completed"
                                ? "text-teal"
                                : st.status === "running"
                                  ? "text-amber"
                                  : "text-muted"
                            }`}
                          >
                            {st.status} · {st.progress}%
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-muted">{st.summary}</p>
                        <div className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-panel">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${st.progress}%`,
                              backgroundColor:
                                st.status === "completed" ? "var(--t-ok)" : "var(--t-accent)",
                            }}
                          />
                        </div>
                        <div className="mt-2 text-[11px] text-muted">
                          Researcher: {st.researcher}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : null}

                {tab === "sources" ? (
                  <div className="space-y-4">
                    {onIngestSource ? (
                      <form
                        onSubmit={handleIngestSubmit}
                        className="solexa-inset rounded-xl p-3.5 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="text-xs font-semibold text-ink">
                            Acquire Evidence for &ldquo;{activeInv.name}&rdquo;
                          </h3>
                          <div className="flex items-center gap-1.5">
                            <label
                              title={t("docs.fileTypes")}
                              className="solexa-surface inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium text-ink hover:border-amber"
                            >
                              <Upload className="h-3 w-3 text-amber" />
                              {t("docs.loadFile")}
                              <input
                                type="file"
                                accept={DOCUMENT_FILE_ACCEPT}
                                className="sr-only"
                                onChange={async (e) => {
                                  const f = e.target.files?.[0];
                                  if (!f) return;
                                  await handleDocumentFile(f);
                                  e.target.value = "";
                                }}
                              />
                            </label>
                            {onRunAnalysis ? (
                              <button
                                type="button"
                                onClick={() => onRunAnalysis(activeInv.id)}
                                className="rounded-lg bg-amber px-2.5 py-1 text-[11px] font-semibold text-onaccent hover:opacity-90"
                              >
                                Run Deterministic Analysis
                              </button>
                            ) : null}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                          <select
                            aria-label="Acquisition mode"
                            value={ingestMode}
                            onChange={(e) =>
                              setIngestMode(e.target.value as IngestSourceInput["mode"])
                            }
                            className="rounded-lg border border-line bg-panel px-2.5 py-1.5 text-xs text-ink"
                          >
                            <option value="local_text">Workspace Document / Text</option>
                            <option value="local_path">Tauri Rust Local Path</option>
                            <option value="web_url">Tauri Rust SSRF-Guarded URL</option>
                          </select>
                          <input
                            type="text"
                            value={ingestTitle}
                            onChange={(e) => setIngestTitle(e.target.value)}
                            placeholder="Document title (e.g. Spec v2)"
                            aria-label="Source document title"
                            className="rounded-lg border border-line bg-panel px-2.5 py-1.5 text-xs text-ink"
                          />
                          <input
                            type="text"
                            value={ingestOrigin}
                            onChange={(e) => setIngestOrigin(e.target.value)}
                            placeholder={
                              ingestMode === "web_url"
                                ? "https://csrc.nist.gov/..."
                                : ingestMode === "local_path"
                                  ? "docs/evidence.md"
                                  : "Domain or origin (e.g. csrc.nist.gov)"
                            }
                            aria-label="Source origin or URL"
                            className="rounded-lg border border-line bg-panel px-2.5 py-1.5 font-mono text-xs text-ink"
                          />
                        </div>

                        {ingestMode === "local_text" ? (
                          <textarea
                            rows={2}
                            value={ingestBody}
                            onChange={(e) => setIngestBody(e.target.value)}
                            placeholder="Paste primary evidence claims or load a local text/markdown/json/csv file above..."
                            aria-label="Document content"
                            className="w-full rounded-lg border border-line bg-panel px-2.5 py-1.5 text-xs text-ink"
                          />
                        ) : null}

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-[10px] text-muted">
                            Policy-checked &amp; SHA-256 sealed upon ingestion
                          </span>
                          <button
                            type="submit"
                            className="rounded-lg border border-amber bg-amber/15 px-3 py-1 text-xs font-semibold text-amber hover:bg-amber hover:text-onaccent"
                          >
                            Ingest Source
                          </button>
                        </div>

                        {ingestFeedback ? (
                          <p
                            className={`font-mono text-[11px] ${
                              ingestFeedback.ok ? "text-teal" : "text-rose"
                            }`}
                          >
                            {ingestFeedback.message}
                          </p>
                        ) : null}
                      </form>
                    ) : null}

                    <div className="space-y-2.5">
                      {visibleSources.length === 0 ? (
                        <div className="solexa-inset rounded-xl p-4 text-xs text-muted">
                          No attributed sources ingested for this investigation yet. Attach a local
                          workspace file, primary text claim, or URL above to seal SHA-256 provenance.
                        </div>
                      ) : (
                        visibleSources.map((src) => (
                          <div key={src.id} className="solexa-inset rounded-xl p-3.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <h3 className="text-xs font-semibold text-ink">
                                {src.title}
                                {src.investigationId === activeInv.id ? (
                                  <span className="ml-2 font-mono text-[10px] text-teal">
                                    [Attached]
                                  </span>
                                ) : null}
                              </h3>
                              <span
                                className={`font-mono text-xs ${
                                  src.policyStatus === "allow"
                                    ? "text-teal"
                                    : src.policyStatus === "flag"
                                      ? "text-amber"
                                      : "text-rose"
                                }`}
                              >
                                Policy: {src.policyStatus}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-muted">{src.extractedClaim}</p>
                            <div className="mt-2 flex flex-wrap gap-3 font-mono text-[11px] text-muted tabular-nums">
                              <span>{src.domain}</span>
                              <span>Reliability: {src.reliability}</span>
                              <span>Relevance: {src.relevance}%</span>
                              {src.contentSha256 ? (
                                <span>SHA-256: {src.contentSha256.slice(0, 12)}</span>
                              ) : null}
                              <span>Retrieved {src.retrievedAt}</span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                ) : null}

                {tab === "policies" ? (
                  <div className="space-y-4">
                    {/* Live Policy Rule Evaluator */}
                    <div className="solexa-inset rounded-xl p-3.5 space-y-2">
                      <div className="flex items-center gap-2 text-xs font-semibold text-ink">
                        <SlidersHorizontal className="h-3.5 w-3.5 text-amber" />
                        Rule evaluation check
                      </div>
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                        <input
                          type="text"
                          value={evalUrl}
                          onChange={(e) => setEvalUrl(e.target.value)}
                          aria-label="Test domain or URL"
                          className="flex-1 rounded-lg border border-line bg-panel px-2.5 py-1.5 font-mono text-xs text-ink"
                        />
                        <span
                          className={`font-mono text-xs capitalize ${
                            policyEval.action === "allow"
                              ? "text-teal"
                              : policyEval.action === "flag"
                                ? "text-amber"
                                : "text-rose"
                          }`}
                        >
                          Result: {policyEval.action}
                          {policyEval.matchedRule
                            ? ` (${policyEval.matchedRule.label})`
                            : " (default)"}
                        </span>
                      </div>
                    </div>

                    {/* Policy Sandbox Live Dry-Run Preview */}
                    <div className="rounded-xl border border-amber/45 bg-amber/8 p-3.5 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-semibold text-amber">
                          Policy Dry-Run
                        </span>
                        <span className="font-mono text-[11px] text-ink tabular-nums">
                          {policyDryRun.affectedSources.length} sources ·{" "}
                          {policyDryRun.affectedFindingsCount} findings affected
                        </span>
                      </div>
                      <p className="text-xs text-ink/90">{policyDryRun.summary}</p>
                      {policyDryRun.affectedSources.length > 0 ? (
                        <div className="flex flex-wrap gap-2 pt-1 font-mono text-[10px] tabular-nums">
                          {policyDryRun.affectedSources.map((src) => (
                            <span
                              key={src.sourceId}
                              className="rounded-md border border-line bg-graphite px-2 py-1 text-ink"
                            >
                              {src.domain}: {src.beforeAction} →{" "}
                              <span className="text-amber font-semibold">{src.afterAction}</span>
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </div>

                    {/* Add policy rule */}
                    <form
                      onSubmit={handleRuleFormAdd}
                      className="grid grid-cols-1 gap-2 sm:grid-cols-4"
                    >
                      <input
                        type="text"
                        value={ruleLabel}
                        onChange={(e) => setRuleLabel(e.target.value)}
                        placeholder="Rule label"
                        className="solexa-inset rounded-lg px-2.5 py-1.5 text-xs text-ink"
                      />
                      <input
                        type="text"
                        value={rulePattern}
                        onChange={(e) => setRulePattern(e.target.value)}
                        placeholder="Domain pattern (e.g. example.com)"
                        className="solexa-inset rounded-lg px-2.5 py-1.5 font-mono text-xs text-ink"
                      />
                      <select
                        value={ruleAction}
                        onChange={(e) => setRuleAction(e.target.value as PolicyAction)}
                        className="solexa-inset rounded-lg px-2.5 py-1.5 text-xs text-ink"
                      >
                        <option value="allow">Allow</option>
                        <option value="flag">Flag</option>
                        <option value="block">Block</option>
                      </select>
                      <button
                        type="submit"
                        className="rounded-lg bg-amber px-3 py-1.5 text-xs font-semibold text-onaccent hover:opacity-90"
                      >
                        Add rule
                      </button>
                    </form>

                    <div className="space-y-2">
                      {policyRules.map((rule) => (
                        <div
                          key={rule.id}
                          className="solexa-inset flex flex-wrap items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-medium text-ink">{rule.label}</div>
                            <div className="font-mono text-[11px] text-muted">
                              {rule.targetType}: {rule.pattern} · {rule.action} · priority{" "}
                              {rule.priority}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onTogglePolicyRule(rule.id)}
                              className={`rounded-lg border px-2.5 py-1 text-xs ${
                                rule.enabled
                                  ? "border-teal/50 text-teal"
                                  : "border-line text-muted"
                              }`}
                            >
                              {rule.enabled ? "Enabled" : "Disabled"}
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeletePolicyRule(rule.id)}
                              aria-label={`Delete rule ${rule.label}`}
                              className="rounded-lg border border-line p-1.5 text-muted hover:border-rose hover:text-rose"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                {tab === "report" ? (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4 text-amber" />
                        <h3 className="text-sm font-semibold text-ink">Executive Report</h3>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          toggleSpeech(
                            `${activeInv.name}. ${activeInv.executiveSummary} ${activeInv.conclusion}`
                          )
                        }
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                          speaking
                            ? "border-amber bg-amber/15 text-amber"
                            : "border-line text-ink hover:border-amber"
                        }`}
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        {speaking ? "Stop reading aloud" : "Speak report aloud"}
                      </button>
                    </div>

                    <div className="space-y-3 text-xs leading-relaxed">
                      <div className="solexa-inset rounded-xl p-3.5">
                        <div className="font-semibold text-ink">Executive Summary</div>
                        <p className="mt-1 text-muted">{activeInv.executiveSummary}</p>
                      </div>
                      <div className="solexa-inset rounded-xl p-3.5">
                        <div className="font-semibold text-ink">Conclusion</div>
                        <p className="mt-1 text-muted">{activeInv.conclusion}</p>
                      </div>
                      {activeInv.unresolvedQuestions.length > 0 ? (
                        <div className="solexa-inset rounded-xl p-3.5">
                          <div className="font-semibold text-ink">Unresolved Questions</div>
                          <ul className="mt-1 list-disc space-y-1 pl-4 text-muted">
                            {activeInv.unresolvedQuestions.map((q) => (
                              <li key={q}>{q}</li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                    </div>
                  </div>
                ) : null}
              </div>
            )}
          </>
        ) : null}
      </div>

      {/* Right Rail: Local Telemetry, Sandboxed Extensions & Activity */}
      <aside className="flex w-full shrink-0 flex-col gap-4 lg:w-80">
        {/* Resources & Active Model */}
        <section className="solexa-surface rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-xs font-semibold text-ink">
              <Cpu className="h-3.5 w-3.5 text-amber" />
              Runtime &amp; Telemetry
            </h2>
            <span className="font-mono text-[10px] font-medium text-teal">
              {isNativeDesktop ? "Tauri Rust Core" : "Browser Engine"}
            </span>
          </div>
          <div className="text-xs text-muted">{resources.activeModel}</div>
          <div className="grid grid-cols-2 gap-2 font-mono text-xs tabular-nums">
            <div className="solexa-inset rounded-xl px-3 py-2 space-y-1.5">
              <div className="flex items-center justify-between text-[10px] text-muted">
                <span>CPU</span>
                <span className="text-ink">{resources.cpuPct}%</span>
              </div>
              <div className="h-1 overflow-hidden rounded-full bg-graphite">
                <div
                  className="h-full rounded-full bg-teal"
                  style={{ width: `${resources.cpuPct}%` }}
                />
              </div>
            </div>
            <div className="solexa-inset rounded-xl px-3 py-2 space-y-1.5">
              <div className="flex items-center justify-between text-[10px] text-muted">
                <span>VRAM</span>
                <span className="text-ink">
                  {resources.vramUsedGb}/{resources.vramTotalGb} GB
                </span>
              </div>
              <div className="h-1 overflow-hidden rounded-full bg-graphite">
                <div
                  className="h-full rounded-full bg-amber"
                  style={{
                    width: `${
                      resources.vramTotalGb > 0
                        ? Math.round((resources.vramUsedGb / resources.vramTotalGb) * 100)
                        : 0
                    }%`,
                  }}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Extensions (with sensitive permission confirmation) */}
        <section className="solexa-surface rounded-2xl p-4 space-y-3">
          <h2 className="flex items-center gap-1.5 text-xs font-semibold text-ink">
            <ShieldCheck className="h-3.5 w-3.5 text-amber" />
            Extensions ({extensions.length})
          </h2>
          <div className="space-y-2">
            {extensions.length === 0 ? (
              <p className="text-[11px] leading-relaxed text-muted">
                No extensions are installed. Extensions are optional add-ons and are never preinstalled.
              </p>
            ) : null}
            {extensions.map((ext) => (
              <div key={ext.id} className="solexa-inset rounded-xl p-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium text-ink">{ext.name}</span>
                  {confirmExtId === ext.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          onToggleExtension(ext.id);
                          setConfirmExtId(null);
                        }}
                        className="rounded-md bg-amber px-2 py-0.5 text-[11px] font-semibold text-onaccent"
                      >
                        Allow
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmExtId(null)}
                        className="rounded-md border border-line px-1.5 py-0.5 text-[11px] text-muted"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        if (!ext.enabled && ext.sensitivePermissions) {
                          setConfirmExtId(ext.id);
                        } else {
                          onToggleExtension(ext.id);
                        }
                      }}
                      className={`rounded-md border px-2 py-0.5 text-[11px] ${
                        ext.enabled
                          ? "border-teal/50 text-teal"
                          : "border-line text-muted hover:text-ink"
                      }`}
                    >
                      {ext.enabled ? "Enabled" : "Disabled"}
                    </button>
                  )}
                </div>
                <div className="mt-1 text-[11px] text-muted">
                  {ext.kind.replace("_", " ")} · v{ext.version}
                  {ext.sensitivePermissions ? " · elevated permissions" : ""}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Activity Stream */}
        <section className="solexa-surface rounded-2xl p-4 space-y-2.5">
          <h2 className="text-xs font-semibold text-ink">Recent Activity</h2>
          <div className="space-y-2">
            {activity.length === 0 ? (
              <p className="text-[11px] leading-relaxed text-muted">
                No activity yet. Events appear here after you create investigations, ingest sources or run analysis.
              </p>
            ) : null}
            {activity.slice(0, 4).map((ev) => (
              <div
                key={ev.id}
                className="border-b border-line/70 pb-2 text-xs last:border-b-0 last:pb-0"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1 font-medium text-ink">
                    {ev.severity === "warning" ? (
                      <AlertTriangle className="h-3 w-3 text-amber" />
                    ) : null}
                    {ev.title}
                  </span>
                  <span className="font-mono text-[10px] text-muted tabular-nums">
                    {ev.timestamp}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-muted">{ev.detail}</p>
              </div>
            ))}
          </div>
        </section>
      </aside>

      {showShortcuts ? (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-graphite/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t("shortcuts.title")}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShowShortcuts(false);
          }}
        >
          <div className="solexa-elevated w-[min(92vw,420px)] rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
                <Keyboard className="h-4 w-4 text-amber" aria-hidden="true" />
                {t("shortcuts.title")}
              </h2>
              <button
                type="button"
                onClick={() => setShowShortcuts(false)}
                aria-label={t("common.close")}
                className="rounded p-1 text-muted hover:bg-panel hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <dl className="space-y-1.5 text-xs">
              {[
                { key: "n", label: t("shortcuts.new") },
                { key: "s", label: t("shortcuts.search") },
                { key: "r", label: t("shortcuts.run") },
                { key: "1-9", label: t("shortcuts.tabs") },
                { key: "?", label: t("shortcuts.help") },
                { key: "Esc", label: t("shortcuts.close") },
              ].map((row) => (
                <div key={row.key} className="flex items-center justify-between gap-3">
                  <dt className="text-muted">{row.label}</dt>
                  <dd className="solexa-inset rounded px-2 py-0.5 font-mono text-[11px] text-ink">
                    {row.key}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function statusColor(status: Investigation["status"]): string {
  switch (status) {
    case "running":
      return "text-amber";
    case "completed":
      return "text-teal";
    case "stopped":
      return "text-rose";
    default:
      return "text-muted";
  }
}

function confidenceColor(c: FindingConfidence): string {
  switch (c) {
    case "established":
      return "text-teal";
    case "probable":
      return "text-amber";
    case "disputed":
      return "text-rose";
    default:
      return "text-muted";
  }
}
