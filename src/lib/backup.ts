import type { AiProviderConfig } from "./aiProviders";
import type {
  ActivityEvent,
  EvidenceSource,
  Investigation,
  SourcePolicyRule,
} from "./solexaEngine";

export interface WorkspaceLayout {
  workspaceId: string;
  tab: string;
  updatedAt: string;
}

export interface BackupFile {
  format: "solexa-backup-v1";
  exportedAt: string;
  investigations: Investigation[];
  sources: EvidenceSource[];
  policyRules: SourcePolicyRule[];
  activity: ActivityEvent[];
  aiProviders: AiProviderConfig[];
  workspaceLayouts: Record<string, WorkspaceLayout>;
}

export interface BackupPayload {
  investigations: Investigation[];
  sources: EvidenceSource[];
  policyRules: SourcePolicyRule[];
  activity: ActivityEvent[];
  aiProviders: AiProviderConfig[];
  workspaceLayouts: Record<string, WorkspaceLayout>;
}

const KEY_LAYOUTS = "solexa.layouts.v1";

function isArrayOf(x: unknown): x is unknown[] {
  return Array.isArray(x);
}

export function createBackupFile(payload: BackupPayload, timestampIso = new Date().toISOString()): BackupFile {
  return {
    format: "solexa-backup-v1",
    exportedAt: timestampIso,
    investigations: payload.investigations,
    sources: payload.sources,
    policyRules: payload.policyRules,
    activity: payload.activity,
    aiProviders: payload.aiProviders,
    workspaceLayouts: payload.workspaceLayouts,
  };
}

export function parseBackupFile(raw: string): { ok: true; backup: BackupFile } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(raw) as Partial<BackupFile>;
    if (!parsed || parsed.format !== "solexa-backup-v1") {
      return { ok: false, error: "This file is not a SOLEXA backup (missing solexa-backup-v1 format)." };
    }
    if (!isArrayOf(parsed.investigations) || !isArrayOf(parsed.sources)) {
      return { ok: false, error: "Backup file is missing investigations or sources." };
    }
    const backup: BackupFile = {
      format: "solexa-backup-v1",
      exportedAt: typeof parsed.exportedAt === "string" ? parsed.exportedAt : new Date().toISOString(),
      investigations: parsed.investigations as Investigation[],
      sources: parsed.sources as EvidenceSource[],
      policyRules: isArrayOf(parsed.policyRules) ? (parsed.policyRules as SourcePolicyRule[]) : [],
      activity: isArrayOf(parsed.activity) ? (parsed.activity as ActivityEvent[]) : [],
      aiProviders: isArrayOf(parsed.aiProviders) ? (parsed.aiProviders as AiProviderConfig[]) : [],
      workspaceLayouts:
        parsed.workspaceLayouts && typeof parsed.workspaceLayouts === "object"
          ? (parsed.workspaceLayouts as Record<string, WorkspaceLayout>)
          : {},
    };
    return { ok: true, backup };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Invalid JSON" };
  }
}

export function loadWorkspaceLayouts(): Record<string, WorkspaceLayout> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(KEY_LAYOUTS);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return {};
    return parsed as Record<string, WorkspaceLayout>;
  } catch {
    return {};
  }
}

export function saveWorkspaceLayouts(layouts: Record<string, WorkspaceLayout>): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY_LAYOUTS, JSON.stringify(layouts));
  } catch {
    // Ignore quota errors
  }
}

export function setWorkspaceLayout(
  investigationId: string,
  workspaceId: string,
  tab: string
): Record<string, WorkspaceLayout> {
  const all = loadWorkspaceLayouts();
  all[investigationId] = {
    workspaceId,
    tab,
    updatedAt: new Date().toISOString(),
  };
  saveWorkspaceLayouts(all);
  return all;
}

export function downloadJsonFile(filename: string, json: string): void {
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
