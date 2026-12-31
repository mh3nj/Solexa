import { useMemo, useState } from "react";
import {
  BUILTIN,
  THEME_TOKENS,
  TOKEN_META,
  contrastRatio,
  createBlankDraft,
  isHexColor,
  normalizeHex,
  sanitizeTheme,
  type Theme,
  type ThemeKind,
  type ThemeToken,
} from "../lib/theme";
import { ThemePreview } from "./ThemePreview";
import { ThemeImportModal } from "./ThemeImportModal";
import {
  Check,
  Copy,
  Download,
  Eye,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
} from "lucide-react";

type FilterKind = "all" | "dark" | "light";

export function ThemeStudio({
  activeTheme,
  transientTheme,
  customThemes,
  draftTriggerNonce,
  onApplyTheme,
  onPreviewTransient,
  onClearTransient,
  onSaveCustom,
  onDeleteCustom,
}: {
  activeTheme: Theme;
  transientTheme: Theme | null;
  customThemes: Theme[];
  draftTriggerNonce: number;
  onApplyTheme: (theme: Theme) => void;
  onPreviewTransient: (theme: Theme) => void;
  onClearTransient: () => void;
  onSaveCustom: (theme: Theme, andApply: boolean) => void;
  onDeleteCustom: (id: string) => void;
}) {
  const [selectedId, setSelectedId] = useState<string>(activeTheme.id);
  const [draft, setDraft] = useState<Theme | null>(null);
  const [search, setSearch] = useState("");
  const [filterKind, setFilterKind] = useState<FilterKind>("all");
  const [liveSyncPreview, setLiveSyncPreview] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [lastTrigger, setLastTrigger] = useState(draftTriggerNonce);

  const allThemes = useMemo(() => [...customThemes, ...BUILTIN], [customThemes]);

  const selected = useMemo(
    () => allThemes.find((t) => t.id === selectedId) ?? activeTheme ?? BUILTIN[0],
    [allThemes, selectedId, activeTheme]
  );

  // Allow external "New theme" button in header to trigger a fresh blank draft cleanly
  if (draftTriggerNonce !== lastTrigger) {
    setLastTrigger(draftTriggerNonce);
    const blank = createBlankDraft();
    setDraft(blank);
    setError(null);
    setMessage(null);
    setConfirmDeleteId(null);
    if (liveSyncPreview) {
      onPreviewTransient(blank);
    }
  }

  const query = search.trim().toLowerCase();

  const filteredCustom = useMemo(
    () =>
      customThemes.filter((t) => {
        if (filterKind !== "all" && t.kind !== filterKind) return false;
        if (query && !t.name.toLowerCase().includes(query)) return false;
        return true;
      }),
    [customThemes, filterKind, query]
  );

  const filteredBuiltin = useMemo(
    () =>
      BUILTIN.filter((t) => {
        if (filterKind !== "all" && t.kind !== filterKind) return false;
        if (query && !t.name.toLowerCase().includes(query)) return false;
        return true;
      }),
    [filterKind, query]
  );

  const candidate = draft ?? selected;
  const isEditing = draft !== null;

  function selectTheme(theme: Theme) {
    setDraft(null);
    setSelectedId(theme.id);
    setError(null);
    setMessage(null);
    setConfirmDeleteId(null);
    if (liveSyncPreview) {
      onPreviewTransient(theme);
    }
  }

  function startNew() {
    const nextDraft = createBlankDraft();
    setDraft(nextDraft);
    setError(null);
    setMessage(null);
    setConfirmDeleteId(null);
    if (liveSyncPreview) {
      onPreviewTransient(nextDraft);
    }
  }

  function startDuplicate(source: Theme) {
    const nextDraft = createBlankDraft(source);
    setDraft(nextDraft);
    setError(null);
    setMessage(null);
    setConfirmDeleteId(null);
    if (liveSyncPreview) {
      onPreviewTransient(nextDraft);
    }
  }

  function startEdit(theme: Theme) {
    if (theme.builtin) {
      startDuplicate(theme);
      return;
    }
    const copy = { ...theme };
    setDraft(copy);
    setError(null);
    setMessage(null);
    setConfirmDeleteId(null);
    if (liveSyncPreview) {
      onPreviewTransient(copy);
    }
  }

  function updateDraft(patch: Partial<Theme>) {
    setDraft((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...patch };
      if (liveSyncPreview && THEME_TOKENS.every((k) => isHexColor(next[k]))) {
        onPreviewTransient(next);
      }
      return next;
    });
    setError(null);
    setMessage(null);
  }

  function updateToken(token: ThemeToken, value: string) {
    updateDraft({ [token]: value });
  }

  function switchDraftKind(nextKind: ThemeKind) {
    if (!draft) return;
    const patch: Partial<Theme> = { kind: nextKind };
    if (nextKind === "dark") {
      if (isHexColor(draft.bg) && contrastRatio(draft.ink, draft.bg) < 3) {
        patch.ink = "#e7e9ee";
      }
      if (isHexColor(draft.bg) && contrastRatio(draft.muted, draft.bg) < 3) {
        patch.muted = "#8a93a6";
      }
    } else {
      if (isHexColor(draft.bg) && contrastRatio(draft.ink, draft.bg) < 3) {
        patch.ink = "#12151b";
      }
      if (isHexColor(draft.bg) && contrastRatio(draft.muted, draft.bg) < 3) {
        patch.muted = "#4b5563";
      }
    }
    updateDraft(patch);
  }

  function toggleLiveSyncPreview() {
    const next = !liveSyncPreview;
    setLiveSyncPreview(next);
    if (next) {
      if (THEME_TOKENS.every((k) => isHexColor(candidate[k]))) {
        onPreviewTransient(candidate);
      }
    } else {
      onClearTransient();
    }
  }

  function validate(theme: Theme): string | null {
    if (!theme.name.trim()) return "Give the theme a name before saving.";
    if (THEME_TOKENS.some((token) => !isHexColor(theme[token]))) {
      return "Every color token must be a valid hex color like #1a1f28.";
    }
    return null;
  }

  function handleSave(andApply: boolean) {
    if (!draft) return;
    const problem = validate(draft);
    if (problem) {
      setError(problem);
      return;
    }
    const clean = sanitizeTheme({
      ...draft,
      name: draft.name.trim(),
      id: draft.id.startsWith("custom-") ? draft.id : `custom-${Date.now()}`,
      builtin: false,
      source: draft.source === "VS Code Import" ? "VS Code Import" : "Custom",
    });
    if (!clean) {
      setError("Could not validate color tokens.");
      return;
    }
    onSaveCustom(clean, andApply);
    setDraft(null);
    setSelectedId(clean.id);
    setLiveSyncPreview(false);
    setError(null);
    setMessage(andApply ? `Saved and applied "${clean.name}".` : `Saved "${clean.name}".`);
  }

  function handleApply() {
    if (draft) {
      const problem = validate(draft);
      if (problem) {
        setError(problem);
        return;
      }
      const existsInCustom = customThemes.some((t) => t.id === draft.id);
      if (existsInCustom) {
        const clean = sanitizeTheme(draft);
        if (clean) {
          onSaveCustom(clean, true);
          setDraft(null);
          setSelectedId(clean.id);
          setLiveSyncPreview(false);
          setMessage(`Applied "${clean.name}".`);
        }
      } else {
        onPreviewTransient(draft);
        setLiveSyncPreview(true);
        setMessage(`Previewing unsaved "${draft.name}" across UI. Click Save & apply to keep it.`);
      }
      setError(null);
      return;
    }

    onClearTransient();
    onApplyTheme(selected);
    setLiveSyncPreview(false);
    setError(null);
    setMessage(`Applied "${selected.name}" across the SOLEXA interface.`);
  }

  function handleCancelEdit() {
    setDraft(null);
    setError(null);
    setMessage(null);
    if (liveSyncPreview) {
      setLiveSyncPreview(false);
      onClearTransient();
    }
  }

  function handleConfirmDelete(id: string) {
    const targetName = customThemes.find((t) => t.id === id)?.name || "theme";
    onDeleteCustom(id);
    setConfirmDeleteId(null);
    setDraft(null);
    setLiveSyncPreview(false);
    setSelectedId(activeTheme.id === id ? BUILTIN[0].id : activeTheme.id);
    setMessage(`Deleted "${targetName}".`);
    setError(null);
  }

  function handleExportJson() {
    const payload = {
      id: candidate.id,
      name: candidate.name,
      kind: candidate.kind,
      bg: normalizeHex(candidate.bg),
      panel: normalizeHex(candidate.panel),
      line: normalizeHex(candidate.line),
      ink: normalizeHex(candidate.ink),
      muted: normalizeHex(candidate.muted),
      accent: normalizeHex(candidate.accent),
      ok: normalizeHex(candidate.ok),
      danger: normalizeHex(candidate.danger),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${candidate.id || "solexa-theme"}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setMessage(`Exported "${candidate.name}" as JSON.`);
  }

  function handleImportedTheme(imported: Theme) {
    setDraft(imported);
    setError(null);
    setMessage(`Imported "${imported.name}". Review tokens and click Save or Save & apply.`);
    if (liveSyncPreview) {
      onPreviewTransient(imported);
    }
  }

  const isSelectedActive = !transientTheme && activeTheme.id === selected.id && !isEditing;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-5 lg:flex-row">
      {/* Left Rail: Theme Library */}
      <aside className="flex w-full shrink-0 flex-col gap-3 rounded-lg border border-line bg-panel/40 p-3 lg:w-72">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search 35+ themes..."
            aria-label="Search themes"
            className="w-full rounded border border-line bg-graphite py-1.5 pl-8 pr-2.5 text-xs text-ink placeholder:text-muted/60"
          />
        </div>

        <div className="grid grid-cols-3 gap-1 rounded-md border border-line bg-graphite p-0.5">
          {(["all", "dark", "light"] as const).map((kind) => (
            <button
              key={kind}
              type="button"
              onClick={() => setFilterKind(kind)}
              aria-pressed={filterKind === kind}
              className={`rounded py-1 text-xs font-medium capitalize transition-colors ${
                filterKind === kind
                  ? "bg-panel text-ink"
                  : "text-muted hover:text-ink"
              }`}
            >
              {kind}
            </button>
          ))}
        </div>

        <div className="flex max-h-60 min-h-0 flex-1 flex-col gap-4 overflow-y-auto pr-1 lg:max-h-none">
          {/* Custom themes */}
          <section aria-label="Custom themes">
            <div className="mb-1.5 flex items-center justify-between">
              <h2 className="text-xs font-medium text-muted">
                Your themes ({filteredCustom.length})
              </h2>
              <button
                type="button"
                onClick={startNew}
                className="inline-flex items-center gap-1 rounded border border-line px-2 py-0.5 text-xs text-ink transition-colors hover:border-amber hover:text-amber"
              >
                <Plus className="h-3 w-3" />
                New
              </button>
            </div>

            {customThemes.length === 0 ? (
              <p className="rounded border border-dashed border-line px-3 py-2.5 text-xs leading-relaxed text-muted">
                No custom themes yet. Create one or duplicate any mh3nj theme to customize.
              </p>
            ) : filteredCustom.length === 0 ? (
              <p className="px-1 py-2 text-xs text-muted">No custom themes match this filter.</p>
            ) : (
              <div className="space-y-1">
                {filteredCustom.map((theme) => (
                  <ThemeRow
                    key={theme.id}
                    theme={theme}
                    selected={!isEditing && selected.id === theme.id}
                    active={activeTheme.id === theme.id}
                    onClick={() => selectTheme(theme)}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Built-in themes (SOLEXA Graphite + 34 mh3nj-themes) */}
          <section aria-label="Built-in themes">
            <div className="mb-1.5 flex items-center justify-between">
              <h2 className="text-xs font-medium text-muted">
                Built-in · mh3nj-themes ({filteredBuiltin.length})
              </h2>
            </div>

            {filteredBuiltin.length === 0 ? (
              <p className="px-1 py-2 text-xs text-muted">No built-in themes match "{search}".</p>
            ) : (
              <div className="space-y-1">
                {filteredBuiltin.map((theme) => (
                  <ThemeRow
                    key={theme.id}
                    theme={theme}
                    selected={!isEditing && selected.id === theme.id}
                    active={activeTheme.id === theme.id}
                    onClick={() => selectTheme(theme)}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      </aside>

      {/* Main Theme Studio Stage */}
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        {/* Top Studio Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-panel/40 px-4 py-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-base font-semibold text-ink">
                {isEditing ? (draft.name || "Untitled theme") : selected.name}
              </h1>
              {isEditing ? (
                <span className="text-xs text-amber">· Editing draft</span>
              ) : isSelectedActive ? (
                <span className="text-xs text-teal">· Active</span>
              ) : null}
            </div>
            <p className="text-xs text-muted">
              <span className="capitalize">{candidate.kind}</span>
              <span aria-hidden="true"> · </span>
              <span>{candidate.builtin ? candidate.source || "mh3nj-themes" : "Custom theme"}</span>
              <span aria-hidden="true"> · </span>
              <span className="font-mono">{candidate.accent}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={toggleLiveSyncPreview}
              aria-pressed={liveSyncPreview}
              className={`inline-flex items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                liveSyncPreview
                  ? "border-amber bg-amber/15 text-amber"
                  : "border-line text-ink hover:border-amber"
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              {liveSyncPreview ? "Previewing on full UI" : "Preview on full UI"}
            </button>

            <button
              type="button"
              onClick={() => startDuplicate(candidate)}
              className="inline-flex items-center gap-1.5 rounded border border-line px-3 py-1.5 text-xs font-medium text-ink whitespace-nowrap hover:border-amber"
            >
              <Copy className="h-3.5 w-3.5" />
              Duplicate
            </button>

            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="inline-flex items-center gap-1.5 rounded border border-line px-3 py-1.5 text-xs font-medium text-ink whitespace-nowrap hover:border-amber"
            >
              <Upload className="h-3.5 w-3.5" />
              Import JSON
            </button>

            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 rounded border border-line px-3 py-1.5 text-xs font-medium text-ink whitespace-nowrap hover:border-amber"
            >
              <Download className="h-3.5 w-3.5" />
              Export
            </button>
          </div>
        </div>

        {/* Live Preview */}
        <ThemePreview theme={candidate} />

        {/* Token Inspector / Editor */}
        <div className="rounded-lg border border-line bg-panel/40 p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-ink">
                {isEditing ? "Edit color tokens" : "Theme tokens"}
              </h2>
              <p className="text-xs text-muted">
                {isEditing
                  ? "Adjust all eight SOLEXA semantic variables with real-time preview."
                  : "Eight CSS tokens synced across the SOLEXA shell, panels, and SVG marks."}
              </p>
            </div>

            {isEditing ? (
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-2 text-xs text-muted">
                  <span>Name</span>
                  <input
                    type="text"
                    value={draft.name}
                    onChange={(e) => updateDraft({ name: e.target.value })}
                    placeholder="Theme name"
                    aria-label="Theme name"
                    className="w-48 rounded border border-line bg-graphite px-2.5 py-1.5 text-xs text-ink placeholder:text-muted/60"
                  />
                </label>

                <div className="flex items-center rounded border border-line bg-graphite p-0.5">
                  {(["dark", "light"] as ThemeKind[]).map((kind) => (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => switchDraftKind(kind)}
                      aria-pressed={draft.kind === kind}
                      className={`rounded px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                        draft.kind === kind ? "bg-panel text-ink" : "text-muted hover:text-ink"
                      }`}
                    >
                      {kind}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          {isEditing ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {THEME_TOKENS.map((token) => {
                const valid = isHexColor(draft[token]);
                const meta = TOKEN_META[token];
                return (
                  <div
                    key={token}
                    className="flex items-center justify-between gap-3 rounded border border-line bg-graphite/70 px-3 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <input
                        type="color"
                        value={valid ? normalizeHex(draft[token]) : "#000000"}
                        onChange={(e) => updateToken(token, e.target.value)}
                        aria-label={`${meta.label} color picker`}
                        className="h-7 w-9 shrink-0 cursor-pointer rounded border border-line bg-transparent p-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-ink">{meta.label}</div>
                        <div className="truncate text-[11px] text-muted">{meta.hint}</div>
                      </div>
                    </div>

                    <input
                      type="text"
                      value={draft[token]}
                      onChange={(e) => updateToken(token, e.target.value)}
                      aria-label={`${meta.label} hex value`}
                      className={`w-24 shrink-0 rounded border bg-panel px-2 py-1 font-mono text-xs text-ink tabular-nums ${
                        valid ? "border-line" : "border-rose"
                      }`}
                    />
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {THEME_TOKENS.map((token) => {
                const meta = TOKEN_META[token];
                return (
                  <div
                    key={token}
                    className="flex items-center gap-2.5 rounded border border-line bg-graphite/60 px-3 py-2"
                  >
                    <span
                      className="h-5 w-5 shrink-0 rounded border border-line"
                      style={{ backgroundColor: selected[token] }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-medium text-ink">{meta.label}</div>
                      <div className="font-mono text-[11px] text-muted tabular-nums">
                        {selected[token]}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-panel/40 px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleApply}
              className="inline-flex items-center gap-1.5 rounded bg-amber px-4 py-2 text-xs font-semibold text-onaccent whitespace-nowrap transition-opacity hover:opacity-90"
            >
              <Check className="h-3.5 w-3.5" />
              Apply
            </button>

            {isEditing ? (
              <>
                <button
                  type="button"
                  onClick={() => handleSave(false)}
                  className="rounded border border-line px-4 py-2 text-xs font-medium text-ink whitespace-nowrap hover:border-amber"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => handleSave(true)}
                  className="rounded border border-amber px-4 py-2 text-xs font-medium text-amber whitespace-nowrap hover:bg-amber/10"
                >
                  Save &amp; apply
                </button>
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="rounded border border-line px-4 py-2 text-xs font-medium text-muted whitespace-nowrap hover:text-ink"
                >
                  Cancel
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => startEdit(selected)}
                  className="inline-flex items-center gap-1.5 rounded border border-line px-4 py-2 text-xs font-medium text-ink whitespace-nowrap hover:border-amber"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  {selected.builtin ? "Duplicate & edit" : "Edit"}
                </button>

                {!selected.builtin ? (
                  confirmDeleteId === selected.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleConfirmDelete(selected.id)}
                        className="rounded bg-rose px-3 py-2 text-xs font-medium text-white whitespace-nowrap hover:opacity-90"
                      >
                        Confirm delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded border border-line px-3 py-2 text-xs text-muted whitespace-nowrap hover:text-ink"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(selected.id)}
                      className="inline-flex items-center gap-1.5 rounded border border-line px-4 py-2 text-xs font-medium text-muted whitespace-nowrap hover:border-rose hover:text-rose"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  )
                ) : null}
              </>
            )}
          </div>

          <div className="text-xs">
            {error ? (
              <span role="alert" className="text-rose">
                {error}
              </span>
            ) : message ? (
              <span className="text-teal">{message}</span>
            ) : transientTheme ? (
              <span className="text-amber">Unsaved preview active</span>
            ) : (
              <span className="text-muted">Active: {activeTheme.name}</span>
            )}
          </div>
        </div>
      </div>

      <ThemeImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImport={handleImportedTheme}
      />
    </div>
  );
}

function ThemeRow({
  theme,
  selected,
  active,
  onClick,
}: {
  theme: Theme;
  selected: boolean;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`flex w-full items-center gap-2.5 rounded border px-2.5 py-2 text-left transition-colors ${
        selected
          ? "border-amber bg-amber/10"
          : "border-line/70 bg-graphite/40 hover:border-line hover:bg-panel"
      }`}
    >
      <span
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded border border-line"
        style={{ backgroundColor: theme.bg }}
        aria-hidden="true"
      >
        <span
          className="h-3 w-3 rounded-sm"
          style={{ backgroundColor: theme.accent }}
        />
      </span>
      <span className="min-w-0 flex-1 truncate text-xs font-medium text-ink">
        {theme.name}
      </span>
      {active ? (
        <span className="shrink-0 text-[11px] font-medium text-teal">Active</span>
      ) : null}
    </button>
  );
}
