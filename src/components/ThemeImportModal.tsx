import { useEffect, useRef, useState } from "react";
import { parseThemeJson, type Theme } from "../lib/theme";
import { Upload, X } from "lucide-react";

export function ThemeImportModal({
  open,
  onClose,
  onImport,
}: {
  open: boolean;
  onClose: () => void;
  onImport: (theme: Theme) => void;
}) {
  const [jsonText, setJsonText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  function handleFile(file: File | undefined) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === "string" ? reader.result : "";
      setJsonText(content);
      setError(null);
    };
    reader.onerror = () => setError("Could not read selected file.");
    reader.readAsText(file);
  }

  function handleSubmit() {
    if (!jsonText.trim()) {
      setError("Paste a theme JSON or choose a .json file first.");
      return;
    }
    const { theme, error: parseErr } = parseThemeJson(jsonText);
    if (!theme) {
      setError(parseErr || "Invalid theme JSON.");
      return;
    }
    onImport(theme);
    setJsonText("");
    setError(null);
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-graphite/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Import theme JSON"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl rounded-lg border border-line bg-panel p-5 shadow-xl">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-ink">Import Theme JSON</h2>
            <p className="text-xs text-muted">
              Supports SOLEXA 8-token JSON and VS Code themes from mh3nj-themes.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close import modal"
            className="rounded p-1.5 text-muted hover:bg-graphite hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-3 flex items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded border border-line bg-graphite px-3 py-1.5 text-xs font-medium text-ink hover:border-amber"
          >
            <Upload className="h-3.5 w-3.5" />
            Choose .json file
          </button>
        </div>

        <label className="block">
          <span className="sr-only">Theme JSON content</span>
          <textarea
            value={jsonText}
            onChange={(e) => {
              setJsonText(e.target.value);
              setError(null);
            }}
            rows={9}
            placeholder='{"name": "My Theme", "type": "dark", "colors": {"editor.background": "#12151b", ...}}'
            className="w-full rounded border border-line bg-graphite p-3 font-mono text-xs text-ink placeholder:text-muted/60"
          />
        </label>

        {error ? <p className="mt-2 text-xs text-rose">{error}</p> : null}

        <div className="mt-4 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-line px-4 py-2 text-xs font-medium text-muted hover:text-ink"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            className="rounded bg-amber px-4 py-2 text-xs font-medium text-onaccent hover:opacity-90"
          >
            Import into Studio
          </button>
        </div>
      </div>
    </div>
  );
}
