import { useEffect, useMemo, useState } from "react";
import type {
  EvidenceSource,
  Investigation,
  LocalModel,
  RealityDiffReport,
  SourcePolicyRule,
} from "../lib/solexaEngine";
import {
  buildProofBundle,
  diffInvestigationRuns,
  getCrossInvestigationMemory,
  runAdversarialJury,
  simulateCounterfactualReality,
  verifyProofBundleJson,
} from "../lib/solexaPowerFeatures";
import { translate } from "../lib/i18n";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  FileDiff,
  FlaskConical,
  GitCompareArrows,
  History,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Unplug,
} from "lucide-react";

export function JurySimulationPanel({
  investigation,
  investigations,
  diff,
  models,
  sources,
  quarantinedNodeIds,
  onToggleQuarantineNode,
  onResetQuarantine,
}: {
  investigation: Investigation;
  investigations: Investigation[];
  diff: RealityDiffReport;
  models: LocalModel[];
  sources: EvidenceSource[];
  quarantinedNodeIds: string[];
  onToggleQuarantineNode: (nodeId: string) => void;
  onResetQuarantine: () => void;
}) {
  const counterfactual = useMemo(
    () => simulateCounterfactualReality(investigation, diff, quarantinedNodeIds),
    [investigation, diff, quarantinedNodeIds]
  );

  const jury = useMemo(
    () => runAdversarialJury(investigation, models, counterfactual.adjustedDiff),
    [investigation, models, counterfactual.adjustedDiff]
  );

  const crossMemory = useMemo(
    () => getCrossInvestigationMemory(investigations, sources),
    [investigations, sources]
  );

  return (
    <div className="space-y-4">
      {/* 1. Counterfactual What-If Quarantine & Linchpin Analysis */}
      <section className="solexa-surface rounded-2xl p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/70 pb-3">
          <div>
            <h2 className="flex items-center gap-2 text-xs font-semibold tracking-tight text-ink">
              <FlaskConical className="h-4 w-4 text-amber" aria-hidden="true" />
              Counterfactual &ldquo;What-If&rdquo; Quarantine &amp; Linchpin Analysis
            </h2>
            <p className="mt-0.5 text-[11px] text-muted">
              Mute regional nodes live to measure load-bearing dependencies, score shifts, and
              downstream finding confidence tiers.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs text-ink tabular-nums">
              Score:{" "}
              <span
                className={
                  counterfactual.adjustedScore >= 65
                    ? "text-rose font-semibold"
                    : counterfactual.adjustedScore >= 35
                      ? "text-amber font-semibold"
                      : "text-teal font-semibold"
                }
              >
                {counterfactual.adjustedScore}
              </span>
              /100 ({counterfactual.scoreDelta >= 0 ? `+${counterfactual.scoreDelta}` : counterfactual.scoreDelta}{" "}
              vs baseline {counterfactual.baselineScore})
            </span>
            {quarantinedNodeIds.length > 0 ? (
              <button
                type="button"
                onClick={onResetQuarantine}
                className="solexa-inset rounded-lg px-2.5 py-1 text-[11px] font-medium text-ink hover:border-amber whitespace-nowrap shrink-0"
              >
                Restore all nodes
              </button>
            ) : null}
          </div>
        </div>

        {/* Regional Node Quarantine Matrix + Linchpin Impact */}
        {counterfactual.linchpins.length === 0 ? (
          <p className="text-[11px] text-muted">
            No evidence nodes yet. Ingest sources and run analysis to simulate counterfactuals.
          </p>
        ) : null}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {counterfactual.linchpins.map((lp) => {
            const isQuarantined = quarantinedNodeIds.includes(lp.nodeId);
            return (
              <button
                key={lp.nodeId}
                type="button"
                onClick={() => onToggleQuarantineNode(lp.nodeId)}
                aria-pressed={isQuarantined}
                className={`rounded-xl border p-3 text-left transition-all ${
                  isQuarantined
                    ? "border-rose bg-rose/10"
                    : lp.isLinchpin
                      ? "solexa-inset border-amber/50 hover:border-amber"
                      : "solexa-inset hover:border-amber/60"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-ink tabular-nums">
                    {lp.code} · {lp.regionName}
                  </span>
                  <span
                    className={`font-mono text-[10px] font-semibold uppercase tabular-nums ${
                      isQuarantined
                        ? "text-rose"
                        : lp.isLinchpin
                          ? "text-amber"
                          : "text-teal"
                    }`}
                  >
                    {isQuarantined ? "Quarantined" : lp.isLinchpin ? "Linchpin" : "Active"}
                  </span>
                </div>
                <p className="mt-1 text-[11px] leading-snug text-muted">{lp.reason}</p>
                <div className="mt-2 flex items-center justify-between gap-2 whitespace-nowrap font-mono text-[10px] text-muted tabular-nums">
                  <span className="shrink-0">Impact {lp.impactScore}%</span>
                  <span className="truncate">
                    {lp.dependentConsensusCount} sync · {lp.dependentFindingCount}{" "}
                    {lp.dependentFindingCount === 1 ? "finding" : "findings"}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Downstream Finding Shifts */}
        <div className="border-t border-line/70 pt-3">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-semibold text-ink">
              Simulated Findings Sensitivity ({counterfactual.adjustedFindings.filter((f) => f.shifted).length}{" "}
              shifted)
            </span>
            <span className="font-mono text-[11px] text-muted tabular-nums">
              {counterfactual.adjustedDiff.globalConsensus.length} active consensus ·{" "}
              {counterfactual.adjustedDiff.regionalBlindSpots.length} blind spots
            </span>
          </div>
          {counterfactual.adjustedFindings.length === 0 ? (
            <p className="text-[11px] text-muted">No findings to simulate yet.</p>
          ) : null}
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {counterfactual.adjustedFindings.map((f) => (
              <div
                key={f.id}
                className={`rounded-xl border px-3 py-2 text-xs ${
                  f.shifted ? "border-amber/70 bg-amber/8" : "solexa-inset"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium text-ink">{f.title}</span>
                  <span className="shrink-0 font-mono text-[11px] capitalize tabular-nums">
                    {f.shifted ? (
                      <span className="text-amber">
                        {f.confidence} → {f.simulatedConfidence}
                      </span>
                    ) : (
                      <span className="text-teal">{f.simulatedConfidence}</span>
                    )}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 2. Multi-Model Jury & Adversarial Red-Team Debate */}
      <section className="solexa-surface rounded-2xl p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/70 pb-3">
          <div>
            <h2 className="flex items-center gap-2 text-xs font-semibold tracking-tight text-ink">
              <Scale className="h-4 w-4 text-amber" aria-hidden="true" />
              Multi-Model Jury &amp; Adversarial Red-Team Debate
            </h2>
            <p className="mt-0.5 text-[11px] text-muted">
              Local model verdicts cross-checked by a Prosecutor vs. Defender adversarial audit.
            </p>
          </div>
          <span className="font-mono text-xs font-semibold text-teal tabular-nums">
            Jury Consensus: {jury.consensusPct}%
          </span>
        </div>

        {/* Model Verdicts */}
        {jury.verdicts.length === 0 ? (
          <p className="text-[11px] text-muted">
            {models.length === 0
              ? "No local AI models are configured. SOLEXA runs deterministic analysis without AI, so there are no model verdicts."
              : "Run deterministic analysis on evidence sources to populate model verdicts."}
          </p>
        ) : null}
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
          {jury.verdicts.map((v) => {
            const vColor =
              v.verdict === "verified"
                ? "text-teal"
                : v.verdict === "cautious"
                  ? "text-amber"
                  : "text-rose";
            return (
              <div key={v.modelId} className="solexa-inset rounded-xl p-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-semibold text-ink">{v.modelName}</span>
                  <span className={`shrink-0 font-mono text-[11px] capitalize tabular-nums ${vColor}`}>
                    {v.verdict} · {v.confidencePct}%
                  </span>
                </div>
                <div className="font-mono text-[10px] text-muted">{v.quantization}</div>
                <p className="text-[11px] leading-relaxed text-muted">{v.rationale}</p>
              </div>
            );
          })}
        </div>

        {/* Model Blind Spots */}
        {jury.modelBlindSpots.length > 0 ? (
          <div className="rounded-xl border border-amber/50 bg-amber/8 p-3 space-y-1">
            <div className="flex items-center gap-1.5 font-mono text-[11px] font-semibold text-amber">
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              Cross-Model Blind Spots
            </div>
            {jury.modelBlindSpots.map((spot) => (
              <p key={spot} className="text-[11px] text-ink/90">
                • {spot}
              </p>
            ))}
          </div>
        ) : null}

        {/* Adversarial Prosecutor vs Defender Challenges */}
        <div className="space-y-2.5">
          {jury.debates.map((d) => {
            const rulingColor =
              d.ruling === "upheld"
                ? "text-teal"
                : d.ruling === "downgraded"
                  ? "text-amber"
                  : "text-rose";
            return (
              <div key={d.findingId} className="solexa-inset rounded-xl p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-ink">{d.findingTitle}</span>
                  <span className={`font-mono text-[11px] font-semibold uppercase ${rulingColor}`}>
                    Ruling: {d.ruling}
                    {d.modelDisagreement ? " · Model Split" : ""}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2 md:grid-cols-2 text-[11px]">
                  <div className="rounded-lg border border-rose/30 bg-graphite p-2.5">
                    <div className="font-mono text-[10px] font-semibold text-rose">
                      PROSECUTOR CHALLENGE
                    </div>
                    <p className="mt-1 text-muted">{d.prosecutorChallenge}</p>
                  </div>
                  <div className="rounded-lg border border-teal/30 bg-graphite p-2.5">
                    <div className="font-mono text-[10px] font-semibold text-teal">
                      DEFENDER REBUTTAL
                    </div>
                    <p className="mt-1 text-muted">{d.defenderRebuttal}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. Cross-Investigation Memory Graph */}
      <section className="solexa-surface rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 border-b border-line/70 pb-2.5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-amber" aria-hidden="true" />
            <h2 className="text-xs font-semibold tracking-tight text-ink">
              Cross-Investigation Memory Graph ({crossMemory.length})
            </h2>
          </div>
          <span className="font-mono text-[10px] text-muted">
            Shared domains &amp; entities across active audits
          </span>
        </div>
        {crossMemory.length === 0 ? (
          <p className="text-[11px] text-muted">
            No shared domains yet. Ingest sources to build cross-investigation memory.
          </p>
        ) : null}
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
          {crossMemory.map((hit) => (
            <div key={hit.id} className="solexa-inset rounded-xl p-3 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-mono text-[11px] font-semibold text-ink">
                  {hit.entityOrDomain}
                </span>
                <span
                  className={`font-mono text-[10px] uppercase ${
                    hit.severity === "warning"
                      ? "text-amber"
                      : hit.severity === "ok"
                        ? "text-teal"
                        : "text-muted"
                  }`}
                >
                  {hit.severity}
                </span>
              </div>
              <p className="text-[11px] leading-snug text-muted">{hit.note}</p>
              <div className="pt-1 font-mono text-[10px] text-muted">
                Linked: {hit.investigationNames.join(" · ")}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function ProofVaultPanel({
  language = "en",
  investigation,
  investigations,
  diff,
  policyRules,
  sources = [],
}: {
  language?: string;
  investigation: Investigation;
  investigations: Investigation[];
  diff: RealityDiffReport;
  policyRules: SourcePolicyRule[];
  sources?: EvidenceSource[];
}) {
  const t = (key: string, vars?: Record<string, string | number>) =>
    translate(language, key, vars);
  const runHistory = investigation.runHistory ?? [];
  const latestRun = runHistory[runHistory.length - 1];
  const previousRun = runHistory.length >= 2 ? runHistory[runHistory.length - 2] : null;
  const sealedProof = useMemo(
    () => buildProofBundle(investigation, diff, policyRules),
    [investigation, diff, policyRules]
  );
  const sealedJson = useMemo(() => JSON.stringify(sealedProof, null, 2), [sealedProof]);

  const [verifierInput, setVerifierInput] = useState(sealedJson);
  const [copied, setCopied] = useState(false);

  const [leftRunId, setLeftRunId] = useState(investigations[0]?.id ?? investigation.id);
  const [rightRunId, setRightRunId] = useState(
    investigations[1]?.id ?? investigations[0]?.id ?? investigation.id
  );

  useEffect(() => {
    setVerifierInput(sealedJson);
  }, [sealedJson]);

  const verification = useMemo(() => verifyProofBundleJson(verifierInput), [verifierInput]);

  const leftInv = investigations.find((i) => i.id === leftRunId) ?? investigation;
  const rightInv = investigations.find((i) => i.id === rightRunId) ?? investigation;
  const runDiff = useMemo(
    () => diffInvestigationRuns(leftInv, rightInv, sources),
    [leftInv, rightInv, sources]
  );

  function handleCopyProof() {
    try {
      navigator.clipboard?.writeText(sealedJson);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  }

  function handleDownloadProof() {
    const blob = new Blob([sealedJson], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${investigation.id}.solexa-proof.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleSimulateTamper() {
    if (verifierInput.includes('"divergenceScore":')) {
      setVerifierInput((prev) =>
        prev.replace(
          /"divergenceScore":\s*(\d+)/,
          (_, n) => `"divergenceScore": ${Number(n) + 1}`
        )
      );
      return;
    }
    setVerifierInput((prev) => prev.replace("Local", "Tampered"));
  }

  return (
    <div className="space-y-4">
      {/* 1. Merkle-Sealed .solexa-proof Generator + Verifier */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <section className="solexa-surface rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/70 pb-2.5">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-teal" aria-hidden="true" />
              <h2 className="text-xs font-semibold text-ink">
                Cryptographic .solexa-proof Bundle
              </h2>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleCopyProof}
                className="solexa-inset inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium text-ink hover:border-amber whitespace-nowrap shrink-0"
              >
                <Copy className="h-3 w-3" />
                {copied ? "Copied" : "Copy JSON"}
              </button>
              <button
                type="button"
                onClick={handleDownloadProof}
                className="inline-flex items-center gap-1 rounded-lg bg-amber px-2.5 py-1 text-[11px] font-semibold text-onaccent whitespace-nowrap shrink-0 hover:opacity-90"
              >
                <Download className="h-3 w-3" />
                Export .solexa-proof
              </button>
            </div>
          </div>

          <div className="solexa-inset rounded-xl p-3 space-y-1.5">
            <div className="text-[10px] font-mono text-muted">CANONICAL MERKLE ROOT</div>
            <div className="break-all font-mono text-xs font-semibold text-teal tabular-nums">
              {sealedProof.merkleRoot}
            </div>
            <div className="flex flex-wrap gap-3 pt-1 font-mono text-[10px] text-muted tabular-nums">
              <span>Format: {sealedProof.format}</span>
              <span>Stage: 0{sealedProof.stage}</span>
              <span>Divergence: {sealedProof.divergenceScore}</span>
              <span>Nodes: {sealedProof.payload.nodeDigests.length}</span>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-medium text-muted">Sealed Node Payload Digests</div>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {sealedProof.payload.nodeDigests.slice(0, 6).map((nd) => (
                <div
                  key={nd.nodeId}
                  className="solexa-inset flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 font-mono text-[10px] tabular-nums"
                >
                  <span className="font-semibold text-ink">{nd.code}</span>
                  <span className="truncate text-muted">{nd.digest.slice(0, 16)}…</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Offline Tamper Verifier */}
        <section className="solexa-surface rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/70 pb-2.5">
            <div className="flex items-center gap-2">
              {verification.valid ? (
                <CheckCircle2 className="h-4 w-4 text-teal" aria-hidden="true" />
              ) : (
                <ShieldAlert className="h-4 w-4 text-rose" aria-hidden="true" />
              )}
              <h2 className="text-xs font-semibold text-ink">Offline Tamper Verifier</h2>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleSimulateTamper}
                className="solexa-inset inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium text-rose hover:border-rose whitespace-nowrap shrink-0"
              >
                <Unplug className="h-3 w-3" />
                Simulate 1-Byte Tamper
              </button>
              <button
                type="button"
                onClick={() => setVerifierInput(sealedJson)}
                className="solexa-inset rounded-lg px-2.5 py-1 text-[11px] font-medium text-ink hover:border-amber whitespace-nowrap shrink-0"
              >
                Restore Valid
              </button>
            </div>
          </div>

          <div
            className={`rounded-xl border p-3 space-y-1 text-xs ${
              verification.valid ? "border-teal/50 bg-teal/8" : "border-rose bg-rose/10"
            }`}
          >
            <div
              className={`font-mono text-xs font-semibold uppercase ${
                verification.valid ? "text-teal" : "text-rose"
              }`}
            >
              {verification.valid
                ? "VERIFIED · MERKLE INTEGRITY INTACT"
                : "TAMPER DETECTED · VERIFICATION FAILED"}
            </div>
            {verification.bundleSummary ? (
              <div className="font-mono text-[11px] text-ink/90 tabular-nums">
                {verification.bundleSummary}
              </div>
            ) : null}
            {verification.mismatches.map((m) => (
              <p key={m} className="text-[11px] text-rose">
                {m}
              </p>
            ))}
            <div className="pt-1 font-mono text-[10px] text-muted tabular-nums">
              <div className="truncate">Expected: {verification.expectedRoot}</div>
              <div className="truncate">Recomputed: {verification.actualRoot}</div>
            </div>
          </div>

          <label className="block space-y-1">
            <span className="text-[11px] text-muted">
              Inspect or modify raw .solexa-proof JSON below to verify integrity live:
            </span>
            <textarea
              rows={7}
              value={verifierInput}
              onChange={(e) => setVerifierInput(e.target.value)}
              className="solexa-inset w-full rounded-xl p-2.5 font-mono text-[10px] leading-relaxed text-ink"
            />
          </label>
        </section>
      </div>

      {/* 2. Run History Snapshots */}
      <section className="solexa-surface rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/70 pb-2.5">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-teal" aria-hidden="true" />
            <h2 className="text-xs font-semibold text-ink">{t("history.title")}</h2>
          </div>
          <span className="font-mono text-[10px] text-muted tabular-nums">
            {runHistory.length}
          </span>
        </div>
        {runHistory.length === 0 ? (
          <p className="text-xs text-muted">{t("history.empty")}</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3 font-mono text-xs tabular-nums">
            <div className="solexa-inset rounded-xl p-3">
              <div className="text-[10px] text-muted">{t("history.current")}</div>
              <div className="mt-1 text-sm font-semibold text-ink">
                {latestRun ? `${latestRun.divergenceScore} pts` : "-"}
              </div>
              {latestRun ? (
                <div className="mt-0.5 text-[10px] text-muted">
                  {t("history.runAt", { time: latestRun.timestamp.replace("T", " ").slice(0, 19) })}
                </div>
              ) : null}
            </div>
            <div className="solexa-inset rounded-xl p-3">
              <div className="text-[10px] text-muted">{t("history.scoreDelta")}</div>
              <div className="mt-1 text-sm font-semibold text-ink">
                {previousRun && latestRun
                  ? `${latestRun.divergenceScore - previousRun.divergenceScore >= 0 ? "+" : ""}${
                      latestRun.divergenceScore - previousRun.divergenceScore
                    }`
                  : "-"}
              </div>
              <div className="mt-0.5 text-[10px] text-muted">{t("history.previous")}</div>
            </div>
            <div className="solexa-inset rounded-xl p-3">
              <div className="text-[10px] text-muted">{t("history.findingsDelta")}</div>
              <div className="mt-1 text-sm font-semibold text-ink">
                {previousRun && latestRun
                  ? `${latestRun.findingsCount - previousRun.findingsCount >= 0 ? "+" : ""}${
                      latestRun.findingsCount - previousRun.findingsCount
                    }`
                  : latestRun
                    ? `${latestRun.findingsCount}`
                    : "-"}
              </div>
              <div className="mt-0.5 text-[10px] text-muted">
                {t("history.contradictionsDelta")}:{" "}
                {previousRun && latestRun
                  ? `${latestRun.contradictionsCount - previousRun.contradictionsCount >= 0 ? "+" : ""}${
                      latestRun.contradictionsCount - previousRun.contradictionsCount
                    }`
                  : latestRun
                    ? `${latestRun.contradictionsCount}`
                    : "-"}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 3. Run-vs-Run Audit Diff */}
      <section className="solexa-surface rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/70 pb-2.5">
          <div className="flex items-center gap-2">
            <GitCompareArrows className="h-4 w-4 text-amber" aria-hidden="true" />
            <h2 className="text-xs font-semibold text-ink">Run-to-Run Audit Diff</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={leftRunId}
              onChange={(e) => setLeftRunId(e.target.value)}
              aria-label="Baseline run"
              className="solexa-inset rounded-lg px-2.5 py-1 text-xs text-ink"
            >
              {investigations.map((i) => (
                <option key={i.id} value={i.id}>
                  Baseline: {i.name}
                </option>
              ))}
            </select>
            <FileDiff className="h-3.5 w-3.5 text-muted" />
            <select
              value={rightRunId}
              onChange={(e) => setRightRunId(e.target.value)}
              aria-label="Target run"
              className="solexa-inset rounded-lg px-2.5 py-1 text-xs text-ink"
            >
              {investigations.map((i) => (
                <option key={i.id} value={i.id}>
                  Compare: {i.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-4 font-mono text-xs tabular-nums">
          <div className="solexa-inset rounded-xl p-3">
            <div className="text-[10px] text-muted">SCORE DELTA</div>
            <div
              className={`mt-1 text-sm font-semibold ${
                runDiff.scoreDelta <= 0 ? "text-teal" : "text-rose"
              }`}
            >
              {runDiff.scoreDelta >= 0 ? `+${runDiff.scoreDelta}` : runDiff.scoreDelta} pts
            </div>
            <div className="mt-0.5 text-[10px] text-muted">
              {runDiff.leftScore} → {runDiff.rightScore}
            </div>
          </div>

          <div className="solexa-inset rounded-xl p-3">
            <div className="text-[10px] text-muted">NEWLY ESTABLISHED</div>
            <div className="mt-1 text-sm font-semibold text-teal">
              {runDiff.newlyEstablishedFindings.length}
            </div>
            <div className="mt-0.5 truncate text-[10px] text-muted">
              {runDiff.newlyEstablishedFindings[0] ?? "No delta"}
            </div>
          </div>

          <div className="solexa-inset rounded-xl p-3">
            <div className="text-[10px] text-muted">RESOLVED BLIND SPOTS</div>
            <div className="mt-1 text-sm font-semibold text-teal">
              {runDiff.resolvedBlindSpots.length}
            </div>
            <div className="mt-0.5 truncate text-[10px] text-muted">
              {runDiff.resolvedBlindSpots[0] ?? "None"}
            </div>
          </div>

          <div className="solexa-inset rounded-xl p-3">
            <div className="text-[10px] text-muted">ADDED NODES</div>
            <div className="mt-1 text-sm font-semibold text-ink">{runDiff.addedNodes.length}</div>
            <div className="mt-0.5 truncate text-[10px] text-muted">
              {runDiff.addedNodes.join(", ") || "Identical topology"}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
