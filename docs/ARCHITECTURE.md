# SOLEXA System Architecture (`v1`)

## 1. Non-Negotiable Platform Boundaries

### Desktop (`desktop/rust/`)
- **Primary Engine (`desktop/rust/crates/solexa-core`)**: Owns domain contracts, 10-stage investigation lifecycle state machine, SQLite persistence + migrations, SHA-256 hash-chained audit log, SSRF/path/prompt-injection security enforcement, research ingestion pipeline, inference provider orchestration, adversarial review, extension subprocess sandboxing, live `sysinfo` telemetry, and MLOps evaluation harness.
- **Native Desktop Host (`desktop/rust/src-tauri`)**: Exposes typed Tauri 2 IPC commands and event streams (`solexa://job-progress`, `solexa://lifecycle-transition`), manages autostart (`StartupMode::Off | App | Tray`), reactive SVG-rasterized system tray icon, and local OS secret storage integration.
- **Presentation Shell (`src/`)**: Pure React + TypeScript presentation layer preserving the existing SOLEXA layout, 3D Earth (`EarthGraphCanvas`), Divergence Reactor, Theme Studio, and Workspace tabs.
  - Inside Tauri (`__TAURI_INTERNALS__` present): All mutations, policy evaluations, ingestion, reasoning, proof generation, and telemetry invoke `desktop/rust/frontend/tauriBridge.ts`.
  - Outside Tauri (Browser Dev Preview): Displays an explicit `Web Preview Mode` indicator and delegates only to a schema-aligned local preview adapter using identical canonical SHA-256 ProofBundle verification and honest unexecuted states (never presenting hardcoded fixtures as newly executed intelligence).

### Mobile (`mobile/flutter/`)
- **Native Flutter/Dart Client (`mobile/flutter/`)**: Preserves existing Material 3 adaptive screens (`OverviewScreen`, `InvestigationsScreen`, `InvestigationWorkspaceScreen`, `CommandVaultScreen`, `MoreScreen`, etc.) and 241-country 3D globe.
- **Offline-First Storage**: `sqflite` (`lib/data/solexa_database.dart`) stores investigations, stages, sources, findings, reasoning traces, field pins, and audit events durably alongside `SharedPreferences` (theme/language/settings).
- **Desktop ↔ Mobile Interoperability**: Uses versioned `.solexa-sync.json` / `.solexa-proof.json` interchange bundles matching `/contracts/v1/solexa.v1.schema.json` with identical SHA-256 Merkle canonicalization across Rust, TypeScript, and Dart.

---

## 2. Canonical 10-Stage Investigation Lifecycle

```
CREATED
  -> PLANNING
  -> DISCOVERY
  -> ACQUISITION
  -> EXTRACTION
  -> ANALYSIS
  -> VERIFICATION
  -> ADVERSARIAL_REVIEW
  -> SYNTHESIS
  -> COMPLETED

Interrupt / Control States:
- PAUSED (valid from active execution stages; resumes to prior active stage)
- NEEDS_HUMAN_REVIEW (triggered by unresolved high-severity contradiction, sensitive extension gate, or low evidence coverage)
- CANCELLED (explicit user abort; terminal unless cloned)
- FAILED (recoverable or fatal stage error with recorded diagnostic cause)
- ARCHIVED (from COMPLETED / CANCELLED / FAILED)
```

---

## 3. Epistemic Classification & Traceable Reasoning

Every finding/statement recorded by `solexa-core` MUST carry an explicit epistemic category and evidence links:
1. `VerifiedFact` — Directly observed in >= 2 independent allowed sources with matching SHA-256 digests or deterministic check.
2. `SupportedClaim` — Supported by >= 1 primary/reliable allowed source with recorded location provenance.
3. `UnverifiedClaim` — Extracted from a single low-trust/uncorroborated source or flagged domain.
4. `Hypothesis` — Proposed explanatory link generated during planning/analysis awaiting verification.
5. `Assumption` — Explicit unproved premise required by a reasoning step.
6. `Contradiction` — Direct conflict between two attributed claims (`claimA` vs `claimB`) with resolution status.
7. `Unknown` — Explicitly identified information gap preventing higher confidence.

Confidence scores are **computed deterministically** from:
- Supporting allowed source count & trust scores
- Corroboration diversity across independent domains/regions
- Open unresolved contradictions penalty
- Adversarial Jury ruling (`upheld | downgraded | rejected`)

Never fabricated or hardcoded.

---

## 4. Security Boundaries

1. **Network / SSRF Isolation (`security.rs`)**:
   - Permit only `http://` and `https://` URLs with valid hostnames.
   - Reject loopback (`127.0.0.0/8`, `localhost`, `::1`), RFC1918 private ranges (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`), link-local / cloud metadata (`169.254.0.0/16`, `fe80::/10`), and ULA IPv6 (`fc00::/7`), plus DNS-resolved private IPs before socket connect.
   - Enforce SourcePolicy rules (`block` rejects fetch before request; `flag` requires explicit annotation/warning).
2. **Filesystem Path Confinement**:
   - Local document ingestion canonicalizes root & target paths and rejects symlinks/traversal (`..`) escaping configured workspace directories.
3. **Prompt-Injection Isolation**:
   - Untrusted retrieved text is stripped of control characters and wrapped in strict provenance delimiters (`<<<UNTRUSTED_EVIDENCE_START id="..." sha256="...">>> ... <<<UNTRUSTED_EVIDENCE_END>>>`) with explicit system boundary instructions when passed to any AI provider.
4. **Secret Handling & Audit Chain**:
   - Secrets/API keys are stored only by opaque vault reference IDs (never raw keys in SQLite/JSON bundles).
   - Security and lifecycle actions append to `audit_log` with `prev_hash` + `SHA-256(seq|timestamp|actor|action|payload_hash|prev_hash)` tamper-detection chaining.

---

## 5. Canonical SHA-256 ProofBundle Contract (`solexa-proof-v1`)

To guarantee cross-platform deterministic verification across **Rust**, **TypeScript**, and **Dart**, `merkleRoot` is computed as standard lowercase hex **SHA-256** over UTF-8 canonical line-delimited fields:

```
SOLEXA-PROOF-V1
investigation_id:<id>
investigation_name:<name>
lifecycle_stage:<stage>
divergence_score:<score>
node:<nodeId>|<code>|<digest>   (sorted ascending by nodeId)
consensus:<point>                 (sorted ascending)
blind_spot:<point>                (sorted ascending)
policy:<id>:<enabled>:<action>    (sorted ascending by id)
```

Where each node's `digest` is `SHA-256("node|" + nodeId + "|" + code + "|" + sentiment + "|" + headlineFraming + "|" + sortedKeysPayload)`.
All three runtimes must produce the identical 64-character hex SHA-256 string for identical inputs.
