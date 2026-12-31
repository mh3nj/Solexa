import { useState } from "react";
import {
  PIPELINE_STAGES,
  type PipelineStageId,
  type RealityDiffReport,
} from "../lib/solexaEngine";
import type { GeoCaptureComparison } from "../lib/solexaPowerFeatures";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Code2,
  Eye,
  FastForward,
  Play,
} from "lucide-react";

export function RealityDiffPanel({
  diff,
  geoCaptures = [],
  selectedNodeId,
  onSelectNodeId,
  onStepStage,
  onSelectStage,
}: {
  diff: RealityDiffReport;
  geoCaptures?: GeoCaptureComparison[];
  selectedNodeId?: string | null;
  onSelectNodeId?: (nodeId: string) => void;
  onStepStage: () => void;
  onSelectStage: (stage: PipelineStageId) => void;
}) {
  const [expandedPayloadIds, setExpandedPayloadIds] = useState<Record<string, boolean>>({});
  const [showAllPayloads, setShowAllPayloads] = useState(false);

  function toggleNodePayload(nodeId: string) {
    setExpandedPayloadIds((prev) => ({ ...prev, [nodeId]: !prev[nodeId] }));
  }

  return (
    <div className="space-y-4">
      {/* 4-Stage Progressive Acquisition Pipeline */}
      <section className="solexa-surface rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xs font-semibold tracking-tight text-ink">
              4-Stage Reality Verification Pipeline
            </h2>
            <p className="text-[11px] text-muted">
              Advance or jump stages to replay regional discovery, diff extraction, and lock consensus.
            </p>
          </div>
          <button
            type="button"
            onClick={onStepStage}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber px-3 py-1.5 text-xs font-semibold text-onaccent whitespace-nowrap shadow-sm transition-opacity hover:opacity-90"
          >
            {diff.stage >= 3 ? (
              <>
                <FastForward className="h-3.5 w-3.5" />
                Replay from Stage 00
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                Execute Stage 0{diff.stage + 1}
              </>
            )}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {PIPELINE_STAGES.map((st) => {
            const reached = diff.stage >= st.id;
            const current = diff.stage === st.id;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => onSelectStage(st.id)}
                aria-pressed={current}
                className={`rounded-xl border p-3 text-left transition-all ${
                  current
                    ? "border-amber bg-amber/10"
                    : reached
                      ? "solexa-inset border-teal/50"
                      : "solexa-inset opacity-75 hover:opacity-100"
                }`}
              >
                <div className="flex items-center justify-between gap-2 font-mono text-[10px] tabular-nums">
                  <span className={current ? "font-semibold text-amber" : reached ? "text-teal" : "text-muted"}>
                    STAGE {st.code}
                  </span>
                  <span className={reached ? "text-teal" : "text-muted"}>
                    {current ? "Active" : reached ? "Done" : "Queued"}
                  </span>
                </div>
                <div className="mt-1 text-xs font-semibold text-ink">{st.title}</div>
                <p className="mt-0.5 text-[11px] leading-snug text-muted">{st.subtitle}</p>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line/70 pt-2.5 font-mono text-[11px] text-muted tabular-nums">
          {diff.stageNotes.map((note, idx) => (
            <span key={note}>
              {idx > 0 ? <span className="mr-3 text-line">·</span> : null}
              {note}
            </span>
          ))}
        </div>
      </section>

      {/* Global Consensus vs. Regional Blind Spots */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="solexa-surface rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 border-b border-line/70 pb-2.5">
            <div className="flex min-w-0 items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-teal" aria-hidden="true" />
              <h3 className="truncate text-xs font-semibold text-ink">
                Global Consensus ({diff.globalConsensus.length})
              </h3>
            </div>
            <span className="shrink-0 whitespace-nowrap font-mono text-[11px] text-teal tabular-nums">
              Cross-node verified
            </span>
          </div>

          {diff.globalConsensus.length === 0 ? (
            <p className="text-xs text-muted">No consensus points yet. Ingest sources and run analysis.</p>
          ) : null}
          <div className="divide-y divide-line/60">
            {diff.globalConsensus.map((c) => (
              <div key={c.point} className="py-2.5 first:pt-0 last:pb-0">
                <p className="text-xs leading-relaxed text-ink">{c.point}</p>
                <div className="mt-1 font-mono text-[10px] text-teal tabular-nums">
                  Corroborated: {c.regions.join(" · ")}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="solexa-surface rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 border-b border-line/70 pb-2.5">
            <div className="flex min-w-0 items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber" aria-hidden="true" />
              <h3 className="truncate text-xs font-semibold text-ink">
                Regional Blind Spots ({diff.regionalBlindSpots.length})
              </h3>
            </div>
            <span className="shrink-0 whitespace-nowrap font-mono text-[11px] text-amber tabular-nums">
              Divergence drivers
            </span>
          </div>

          {diff.regionalBlindSpots.length === 0 ? (
            <p className="text-xs text-muted">
              No isolated regional omissions detected at the current verification stage.
            </p>
          ) : (
            <div className="divide-y divide-line/60">
              {diff.regionalBlindSpots.map((b) => (
                <div key={b.point} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-medium leading-relaxed text-ink">{b.point}</p>
                    <span className="shrink-0 font-mono text-[10px] text-rose tabular-nums">
                      {b.regions.join(" · ")}
                    </span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-muted">
                    Why it matters: {b.whyItMatters}
                  </p>
                  {b.sourceUrls.length > 0 ? (
                    <div className="truncate font-mono text-[10px] text-muted">
                      Source: {b.sourceUrls.join(" · ")}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Geo-Capture & Cloaking Redline Diff */}
      {geoCaptures.length > 0 ? (
        <section className="solexa-surface rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/70 pb-2.5">
            <div className="flex items-center gap-2">
              <Eye className="h-4 w-4 text-amber" aria-hidden="true" />
              <h3 className="text-xs font-semibold text-ink">
                Geo-Capture &amp; Cloaking Redline Diff ({geoCaptures.length})
              </h3>
            </div>
            <span className="font-mono text-[11px] text-muted tabular-nums">
              Cross-region headless DOM &amp; visual telemetry
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {geoCaptures.map((cap) => {
              const verdictColor =
                cap.verdict === "match"
                  ? "text-teal"
                  : cap.verdict === "stealth_edit"
                    ? "text-amber"
                    : "text-rose";
              return (
                <div key={cap.id} className="solexa-inset rounded-xl p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-mono text-[11px] font-semibold text-ink tabular-nums">
                      {cap.primaryCode} vs {cap.mirrorCode}
                    </div>
                    <span className={`font-mono text-[11px] font-semibold uppercase tabular-nums ${verdictColor}`}>
                      {cap.verdict.replace("_", " ")} · {cap.visualDeltaPct}% Δ
                    </span>
                  </div>
                  <div className="truncate font-mono text-[10px] text-muted">
                    {cap.url} · {cap.viewport}
                  </div>
                  <div className="grid grid-cols-2 gap-2 font-mono text-[10px] text-muted tabular-nums">
                    <div className="rounded-lg border border-line/70 bg-graphite px-2 py-1">
                      <span className="text-ink">{cap.primaryRegion}:</span> {cap.domHashPrimary}
                    </div>
                    <div className="rounded-lg border border-line/70 bg-graphite px-2 py-1">
                      <span className="text-ink">{cap.mirrorRegion}:</span> {cap.domHashMirror}
                    </div>
                  </div>
                  <div className="space-y-1 rounded-lg border border-line/70 bg-graphite p-2 font-mono text-[10px]">
                    {cap.diffLines.map((line, i) => (
                      <div
                        key={i}
                        className={
                          line.kind === "add"
                            ? "text-rose"
                            : line.kind === "remove"
                              ? "text-teal"
                              : "text-muted"
                        }
                      >
                        {line.text}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Node Telemetry Breakdown & Raw Evidence Payloads */}
      <section className="solexa-surface rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/70 pb-2.5">
          <div className="flex items-center gap-2">
            <Code2 className="h-4 w-4 text-amber" aria-hidden="true" />
            <h3 className="text-xs font-semibold text-ink">
              Node Breakdown &amp; Raw Evidence Payloads ({diff.regionBreakdowns.length})
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setShowAllPayloads((v) => !v)}
            className="solexa-inset rounded-lg px-2.5 py-1 text-[11px] font-medium text-ink hover:border-amber"
          >
            {showAllPayloads ? "Collapse raw JSON" : "Expand all raw JSON"}
          </button>
        </div>

        {diff.regionBreakdowns.length === 0 ? (
          <p className="text-xs text-muted">No evidence nodes yet. Ingest sources first.</p>
        ) : null}
        <div className="space-y-2.5">
          {diff.regionBreakdowns.map((region) => {
            const isSelected = selectedNodeId === region.nodeId;
            const isPayloadOpen = showAllPayloads || Boolean(expandedPayloadIds[region.nodeId]);
            const sentColor =
              region.sentiment === "positive"
                ? "text-teal"
                : region.sentiment === "negative" || region.sentiment === "blocked"
                  ? "text-rose"
                  : "text-amber";

            return (
              <div
                key={region.nodeId}
                className={`rounded-xl border p-3 transition-colors ${
                  isSelected ? "border-amber bg-amber/8" : "solexa-inset"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectNodeId?.(region.nodeId)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] tabular-nums">
                      <span className="font-semibold text-ink">{region.code}</span>
                      <span className="text-muted">·</span>
                      <span className="text-ink">{region.regionName}</span>
                      <span className="text-muted">·</span>
                      <span className={`capitalize ${sentColor}`}>{region.sentiment}</span>
                    </div>
                    <p className="mt-1 text-xs font-medium text-ink">{region.headlineFraming}</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleNodePayload(region.nodeId)}
                    aria-expanded={isPayloadOpen}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-line px-2 py-1 font-mono text-[10px] text-muted hover:border-amber hover:text-ink"
                  >
                    {isPayloadOpen ? (
                      <ChevronDown className="h-3 w-3" />
                    ) : (
                      <ChevronRight className="h-3 w-3" />
                    )}
                    Raw JSON
                  </button>
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] text-muted tabular-nums">
                  <span>Entities: {region.keyEntities.join(", ")}</span>
                  {Object.entries(region.pricesOrSpecs).map(([k, v]) => (
                    <span key={k}>
                      · {k}: <span className="text-ink">{v}</span>
                    </span>
                  ))}
                </div>

                {isPayloadOpen ? (
                  <div className="mt-2.5 space-y-2 border-t border-line/70 pt-2.5">
                    <ul className="space-y-1 text-[11px] text-muted">
                      {region.translatedTakeaways.map((t) => (
                        <li key={t}>• {t}</li>
                      ))}
                    </ul>
                    {region.sources.length > 0 ? (
                      <div className="font-mono text-[10px] text-muted">
                        Sources:{" "}
                        {region.sources
                          .map((s) => `${s.title} (${s.url})`)
                          .join(" · ")}
                      </div>
                    ) : null}
                    <pre className="overflow-x-auto rounded-lg border border-line bg-graphite p-2.5 font-mono text-[10px] leading-relaxed text-ink">
                      {JSON.stringify(region.rawPayload, null, 2)}
                    </pre>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
