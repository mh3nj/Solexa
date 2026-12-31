import { useEffect, useState } from "react";
import type { Theme } from "../lib/theme";
import type { DesktopSettings } from "../lib/themeStorage";
import { toggleRunAtStartup, toggleRunAtStartupInTray } from "../lib/solexaEngine";
import type { AiProviderConfig } from "../lib/aiProviders";
import type { AiSearchConfig } from "../lib/aiTools";
import { LANGUAGES, translate } from "../lib/i18n";
import { SolexaLogoVertical } from "./SolexaBrand";
import { ThemeStudio } from "./ThemeStudio";
import { AiProvidersPanel, type ProbeOutcome, type PromptOutcome } from "./AiProvidersPanel";
import { DataPanel } from "./DataPanel";
import { AboutInfoButton } from "./InfoButton";
import { Bot, Database, Info, Monitor, Palette, Sliders, X } from "lucide-react";

export type SettingsTab = "general" | "ai" | "data" | "themes" | "about";

export function SettingsModal({
  open,
  initialTab = "general",
  language,
  onLanguageChange,
  desktopSettings,
  onDesktopSettingsChange,
  activeTheme,
  transientTheme,
  customThemes,
  draftTriggerNonce,
  onApplyTheme,
  onPreviewTransient,
  onClearTransient,
  onSaveCustom,
  onDeleteCustom,
  aiProviders,
  onSaveAiProvider,
  onDeleteAiProvider,
  onProbeAiProvider,
  onSendAiPrompt,
  aiSearchConfig,
  onAiSearchConfigChange,
  workspaceFolderName,
  onPickWorkspaceFolder,
  isNativeDesktop,
  onExportBackup,
  onImportBackup,
  onExportSync,
  onImportSync,
  onClearAll,
  onClose,
}: {
  open: boolean;
  initialTab?: SettingsTab;
  language: string;
  onLanguageChange: (lang: string) => void;
  desktopSettings: DesktopSettings;
  onDesktopSettingsChange: (next: DesktopSettings) => void;
  activeTheme: Theme;
  transientTheme: Theme | null;
  customThemes: Theme[];
  draftTriggerNonce: number;
  onApplyTheme: (theme: Theme) => void;
  onPreviewTransient: (theme: Theme) => void;
  onClearTransient: () => void;
  onSaveCustom: (theme: Theme, andApply: boolean) => void;
  onDeleteCustom: (id: string) => void;
  aiProviders: AiProviderConfig[];
  onSaveAiProvider: (config: AiProviderConfig) => void;
  onDeleteAiProvider: (presetId: string) => void;
  onProbeAiProvider: (config: AiProviderConfig) => Promise<ProbeOutcome>;
  onSendAiPrompt: (config: AiProviderConfig, prompt: string) => Promise<PromptOutcome>;
  aiSearchConfig: AiSearchConfig;
  onAiSearchConfigChange: (next: AiSearchConfig) => void;
  workspaceFolderName: string;
  onPickWorkspaceFolder: () => Promise<{ ok: boolean; message?: string }>;
  isNativeDesktop: boolean;
  onExportBackup: () => void;
  onImportBackup: (raw: string) => Promise<{ ok: boolean; message: string }>;
  onExportSync: () => Promise<{ ok: boolean; message: string }>;
  onImportSync: (raw: string) => Promise<{ ok: boolean; message: string }>;
  onClearAll: () => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const t = (key: string, vars?: Record<string, string | number>) =>
    translate(language, key, vars);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-graphite/85 p-3 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="solexa-elevated flex h-[min(92vh,840px)] w-[min(96vw,1160px)] flex-col overflow-hidden rounded-2xl md:flex-row">
        <aside className="flex shrink-0 flex-row gap-1 overflow-x-auto border-b border-line bg-panel/70 p-2 md:w-56 md:flex-col md:border-b-0 md:border-r md:p-3.5">
          <SettingsTabButton
            icon={<Sliders className="h-4 w-4" />}
            active={tab === "general"}
            onClick={() => setTab("general")}
          >
            General
          </SettingsTabButton>
          <SettingsTabButton
            icon={<Bot className="h-4 w-4" />}
            active={tab === "ai"}
            onClick={() => setTab("ai")}
          >
            {t("ai.tab")}
          </SettingsTabButton>
          <SettingsTabButton
            icon={<Database className="h-4 w-4" />}
            active={tab === "data"}
            onClick={() => setTab("data")}
          >
            {t("data.tab")}
          </SettingsTabButton>
          <SettingsTabButton
            icon={<Palette className="h-4 w-4" />}
            active={tab === "themes"}
            onClick={() => setTab("themes")}
          >
            Theme Studio
          </SettingsTabButton>
          <SettingsTabButton
            icon={<Info className="h-4 w-4" />}
            active={tab === "about"}
            onClick={() => setTab("about")}
          >
            About
          </SettingsTabButton>
        </aside>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <header className="flex shrink-0 items-center justify-between border-b border-line px-5 py-3">
            <div>
              <h2 className="text-sm font-semibold text-ink">
                {tab === "themes"
                  ? "Theme Studio"
                  : tab === "about"
                    ? "About SOLEXA"
                    : tab === "ai"
                      ? t("ai.tab")
                      : tab === "data"
                        ? t("data.tab")
                        : "General Settings"}
              </h2>
              <p className="text-xs text-muted">
                {tab === "themes"
                  ? "34 mh3nj-themes plus custom theme creation synced across the entire app"
                  : tab === "ai"
                    ? t("ai.subtitle")
                    : tab === "data"
                      ? t("data.importBackupHint")
                      : "Desktop workspace preferences and system tray behavior"}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close settings"
              className="rounded p-1.5 text-muted transition-colors hover:bg-panel hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </header>

          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-5">
            {tab === "general" ? (
              <div className="max-w-2xl space-y-6">
                <section className="space-y-2.5">
                  <div>
                    <h3 className="text-xs font-semibold text-ink">Interface language</h3>
                    <p className="text-xs text-muted">
                      Updates workspace labels and tray menu terminology immediately.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {LANGUAGES.map((lang) => (
                      <button
                        key={lang.code}
                        type="button"
                        onClick={() => onLanguageChange(lang.code)}
                        aria-pressed={language === lang.code}
                        className={`rounded border px-3 py-1.5 text-xs font-medium transition-colors ${
                          language === lang.code
                            ? "border-amber bg-amber/10 text-amber"
                            : "border-line text-muted hover:text-ink"
                        }`}
                      >
                        {lang.nativeLabel}
                      </button>
                    ))}
                  </div>
                </section>

                <section className="space-y-3 border-t border-line pt-5">
                  <div className="flex items-center gap-2">
                    <Monitor className="h-4 w-4 text-amber" aria-hidden="true" />
                    <div>
                      <h3 className="text-xs font-semibold text-ink">
                        Desktop Startup &amp; System Tray
                      </h3>
                      <p className="text-xs text-muted">
                        Desktop-only behavior. Only one startup option can be enabled at a time, or leave both disabled.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <SettingToggle
                      id="setting-run-at-startup"
                      label="Run at startup"
                      description="Launch SOLEXA Desktop automatically when you sign in and open the workspace window."
                      checked={desktopSettings.startupMode === "app"}
                      onToggle={() =>
                        onDesktopSettingsChange({
                          ...desktopSettings,
                          startupMode: toggleRunAtStartup(desktopSettings.startupMode),
                        })
                      }
                    />

                    <SettingToggle
                      id="setting-run-at-startup-tray"
                      label="Run at startup in tray"
                      description="Launch SOLEXA silently in the system notification tray on sign-in until opened."
                      checked={desktopSettings.startupMode === "tray"}
                      onToggle={() =>
                        onDesktopSettingsChange({
                          ...desktopSettings,
                          startupMode: toggleRunAtStartupInTray(desktopSettings.startupMode),
                        })
                      }
                    />

                    <SettingToggle
                      id="setting-close-to-tray"
                      label="Close to tray"
                      description="Keep SOLEXA running with its reactive accent tray icon when the window is closed."
                      checked={desktopSettings.closeToTray}
                      onToggle={() =>
                        onDesktopSettingsChange({
                          ...desktopSettings,
                          closeToTray: !desktopSettings.closeToTray,
                        })
                      }
                    />
                  </div>
                </section>
              </div>
            ) : null}

            {tab === "ai" ? (
              <AiProvidersPanel
                language={language}
                providers={aiProviders}
                onSaveProvider={onSaveAiProvider}
                onDeleteProvider={onDeleteAiProvider}
                onProbe={onProbeAiProvider}
                onSendPrompt={onSendAiPrompt}
                searchConfig={aiSearchConfig}
                onSearchConfigChange={onAiSearchConfigChange}
                workspaceFolderName={workspaceFolderName}
                onPickFolder={onPickWorkspaceFolder}
              />
            ) : null}

            {tab === "data" ? (
              <DataPanel
                language={language}
                isNativeDesktop={isNativeDesktop}
                onExportBackup={onExportBackup}
                onImportBackup={onImportBackup}
                onExportSync={onExportSync}
                onImportSync={onImportSync}
                onClearAll={onClearAll}
              />
            ) : null}

            {tab === "themes" ? (
              <ThemeStudio
                activeTheme={activeTheme}
                transientTheme={transientTheme}
                customThemes={customThemes}
                draftTriggerNonce={draftTriggerNonce}
                onApplyTheme={onApplyTheme}
                onPreviewTransient={onPreviewTransient}
                onClearTransient={onClearTransient}
                onSaveCustom={onSaveCustom}
                onDeleteCustom={onDeleteCustom}
              />
            ) : null}

            {tab === "about" ? (
              <div className="max-w-xl space-y-5">
                <div className="flex flex-col items-start gap-4 rounded-lg border border-line bg-panel/50 p-6 sm:flex-row sm:items-center">
                  <SolexaLogoVertical className="h-24 w-auto shrink-0" />
                  <div className="space-y-1.5">
                    <div className="text-sm font-semibold text-ink">
                      SOLEXA Autonomous Investigation Platform
                    </div>
                    <p className="text-xs leading-relaxed text-muted">
                      Local-first investigation engine across Desktop (Rust + Tauri v2) and Mobile (Flutter). Zero cloud requirement, full offline provenance, and unified theme tokens.
                    </p>
                    <p className="font-mono text-xs text-muted">
                      Active theme: {activeTheme.name} ({activeTheme.accent})
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3 rounded-lg border border-amber/40 bg-amber/5 p-4">
                  <AboutInfoButton language={language} variant="icon" />
                  <p
                    className="text-xs leading-relaxed text-ink"
                    dir={language === "fa" || language === "ar" ? "rtl" : "ltr"}
                  >
                    {t("info.credit")}
                  </p>
                </div>
                <p className="text-xs text-muted">
                  All SOLEXA icons, horizontal/vertical SVG lockups, and desktop tray icons dynamically inherit colors from the active theme in Theme Studio.
                </p>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

function SettingsTabButton({
  icon,
  active,
  onClick,
  children,
}: {
  icon: React.ReactNode;
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={`flex items-center gap-2 rounded px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
        active ? "bg-amber/12 text-amber" : "text-muted hover:bg-graphite hover:text-ink"
      }`}
    >
      {icon}
      <span>{children}</span>
    </button>
  );
}

function SettingToggle({
  id,
  label,
  description,
  checked,
  onToggle,
}: {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-md border border-line bg-panel/40 px-4 py-3">
      <div className="min-w-0">
        <label htmlFor={id} className="block cursor-pointer text-xs font-semibold text-ink">
          {label}
        </label>
        <p className="mt-0.5 text-xs leading-relaxed text-muted">{description}</p>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={onToggle}
        className={`relative mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
          checked ? "bg-amber" : "bg-line"
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full transition-transform ${
            checked ? "translate-x-4 bg-onaccent" : "translate-x-0.5 bg-ink"
          }`}
        />
      </button>
    </div>
  );
}
