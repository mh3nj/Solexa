import { useMemo, useState } from "react";
import {
  computeRealityDivergenceLattice,
  type LatticeNode,
  type RealityDiffReport,
} from "../lib/solexaEngine";

const SEGMENT_COUNT = 60;
const CX = 150;
const CY = 150;
const ARC_RADIUS = 128;
const R_NODE_MIN = 54;
const R_NODE_MAX = 104;

function polarToXY(angleDeg: number, radius: number): [number, number] {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return [CX + Math.cos(rad) * radius, CY + Math.sin(rad) * radius];
}

function bandLabel(band: RealityDiffReport["divergenceBand"]): string {
  if (band === "consensus") return "Consensus";
  if (band === "regional_shift") return "Regional Shift";
  return "Major Split";
}

function bandCssColor(band: RealityDiffReport["divergenceBand"]): string {
  if (band === "consensus") return "var(--t-ok)";
  if (band === "major_split") return "var(--t-danger)";
  return "var(--t-accent)";
}

function sentimentDotColor(node: LatticeNode): string {
  if (node.dead || node.sentiment === "negative") return "var(--t-danger)";
  if (node.sentiment === "positive") return "var(--t-ok)";
  return "var(--t-accent)";
}

export function DivergenceReactor({
  diff,
  selectedNodeId,
  onSelectNodeId,
  compact = false,
  layout = "wide",
}: {
  diff: RealityDiffReport;
  selectedNodeId?: string | null;
  onSelectNodeId?: (nodeId: string) => void;
  compact?: boolean;
  layout?: "stacked" | "wide";
}) {
  const [hoveredCode, setHoveredCode] = useState<string | null>(null);
  const lattice = useMemo(() => computeRealityDivergenceLattice(diff), [diff]);

  const litSegments = Math.round((diff.divergenceScore / 100) * SEGMENT_COUNT);

  const positionedNodes = useMemo(() => {
    const count = Math.max(1, lattice.nodes.length);
    return lattice.nodes.map((node, idx) => {
      const angle = (idx / count) * 360;
      const radius = R_NODE_MIN + node.drift * (R_NODE_MAX - R_NODE_MIN);
      const [x, y] = polarToXY(angle, radius);
      return { ...node, x, y, angle };
    });
  }, [lattice.nodes]);

  const nodePosByCode = useMemo(() => {
    const map = new Map<string, (typeof positionedNodes)[number]>();
    for (const n of positionedNodes) {
      map.set(n.code, n);
    }
    return map;
  }, [positionedNodes]);

  const activeFocusCode = useMemo(() => {
    if (hoveredCode) return hoveredCode;
    if (selectedNodeId) {
      const matched = positionedNodes.find((n) => n.nodeId === selectedNodeId);
      if (matched) return matched.code;
    }
    return null;
  }, [hoveredCode, selectedNodeId, positionedNodes]);

  const activeRegion = useMemo(() => {
    if (!activeFocusCode) return null;
    return diff.regionBreakdowns.find((r) => r.code === activeFocusCode) ?? null;
  }, [activeFocusCode, diff.regionBreakdowns]);

  return (
    <div
      className={`solexa-surface flex flex-col justify-between rounded-2xl ${
        compact ? "p-3 gap-2.5" : "p-4 gap-3"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="truncate text-xs font-semibold tracking-tight text-ink">
            Divergence Reactor &amp; Hyperlink Lattice
          </h2>
          <p className="truncate font-mono text-[10px] text-muted tabular-nums">
            {diff.stageName} · {lattice.nodes.length} nodes · {lattice.links.length} chords
          </p>
        </div>
        <div
          className="shrink-0 font-mono text-xs font-semibold tabular-nums"
          style={{ color: bandCssColor(diff.divergenceBand) }}
        >
          {bandLabel(diff.divergenceBand)}
        </div>
      </div>

      <div
        className={`flex items-center gap-3 ${
          compact || layout === "stacked" ? "flex-col" : "flex-col sm:flex-row"
        }`}
      >
        <div
          className={
            compact
              ? "w-52 max-w-full"
              : layout === "stacked"
                ? "w-52 max-w-full shrink-0"
                : "w-56 shrink-0"
          }
        >
          <svg
            viewBox="0 0 300 300"
            className="h-auto w-full select-none"
            role="img"
            aria-label={`Reality divergence score ${diff.divergenceScore} out of 100 (${bandLabel(
              diff.divergenceBand
            )})`}
          >
            {/* Outer reference orbit guides */}
            <circle
              cx={CX}
              cy={CY}
              r={R_NODE_MIN}
              fill="none"
              stroke="var(--t-line)"
              strokeWidth="0.8"
              strokeDasharray="2 3"
              opacity={0.7}
            />
            <circle
              cx={CX}
              cy={CY}
              r={R_NODE_MAX}
              fill="none"
              stroke="var(--t-line)"
              strokeWidth="0.8"
              opacity={0.45}
            />

            {/* 60-segment 270° radial meter */}
            {Array.from({ length: SEGMENT_COUNT }).map((_, i) => {
              const angle = -135 + (i / (SEGMENT_COUNT - 1)) * 270;
              const [x1, y1] = polarToXY(angle, ARC_RADIUS - 7);
              const [x2, y2] = polarToXY(angle, ARC_RADIUS);
              const isLit = i < litSegments;
              const segBand =
                i < SEGMENT_COUNT * 0.31
                  ? "var(--t-ok)"
                  : i < SEGMENT_COUNT * 0.66
                    ? "var(--t-accent)"
                    : "var(--t-danger)";
              return (
                <line
                  key={i}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={isLit ? segBand : "var(--t-line)"}
                  strokeWidth={isLit ? 2.4 : 1.5}
                  strokeLinecap="round"
                  opacity={isLit ? 0.95 : 0.38}
                />
              );
            })}

            {/* Pairwise affinity lattice chords */}
            {lattice.links.map((link) => {
              const na = nodePosByCode.get(link.a);
              const nb = nodePosByCode.get(link.b);
              if (!na || !nb) return null;
              const highlighted =
                activeFocusCode === null ||
                activeFocusCode === link.a ||
                activeFocusCode === link.b;
              const stroke =
                link.kind === "sync"
                  ? "var(--t-ok)"
                  : link.kind === "drift"
                    ? "var(--t-accent)"
                    : "var(--t-danger)";
              return (
                <line
                  key={`${link.a}-${link.b}`}
                  x1={na.x}
                  y1={na.y}
                  x2={nb.x}
                  y2={nb.y}
                  stroke={stroke}
                  strokeWidth={link.kind === "sync" ? 1.4 : 1}
                  strokeDasharray={link.kind === "drift" ? "3 3" : undefined}
                  opacity={
                    highlighted
                      ? link.kind === "sync"
                        ? 0.58
                        : link.kind === "split"
                          ? 0.64
                          : 0.44
                      : 0.1
                  }
                />
              );
            })}

            {/* Center readout core */}
            <circle
              cx={CX}
              cy={CY}
              r={36}
              fill="var(--t-bg)"
              stroke="var(--t-line)"
              strokeWidth="1"
            />
            <text
              x={CX}
              y={CY + 4}
              textAnchor="middle"
              fill={bandCssColor(diff.divergenceBand)}
              fontSize="24"
              fontWeight="700"
              style={{ fontFamily: "var(--font-mono)", fontVariantNumeric: "tabular-nums" }}
            >
              {diff.divergenceScore}
            </text>
            <text
              x={CX}
              y={CY + 19}
              textAnchor="middle"
              fill="var(--t-muted)"
              fontSize="8.5"
              fontWeight="600"
              style={{ fontFamily: "var(--font-mono)", letterSpacing: "0.08em" }}
            >
              DIVERGENCE
            </text>

            {/* Orbiting regional/source nodes */}
            {positionedNodes.map((node) => {
              const selected = activeFocusCode === node.code;
              const col = sentimentDotColor(node);
              return (
                <g
                  key={node.code}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredCode(node.code)}
                  onMouseLeave={() => setHoveredCode(null)}
                  onClick={() => onSelectNodeId?.(node.nodeId)}
                >
                  {selected ? (
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={13}
                      fill="none"
                      stroke="var(--t-ink)"
                      strokeWidth="1.2"
                      strokeDasharray="3 2"
                    />
                  ) : null}
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={selected ? 8 : 6}
                    fill="var(--t-panel)"
                    stroke={col}
                    strokeWidth={selected ? 2.2 : 1.6}
                  />
                  <circle cx={node.x} cy={node.y} r={2.4} fill={col} />
                  <text
                    x={node.x}
                    y={node.y - 10}
                    textAnchor="middle"
                    fill={selected ? "var(--t-ink)" : "var(--t-muted)"}
                    fontSize="8.5"
                    fontWeight={selected ? "700" : "600"}
                    style={{ fontFamily: "var(--font-mono)" }}
                  >
                    {node.code}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Right/Bottom Lattice Details & Legend */}
        <div
          className={`min-w-0 space-y-2.5 text-xs ${
            compact || layout === "stacked" ? "w-full" : "flex-1"
          }`}
        >
          <div className="solexa-inset rounded-xl p-2.5 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-ink">
                {activeRegion ? `${activeRegion.code} · ${activeRegion.regionName}` : "Lattice Core Summary"}
              </span>
              <span className="font-mono text-[10px] capitalize text-muted tabular-nums">
                {activeRegion
                  ? activeRegion.sentiment
                  : `${diff.globalConsensus.length} consensus · ${diff.regionalBlindSpots.length} blind spots`}
              </span>
            </div>
            <p className="text-[11px] leading-relaxed text-muted">
              {activeRegion ? activeRegion.headlineFraming : diff.summary}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 font-mono text-[10px] text-muted tabular-nums">
            <div className="flex items-center gap-1.5">
              <span className="h-1.5 w-3 rounded-xs bg-teal" />
              <span>Sync chord</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-1.5 w-3 rounded-xs bg-amber" />
              <span>Shift orbit</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-1.5 w-3 rounded-xs bg-rose" />
              <span>Split fault</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
