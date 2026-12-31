# SOLEXA — Phase 1 Repository Audit & Implementation Matrix

Audit Scope: Full workspace inspection across `desktop/rust/`, `src/`, and `mobile/flutter/`.
Toolchain Status Verified in Container: `node`, `npm`, `tsx`, `tsc`, `vite` installed; `rustc`, `cargo`, `flutter`, `dart` not installed in container environment.

---

## 1. Implementation Matrix

Status Legend:
- **IMPLEMENTED**: Genuine deterministic or platform implementation with real state/persistence/behavior.
- **PARTIALLY IMPLEMENTED**: Core structure or partial logic exists, but critical wiring, durability, security, or cross-platform parity is incomplete.
- **SIMULATED**: Hardcoded fixtures, synthetic scores, or canned text returned regardless of real input or execution.
- **UI ONLY**: Visual controls or client state toggles without real platform/backend capability behind them.
- **MISSING**: Required capability from the SOLEXA Master Engineering Directive does not yet exist.

| Capability / Module | Desktop Rust (`desktop/rust/`) | Desktop React UI (`src/`) | Mobile Flutter (`mobile/flutter/`) | Classification | Notes & Evidence |
|---|---|---|---|---|---|
| **Theme Studio & 35 Palettes** | `crates/solexa-core/src/themes.rs` | `src/lib/theme.ts`, `ThemeStudio.tsx` | `lib/theme/solexa_theme.dart`, `mh3nj_themes.dart`, `theme_studio_screen.dart` | **IMPLEMENTED** | Real 8-token palettes, VS Code JSON parser, WCAG contrast ratio calculation, custom theme CRUD persisted to Rust JSON / `localStorage` / `SharedPreferences`. |
| **Desktop Startup & Reactive Tray** | `src-tauri/src/main.rs`, `solexa-core/src/settings.rs` | `SettingsModal.tsx`, `solexaEngine.ts` | N/A (Desktop-only properly hidden/noted) | **IMPLEMENTED** | Real `StartupMode::Off \| App \| Tray` mutual exclusion, `tauri-plugin-autostart`, dynamic RGBA tray glyph tinted by theme accent, `CloseRequested` hide-to-tray. |
| **3D Earth & Country Borders** | N/A (presentation layer) | `EarthGraphCanvas.tsx`, `earthGeometry.ts` (241 countries) | `earth_graph_3d.dart`, `world_borders_data.dart` (241 countries) | **IMPLEMENTED** (Geometry) / **SIMULATED** (Plotted Data) | Natural Earth 1:50m geometry and interactive 3D projection are real; plotted investigation nodes/arcs are hardcoded fixtures. |
| **Divergence Reactor & Lattice** | `power.rs::compute_divergence_lattice` | `DivergenceReactor.tsx`, `computeRealityDivergenceLattice` | `divergence_reactor.dart`, `computeDivergenceLattice` | **IMPLEMENTED** (Math) / **SIMULATED** (Input Diff) | Deterministic pairwise affinity & chord classification works cleanly; input `RealityDiffReport` is hardcoded. |
| **Policy Rule Evaluation & Dry-Run** | `policy.rs::evaluate_url_against_policies`, `power.rs::simulate_policy_dry_run` | `evaluateSourceAgainstPolicies`, `simulatePolicyDryRun` | `evaluateUrl`, `simulatePolicyDryRun` | **IMPLEMENTED** | Real priority-sorted substring matcher and impact diff across indexed sources. Missing regex/CIDR/IP-SSRF controls. |
| **Tauri IPC Bridge** | `src-tauri/src/main.rs` (21 commands) | `desktop/rust/frontend/tauriBridge.ts` (16 commands) | N/A | **PARTIALLY IMPLEMENTED** | `src/App.tsx` and `SolexaWorkspace.tsx` never import `tauriBridge.ts`; React runs independently in memory/`localStorage`. |
| **Persistence & Migrations** | `engine.rs` (`solexa-store.json` atomic rename) | `localStorage` | `SharedPreferences` (themes/lang/settings only; investigations volatile) | **PARTIALLY IMPLEMENTED** | No SQLite, no schema versioning/migrations, no transactions, no backup/restore, no hash-chained audit log. |
| **Cryptographic Proof Bundle** | `power.rs::build_proof_bundle` (128-bit FNV-1a) | `solexaPowerFeatures.ts` (128-bit FNV-1a + fixed timestamp) | `solexa_power.dart` (128-bit FNV-1a) | **PARTIALLY IMPLEMENTED** | Uses non-cryptographic custom FNV-1a instead of SHA-256; canonical strings differ across Rust, TS, and Dart (breaks cross-platform verification). |
| **Investigation Lifecycle** | `models.rs` (5 statuses, 4 pipeline stages) | `solexaEngine.ts` | `solexa_models.dart` | **PARTIALLY IMPLEMENTED** | Missing 10-stage lifecycle, validated state machine, failure/human-review states, stage logs, and resumable job records. |
| **Extension Permission Gate** | `engine.rs::toggle_extension` | `SolexaWorkspace.tsx` confirm modal | `extensions_researchers_screen.dart` | **PARTIALLY IMPLEMENTED** | Prompt gate checks `sensitive_permissions` flag only; no manifest validation, no capability enforcement, no subprocess runner. |
| **Reality Diff Analysis** | `engine.rs::get_reality_diff` | `solexaEngine.ts::getInvestigationRealityDiff` | `solexa_store.dart::getRealityDiff` | **SIMULATED** | Returns hardcoded 8-region NIST / Berlin 4.2x mirror / Ink & Switch breakdown regardless of investigation objective or sources. |
| **Adversarial Multi-Model Jury** | `power.rs::run_adversarial_jury` | `solexaPowerFeatures.ts::runAdversarialJury` | `solexa_power.dart` | **SIMULATED** | Hardcoded Prosecutor/Defender text ("4.2x", "rule #2") and index-based verdicts; no real provider invocation. |
| **4D Timeline, GeoCapture, Cross-Memory** | Missing in Rust | `solexaPowerFeatures.ts` | Partial / Missing | **SIMULATED** | Hardcoded timestamps and DOM diff fixtures in TypeScript only. |
| **System Telemetry & Local Models** | `engine.rs::default_store()` (`cpuPct: 34`, `Qwen2.5`) | `solexaEngine.ts` (`3 seeded models`, static metrics) | `solexa_store.dart` (static metrics) | **SIMULATED** | Fabricated CPU/RAM/VRAM/tokens-per-second telemetry; no OS probe or Ollama/llama.cpp discovery. |
| **Speech / TTS Controls** | Missing | Web `window.speechSynthesis` | `SpeechState` toggle only (no TTS engine) | **UI ONLY** | Mobile playback controls update flags with no audio output; Desktop has browser-only speech. |
| **Mobile Companion Pairing** | Missing | Header preview switcher | `ConnectionMode` toggle only | **UI ONLY** | No actual pairing protocol, mDNS/HTTP LAN endpoint, or export/import bundle sync. |
| **SQLite Schema + Repository Layer** | — | — | — | **MISSING** | Required across both Desktop Rust (`rusqlite`) and Mobile Flutter (`sqflite`). |
| **Shared Canonical Contracts (`v1`)** | — | — | — | **MISSING** | No JSON Schema / versioned contract binding Rust, TypeScript, and Dart payloads. |
| **Research Acquisition Pipeline** | — | — | — | **MISSING** | No real local file/PDF/CSV/JSON ingestor, policy-gated HTTP fetcher, or provenance claim extractor. |
| **Intelligence & Traceable Reasoning** | — | — | — | **MISSING** | No planner/task decomposer, no distinction between facts/claims/hypotheses/assumptions/unknowns, no traceable reasoning ledger. |
| **Security & SSRF / Injection Isolation** | — | — | — | **MISSING** | No private IP SSRF block, no workspace path confinement, no prompt-injection delimiters, no keychain/encrypted secret vault, no audit chain. |
| **Async Scheduler & MLOps Eval Harness** | — | — | — | **MISSING** | No priority job queue/cancellation/retries, no reproducible benchmark/evaluation harness with regression comparison. |

---

## 2. Critical Architectural Problems Identified

1. **Triplicated Split-Brain Business Logic**: `solexa-core` (Rust), `solexaEngine.ts`/`solexaPowerFeatures.ts` (TypeScript), and `solexa_store.dart`/`solexa_power.dart` (Dart) independently re-implement domain state and rules with immediate drift (e.g., Rust seeds 1 model & 1 source while TS/Dart seed 3; `ProofBundle` hashing strings diverge across all three).
2. **Disconnected Presentation Shell**: `src/App.tsx` owns state inside React and never calls `desktop/rust/frontend/tauriBridge.ts`.
3. **Synthetic Intelligence Masquerading as Execution**: Newly created investigations immediately display fabricated NIST/Berlin 4.2x regional drift scores, adversarial jury verdicts, and static hardware telemetry even though zero research or inference occurred.
4. **Missing Security, Persistence & Verification Foundations**: No relational database, no SHA-256 cryptographic proof verification, no SSRF or path confinement guards, no prompt-injection isolation, and no executable extension sandbox.

---

## 3. Ordered Implementation Roadmap (Phases 2–9)

1. **Phase 2 — Shared Architecture & Contracts**: `/docs/ARCHITECTURE.md` + `/contracts/v1/solexa.v1.schema.json` defining canonical entities, 10-stage lifecycle, provenance, reasoning records, and SHA-256 ProofBundle rules.
2. **Phase 3 — Rust Core & SQLite (`solexa-core`)**: `rusqlite` bundled SQLite + migrations, hash-chained audit ledger, validated 10-stage lifecycle state machine, and SHA-256 ProofBundle verification.
3. **Phase 4 — Research Pipeline & Security Guards**: SSRF protection, workspace path confinement, untrusted-content isolation, local file/Markdown/JSON/CSV ingestor, and policy-gated HTTP fetcher.
4. **Phase 5 — Intelligence & Adversarial Review**: Planner/decomposer, structured claim/contradiction/uncertainty engine, traceable reasoning records, Ollama/OpenAI-compatible `InferenceProvider` + honest offline analyzer, and multi-instance adversarial jury.
5. **Phase 6 — Security Vault & Executable Extensions**: Extension manifest v1, capability/permission enforcement, subprocess JSON-RPC runner, credential reference vault.
6. **Phase 7 — Runtime Orchestrator, Telemetry & MLOps**: Priority job queue with cancel/retry, live `sysinfo` telemetry, Ollama/model health probes, and reproducible evaluation/regression runner.
7. **Phase 8 — Desktop Tauri & Mobile Flutter Wiring**: Connect `src/` UI cleanly to `tauriBridge.ts` (and label Web Preview Mode honestly without fabricated results on new investigations); upgrade Flutter with `sqflite`, SHA-256 proof parity, and explicit desktop-mobile `.solexa-sync.json` bundle interchange.
8. **Phase 9 — Verification & Honest Reporting**: Cross-platform contract parity tests, `tsc --noEmit`, `vite build`, Playwright DOM/UI inspection, and explicit toolchain status reporting.
