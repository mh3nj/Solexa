import { useState } from "react";
import { Database, Download, FileJson, Trash2, Upload } from "lucide-react";
import { translate } from "../lib/i18n";

export function DataPanel({
  language,
  isNativeDesktop,
  onExportBackup,
  onImportBackup,
  onExportSync,
  onImportSync,
  onClearAll,
}: {
  language: string;
  isNativeDesktop: boolean;
  onExportBackup: () => void;
  onImportBackup: (raw: string) => Promise<{ ok: boolean; message: string }>;
  onExportSync: () => Promise<{ ok: boolean; message: string }>;
  onImportSync: (raw: string) => Promise<{ ok: boolean; message: string }>;
  onClearAll: () => void;
}) {
  const t = (key: string, vars?: Record<string, string | number>) =>
    translate(language, key, vars);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [importText, setImportText] = useState("");

  async function handleBackupFile(file: File) {
    try {
      const raw = await file.text();
      const res = await onImportBackup(raw);
      setFeedback(res);
    } catch (err) {
      setFeedback({
        ok: false,
        message: t("data.importFailed", {
          error: err instanceof Error ? err.message : String(err),
        }),
      });
    }
  }

  return (
    <div className="max-w-2xl space-y-5">
      <section className="solexa-inset rounded-xl p-3.5 space-y-2.5">
        <div className="flex items-center gap-2">
          <Database className="h-4 w-4 text-amber" aria-hidden="true" />
          <h3 className="text-xs font-semibold text-ink">{t("data.sectionBackup")}</h3>
        </div>
        <p className="text-[11px] leading-relaxed text-muted">{t("data.importBackupHint")}</p>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onExportBackup}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber px-3 py-1.5 text-xs font-semibold text-onaccent hover:opacity-90"
          >
            <Download className="h-3.5 w-3.5" />
            {t("data.exportBackup")}
          </button>
          <label className="solexa-surface inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-ink hover:border-amber">
            <Upload className="h-3.5 w-3.5 text-amber" />
            {t("data.importBackup")}
            <input
              type="file"
              accept=".json,application/json"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleBackupFile(f);
              }}
            />
          </label>
        </div>
      </section>

      <section className="solexa-inset rounded-xl p-3.5 space-y-2.5">
        <div className="flex items-center gap-2">
          <FileJson className="h-4 w-4 text-amber" aria-hidden="true" />
          <h3 className="text-xs font-semibold text-ink">{t("data.sectionSync")}</h3>
        </div>
        <p className="text-[11px] leading-relaxed text-muted">{t("data.syncHint")}</p>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={async () => setFeedback(await onExportSync())}
            className="solexa-surface rounded-lg px-3 py-1.5 text-xs font-medium text-ink hover:border-amber"
          >
            {t("data.exportSync")}
          </button>
          <button
            type="button"
            disabled={!importText.trim()}
            onClick={async () => setFeedback(await onImportSync(importText))}
            className="solexa-surface rounded-lg px-3 py-1.5 text-xs font-medium text-ink hover:border-amber disabled:opacity-50"
          >
            {t("data.importSync")}
          </button>
        </div>
        <textarea
          rows={3}
          value={importText}
          onChange={(e) => setImportText(e.target.value)}
          placeholder="solexa-sync-v1 JSON"
          dir="ltr"
          className="solexa-surface w-full rounded-lg p-2 font-mono text-[10px] text-ink"
        />
        {isNativeDesktop ? null : (
          <p className="text-[11px] text-muted">{t("data.sectionSync")}</p>
        )}
      </section>

      <section className="rounded-xl border border-rose/40 bg-rose/5 p-3.5 space-y-2">
        <button
          type="button"
          onClick={() => {
            if (window.confirm(t("data.clearConfirm"))) {
              onClearAll();
              setFeedback({ ok: true, message: t("data.cleared") });
            }
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-rose/60 px-3 py-1.5 text-xs font-medium text-rose hover:bg-rose/10"
        >
          <Trash2 className="h-3.5 w-3.5" />
          {t("data.clear")}
        </button>
      </section>

      {feedback ? (
        <p
          className={`rounded-lg border px-3 py-2 text-xs ${
            feedback.ok
              ? "border-teal/50 bg-teal/8 text-teal"
              : "border-rose/50 bg-rose/8 text-rose"
          }`}
          dir={language === "fa" || language === "ar" ? "rtl" : "ltr"}
        >
          {feedback.message}
        </p>
      ) : null}
    </div>
  );
}
