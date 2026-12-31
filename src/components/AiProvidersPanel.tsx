import { useState } from "react";
import { Bot, CheckCircle2, FolderOpen, PlugZap, Search, Send, Trash2, Wrench, XCircle } from "lucide-react";
import {
  AI_PROVIDER_CATALOG,
  createProviderConfig,
  type AiProviderConfig,
} from "../lib/aiProviders";
import type { AgentToolEvent, AiSearchConfig, SearchProviderId } from "../lib/aiTools";
import { translate } from "../lib/i18n";

export type ProbeOutcome = { ok: boolean; models: string[]; message: string };
export type PromptOutcome = {
  ok: boolean;
  text: string;
  error?: string;
  events?: AgentToolEvent[];
};

export function AiProvidersPanel({
  language,
  providers,
  onSaveProvider,
  onDeleteProvider,
  onProbe,
  onSendPrompt,
  searchConfig,
  onSearchConfigChange,
  workspaceFolderName,
  onPickFolder,
}: {
  language: string;
  providers: AiProviderConfig[];
  onSaveProvider: (config: AiProviderConfig) => void;
  onDeleteProvider: (presetId: string) => void;
  onProbe: (config: AiProviderConfig) => Promise<ProbeOutcome>;
  onSendPrompt: (config: AiProviderConfig, prompt: string) => Promise<PromptOutcome>;
  searchConfig: AiSearchConfig;
  onSearchConfigChange: (next: AiSearchConfig) => void;
  workspaceFolderName: string;
  onPickFolder: () => Promise<{ ok: boolean; message?: string }>;
}) {
  const t = (key: string, vars?: Record<string, string | number>) =>
    translate(language, key, vars);
  const [probes, setProbes] = useState<Record<string, ProbeOutcome | "loading">>({});
  const [prompts, setPrompts] = useState<Record<string, string>>({});
  const [responses, setResponses] = useState<Record<string, PromptOutcome | "loading">>({});
  const [folderMessage, setFolderMessage] = useState<string>("");
  const searchProviders: Array<{ id: SearchProviderId; label: string }> = [
    { id: "none", label: t("aiTools.searchNone") },
    { id: "searxng", label: t("aiTools.searchLocal") },
    { id: "tavily", label: t("aiTools.searchTavily") },
    { id: "brave", label: t("aiTools.searchBrave") },
    { id: "serper", label: t("aiTools.searchSerper") },
  ];

  const configured = new Map(providers.map((p) => [p.presetId, p]));
  const groups: Array<{ id: "local" | "online"; label: string }> = [
    { id: "local", label: t("ai.local") },
    { id: "online", label: t("ai.online") },
  ];

  async function handleProbe(config: AiProviderConfig) {
    setProbes((prev) => ({ ...prev, [config.presetId]: "loading" }));
    const result = await onProbe(config);
    setProbes((prev) => ({ ...prev, [config.presetId]: result }));
  }

  async function handleSend(config: AiProviderConfig) {
    const prompt = (prompts[config.presetId] ?? "").trim();
    if (!prompt) return;
    setResponses((prev) => ({ ...prev, [config.presetId]: "loading" }));
    const result = await onSendPrompt(config, prompt);
    setResponses((prev) => ({ ...prev, [config.presetId]: result }));
  }

  async function handlePickFolder() {
    const result = await onPickFolder();
    setFolderMessage(result.ok ? "" : result.message ?? "");
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-line bg-panel/50 p-3 space-y-1">
        <div className="flex items-center gap-2 text-xs font-semibold text-ink">
          <Bot className="h-4 w-4 text-amber" aria-hidden="true" />
          {t("ai.subtitle")}
        </div>
        <p className="text-[11px] leading-relaxed text-muted">{t("ai.optionalNote")}</p>
        <p className="text-[11px] leading-relaxed text-muted">{t("ai.keyNote")}</p>
      </div>

      <section className="rounded-xl border border-line bg-panel/50 p-3 space-y-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-ink">
          <Wrench className="h-4 w-4 text-amber" aria-hidden="true" />
          {t("aiTools.title")}
        </div>
        <p className="text-[11px] leading-relaxed text-muted">{t("aiTools.note")}</p>

        <div className="space-y-1.5">
          <span className="text-[11px] text-muted">{t("aiTools.folder")}</span>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg border border-line bg-graphite px-2.5 py-1.5 font-mono text-[11px] text-ink">
              {workspaceFolderName || t("aiTools.noFolder")}
            </span>
            <button
              type="button"
              onClick={handlePickFolder}
              className="solexa-surface inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-ink hover:border-amber"
            >
              <FolderOpen className="h-3 w-3 text-amber" />
              {t("aiTools.pickFolder")}
            </button>
          </div>
          <p className="text-[10px] text-muted">{t("aiTools.folderRule")}</p>
          {folderMessage ? (
            <p className="text-[11px] text-rose">{folderMessage}</p>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <label className="block space-y-1">
            <span className="inline-flex items-center gap-1 text-[11px] text-muted">
              <Search className="h-3 w-3 text-amber" />
              {t("aiTools.searchTitle")}
            </span>
            <select
              value={searchConfig.provider}
              onChange={(e) =>
                onSearchConfigChange({
                  ...searchConfig,
                  provider: e.target.value as SearchProviderId,
                })
              }
              className="solexa-surface w-full rounded-lg px-2.5 py-1.5 text-[11px] text-ink"
            >
              {searchProviders.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          {searchConfig.provider === "searxng" ? (
            <label className="block space-y-1 sm:col-span-2">
              <span className="text-[11px] text-muted">{t("aiTools.localUrl")}</span>
              <input
                type="text"
                dir="ltr"
                value={searchConfig.localUrl}
                onChange={(e) =>
                  onSearchConfigChange({ ...searchConfig, localUrl: e.target.value })
                }
                className="solexa-surface w-full rounded-lg px-2.5 py-1.5 font-mono text-[11px] text-ink"
              />
            </label>
          ) : searchConfig.provider !== "none" ? (
            <label className="block space-y-1 sm:col-span-2">
              <span className="text-[11px] text-muted">{t("aiTools.searchKey")}</span>
              <input
                type="password"
                dir="ltr"
                autoComplete="off"
                value={searchConfig.apiKey}
                onChange={(e) =>
                  onSearchConfigChange({ ...searchConfig, apiKey: e.target.value })
                }
                className="solexa-surface w-full rounded-lg px-2.5 py-1.5 font-mono text-[11px] text-ink"
              />
            </label>
          ) : null}
        </div>
        {searchConfig.provider === "searxng" ? (
          <p className="text-[10px] text-muted">{t("aiTools.localHint")}</p>
        ) : null}
      </section>

      {groups.map((group) => (
        <section key={group.id} className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">
            {group.label}
          </h3>
          <div className="space-y-2">
            {AI_PROVIDER_CATALOG.filter((preset) => preset.group === group.id).map((preset) => {
              const config = configured.get(preset.id);
              const probe = probes[preset.id];
              const response = responses[preset.id];
              return (
                <div key={preset.id} className="solexa-inset rounded-xl p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-ink">{preset.name}</span>
                        {config ? (
                          <span
                            className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                              config.enabled
                                ? "bg-teal/15 text-teal"
                                : "bg-panel text-muted"
                            }`}
                          >
                            {config.enabled ? t("ai.enabled") : t("ai.disabled")}
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-0.5 text-[11px] leading-snug text-muted">{preset.notes}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {config ? (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              onSaveProvider({ ...config, enabled: !config.enabled })
                            }
                            className="solexa-surface rounded-lg px-2.5 py-1 text-[11px] font-medium text-ink hover:border-amber"
                          >
                            {config.enabled ? t("ai.disabled") : t("ai.enable")}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleProbe(config)}
                            disabled={probe === "loading"}
                            className="solexa-surface inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium text-ink hover:border-amber disabled:opacity-60"
                          >
                            <PlugZap className="h-3 w-3 text-amber" />
                            {probe === "loading" ? t("ai.testing") : t("ai.test")}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteProvider(preset.id)}
                            aria-label={t("ai.delete")}
                            className="solexa-surface inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium text-rose hover:border-rose"
                          >
                            <Trash2 className="h-3 w-3" />
                            {t("ai.delete")}
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            const created = createProviderConfig(preset.id);
                            if (created) onSaveProvider({ ...created, enabled: true });
                          }}
                          className="rounded-lg bg-amber px-2.5 py-1 text-[11px] font-semibold text-onaccent hover:opacity-90"
                        >
                          {t("ai.enable")}
                        </button>
                      )}
                    </div>
                  </div>

                  {config ? (
                    <>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        <label className="block space-y-1 sm:col-span-3">
                          <span className="text-[11px] text-muted">{t("ai.endpoint")}</span>
                          <input
                            type="text"
                            dir="ltr"
                            value={config.endpoint}
                            onChange={(e) =>
                              onSaveProvider({ ...config, endpoint: e.target.value })
                            }
                            className="solexa-surface w-full rounded-lg px-2.5 py-1.5 font-mono text-[11px] text-ink"
                          />
                        </label>
                        <label className="block space-y-1 sm:col-span-2">
                          <span className="text-[11px] text-muted">{t("ai.model")}</span>
                          <input
                            type="text"
                            dir="ltr"
                            value={config.model}
                            onChange={(e) =>
                              onSaveProvider({ ...config, model: e.target.value })
                            }
                            className="solexa-surface w-full rounded-lg px-2.5 py-1.5 font-mono text-[11px] text-ink"
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="text-[11px] text-muted">
                            {t("ai.apiKey")} {preset.requiresKey ? "" : `(${t("common.optional")})`}
                          </span>
                          <input
                            type="password"
                            dir="ltr"
                            autoComplete="off"
                            value={config.apiKey}
                            onChange={(e) =>
                              onSaveProvider({ ...config, apiKey: e.target.value })
                            }
                            className="solexa-surface w-full rounded-lg px-2.5 py-1.5 font-mono text-[11px] text-ink"
                          />
                        </label>
                      </div>

                      {probe && probe !== "loading" ? (
                        <div
                          className={`flex items-start gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] ${
                            probe.ok
                              ? "border-teal/50 bg-teal/8 text-teal"
                              : "border-rose/50 bg-rose/8 text-rose"
                          }`}
                        >
                          {probe.ok ? (
                            <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0" />
                          ) : (
                            <XCircle className="mt-0.5 h-3 w-3 shrink-0" />
                          )}
                          <span className="break-words">
                            {probe.ok
                              ? probe.models.length > 0
                                ? t("ai.connected", { models: probe.models.slice(0, 8).join(", ") })
                                : `${t("ai.connectedNoList")} ${probe.message}`
                              : t("ai.failed", { error: probe.message })}
                          </span>
                        </div>
                      ) : null}

                      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-end">
                        <label className="block flex-1 space-y-1">
                          <span className="text-[11px] text-muted">{t("ai.promptLabel")}</span>
                          <input
                            type="text"
                            value={prompts[preset.id] ?? ""}
                            onChange={(e) =>
                              setPrompts((prev) => ({ ...prev, [preset.id]: e.target.value }))
                            }
                            className="solexa-surface w-full rounded-lg px-2.5 py-1.5 text-[11px] text-ink"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => handleSend(config)}
                          disabled={response === "loading"}
                          className="solexa-surface inline-flex items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-ink hover:border-amber disabled:opacity-60"
                        >
                          <Send className="h-3 w-3 text-amber" />
                          {response === "loading" ? t("ai.sending") : t("ai.send")}
                        </button>
                      </div>

                      {response && response !== "loading" ? (
                        <div
                          className={`rounded-lg border px-2.5 py-1.5 text-[11px] ${
                            response.ok
                              ? "border-line bg-panel/60 text-ink"
                              : "border-rose/50 bg-rose/8 text-rose"
                          }`}
                        >
                          <div className="mb-0.5 font-mono text-[10px] text-muted">
                            {t("ai.response")}
                          </div>
                          <div className="whitespace-pre-wrap break-words">
                            {response.ok ? response.text : t("ai.failed", { error: response.error ?? "" })}
                          </div>
                          {response.events && response.events.length > 0 ? (
                            <div className="mt-2 space-y-1 border-t border-line pt-1.5">
                              <div className="font-mono text-[10px] text-muted">{t("aiTools.toolLog")}</div>
                              {response.events.map((event, index) => (
                                <div
                                  key={`${event.round}-${event.name}-${index}`}
                                  className={`font-mono text-[10px] ${event.ok ? "text-teal" : "text-rose"}`}
                                >
                                  {event.name}: {event.summary}
                                </div>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      ) : null}
                    </>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
