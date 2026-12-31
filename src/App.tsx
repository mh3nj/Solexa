import { useEffect, useState } from "react";
import {
  DEFAULT_THEME_ID,
  applyTheme,
  findTheme,
  removeCustomTheme,
  upsertCustomTheme,
  type Theme,
} from "./lib/theme";
import {
  loadActiveThemeId,
  loadCustomThemes,
  loadDesktopSettings,
  loadLanguage,
  saveActiveThemeId,
  saveCustomThemes,
  saveDesktopSettings,
  saveLanguage,
  type DesktopSettings,
} from "./lib/themeStorage";
import {
  PIPELINE_STAGES,
  advancePipelineStage,
  analyzeLocalEvidence,
  createInvestigationRecord,
  createRunSnapshot,
  ingestBrowserLocalDocument,
  resolvePipelineStage,
  transitionInvestigationStatus,
  type ActivityEvent,
  type EvidenceSource,
  type ExtensionItem,
  type Investigation,
  type LocalModel,
  type PipelineStageId,
  type Researcher,
  type SourcePolicyRule,
  type SystemResources,
} from "./lib/solexaEngine";
import {
  loadAiProviders,
  probeProvider,
  saveAiProviders,
  type AiProviderConfig,
} from "./lib/aiProviders";
import {
  createBrowserHost,
  loadAiToolSettings,
  loadDesktopWorkspaceRoot,
  pickBrowserFolder,
  saveAiToolSettings,
  saveDesktopWorkspaceRoot,
  type AgentToolEvent,
  type AiSearchConfig,
  type BrowserDirectoryHandle,
} from "./lib/aiTools";
import { runAgent } from "./lib/aiAgent";
import {
  createBackupFile,
  downloadJsonFile,
  loadWorkspaceLayouts,
  parseBackupFile,
  saveWorkspaceLayouts,
  type WorkspaceLayout,
} from "./lib/backup";
import { translate } from "./lib/i18n";
import { sha256Hex } from "./lib/sha256";
import { desktopIpc, type DesktopSettingsPayload } from "@solexa/desktop";
import { SolexaWorkspace } from "./components/SolexaWorkspace";
import { SettingsModal, type SettingsTab } from "./components/SettingsModal";

const STORAGE_KEYS = {
  investigations: "solexa.investigations.v2",
  sources: "solexa.sources.v2",
  policyRules: "solexa.policyRules.v2",
  activity: "solexa.activity.v2",
  activeInvestigationId: "solexa.activeInvestigation.v2",
} as const;

const LEGACY_PREVIEW_KEYS = [
  "solexa.preview.investigations.v1",
  "solexa.preview.sources.v1",
];

const EMPTY_RESOURCES: SystemResources = {
  cpuPct: 0,
  ramUsedGb: 0,
  ramTotalGb: 0,
  gpuPct: 0,
  vramUsedGb: 0,
  vramTotalGb: 0,
  storageUsedGb: 0,
  storageTotalGb: 0,
  activeModel: "Deterministic offline engine (no AI model loaded)",
  queueDepth: 0,
};

const NO_RESEARCHERS: Researcher[] = [];

function loadStoredList<T>(key: string): T[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function loadStoredId(key: string): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

function saveStored(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      key,
      typeof value === "string" ? value : JSON.stringify(value)
    );
  } catch {
    // Ignore quota errors
  }
}

export interface IngestSourceInput {
  investigationId: string;
  mode: "local_text" | "local_path" | "web_url";
  title: string;
  originOrUrl: string;
  rawText: string;
}

export default function App() {
  const isNativeDesktop = desktopIpc.isNativeDesktop();
  const [customThemes, setCustomThemes] = useState<Theme[]>(() => loadCustomThemes());
  const [activeThemeId, setActiveThemeId] = useState<string>(() => loadActiveThemeId());
  const [transientTheme, setTransientTheme] = useState<Theme | null>(null);
  const [desktopSettings, setDesktopSettings] = useState<DesktopSettings>(() =>
    loadDesktopSettings()
  );
  const [language, setLanguage] = useState<string>(() => loadLanguage());

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>("general");
  const [draftTriggerNonce, setDraftTriggerNonce] = useState(0);

  // Start empty. Nothing is preloaded: every item comes from the user or the local database.
  const [investigations, setInvestigations] = useState<Investigation[]>(() =>
    loadStoredList<Investigation>(STORAGE_KEYS.investigations)
  );
  const [activeInvestigationId, setActiveInvestigationId] = useState<string>(() => {
    const stored = loadStoredId(STORAGE_KEYS.activeInvestigationId);
    const list = loadStoredList<Investigation>(STORAGE_KEYS.investigations);
    return stored && list.some((i) => i.id === stored) ? stored : list[0]?.id ?? "";
  });
  const [sources, setSources] = useState<EvidenceSource[]>(() =>
    loadStoredList<EvidenceSource>(STORAGE_KEYS.sources)
  );
  const [policyRules, setPolicyRules] = useState<SourcePolicyRule[]>(() =>
    loadStoredList<SourcePolicyRule>(STORAGE_KEYS.policyRules)
  );
  const [extensions, setExtensions] = useState<ExtensionItem[]>([]);
  const [models, setModels] = useState<LocalModel[]>([]);
  const [resources, setResources] = useState<SystemResources>(EMPTY_RESOURCES);
  const [activity, setActivity] = useState<ActivityEvent[]>(() =>
    loadStoredList<ActivityEvent>(STORAGE_KEYS.activity)
  );
  const [aiProviders, setAiProviders] = useState<AiProviderConfig[]>(() => loadAiProviders());
  const [aiSearchConfig, setAiSearchConfig] = useState<AiSearchConfig>(() => loadAiToolSettings());
  const [workspaceRoot, setWorkspaceRoot] = useState<string>(() => loadDesktopWorkspaceRoot());
  const [browserFolder, setBrowserFolder] = useState<BrowserDirectoryHandle | null>(null);
  const workspaceFolderName = isNativeDesktop
    ? workspaceRoot
      ? workspaceRoot.split(/[\\/]/).filter(Boolean).pop() ?? workspaceRoot
      : ""
    : browserFolder?.name ?? "";
  const [workspaceLayouts, setWorkspaceLayouts] = useState<Record<string, WorkspaceLayout>>(() =>
    loadWorkspaceLayouts()
  );

  const activeTheme = findTheme(activeThemeId, customThemes);
  const effectiveTheme = transientTheme ?? activeTheme;

  useEffect(() => {
    applyTheme(effectiveTheme);
  }, [effectiveTheme]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    for (const key of LEGACY_PREVIEW_KEYS) {
      try {
        window.localStorage.removeItem(key);
      } catch {
        // Ignore storage errors
      }
    }
  }, []);

  useEffect(() => {
    if (isNativeDesktop) return;
    saveStored(STORAGE_KEYS.investigations, investigations);
  }, [investigations, isNativeDesktop]);

  useEffect(() => {
    if (isNativeDesktop) return;
    saveStored(STORAGE_KEYS.sources, sources);
  }, [sources, isNativeDesktop]);

  useEffect(() => {
    if (isNativeDesktop) return;
    saveStored(STORAGE_KEYS.policyRules, policyRules);
  }, [policyRules, isNativeDesktop]);

  useEffect(() => {
    if (isNativeDesktop) return;
    saveStored(STORAGE_KEYS.activity, activity);
  }, [activity, isNativeDesktop]);

  useEffect(() => {
    if (isNativeDesktop) return;
    saveStored(STORAGE_KEYS.activeInvestigationId, activeInvestigationId);
  }, [activeInvestigationId, isNativeDesktop]);

  useEffect(() => {
    saveAiProviders(aiProviders);
  }, [aiProviders]);

  useEffect(() => {
    saveAiToolSettings(aiSearchConfig);
  }, [aiSearchConfig]);

  useEffect(() => {
    saveWorkspaceLayouts(workspaceLayouts);
  }, [workspaceLayouts]);

  useEffect(() => {
    if (!isNativeDesktop) return;
    let active = true;
    (async () => {
      try {
        const res = (await desktopIpc.getBootstrapState()) as
          | [
              {
                investigations?: Investigation[];
                sources?: EvidenceSource[];
                policyRules?: SourcePolicyRule[];
                extensions?: ExtensionItem[];
                models?: LocalModel[];
                resources?: SystemResources;
                activity?: ActivityEvent[];
                settings?: DesktopSettingsPayload;
                customThemes?: Theme[];
                aiProviders?: AiProviderConfig[];
              },
              Theme[]
            ]
          | null;
        if (!active || !res) return;
        const [store] = res;
        const storedInvestigations = store.investigations ?? [];
        setInvestigations(storedInvestigations);
        setActiveInvestigationId((prev) =>
          prev && storedInvestigations.some((i) => i.id === prev)
            ? prev
            : storedInvestigations[0]?.id ?? ""
        );
        setSources(store.sources ?? []);
        setPolicyRules(store.policyRules ?? []);
        setExtensions(store.extensions ?? []);
        setModels(store.models ?? []);
        setActivity(store.activity ?? []);
        if (store.aiProviders && store.aiProviders.length > 0) {
          setAiProviders(store.aiProviders);
        }
        if (store.resources) setResources(store.resources);
        if (store.customThemes) setCustomThemes(store.customThemes);
        if (store.settings) {
          setDesktopSettings({
            startupMode: store.settings.startupMode,
            closeToTray: store.settings.closeToTray,
          });
          setLanguage(store.settings.language);
          setActiveThemeId(store.settings.activeThemeId);
        }
        try {
          const fresh = (await desktopIpc.refreshTelemetry()) as SystemResources | null;
          if (active && fresh) setResources(fresh);
        } catch {
          // Keep bootstrap telemetry when refresh fails
        }
      } catch {
        // Native IPC error keeps the current state
      }
    })();
    return () => {
      active = false;
    };
  }, [isNativeDesktop]);

  function handleApplyTheme(theme: Theme) {
    setTransientTheme(null);
    setActiveThemeId(theme.id);
    saveActiveThemeId(theme.id);
    if (isNativeDesktop) {
      void desktopIpc.applyTheme(theme.id);
    }
  }

  function handleSaveCustom(theme: Theme, andApply: boolean) {
    const next = upsertCustomTheme(customThemes, theme);
    setCustomThemes(next);
    saveCustomThemes(next);
    if (andApply) {
      setTransientTheme(null);
      setActiveThemeId(theme.id);
      saveActiveThemeId(theme.id);
    }
    if (isNativeDesktop) {
      void desktopIpc.upsertCustomTheme(theme, andApply);
    }
  }

  function handleDeleteCustom(id: string) {
    const next = removeCustomTheme(customThemes, id);
    setCustomThemes(next);
    saveCustomThemes(next);
    setTransientTheme(null);
    if (activeThemeId === id) {
      setActiveThemeId(DEFAULT_THEME_ID);
      saveActiveThemeId(DEFAULT_THEME_ID);
    }
    if (isNativeDesktop) {
      void desktopIpc.deleteCustomTheme(id);
    }
  }

  function handleDesktopSettingsChange(next: DesktopSettings) {
    const prev = desktopSettings;
    setDesktopSettings(next);
    saveDesktopSettings(next);
    if (isNativeDesktop) {
      if (next.startupMode !== prev.startupMode) {
        if (next.startupMode === "app" || (prev.startupMode === "app" && next.startupMode === "off")) {
          void desktopIpc.toggleRunAtStartup();
        } else {
          void desktopIpc.toggleRunAtStartupInTray();
        }
      }
      if (next.closeToTray !== prev.closeToTray) {
        void desktopIpc.setCloseToTray(next.closeToTray);
      }
    }
  }

  function handleLanguageChange(lang: string) {
    setLanguage(lang);
    saveLanguage(lang);
    if (isNativeDesktop) {
      void desktopIpc.setLanguage(lang);
    }
  }

  function openSettings(initial: SettingsTab = "general") {
    setSettingsTab(initial);
    setSettingsOpen(true);
  }

  async function handleCreateInvestigation(input: {
    name: string;
    objective: string;
    instructions: string;
    profile: Investigation["profile"];
    modelId: string;
    researchers: string[];
  }) {
    const payload = { ...input, modelId: input.modelId || "deterministic-core" };
    if (isNativeDesktop) {
      const rustInv = (await desktopIpc.createInvestigation(payload)) as Investigation | null;
      if (rustInv) {
        setInvestigations((prev) => [rustInv, ...prev]);
        setActiveInvestigationId(rustInv.id);
        return;
      }
    }
    const created = createInvestigationRecord(payload);
    setInvestigations((prev) => [created, ...prev]);
    setActiveInvestigationId(created.id);
  }

  async function handleTransitionInvestigation(id: string, status: Investigation["status"]) {
    if (isNativeDesktop) {
      const updated = (await desktopIpc.transitionInvestigation(id, status)) as Investigation | null;
      if (updated) {
        setInvestigations((prev) => prev.map((inv) => (inv.id === id ? updated : inv)));
        return;
      }
    }
    setInvestigations((prev) =>
      prev.map((inv) => (inv.id === id ? transitionInvestigationStatus(inv, status) : inv))
    );
  }

  async function handleAdvanceStage(id: string, targetStage?: PipelineStageId) {
    if (isNativeDesktop) {
      const updated = (await desktopIpc.advancePipelineStage(id, targetStage)) as Investigation | null;
      if (updated) {
        setInvestigations((prev) => prev.map((inv) => (inv.id === id ? updated : inv)));
        return;
      }
    }
    let stageLabel = "Stage";
    let invName = "";
    setInvestigations((prev) =>
      prev.map((inv) => {
        if (inv.id !== id) return inv;
        const next = advancePipelineStage(inv, targetStage);
        const s = resolvePipelineStage(next);
        stageLabel = `${PIPELINE_STAGES[s].code} · ${PIPELINE_STAGES[s].title}`;
        invName = next.name;
        return next;
      })
    );
    const now = new Date();
    const ts = now.toTimeString().slice(0, 8);
    setActivity((prev) => [
      {
        id: `act-${Date.now()}`,
        category: "investigation",
        severity: "ok",
        title: `Pipeline ${stageLabel}`,
        detail: `${invName || "Investigation"} advanced verification telemetry.`,
        timestamp: ts,
      },
      ...prev.slice(0, 11),
    ]);
  }

  async function handleIngestSource(
    input: IngestSourceInput
  ): Promise<{ ok: boolean; error?: string; source?: EvidenceSource }> {
    if (input.mode === "local_path" || input.mode === "web_url") {
      if (!isNativeDesktop) {
        return {
          ok: false,
          error:
            input.mode === "web_url"
              ? "Live HTTP retrieval runs in the desktop Rust core. Paste the extracted text or load a file here in the browser app."
              : "Direct OS filesystem access runs in the desktop Rust core. Use the Load File button or paste the text here in the browser app.",
        };
      }
      try {
        const src = (
          input.mode === "local_path"
            ? await desktopIpc.ingestLocalFile(input.investigationId, input.originOrUrl)
            : await desktopIpc.ingestWebUrl(input.investigationId, input.originOrUrl)
        ) as EvidenceSource | null;
        if (!src) {
          return { ok: false, error: "Rust core returned empty source response." };
        }
        setSources((prev) => [src, ...prev]);
        return { ok: true, source: src };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : String(err) };
      }
    }

    if (!input.rawText.trim()) {
      return { ok: false, error: "Provide document content before ingesting." };
    }
    const ingested = ingestBrowserLocalDocument(
      input.investigationId,
      input.title,
      input.originOrUrl,
      input.rawText,
      policyRules
    );
    setSources((prev) => [ingested, ...prev]);
    const ts = new Date().toTimeString().slice(0, 8);
    setActivity((prev) => [
      {
        id: `act-src-${Date.now()}`,
        category: "investigation",
        severity: ingested.policyStatus === "allow" ? "ok" : "warning",
        title: `Ingested "${ingested.title}"`,
        detail: `${ingested.domain} · SHA-256 ${(ingested.contentSha256 ?? "").slice(0, 12)} · Policy: ${ingested.policyStatus}`,
        timestamp: ts,
      },
      ...prev.slice(0, 11),
    ]);
    return { ok: true, source: ingested };
  }

  async function handleRunAnalysis(investigationId: string) {
    if (isNativeDesktop) {
      const updated = (await desktopIpc.runDeterministicAnalysis(
        investigationId
      )) as Investigation | null;
      if (updated) {
        setInvestigations((prev) =>
          prev.map((inv) => (inv.id === investigationId ? updated : inv))
        );
        return;
      }
    }
    const attached = sources.filter((s) => s.investigationId === investigationId);
    let summaryDetail = "";
    setInvestigations((prev) =>
      prev.map((inv) => {
        if (inv.id !== investigationId) return inv;
        const analyzed = analyzeLocalEvidence(inv, attached);
        const snapshot = createRunSnapshot(analyzed, sources);
        summaryDetail = `${analyzed.findings.length} finding(s), ${analyzed.contradictions.length} contradiction(s)`;
        return {
          ...analyzed,
          runHistory: [...(analyzed.runHistory ?? []), snapshot].slice(-20),
        };
      })
    );
    const ts = new Date().toTimeString().slice(0, 8);
    setActivity((prev) => [
      {
        id: `act-ana-${Date.now()}`,
        category: "investigation",
        severity: "ok",
        title: "Deterministic evidence analysis complete",
        detail: summaryDetail || `Evaluated ${attached.length} source(s).`,
        timestamp: ts,
      },
      ...prev.slice(0, 11),
    ]);
  }

  function handleAddPolicyRule(rule: Omit<SourcePolicyRule, "id">) {
    const full: SourcePolicyRule = { ...rule, id: `pol-${Date.now()}` };
    setPolicyRules((prev) => [...prev, full]);
    if (isNativeDesktop) {
      void desktopIpc.addPolicyRule(full).then((saved) => {
        const savedRule = saved as SourcePolicyRule | null;
        if (savedRule) {
          setPolicyRules((prev) => prev.map((r) => (r.id === full.id ? savedRule : r)));
        }
      });
    }
  }

  function handleTogglePolicyRule(id: string) {
    setPolicyRules((prev) =>
      prev.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r))
    );
    if (isNativeDesktop) {
      void desktopIpc.togglePolicyRule(id);
    }
  }

  function handleDeletePolicyRule(id: string) {
    setPolicyRules((prev) => prev.filter((r) => r.id !== id));
    if (isNativeDesktop) {
      void desktopIpc.deletePolicyRule(id);
    }
  }

  function handleToggleExtension(id: string) {
    const target = extensions.find((e) => e.id === id);
    setExtensions((prev) =>
      prev.map((ext) => (ext.id === id ? { ...ext, enabled: !ext.enabled } : ext))
    );
    if (isNativeDesktop && target) {
      void desktopIpc.toggleExtension(id, target.sensitivePermissions);
    }
  }

  function handleSaveAiProvider(config: AiProviderConfig) {
    setAiProviders((prev) => {
      const exists = prev.some((p) => p.presetId === config.presetId);
      const next = exists
        ? prev.map((p) => (p.presetId === config.presetId ? config : p))
        : [...prev, config];
      if (isNativeDesktop) {
        void desktopIpc.saveAiProvider(config);
      }
      return next;
    });
  }

  function handleDeleteAiProvider(presetId: string) {
    setAiProviders((prev) => prev.filter((p) => p.presetId !== presetId));
    if (isNativeDesktop) {
      void desktopIpc.deleteAiProvider(presetId);
    }
  }

  async function handleProbeAiProvider(config: AiProviderConfig) {
    if (isNativeDesktop) {
      try {
        const res = (await desktopIpc.probeAiProvider(config)) as {
          ok?: boolean;
          models?: string[];
          message?: string;
        } | null;
        if (res) {
          return {
            ok: Boolean(res.ok),
            models: res.models ?? [],
            message: res.message ?? "",
          };
        }
      } catch (err) {
        return {
          ok: false,
          models: [],
          message: err instanceof Error ? err.message : String(err),
        };
      }
    }
    return probeProvider(config);
  }

  async function handlePickWorkspaceFolder(): Promise<{ ok: boolean; message?: string }> {
    if (isNativeDesktop) {
      try {
        const picked = (await desktopIpc.pickAiFolder()) as string | null;
        if (picked) {
          setWorkspaceRoot(picked);
          saveDesktopWorkspaceRoot(picked);
          return { ok: true };
        }
        return { ok: false };
      } catch (err) {
        return { ok: false, message: err instanceof Error ? err.message : String(err) };
      }
    }
    try {
      const handle = await pickBrowserFolder();
      if (handle) {
        setBrowserFolder(handle);
        return { ok: true };
      }
      return { ok: false };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : String(err) };
    }
  }

  async function handleSendAiPrompt(config: AiProviderConfig, prompt: string) {
    if (isNativeDesktop) {
      try {
        const res = (await desktopIpc.runAiAgent(
          config,
          prompt,
          aiSearchConfig,
          workspaceRoot || null
        )) as {
          ok?: boolean;
          text?: string;
          error?: string;
          events?: AgentToolEvent[];
        } | null;
        if (res) {
          return {
            ok: Boolean(res.ok),
            text: res.text ?? "",
            error: res.error,
            events: res.events ?? [],
          };
        }
      } catch (err) {
        return {
          ok: false,
          text: "",
          error: err instanceof Error ? err.message : String(err),
        };
      }
    }
    const result = await runAgent({
      config,
      prompt,
      search: aiSearchConfig,
      host: browserFolder ? createBrowserHost(browserFolder) : undefined,
    });
    return {
      ok: result.ok,
      text: result.text,
      error: result.error,
      events: result.events,
    };
  }

  function handleExportBackup() {
    const backup = createBackupFile({
      investigations,
      sources,
      policyRules,
      activity,
      aiProviders,
      workspaceLayouts,
    });
    downloadJsonFile(`solexa-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(backup, null, 2));
  }

  async function handleImportBackup(raw: string): Promise<{ ok: boolean; message: string }> {
    const parsed = parseBackupFile(raw);
    if (!parsed.ok) {
      return { ok: false, message: translate(language, "data.importFailed", { error: parsed.error }) };
    }
    const backup = parsed.backup;
    if (isNativeDesktop) {
      try {
        await desktopIpc.importBackup(raw);
      } catch (err) {
        return {
          ok: false,
          message: translate(language, "data.importFailed", {
            error: err instanceof Error ? err.message : String(err),
          }),
        };
      }
    }
    setInvestigations(backup.investigations);
    setSources(backup.sources);
    setPolicyRules(backup.policyRules);
    setActivity(backup.activity);
    setAiProviders(backup.aiProviders);
    setWorkspaceLayouts(backup.workspaceLayouts);
    setActiveInvestigationId(backup.investigations[0]?.id ?? "");
    return {
      ok: true,
      message: translate(language, "data.imported", {
        investigations: backup.investigations.length,
        sources: backup.sources.length,
      }),
    };
  }

  async function handleExportSync(): Promise<{ ok: boolean; message: string }> {
    try {
      if (isNativeDesktop) {
        const bundle = await desktopIpc.exportSyncBundle();
        if (bundle) {
          downloadJsonFile(
            `solexa-sync-${new Date().toISOString().slice(0, 10)}.json`,
            JSON.stringify(bundle, null, 2)
          );
        }
      } else {
        const body = JSON.stringify({ investigations, sources, policyRules });
        const bundle = {
          format: "solexa-sync-v1",
          exportedAt: new Date().toISOString(),
          sourcePlatform: "web",
          bundleSha256: sha256Hex(body),
          investigations,
          sources,
          policyRules,
        };
        downloadJsonFile(
          `solexa-sync-${new Date().toISOString().slice(0, 10)}.json`,
          JSON.stringify(bundle, null, 2)
        );
      }
      return { ok: true, message: translate(language, "data.exported") };
    } catch (err) {
      return {
        ok: false,
        message: translate(language, "data.importFailed", {
          error: err instanceof Error ? err.message : String(err),
        }),
      };
    }
  }

  async function handleImportSync(raw: string): Promise<{ ok: boolean; message: string }> {
    try {
      if (isNativeDesktop) {
        const parsed = JSON.parse(raw) as unknown;
        const updated = (await desktopIpc.importSyncBundle(parsed)) as {
          investigations?: Investigation[];
          sources?: EvidenceSource[];
          policyRules?: SourcePolicyRule[];
        } | null;
        if (updated) {
          setInvestigations(updated.investigations ?? []);
          setSources(updated.sources ?? []);
          setPolicyRules(updated.policyRules ?? []);
          setActiveInvestigationId(updated.investigations?.[0]?.id ?? "");
        }
      } else {
        const parsed = JSON.parse(raw) as {
          format?: string;
          investigations?: Investigation[];
          sources?: EvidenceSource[];
          policyRules?: SourcePolicyRule[];
        };
        if (parsed.format !== "solexa-sync-v1") {
          throw new Error("Missing solexa-sync-v1 format.");
        }
        setInvestigations(Array.isArray(parsed.investigations) ? parsed.investigations : []);
        setSources(Array.isArray(parsed.sources) ? parsed.sources : []);
        setPolicyRules(Array.isArray(parsed.policyRules) ? parsed.policyRules : []);
        setActiveInvestigationId(parsed.investigations?.[0]?.id ?? "");
      }
      return {
        ok: true,
        message: translate(language, "data.imported", {
          investigations: Array.isArray(JSON.parse(raw).investigations)
            ? JSON.parse(raw).investigations.length
            : 0,
          sources: Array.isArray(JSON.parse(raw).sources) ? JSON.parse(raw).sources.length : 0,
        }),
      };
    } catch (err) {
      return {
        ok: false,
        message: translate(language, "data.importFailed", {
          error: err instanceof Error ? err.message : String(err),
        }),
      };
    }
  }

  function handleClearAll() {
    setInvestigations([]);
    setSources([]);
    setPolicyRules([]);
    setActivity([]);
    setAiProviders([]);
    setWorkspaceLayouts({});
    setActiveInvestigationId("");
  }

  function handleLayoutChange(investigationId: string, workspaceId: string, tab: string) {
    setWorkspaceLayouts((prev) => ({
      ...prev,
      [investigationId]: { workspaceId, tab, updatedAt: new Date().toISOString() },
    }));
  }

  return (
    <div
      className="solexa-shell-glow flex min-h-screen flex-col bg-graphite text-ink"
      dir={language === "fa" || language === "ar" ? "rtl" : "ltr"}
    >
      <main className="mx-auto flex min-h-0 w-full max-w-[1440px] flex-1 flex-col p-3.5 sm:p-5">
        <SolexaWorkspace
          language={language}
          activeTheme={effectiveTheme}
          isNativeDesktop={isNativeDesktop}
          investigations={investigations}
          activeInvestigationId={activeInvestigationId}
          onSelectInvestigation={setActiveInvestigationId}
          onCreateInvestigation={handleCreateInvestigation}
          onTransitionInvestigation={handleTransitionInvestigation}
          onAdvanceStage={handleAdvanceStage}
          sources={sources}
          onIngestSource={handleIngestSource}
          onRunAnalysis={handleRunAnalysis}
          policyRules={policyRules}
          onAddPolicyRule={handleAddPolicyRule}
          onTogglePolicyRule={handleTogglePolicyRule}
          onDeletePolicyRule={handleDeletePolicyRule}
          researchers={NO_RESEARCHERS}
          extensions={extensions}
          onToggleExtension={handleToggleExtension}
          models={models}
          resources={resources}
          activity={activity}
          workspaceLayouts={workspaceLayouts}
          onLayoutChange={handleLayoutChange}
          onOpenSettings={() => openSettings("general")}
          onOpenThemeStudio={() => {
            setDraftTriggerNonce((n) => n);
            openSettings("themes");
          }}
        />
      </main>

      <SettingsModal
        open={settingsOpen}
        initialTab={settingsTab}
        language={language}
        onLanguageChange={handleLanguageChange}
        desktopSettings={desktopSettings}
        onDesktopSettingsChange={handleDesktopSettingsChange}
        activeTheme={activeTheme}
        transientTheme={transientTheme}
        customThemes={customThemes}
        draftTriggerNonce={draftTriggerNonce}
        onApplyTheme={handleApplyTheme}
        onPreviewTransient={setTransientTheme}
        onClearTransient={() => setTransientTheme(null)}
        onSaveCustom={handleSaveCustom}
        onDeleteCustom={handleDeleteCustom}
        aiProviders={aiProviders}
        onSaveAiProvider={handleSaveAiProvider}
        onDeleteAiProvider={handleDeleteAiProvider}
        onProbeAiProvider={handleProbeAiProvider}
        onSendAiPrompt={handleSendAiPrompt}
        aiSearchConfig={aiSearchConfig}
        onAiSearchConfigChange={setAiSearchConfig}
        workspaceFolderName={workspaceFolderName}
        onPickWorkspaceFolder={handlePickWorkspaceFolder}
        isNativeDesktop={isNativeDesktop}
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
        onExportSync={handleExportSync}
        onImportSync={handleImportSync}
        onClearAll={handleClearAll}
        onClose={() => {
          setTransientTheme(null);
          setSettingsOpen(false);
        }}
      />
    </div>
  );
}
