# SOLEXA: Local-First Investigation Platform

**Portfolio Engineering Case Study**

**Author:** Mohsen Jafari ([mh3n.com](https://mh3n.com))
**Studio:** Dahgan ([dahgan.com](https://dahgan.com))
**Scope:** Desktop application (Rust, Tauri v2, React, TypeScript), browser web app, and Flutter mobile client.

---

## Overview

SOLEXA is a local-first investigation tool for people who need to turn raw documents and web sources into findings they can defend. It starts empty. Nothing appears until the user creates an investigation and adds evidence. Every source carries a SHA-256 digest, every policy decision is recorded, and every analysis result is tied back to the sources that produced it.

The product is split across three codebases that share one set of rules:

- **Desktop (`solexa-core` + `src-tauri` + React shell):** owns persistence, security gates, research ingestion, deterministic analysis, AI provider calls, job scheduling, MLOps evaluation, and desktop integration.
- **Web app (React + TypeScript):** the same workspace UI, with browser storage and browser-side ingestion, plus optional AI tool calls that write only inside a folder the user picks.
- **Mobile (Flutter + Dart):** an offline-first client with SQLite storage, the same analysis and proof rules, and JSON sync bundles for moving work between devices.

The recent feature set adds AI tool calls to web and desktop: a model can search the web, create files, and edit files through a bounded agent loop. The model never gets free access to the disk. File writes are confined to a folder chosen in a native dialog on desktop or through the File System Access API in Chromium browsers.

### Scale and measured numbers

| Item | Value |
|---|---|
| Rust code | 8,009 lines across 19 files (15 modules in `solexa-core`, Tauri host, build and state files) |
| Web source code | 13,426 lines of TypeScript and TSX, plus 1,220 lines of tests |
| Flutter code | 11,761 lines in `lib/`, plus 505 lines of tests |
| Tauri commands | 48 registered IPC handlers |
| Web tests | 27 passing in 5 files (124 ms), plus 5 theme tests in a separate file (68 ms) |
| Rust tests | 14 passing in `solexa-core` |
| Flutter tests | 18 passing across 2 files, `flutter analyze` clean |
| Languages | 8: English, Persian, German, French, Spanish, Arabic, Russian, Chinese |
| Themes | 35 built-in: SOLEXA Graphite plus 34 mh3nj themes, with custom theme CRUD and VS Code JSON import |
| SQLite tables | 8, including `schema_migrations` and a hash-chained `audit_log` |
| Mobile screens | 15 screen files, 4 widgets, 4 SQLite tables |

---

## Architecture

SOLEXA uses a local-first architecture where the domain rules live in a core layer and the UI renders state. Desktop and mobile share the same data contracts, so a proof bundle built on one platform verifies on the other.

```text
+-------------------------------------------------------------------------+
| Desktop UI (React 19, TypeScript, Vite, Tailwind)                       |
|  3D Earth, Divergence Reactor, Proof Vault, Theme Studio,              |
|  AI Providers panel, Settings                                         |
|  Native mode: tauriBridge.ts -> Tauri IPC                             |
|  Browser mode: local engine + File System Access API                  |
+------------------------------------+------------------------------------+
                                     |
                     Tauri v2 IPC (48 commands)
                                     |
+------------------------------------v------------------------------------+
| Tauri host (src-tauri/src/main.rs)                                      |
|  Tray icon tinted by the active theme accent, autostart modes,         |
|  close to tray, mutex-guarded engine state                             |
+------------------------------------+------------------------------------+
                                     |
+------------------------------------v------------------------------------+
| solexa-core (Rust, 15 modules)                                          |
|  engine.rs       investigation lifecycle, persistence, policy gates    |
|  models.rs       shared types, lifecycle stages, epistemic categories  |
|  storage.rs      SQLite WAL store, migrations, hash-chained audit log  |
|  security.rs     SSRF guard, path confinement, content isolation       |
|  research.rs     local file, PDF, DOCX, CSV, HTML and URL ingestion    |
|  intelligence.rs deterministic analysis, planning, adversarial review  |
|  providers.rs    provider probes, plain chat, AI agent loop            |
|  ai_tools.rs     web search providers, confined file write and edit    |
|  power.rs        proof bundles, divergence lattice, jury, dry run      |
|  extensions.rs   manifest validation and sandboxed subprocess runner   |
|  runtime.rs      system telemetry and priority job queue               |
|  eval.rs         reproducible evaluation suite with regression check   |
|  themes.rs       35 built-in themes, WCAG contrast, JSON theme parser  |
|  policy.rs       source policy evaluation                              |
|  settings.rs     startup mode rules                                    |
+-------------------------------------------------------------------------+

+-------------------------------------------------------------------------+
| Web app (React, TypeScript, Vite)                                       |
|  solexaEngine.ts, solexaPowerFeatures.ts, theme.ts, aiTools.ts,        |
|  aiAgent.ts, i18n.ts, documentReaders.ts                               |
|  Storage: localStorage, browser file reading, File System Access API   |
+-------------------------------------------------------------------------+

+-------------------------------------------------------------------------+
| Mobile app (Flutter, Dart)                                              |
|  15 screens, CustomPainter 3D globe, DivergenceReactor widget,         |
|  solexa_store.dart, solexa_power.dart, ai_providers.dart               |
|  Storage: sqflite (investigations, sources, policy_rules, audit_log),  |
|  SharedPreferences                                                     |
+-------------------------------------------------------------------------+
```

Key design choices:

1. **The Rust core owns domain state on desktop.** The React shell calls typed wrappers in `frontend/tauriBridge.ts`. In a plain browser the same UI uses the TypeScript engine and labels the session as a preview path, not as the native core.
2. **The same rules exist in three runtimes, checked by tests.** Lifecycle stages, policy order, confidence scoring, contradiction detection, and the proof bundle format are mirrored in Rust, TypeScript, and Dart. The audit document (`docs/AUDIT_MATRIX.md`) and contract tests keep them aligned.
3. **Nothing is fabricated before evidence exists.** A new investigation starts in `CREATED` with `executionMode: unexecuted`, zero findings, and zero sources. Analysis on an empty investigation returns a reasoning record that says no sources exist instead of inventing one.
4. **AI access is bounded by construction.** The agent loop has three tools, a hard round limit of 6, and a file host that rejects any path outside the selected folder.

---

## Stack

### Languages

- Rust (edition 2021) for the core engine and Tauri host.
- TypeScript for the React frontend, shared web engine, and browser tools.
- Dart (SDK >= 3.4, < 4.0) for Flutter.
- SQL (SQLite dialect).
- GLSL for the 3D Earth atmosphere shader.

### Frameworks

- Tauri v2 with `tauri-plugin-autostart` for the desktop shell.
- React 19, Vite 8, Tailwind CSS 4 on web and desktop frontend.
- Flutter with Material 3 on mobile.

### Libraries

- Rust: `rusqlite` (bundled SQLite), `sha2`, `hex`, `serde` and `serde_json`, `ureq`, `url`, `sysinfo`, `chrono`, `thiserror`, `rfd` (native folder picker).
- Frontend: `three` (`OrbitControls`, `RoomEnvironment`), `topojson-client`, `world-atlas`, `lucide-react`.
- Flutter: `sqflite`, `path`, `crypto`, `shared_preferences`, `file_picker`, `flutter_lints`.

### Database

- Desktop: embedded SQLite through `rusqlite`, WAL journal mode, foreign keys on, schema version table. Tables: `schema_migrations`, `kv_state`, `investigations`, `sources`, `reasoning_records`, `execution_jobs`, `evaluation_runs`, `audit_log`.
- Web: `localStorage` for investigations, themes, AI provider settings, and AI workspace root.
- Mobile: `sqflite` database with `investigations`, `sources`, `policy_rules`, `audit_log`, plus `SharedPreferences` for settings, themes, and provider config.

### Infrastructure

- No backend server. Each client runs its own engine.
- Optional outbound calls: user-configured AI endpoints (Ollama, LM Studio, vLLM, OpenAI-compatible, Anthropic, Gemini, Azure, Cohere), search providers (Tavily, Brave, Serper, or a local SearXNG JSON server), and policy-gated URL ingestion.
- Build outputs: MSI and NSIS installers on Windows, a release APK on Android. Web app builds to static files in `dist/`.

---

## Core Features

1. **Investigation workspace with a 10-stage lifecycle.** The stages are `CREATED`, `PLANNING`, `DISCOVERY`, `ACQUISITION`, `EXTRACTION`, `ANALYSIS`, `VERIFICATION`, `ADVERSARIAL_REVIEW`, `SYNTHESIS`, and `COMPLETED`, with interrupt states for pause, human review, cancel, fail, and archive. Transitions are validated in the core, not only in the UI.

2. **Evidence ingestion with provenance.** Local files (text, Markdown, JSON, CSV, HTML, DOCX, PDF), pasted text, and policy-approved URLs are accepted. Each source stores its SHA-256 content hash, origin type, locator, trust score, policy status, and extracted claim. Browser and Rust parsers read DOCX from the ZIP container and PDF text from content streams without external libraries.

3. **Source policy firewall.** Rules match domain, URL, publisher, keyword, or language with a priority order and action of `allow`, `flag`, or `block`. Blocked sources are rejected before fetch or analysis. A dry-run simulator shows which existing sources a proposed rule would affect.

4. **Deterministic analysis.** Without any LLM, the engine scores findings from policy status, trust, and keyword overlap across independent domains. It extracts quantities (values with units and currencies) and dates, then flags contradictions when two sources on a shared topic disagree in value, date, or polarity.

5. **Epistemic categories and traceable reasoning.** Findings are classified as `VerifiedFact`, `SupportedClaim`, `UnverifiedClaim`, `Hypothesis`, `Assumption`, `Contradiction`, or `Unknown`. Reasoning records carry the stage, category, rationale, confidence score, uncertainty note, evidence IDs, execution mode, and time.

6. **Cryptographic proof bundles.** `SOLEXA-PROOF-V1` seals an investigation state into a canonical UTF-8 preimage and hashes it with SHA-256. The bundle includes sorted node digests, consensus points, blind spots, and policy rules. Any change to a metric or payload invalidates the bundle. Rust, TypeScript, and Dart produce identical hashes for identical input.

7. **AI providers and chat.** Presets cover local runtimes (Ollama, LM Studio, vLLM, llama.cpp, LocalAI, Jan, text-generation-webui) and hosted APIs (OpenRouter, OpenAI, Anthropic, Gemini, Groq, Mistral, DeepSeek, Together, xAI, and more). Users can save, probe, and delete providers, run plain chat, and keep settings per provider.

8. **AI tool calls and agent loop (web and desktop).** The model can call:
   - `web_search`: returns up to 5 results with title, URL, and snippet from Tavily, Brave, Serper, or a local SearXNG instance.
   - `write_file`: creates or replaces a text file inside the selected folder.
   - `edit_file`: replaces exact text in an existing file inside the selected folder.

   Tools are offered only when configured: search needs a provider, and file tools need a workspace folder. The loop runs up to 6 model rounds, records a tool event per call (round, name, success, short summary), and returns the final answer with the full event list. If the model keeps calling tools past the limit, the run ends with a clear error and the events collected so far. Cohere has no tool path in this loop and falls back to plain chat instead of pretending to call tools.

9. **3D Earth and geo graph.** A Three.js globe renders Natural Earth 1:50m geometry for 241 countries and territories, with coastline and border buffers built once at module load. Evidence nodes and arcs appear from real investigation data. A Flutter `CustomPainter` globe draws the same world data on mobile with horizon clipping.

10. **Divergence Reactor and counterfactual simulation.** Source nodes are placed by alignment and drift. Pairwise affinity classifies links as `sync`, `drift`, or `split`. Quarantining a node recomputes divergence and shows which findings depended on it.

11. **Adversarial review and MLOps evaluation.** A deterministic review produces an advocate view, a challenge view, and a ruling per finding. `run_evaluation_suite` runs 5 fixed cases: policy block enforcement, SSRF blocking, zero-source behavior, cross-domain corroboration, and proof tamper rejection. It returns passed count, precision, recall, average latency, and a regression flag against a stored baseline.

12. **Job queue, telemetry, and extensions.** Priority job queue with concurrency cap, cancel, retries, and failure recording. Live CPU, RAM, and disk telemetry through `sysinfo`; GPU values are reported as unavailable with a flag rather than invented. Extensions validate a manifest (`solexa-ext-v1`), require enabled dependencies, reject shell metacharacters, run with a cleared environment, and have a hard timeout between 0.5 and 60 seconds.

13. **Theme Studio and branding.** 35 built-in themes, custom theme create, edit, duplicate, delete, live preview, WCAG contrast calculation, and import or export of VS Code JSON themes via fallback cascades. Reactive SVG logos pick up the active accent and ink tokens.

14. **Internationalization.** All new UI strings are translated across 8 languages, with RTL handling for Persian and Arabic. The AI tools card, provider panel, tool event labels, and error messages are included.

15. **Runtime behavior on desktop.** Tray icon rasterized in Rust at 32x32 pixels and tinted with the active accent. Startup modes (`off`, `app`, `tray`) are mutually exclusive. Close-to-tray intercepts the window close event.

16. **Backup and sync.** JSON backup export and import on desktop. Versioned `solexa-sync-v1` bundles move investigations and proofs between desktop and mobile without a server.

---

## UI / UX

```text
[IMAGE: Desktop workspace, dark theme, 3D Earth with investigation rail and activity panel]
[IMAGE: Settings modal with AI tools card, folder picker, and search provider select]
[IMAGE: Theme Studio grid with SOLEXA Graphite and mh3nj themes]
[IMAGE: Mobile overview and investigation workspace]
```

- **Workspace-first layout.** A persistent investigations rail sits on the left, the active investigation stage in the center, and runtime and activity information on the right. The design avoids chat bubbles and generic dashboard cards because the main job is comparing sources, not chatting.
- **Honest empty states.** A fresh investigation shows an unexecuted label, a prompt to add sources, and no fake findings, scores, or regions. The browser path shows a preview label, and desktop shows the native core label.
- **Theme tokens.** Eight semantic colors (`bg`, `panel`, `line`, `ink`, `muted`, `accent`, `ok`, `danger`) drive CSS variables, canvas materials, inline SVG marks, Flutter themes, and the tray glyph. Changing the theme updates all of them.
- **AI tools card.** The Settings modal has an AI tools section: search provider dropdown (none, Tavily, Brave, Serper, SearXNG), API key or local URL field, a folder button that opens the system picker on desktop or the browser folder picker on Chromium, and the current folder path. The run panel shows each tool call with round number, name, success state, and a short summary such as `Wrote notes/report.md` or `2 results for "battery runtime"`.
- **RTL and long text.** Persian and Arabic switch the document direction. File paths and hashes render in monospace and stay left-to-right. Long provider names and tool summaries wrap or truncate instead of pushing controls off screen.
- **Error states.** Missing API key, missing folder, blocked path, failed edit, HTTP error, timeout, and round-limit errors appear as readable messages next to the control that caused them. Path errors say the path cannot leave the selected folder, not a raw OS error.

---

## Components

```text
[IMAGE: Component map across React UI, Tauri bridge, Rust modules, and Flutter screens]
```

### Desktop and web React (`src/`)

- `App.tsx`: bootstraps state, routes between native and browser engines, loads themes and settings.
- `components/SolexaWorkspace.tsx`: investigation command center with tabs for Earth graph, reality diff, jury and simulation, proof vault, findings, stages, sources, policies, and report.
- `components/AiProvidersPanel.tsx`: provider presets, probe, save, delete, chat, AI agent prompt, tool event list, search provider controls, and folder selection.
- `components/SettingsModal.tsx`: settings tabs, AI tools card, theme, language, startup and tray controls.
- `components/ThemeStudio.tsx`, `ThemePreview.tsx`, `ThemeImportModal.tsx`: theme browsing, live preview, contrast display, JSON import.
- `components/EarthGraphCanvas.tsx`: Three.js globe, camera fly-to, picking, arcs, and mobile preview.
- `components/DivergenceReactor.tsx`: SVG chord lattice with quarantine controls.
- `components/PowerCommandTabs.tsx`: jury panel and proof vault panel with tamper editor.
- `components/RealityDiffPanel.tsx`, `SolexaBrand.tsx`, `DataPanel.tsx`, `InfoButton.tsx`: supporting panels and branding.

### Frontend libraries (`src/lib/`)

- `solexaEngine.ts`: lifecycle, policy evaluation, evidence analysis, contradictions, reality diff, geo graph.
- `solexaPowerFeatures.ts`: proof bundles, Merkle root, divergence lattice, jury, policy dry run, counterfactual.
- `aiTools.ts`: search sanitization and providers, path sanitizer, tool specs, tool execution, browser File System Access host.
- `aiAgent.ts`: provider request builders and parsers for OpenAI-compatible, Azure, Ollama, Anthropic, and Gemini, tool-call loop, Cohere plain fallback.
- `aiProviders.ts`: provider presets, storage, probing, plain chat.
- `documentReaders.ts`: text, HTML, CSV, DOCX, and PDF readers in the browser.
- `theme.ts`, `themeStorage.ts`: tokens, WCAG contrast, VS Code theme parsing, persistence.
- `i18n.ts`: 8-language dictionaries including AI tool strings.
- `sha256.ts`: synchronous FIPS 180-4 SHA-256 for the browser.

### Desktop shell (`src-tauri/`, `frontend/`)

- `src-tauri/src/main.rs`: 48 Tauri commands, tray icon renderer, autostart sync, close-to-tray, window lifecycle.
- `frontend/tauriBridge.ts`: typed wrapper for every command, including `pickAiFolder` and `runAiAgent`.

### Rust core (`crates/solexa-core/src/`)

- `engine.rs` (1,546 lines): state transitions, ingestion, analysis, provider calls, retrieval, backup, sync bundle.
- `providers.rs` (1,091 lines): provider probing, chat, and the Rust AI agent loop.
- `models.rs` (851 lines): shared serializable types.
- `intelligence.rs` (789 lines): plan builder, deterministic analyzer, adversarial review.
- `power.rs` (659 lines): proof bundle and verification, lattice, jury, dry run, counterfactual.
- `research.rs` (498 lines): local and HTTP acquisition, PDF, DOCX, CSV, HTML extraction.
- `storage.rs` (404 lines): SQLite store and audit chain.
- `ai_tools.rs` (384 lines): path guard, confined write and edit, search providers.
- `themes.rs` (267 lines): 35 themes, contrast, JSON parsing.
- `security.rs` (207 lines): SSRF validation, path confinement, content isolation, secret references.
- `eval.rs`, `extensions.rs`, `runtime.rs`, `policy.rs`, `settings.rs`, `lib.rs`: evaluation suite, sandboxed extensions, telemetry and jobs, policy rules, startup settings, exports.

### Flutter mobile (`Mobile/Solexa/flutter/lib/`)

- `main.dart`, `screens/shell_screen.dart`: app shell and navigation.
- `screens/`: overview, investigations, create investigation, investigation workspace, activity, extensions and researchers, models and resources, command vault, report reader, more, settings, sources and policies, theme studio, AI providers (15 files).
- `state/solexa_store.dart`, `solexa_power.dart`, `ai_providers.dart`: state, engine rules, provider storage.
- `data/solexa_database.dart`: sqflite storage.
- `widgets/earth_graph_3d.dart`, `divergence_reactor.dart`, `solexa_logo.dart`, `world_borders_data.dart`.
- `theme/solexa_theme.dart`, `mh3nj_themes.dart`, `l10n/solexa_l10n.dart`, `utils/document_reader.dart`.

---

## Data Flow

```text
[IMAGE: Evidence from ingestion to policy gate, storage, analysis, and proof seal]
[IMAGE: AI agent loop with tool calls and recorded events]
```

### Evidence path

1. **Input.** The user adds a local file, pasted text, or URL, or requests a web fetch.
2. **Gate.** Local paths pass `confine_workspace_path`. URLs pass `validate_outbound_url`. The target is checked against enabled policy rules sorted by priority. `block` stops the flow. `flag` allows the source with a warning status.
3. **Isolation and hash.** Text is cleaned of control characters, scanned for known instruction-override phrases, wrapped in `<<<UNTRUSTED_EVIDENCE_START ...>>>` delimiters for model prompts, and hashed with SHA-256.
4. **Storage.** The source and investigation update commit inside a SQLite transaction on desktop or mobile. The audit log appends a row chained to the previous hash. Web stores the state in `localStorage`.
5. **Analysis.** Admissible sources are tokenized, grouped by shared terms, and scored. Overlap across two or more domains with trust of at least 70 promotes a source to `verified_fact`. Conflicting units, dates, or polarity create a contradiction and move the investigation to `NEEDS_HUMAN_REVIEW`.
6. **Seal.** The proof bundle canonicalizes the investigation ID, name, stage, divergence score, sorted node digests, consensus, blind spots, and policy rules, then hashes with SHA-256. Verification recomputes every field and reports the first mismatch.

### AI agent path

1. The user enters a prompt in the AI panel with a provider selected.
2. The active tool list is built from settings: `web_search` only if a search provider is set, file tools only if a workspace folder is set.
3. The loop sends the conversation in the provider's format. OpenAI-compatible and Azure use `tool_calls` with JSON-string arguments. Ollama uses tool calls with object arguments and `/api/chat`. Anthropic uses `tool_use` blocks and merges consecutive `tool_result` blocks into one user turn. Gemini uses `functionCall` and `functionResponse` parts with the key in the query string.
4. When tool calls arrive, each is executed in order. Search hits are formatted as numbered results with URL and snippet. Writes report the relative path and character count. Edits report success or the missing `old_text` error. Each call appends an event with round, name, success, and summary, and the tool result is sent back to the model.
5. When the model returns text with no tool calls, the loop stops and returns the text with all events. After 6 tool rounds without a final answer the loop stops with an error.

### AI file write path (desktop example)

1. User clicks the folder button in Settings. `pick_ai_folder_cmd` opens the native folder dialog (`rfd`) and returns the path.
2. The path goes to `run_ai_agent_cmd` with the prompt, provider config, and search config.
3. `run_ai_agent_loop` runs in `providers.rs`. For `write_file` it calls `write_file_in_root(root, relative, content)`.
4. `safe_relative_path` rejects empty paths, absolute paths, drive letters, NUL bytes, and any `..` segment. The root is canonicalized. Parent folders and existing targets are canonicalized and must stay under the root before writing, which also blocks symlink escapes.

---

## Algorithms

### 1. Cross-platform canonical SHA-256 proof bundle

Raw JSON text differs between serializers, so all three runtimes hash a fixed line format:

```text
SOLEXA-PROOF-V1
investigation_id:<id>
investigation_name:<name>
lifecycle_stage:<stage>
divergence_score:<0..100>
node:<nodeId>|<code>|<digest>          sorted by nodeId
consensus:<point>                      sorted
blind_spot:<point>                     sorted
policy:<id>:<enabled>:<action>         sorted by id
```

Each node digest is `SHA-256("node|" + nodeId + "|" + code + "|" + sentiment + "|" + headlineFraming + "|" + sortedKeysPayload)`. The root is the SHA-256 of the UTF-8 preimage. Rust uses `sha2`, TypeScript uses a synchronous FIPS 180-4 implementation in `sha256.ts`, and Dart uses `package:crypto`. The evaluation suite tampers with one field of a valid bundle and checks that verification fails.

### 2. Hash-chained audit log

Every audit row stores `seq`, `timestamp`, `actor`, `action`, `target_id`, `payload_sha256`, `prev_hash`, and `entry_hash`. The first `prev_hash` is 64 zeros. Each entry hash is:

`SHA-256(seq|timestamp|actor|action|target_id|payload_sha256|prev_hash)`

Verification walks rows by `seq` ascending, checks the previous hash link, recomputes the digest, and returns the first broken sequence number on mismatch. The mobile database uses the same rule, so audit entries can be checked on either platform.

### 3. Contradiction detection

For each pair of non-blocked sources, the analyzer:

- Computes significant tokens (at least 4 characters, stop words removed) and requires at least one shared token.
- Extracts normalized quantities: currency amounts and numbers with units (percent, time, size, speed, power, distance, temperature, weight, memory). Units are normalized (`seconds` to `s`, `%`, `usd`, and so on) and deduplicated.
- Extracts ISO, month-name, and day-month dates into normalized `YYYY-MM-DD`.
- Checks negation words (`no`, `not`, `never`, `failed`, `without`, `false`, `denied`, `refuted`).

A contradiction opens when quantities differ, dates differ, or polarity differs with at least two shared tokens. Each pair produces at most one contradiction.

### 4. Divergence lattice and pairwise affinity

Alignment is the share of consensus points a region or source covers. Drift for a blocked or failed node is 1. For other nodes:

`drift = clamp(0.65 * (1 - align) + 0.35 * min(1, soloBlindSpots / 3), 0, 1)`

Pairwise affinity between live nodes:

`0.55 * sharedConsensusRatio + 0.15 * sharedBlindSpotRatio + 0.15 * sameSentiment + 0.15 * entityJaccard`

Links classify as `sync` at 0.66 and above, `drift` from 0.42 to below 0.66, and `split` below 0.42.

### 5. Spherical globe geometry and horizon clipping

Desktop converts longitude and latitude to 3D points, fixes antimeridian jumps larger than 180 degrees, simplifies vertices by minimum degree thresholds, and packs lines into `Float32Array` segment buffers for two draw calls. Mobile rotates points by yaw and pitch, intersects edges that cross the horizon plane using `t = zPrev / (zPrev - zCurr)`, and clips near the sphere outline so borders do not wrap across the back face.

### 6. AI tool loop round limit and argument parsing

Tool arguments differ by provider: OpenAI sends a JSON string, Ollama sends an object, Anthropic and Gemini send objects. Both TS and Rust accept either form. Each loop caps at 6 rounds and stops when the model returns no tool calls. Search queries are trimmed and capped at 400 characters. Search responses take the first 5 items and write timeouts are per provider (connect 8 to 10 seconds, total 25 seconds for search, 180 seconds for model chat). The model is told not to invent facts or URLs, and file paths must be relative.

### 7. Path and network guards

`safe_relative_path` and `sanitizeRelativePath` accept only relative paths with no drive letter, leading slash, NUL byte, colon, or `..` segment. Both then canonicalize the folder and the target and require the target to start with the canonical root. `validate_outbound_url` allows only `http` and `https`, rejects embedded credentials, internal hostnames (`.localhost`, `.local`, `.internal`), loopback, private, link-local, broadcast, multicast, unspecified, CGNAT, documentation, IPv6 unique local, link-local, IPv4-mapped addresses, and resolves DNS before connect to block names that resolve to private addresses.

### 8. Evaluation suite scoring

`run_evaluation_suite` runs 5 cases and records true positives, false positives, and false negatives. Precision is `tp / (tp + fp)` times 100, recall is `tp / (tp + fn)` times 100, average latency is total time divided by 5, and a regression is flagged when either metric is below the baseline by more than 0.01 points.

---

## Performance

All numbers below come from the current build and test runs on this workstation.

| Check | Result |
|---|---|
| Web engine and AI agent tests | 27 passed, 0 failed across 5 files in 124 ms |
| Web theme tests | 5 passed, 0 failed in 68 ms |
| TypeScript check | `tsc --noEmit` clean |
| Web build | Vite production build clean |
| Rust core tests | 14 passed, including live local HTTP mock servers and real temp-folder file writes |
| Flutter checks | `flutter analyze` clean, 18 tests passed |
| Desktop installer, MSI | `SOLEXA_0.1.0_x64_en-US.msi`, 6,107,136 bytes (5.82 MiB) |
| Desktop installer, NSIS | `SOLEXA_0.1.0_x64-setup.exe`, 4,494,203 bytes (4.29 MiB) |
| Android APK | `app-release.apk`, 55,496,438 bytes (52.9 MB) |
| Agent loop limit | 6 model rounds per prompt |
| Search response limit | 5 results per call |
| Search timeout | 20 seconds in web, 25 seconds in Rust |
| Model timeout | 120 seconds in web, 180 seconds in Rust |
| Desktop command surface | 48 Tauri handlers |

Runtime cost notes:

- Both agent loops do one model request per round plus one request per tool call to the search provider. A typical search then write then answer flow takes three model requests.
- Globe geometry is computed once at module load and reused. No per-frame geometry rebuild happens.
- SQLite writes on desktop run in a transaction. The full snapshot JSON is stored in `kv_state` and indexed rows are rewritten in the same transaction.

---

## Optimization

1. **Search and file tools stay out of the model context until configured.** If no search provider or folder is set, those tool definitions are not sent at all. This saves tokens and removes tool names the model cannot use.
2. **Path checks happen before any filesystem write.** Lexical rejection costs almost nothing and stops obvious escapes before touching disk. Canonicalization then handles symlinks.
3. **Search results are capped at 5 and formatted compactly.** Each result is one numbered line, URL, and snippet. The query shown in the tool summary is cut to 60 characters.
4. **Tool results use character counts, not byte counts.** `chars().count()` in Rust matches JS string length for reporting so messages agree across platforms.
5. **Single-draw globe buffers.** Coastline, border, and land geometry pack into typed arrays for two draw calls, and stars use one instanced mesh. Math scratch objects are allocated once outside the animation loop.
6. **Theme changes mutate CSS variables only.** The 35 themes and custom themes apply through eight tokens, so switching avoids a React re-render cascade and avoids canvas rebuilds for colors.
7. **Desktop tray icon is generated in code.** A 32x32 RGBA bitmap is rasterized in Rust from the accent color, so no SVG runtime is needed in the Tauri host.
8. **Evaluation suite is deterministic and fast.** Five in-memory checks cover safety and proof rules without network calls, so it can run on every build.
9. **Contract tests share the same expected values across runtimes.** The web tests, Rust tests, and Flutter tests use matching inputs for policy evaluation, contradictions, and proof hashing, which caught drift during development.

---

## Problems

Real issues found while building and reviewing the project:

1. **Proof hashing used FNV-1a and differed across runtimes.** Early desktop, web, and mobile code used a 128-bit FNV-1a hash with different canonical strings. Bundles did not verify across platforms.
2. **New investigations showed fabricated results.** The first version seeded findings, divergence scores, and jury verdicts for investigations that had no sources. The audit matrix classified several modules as simulated.
3. **The desktop UI did not call the Rust core.** The audit found `tauriBridge.ts` was not imported by the main workspace, so the native engine was not used for most actions.
4. **Web and Rust each needed the same path guard.** A tool model could ask for `../outside.txt`, `/etc/passwd`, a Windows drive path like `C:\Windows\win.ini`, or a symlink target outside the chosen folder. Rejecting only `..` strings is not enough when symlinks exist.
5. **Provider tool-call formats disagree.** OpenAI sends arguments as a JSON string while Ollama, Anthropic, and Gemini use objects. Sending the wrong shape causes silent tool calls with empty arguments.
6. **Cohere does not fit the shared tool loop.** The chat endpoint used here has no tool support. Forcing it into the loop would show tools that cannot run.
7. **A missing folder or blocked path produced raw errors.** Early tool failures returned OS error text instead of a message a user could act on.
8. **Grammar bug in tool summaries.** Summaries read `1 results for "..."` when search returned one hit.
9. **Persian, German, and Arabic search labels were literal translations.** The first pass read awkwardly in the search provider controls.
10. **Search API providers were never exercised against live paid endpoints in testing.** Only a local SearXNG-compatible mock server and a mock model server were tested.

---

## Debugging

- **Audit matrix first.** Every capability across desktop, web, and mobile was classified as implemented, partial, simulated, UI only, or missing in `docs/AUDIT_MATRIX.md`. That document drove the order of fixes: contracts, storage, security, research, intelligence, extensions, runtime, platform wiring.
- **Contract tests.** `tests/solexa_contracts.test.ts`, `solexaEngine.test.ts`, `solexaPowerFeatures.test.ts`, `newFeatures.test.ts`, and `aiAgent.test.ts` pin lifecycle transitions, policy order, zero-source behavior, proof hashing and tamper checks, and agent tool flows.
- **Live local servers in tests.** Web tests start `Bun.serve` mock model and search servers and run the real agent loop against them. Rust tests start `TcpListener` mock servers, assert on the received request body (tools list, tool results, prior messages), and verify files in a temporary folder. The Rust agent test confirms the call order `write_file`, `web_search`, `edit_file`, then reads the file and checks the edited text.
- **Real filesystem checks.** The `ai_tools.rs` tests write `notes/report.md`, edit it, and check that `../escape.txt` is rejected and that the escaped file does not exist on disk.
- **Provider and telemetry honesty checks.** Tests confirm empty endpoint or model is rejected without a network call, OpenAI content extraction handles both string and array parts, the evaluation suite rejects a tampered proof, and GPU telemetry reports unavailable instead of fake numbers.
- **Full check set after every change.** Web: `bun test ...`, `bun run lint`, `bun run build`. Rust: `cargo test -p solexa-core`. Flutter: `flutter analyze`, `flutter test`. Bundles: `cargo tauri build --bundles msi,nsis` and `flutter build apk --release`.
- **Visual check.** The Settings AI tools card was previewed in the running dev server before the final polish and release build.
- **What was not checked by hand:** paid search providers (Tavily, Brave, Serper), hosted model providers with real keys, and the installed MSI, NSIS, and APK artifacts were not run interactively. Those paths are covered by the build and mock-server tests only.

---

## Solution

1. **Standardized proof bundles on SHA-256.** Added `contracts/v1/solexa.v1.schema.json` and `docs/ARCHITECTURE.md`, implemented synchronous SHA-256 in `sha256.ts`, switched `power.rs` to `sha2`, and aligned Dart on `package:crypto` using the same line-based preimage. Added tamper tests on all three targets.
2. **Removed fabricated data.** New investigations start in `CREATED` with `executionMode: unexecuted` and no findings or sources. Analysis on zero sources returns an explicit reasoning record, and the geo graph marks unexecuted nodes as such.
3. **Wired the native bridge.** The React workspace now uses `frontend/tauriBridge.ts` for mutations on desktop and keeps browser fallback clearly labeled.
4. **Built the path guard in two places.** Both TS `sanitizeRelativePath` and Rust `safe_relative_path` reject absolute paths, drive prefixes, colons, NUL bytes, and `..`, then canonicalize the root and target and require containment before writing. Symlinks resolving outside the root are blocked at write time.
5. **Normalized tool-call formats per provider.** `parseArgs` in TS and `parse_tool_args` in Rust accept both JSON strings and objects. Each provider gets its own request body and reply parser, tested with mock servers.
6. **Made Cohere explicit.** Cohere uses the plain chat path and reports no tool events, instead of advertising tools that cannot run.
7. **Improved error messages.** Missing folder, blocked path, missing API key, empty query, query too long, timeout, missing `old_text`, HTTP status with a short body excerpt, and round limit all return short actionable messages.
8. **Fixed grammar and translations.** Search summaries now say `1 result` or `N results` in both runtimes. Persian, German, and Arabic labels were rewritten in native phrasing.
9. **Added the AI tools card and folder pickers.** Desktop uses `rfd` through `pick_ai_folder_cmd`. Browser uses `showDirectoryPicker({ mode: "readwrite" })` with a clear message when the browser does not support folder picking.
10. **Removed em dashes from runtime strings and kept plain punctuation in UI text.**

---

## Compatibility

- **Operating systems:** Windows 10 and 11 (MSI and NSIS installers built and tested), macOS and Linux through Tauri v2 desktop builds. Android release APK built. iOS is supported by the Flutter project structure but was not built in this environment.
- **Browsers:** Chromium and Edge (WebView2 on Windows, Chromium for folder picking), Firefox and Safari for the web preview path. Folder picking in the browser needs the File System Access API, which is Chromium only; other browsers show a message and can still use the desktop app.
- **Hardware:** Any x64 desktop that runs WebView2. The 3D Earth uses WebGL2 and degrades when software rendering is detected. Telemetry reads CPU, RAM, and disk via `sysinfo`; GPU fields stay zero with `gpuTelemetryAvailable: false` until a real hook exists.
- **Versions:** Rust 2021 edition, `solexa-core` 0.2.0, desktop app 0.1.0, Tauri v2, React 19.0.1, TypeScript 7.0.2, Vite 8.3.0, Tailwind 4.3.3, Three.js 0.187.0, Dart SDK 3.4 to below 4.0, Flutter with `sqflite` 2.3.3, contract v1 (`solexa-proof-v1`, `solexa-sync-v1`, `solexa-ext-v1`).
- **AI providers:** OpenAI-compatible HTTP endpoints including Azure OpenAI, Ollama, Anthropic, Gemini, Cohere (chat only). Presets include 20 local and hosted providers.
- **Search providers:** Tavily, Brave, Serper, and SearXNG JSON. SearXNG can run locally on `http://127.0.0.1:8080`.
- **Locales:** English, Persian (RTL), German, French, Spanish, Arabic (RTL), Russian, Chinese.

---

## Security

- **SSRF protection.** `validate_outbound_url` permits only `http` and `https`, blocks URLs with credentials, blocks internal hostnames, checks IP literals and DNS results against loopback, private, link-local, CGNAT, documentation, multicast, broadcast, unspecified, IPv6 ULA, IPv6 link-local, and IPv4-mapped ranges before connecting.
- **Filesystem confinement.** `confine_workspace_path` canonicalizes root and target and rejects escapes. The AI file tools use a second guard: lexical checks plus parent and target canonicalization under the selected folder. Paths like `../`, `/etc/passwd`, `C:\Windows\win.ini`, and symlink targets outside the root are rejected.
- **Prompt-injection handling.** External text is stripped of control characters, scanned for override markers such as `ignore previous instructions`, `disregard all prior instructions`, `system prompt:`, `<|im_start|>`, `<|system|>`, `reveal your api key`, and `execute shell command`, then wrapped in explicit `UNTRUSTED_EVIDENCE` delimiters with source ID and SHA-256.
- **Extension sandboxing.** Manifests must use `solexa-ext-v1`, must have a non-empty entrypoint with no `&&`, `;`, or `|`, and must declare enabled dependencies. The child process runs with `env_clear()`, only `SOLEXA_EXT_ID` and `SOLEXA_WORKSPACE_ROOT` are added, the working directory is the workspace root, stdout is parsed as JSON with a raw fallback, and a timeout between 500 ms and 60 seconds kills the process.
- **Secrets.** No raw secret values should be written to SQLite or sync bundles. Secret references use `env:VAR_NAME`, validated to alphanumeric and underscore characters. Provider API keys entered in settings are stored locally and sent only to that provider endpoint. On desktop, AI search config is stored in `localStorage`, which is the same store the UI uses for provider settings. This is plain local storage, not a keychain. Users who share a machine profile should treat saved keys as readable by that profile.
- **Tamper-evident audit log.** An append-only SHA-256 chain records actions and supports verification that reports the first broken entry.
- **Transport.** Desktop and web make direct HTTPS requests from the host to the endpoints the user configures. The Gemini key is sent as a query parameter, which matches the Gemini API design; avoid proxy logs that record URLs if that matters.

---

## Offline / Privacy

- **Fully offline core.** Investigations, policy rules, ingestion of local files, deterministic analysis, contradiction detection, proof bundles, themes, the 3D globe, and audit verification all work with no network.
- **Optional AI.** Local Ollama or an OpenAI-compatible server on the LAN keeps AI calls on the machine or network. Hosted providers send prompts and tool results only when the user runs chat or the agent.
- **Search sends queries.** `web_search` sends the query text to the selected provider, or to the configured SearXNG URL. No query is sent if no provider is configured. No telemetry is collected by SOLEXA.
- **Data location.** Desktop data is in the app data folder (`solexa-store.json` path passed to the engine). Web data is in browser `localStorage`. Mobile data is in the app's sqflite database and `SharedPreferences`. Users move data with JSON export and sync bundles.
- **Browser tool writes.** The browser agent can write only under the directory handle returned by the picker. It holds no access to other folders.

---

## Build / Deployment

### Web app (`Solexa 2026 dec 29`)

```bash
bun install
bun test src/lib/solexaEngine.test.ts src/lib/solexaPowerFeatures.test.ts tests/solexa_contracts.test.ts src/lib/newFeatures.test.ts src/lib/aiAgent.test.ts
bun test src/lib/theme.test.ts
bun run lint
bun run build            # static output in dist/
```

### Desktop (`Solexa2026dec17 v2`)

```bash
# frontend dist is copied to ../dist before bundling
cargo test -p solexa-core
cargo tauri build --bundles msi,nsis
```

Outputs on Windows:

- `target/release/bundle/msi/SOLEXA_0.1.0_x64_en-US.msi` (5.82 MiB)
- `target/release/bundle/nsis/SOLEXA_0.1.0_x64-setup.exe` (4.29 MiB)

The Tauri config bundles icons for 32x32, 128x128, 128x128@2x, and ICO, with `productName` SOLEXA, identifier `ai.solexa.desktop`, and version 0.1.0.

### Mobile (`Mobile/Solexa/flutter`)

```bash
flutter pub get
flutter analyze
flutter test
flutter build apk --release
```

Output: `build/app/outputs/flutter-apk/app-release.apk` (52.9 MB), application ID `ai.solexa.solexa_mobile`, version 0.1.0+1.

### Release flow

1. Run web tests, type check, and production build.
2. Copy the web `dist/` into the desktop project.
3. Run Rust core tests.
4. Build MSI and NSIS bundles.
5. Run Flutter analyze and tests.
6. Build the release APK.

---

## Final Product

```text
[IMAGE: Desktop workspace in SOLEXA Graphite with 3D Earth and investigation panel]
[IMAGE: Settings AI tools card with folder picker and search provider select]
[IMAGE: Proof Vault showing a verified bundle and a tamper failure]
[IMAGE: Mobile overview and investigation workspace]
[VIDEO: Create investigation, ingest a document and a URL, run deterministic analysis, inspect a contradiction, verify a proof bundle, run AI search and save a note]
```

Desktop installers (MSI 5.82 MiB, NSIS 4.29 MiB) and the Android APK (52.9 MB) are built from the current source. The web build is deployed from `dist/`.

---

## Repository

- **Desktop and Rust core:** local project `Solexa2026aug28/Solexa2026dec17 v2` (`crates/solexa-core/`, `src-tauri/`, `frontend/tauriBridge.ts`) `[REPOSITORY URL]`
- **Web app and shared frontend:** local project `Solexa 2026 dec 29` (`src/`, `tests/`, `contracts/`, `docs/`) `[REPOSITORY URL]`
- **Mobile:** local project `Mobile/Solexa/flutter` (`lib/`, `test/`, `android/`) `[REPOSITORY URL]`
- **Author:** Mohsen Jafari, [mh3n.com](https://mh3n.com)
- **Studio:** Dahgan, [dahgan.com](https://dahgan.com)
