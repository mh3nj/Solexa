import { useState, type CSSProperties } from "react";
import {
  contrastRatio,
  readableInk,
  themeStyle,
  themeToCssVariables,
  type Theme,
} from "../lib/theme";
import { SolexaIcon } from "./SolexaBrand";
import { Check, Copy } from "lucide-react";

type PreviewTab = "console" | "apps" | "contrast";

export function ThemePreview({ theme }: { theme: Theme }) {
  const [tab, setTab] = useState<PreviewTab>("console");
  const [previewToggle, setPreviewToggle] = useState(true);
  const [copiedCss, setCopiedCss] = useState(false);

  const style = themeStyle(theme) as CSSProperties;

  const inkOnBg = contrastRatio(theme.ink, theme.bg);
  const inkOnPanel = contrastRatio(theme.ink, theme.panel);
  const mutedOnBg = contrastRatio(theme.muted, theme.bg);
  const onAccent = readableInk(theme.accent);
  const inkOnAccent = contrastRatio(onAccent, theme.accent);

  function copyCss() {
    navigator.clipboard?.writeText(themeToCssVariables(theme)).catch(() => {});
    setCopiedCss(true);
    window.setTimeout(() => setCopiedCss(false), 1800);
  }

  return (
    <div className="rounded-lg border border-line bg-panel/50 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <span className="text-xs font-medium text-muted">Live preview</span>
          <span aria-hidden="true" className="text-xs text-line">
            /
          </span>
          <span className="text-xs font-medium text-ink">{theme.name || "Untitled theme"}</span>
        </div>

        <div className="flex items-center gap-1 rounded-md border border-line bg-graphite p-0.5">
          {(
            [
              { id: "console", label: "Console" },
              { id: "apps", label: "App modules" },
              { id: "contrast", label: "Contrast & CSS" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              aria-pressed={tab === item.id}
              className={`rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                tab === item.id ? "bg-panel text-ink" : "text-muted hover:text-ink"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div
        style={style}
        className="rounded-md border border-line bg-graphite p-4 text-ink"
        data-testid="theme-preview-surface"
      >
        {tab === "console" ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-line pb-2.5">
              <div className="flex items-center gap-2">
                <SolexaIcon className="h-4 w-4 text-amber" />
                <span className="text-xs font-semibold tracking-wider text-ink">SOLEXA</span>
                <span className="text-xs text-muted">·</span>
                <span className="text-xs text-muted">Investigation Workspace</span>
              </div>
              <span className="font-mono text-xs text-teal tabular-nums">Established</span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded border border-line bg-panel p-3 sm:col-span-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-medium text-ink">
                    Local-First Inference Attestation Audit
                  </span>
                  <span className="shrink-0 font-mono text-xs text-amber">Running</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  Syncing surface contrast, borders, and reactive SVG logo tokens across workspace modules.
                </p>
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-2.5">
                  <span className="font-mono text-xs text-muted tabular-nums">
                    72% · 2 researchers · local
                  </span>
                  <button
                    type="button"
                    onClick={() => setPreviewToggle((v) => !v)}
                    className="rounded bg-amber px-3 py-1 text-xs font-medium text-onaccent transition-opacity hover:opacity-90 whitespace-nowrap"
                  >
                    {previewToggle ? "Inspect report" : "Paused"}
                  </button>
                </div>
              </div>

              <div className="flex flex-col justify-between rounded border border-line bg-panel p-3">
                <div>
                  <p className="text-xs font-medium text-ink">Semantic palette</p>
                  <p className="mt-0.5 text-xs text-muted">Theme token values</p>
                </div>
                <div className="mt-3 space-y-1.5 font-mono text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-muted">Success</span>
                    <span className="text-teal tabular-nums">{theme.ok}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted">Accent</span>
                    <span className="text-amber tabular-nums">{theme.accent}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted">Danger</span>
                    <span className="text-rose tabular-nums">{theme.danger}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {tab === "apps" ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded border border-line bg-panel p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-ink">Findings</span>
                <span className="font-mono text-xs text-muted tabular-nums">3 claims</span>
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between border-b border-line pb-1.5">
                  <span className="truncate text-ink">Offline hash replay</span>
                  <span className="text-teal">Established</span>
                </div>
                <div className="flex items-center justify-between border-b border-line pb-1.5">
                  <span className="truncate text-ink">Q4_K_M citation recall</span>
                  <span className="text-amber">Probable</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="truncate text-ink">Mirror benchmark</span>
                  <span className="text-rose">Disputed</span>
                </div>
              </div>
            </div>

            <div className="rounded border border-line bg-panel p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-ink">Mobile &amp; Rust</span>
                <span className="font-mono text-xs text-muted">solexa.svg</span>
              </div>
              <div className="flex items-center gap-3 rounded border border-line bg-graphite p-2.5">
                <SolexaIcon className="h-8 w-8 shrink-0 text-amber" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-ink">Reactive Icon</div>
                  <div className="truncate font-mono text-[11px] text-muted">{theme.accent}</div>
                </div>
              </div>
            </div>

            <div className="rounded border border-line bg-panel p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-ink">Controls</span>
                <span className="text-xs text-muted">{theme.kind}</span>
              </div>
              <div className="space-y-2">
                <div className="rounded border border-line bg-graphite px-2.5 py-1.5 text-xs text-muted">
                  Filter investigations...
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-amber px-2.5 py-1 text-xs font-medium text-onaccent">
                    Primary
                  </span>
                  <span className="rounded border border-line px-2.5 py-1 text-xs text-ink">
                    Secondary
                  </span>
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {tab === "contrast" ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2 rounded border border-line bg-panel p-3">
              <p className="text-xs font-semibold text-ink">WCAG Contrast Checks</p>
              <ContrastRow label="Text on Background" ratio={inkOnBg} />
              <ContrastRow label="Text on Panels" ratio={inkOnPanel} />
              <ContrastRow label="Secondary on Background" ratio={mutedOnBg} />
              <ContrastRow label="Button Ink on Accent" ratio={inkOnAccent} />
            </div>

            <div className="flex flex-col justify-between rounded border border-line bg-panel p-3">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-semibold text-ink">CSS Custom Properties</p>
                <button
                  type="button"
                  onClick={copyCss}
                  className="inline-flex items-center gap-1 rounded border border-line px-2 py-0.5 text-xs text-ink hover:border-amber"
                >
                  {copiedCss ? <Check className="h-3 w-3 text-teal" /> : <Copy className="h-3 w-3" />}
                  {copiedCss ? "Copied" : "Copy CSS"}
                </button>
              </div>
              <pre className="overflow-x-auto font-mono text-[11px] leading-relaxed text-muted">
                {themeToCssVariables(theme)}
              </pre>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function ContrastRow({ label, ratio }: { label: string; ratio: number }) {
  const passAA = ratio >= 4.5;
  const passLarge = ratio >= 3.0;
  return (
    <div className="flex items-center justify-between border-b border-line pb-1.5 text-xs last:border-b-0 last:pb-0">
      <span className="text-muted">{label}</span>
      <div className="flex items-center gap-2 font-mono tabular-nums">
        <span className="text-ink">{ratio.toFixed(2)}:1</span>
        <span className={passAA ? "text-teal" : passLarge ? "text-amber" : "text-rose"}>
          {passAA ? "AA" : passLarge ? "AA Large" : "Low"}
        </span>
      </div>
    </div>
  );
}
