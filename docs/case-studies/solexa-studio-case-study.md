# SOLEXA: Local-First Investigation Platform

**Studio:** [Dahgan](https://dahgan.com)
**Lead Engineer:** Mohsen Jafari ([mh3n.com](https://mh3n.com))
**Repository:** [github.com/mh3nj/solexa](https://github.com/mh3nj/solexa)

---

## Architecture

SOLEXA is a local-first investigation tool that ships as a desktop app (Rust core with a Tauri v2 shell and React UI), a browser web app, and a Flutter Android client. The Rust core owns lifecycle state, SQLite storage, security gates, research ingestion, deterministic analysis, the AI provider and tool layer, job scheduling, and evaluation. The web app mirrors the same rules in TypeScript for browser use. The mobile client keeps its own SQLite store and checks the same proof format. No backend of ours sits between the user and the data.

---

## Stack

- **Languages:** Rust, TypeScript, Dart, SQL, GLSL
- **Frameworks:** Tauri v2, React 19, Vite 8, Tailwind CSS 4, Flutter (Material 3)
- **Libraries:** `rusqlite`, `sha2`, `ureq`, `sysinfo`, `rfd`, `three`, `topojson-client`, `world-atlas`, `sqflite`, `crypto`, `shared_preferences`
- **Database:** SQLite in WAL mode on desktop (8 tables with migrations and a hash-chained audit log), `sqflite` on mobile (4 tables), `localStorage` on web
- **Infrastructure:** No backend. 48 typed Tauri commands, static Vite bundle, and optional user-configured AI and search endpoints (Ollama, OpenAI-compatible, Anthropic, Gemini, Tavily, Brave, Serper, SearXNG)

---

## Core Features

- **Investigation lifecycle:** 10-stage state machine with validation and explicit pause, human review, cancel, fail, and archive states. New investigations start empty.
- **Evidence and policy:** Local file, DOCX, PDF, CSV, HTML, URL, and pasted text ingestion with SHA-256 provenance, priority policy rules (`allow`, `flag`, `block`), and a dry-run simulator.
- **Deterministic analysis:** Finding confidence from trust and cross-domain overlap, quantity and date extraction, contradiction detection, and traceable reasoning records in 7 epistemic categories.
- **AI agents with tools:** Chat across 20 provider presets, plus a bounded agent loop with `web_search`, `write_file`, and `edit_file`. File tools work only inside a folder the user picks and reject path escapes.
- **Proof bundles:** Cross-platform SHA-256 `SOLEXA-PROOF-V1` sealing and verification across Rust, TypeScript, and Dart.
- **Visualization and customization:** 241-country 3D Earth, divergence lattice, counterfactual quarantine, 35 built-in themes plus custom themes and VS Code JSON import, 8 languages with RTL.
- **MLOps and runtime:** Priority job queue with cancel and retries, live system telemetry, sandboxed extension runner, and a 5-case evaluation suite with precision, recall, and regression detection.
- **Desktop integration:** Theme-tinted tray icon, mutually exclusive startup modes, close to tray, backup export and import, and desktop-to-mobile sync bundles.

---

## UI / UX

![SOLEXA desktop workspace](screenshots/desktop-workspace.png)

The interface is a workspace, not a chat window: an investigations rail on the left, the active investigation in the center, and runtime activity on the right. Themes apply through 8 color tokens that reach the DOM, canvas, SVG logos, Flutter widgets, and the tray icon. Empty investigations say they are unexecuted instead of showing sample results. Errors are short and actionable, such as "Path cannot leave the selected folder." Persian and Arabic mirror the layout, and paths and hashes stay left-to-right.

---

## Components

![SOLEXA components](screenshots/components.png)

- **Desktop and web:** `SolexaWorkspace`, `AiProvidersPanel`, `SettingsModal`, `ThemeStudio`, `EarthGraphCanvas`, `DivergenceReactor`, `PowerCommandTabs`, `RealityDiffPanel`, backed by `tauriBridge.ts`, `solexaEngine`, `solexaPowerFeatures`, `aiTools`, `aiAgent`, `aiProviders`, `documentReaders`, and `theme` modules.
- **Rust core:** `engine`, `providers`, `ai_tools`, `models`, `intelligence`, `power`, `research`, `storage`, `security`, `themes`, `eval`, `extensions`, `runtime`.
- **Mobile:** `shell_screen` plus 15 screen files, `EarthGraph3D`, `DivergenceReactorWidget`, `solexa_store`, `solexa_power`, `solexa_database`, and `ai_providers`.

---

## Data Flow

![SOLEXA data flow](screenshots/data-flow.png)

Sources enter through the policy gate, pass path confinement for local files or SSRF validation for URLs, get cleaned and SHA-256 hashed, then commit to SQLite with an audit log entry. Analysis scores admissible sources, raises contradictions, and the proof builder seals the result into a canonical SHA-256 bundle that verifies on any platform.

AI prompts take a separate path: the loop offers only configured tools, runs each tool call in order, records a tool event (round, name, success, summary), returns the result to the model, and stops at the final answer or after 6 rounds. `web_search` queries the selected provider and returns 5 results. `write_file` and `edit_file` resolve relative paths under the canonical chosen folder and reject `..`, absolute paths, drive paths, and symlink escapes.

---

## Algorithms

- **Canonical proof hashing:** Sorted node digests, consensus points, blind spots, and policy rules are written as fixed UTF-8 lines with an explicit header and hashed with SHA-256, so Rust, TypeScript, and Dart agree byte for byte.
- **Audit chain:** Each row hashes `seq`, timestamp, actor, action, target, payload digest, and previous hash, starting from 64 zeros. Verification reports the first broken entry.
- **Contradictions:** Shared significant terms plus differing normalized quantities, normalized dates, or negation polarity open a contradiction between two sources.
- **Divergence affinity:** Link score is `0.55 * sharedConsensus + 0.15 * sharedBlindSpots + 0.15 * sameSentiment + 0.15 * entityJaccard`, classified as `sync`, `drift`, or `split`.
- **Path and SSRF guards:** Lexical checks, then canonical path containment. URLs allow only HTTP and HTTPS and block loopback, private, link-local, metadata, CGNAT, and internal hostnames before and after DNS resolution.
- **Evaluation scoring:** 5 fixed cases report precision, recall, average latency, and a regression flag against a stored baseline.

---

## Performance

- Web test suite: 27 tests across 5 files in 124 ms, plus 5 theme tests in 68 ms. TypeScript and Vite builds clean.
- Rust core: 14 tests passing, covering a full 3-round agent loop against local mock HTTP servers and real file writes in a temporary folder.
- Flutter: `flutter analyze` clean, 18 tests passing.
- Release artifacts: MSI 5.82 MiB, NSIS installer 4.29 MiB, Android APK 52.9 MB.
- Code size: 8,009 lines of Rust, 13,426 lines of web source, 11,761 lines of Dart in `lib/`.

---

## Optimization

- Tool definitions are omitted when search or a folder is not configured, which saves tokens and removes unusable tools from the prompt.
- Server-side search responses are capped at 5 results, queries at 400 characters, and displayed query text at 60 characters.
- File tool errors fail on independent filesystem reads or symlinks before any write occurs, and normal writes stay inside one directory.
- Globe geometry packs into typed-array buffers for two draw calls, with math scratch objects allocated once outside the animation loop.
- Theme switching changes 8 CSS variables only, avoiding React re-renders, and the tray icon is rasterized in Rust instead of depending on an SVG runtime.
- The evaluation suite runs in memory with no network calls, so it is fast enough for every build.

---

## Problems

1. Proof hashing used a non-cryptographic FNV-1a hash with different canonical strings in Rust, TypeScript, and Dart.
2. New investigations displayed seeded findings, divergence scores, and jury verdicts before any evidence existed.
3. The React workspace was not wired to the Rust engine on desktop.
4. The AI file tools needed a path guard that also holds against symlinks and Windows drive paths, not just textual `..`.
5. Provider tool-call formats differ: OpenAI sends arguments as a JSON string, while Ollama, Anthropic, and Gemini send objects.
6. Cohere has no tool path in the shared loop.
7. Tool summaries read "1 results", and Persian, German, and Arabic search labels were literal translations.
8. Paid search APIs and installed release artifacts were not tested by hand; tests use mock servers and local temp folders.

---

## Debugging

The project audit matrix classified every module as implemented, partial, simulated, UI only, or missing, and set the fix order. Contract tests in each runtime share the same inputs. Web tests run the real agent loop against `Bun.serve` mock model and search servers. Rust tests run `TcpListener` mocks, check the request bodies, and verify the written and edited file in a temp folder. The path guard tests assert that `../escape.txt`, absolute paths, and drive paths fail and that no file appears outside the folder. Release builds and all automated checks were run on Windows.

---

## Solution

- Moved all three runtimes to the `SOLEXA-PROOF-V1` SHA-256 format and added tamper tests.
- Made empty investigations start in `CREATED` with zero findings and explicit unexecuted labels.
- Connected the UI to the 48 Tauri commands through `tauriBridge.ts`.
- Added the TS and Rust path guards, per-provider request builders and reply parsers, an explicit Cohere fallback, clear tool errors, corrected pluralization, and native translations.
- Added native folder picking with `rfd` for desktop and the File System Access API for Chromium browsers.

---

## Compatibility

- **Operating systems:** Windows 10 and 11 (MSI and NSIS built), macOS and Linux via Tauri v2, Android via Flutter. iOS is configured in Flutter but was not built here.
- **Browsers:** Chromium and Edge for WebView2 and browser folder picking; Firefox and Safari for the web app without folder picking.
- **Hardware:** x64 desktop with WebGL2 support; software rendering is detected and scaled down. Telemetry covers CPU, RAM, and disk.
- **Versions:** Tauri v2, React 19.0.1, TypeScript 7.0.2, Vite 8.3.0, Three.js 0.187.0, Rust 2021, Dart SDK 3.4 to below 4.0, contract v1.

---

## Security

- Outbound URL validation blocks loopback, private, link-local, cloud metadata, CGNAT, internal hostnames, and IPv4-mapped IPv6 aliases before and after DNS resolution.
- Workspace and AI tool paths are canonicalized and confined to the chosen root; `..`, absolute paths, drive paths, NUL bytes, and symlink escapes are rejected.
- Untrusted text is stripped of control characters, scanned for instruction-override markers, and wrapped in provenance delimiters before reaching a model.
- Extensions run as subprocesses with a cleared environment and a hard timeout.
- The audit log is a SHA-256 hash chain on desktop and mobile.
- Provider keys and the search key are stored locally in the app's settings storage (`localStorage` on web and desktop frontend), not in a hardware keychain, and are sent only to the configured endpoints.
- Gemini API keys travel as a query parameter per that API's design.

---

## Offline / Privacy

Investigations, local ingestion, deterministic analysis, proof verification, themes, the 3D globe, and the audit log work fully offline. No telemetry is collected. Network calls happen only when the user configures and runs a search, a model call, or a URL ingestion. AI can stay local with Ollama or a LAN OpenAI-compatible server. Data stays in the local app data folder, browser storage, or the mobile app database, and moves between devices through user-exported JSON or sync bundles.

---

## Build / Deployment

**Web**
```bash
bun test src/lib/solexaEngine.test.ts src/lib/solexaPowerFeatures.test.ts tests/solexa_contracts.test.ts src/lib/newFeatures.test.ts src/lib/aiAgent.test.ts
bun run lint
bun run build
```

**Desktop**
```bash
cargo test -p solexa-core
cargo tauri build --bundles msi,nsis
```

Produces `SOLEXA_0.1.0_x64_en-US.msi` (5.82 MiB) and `SOLEXA_0.1.0_x64-setup.exe` (4.29 MiB).

**Android**
```bash
flutter analyze
flutter test
flutter build apk --release
```

Produces `app-release.apk` (52.9 MB), package `ai.solexa.solexa_mobile`, version 0.1.0+1.

---

## Final Product

![SOLEXA desktop final](screenshots/desktop-final.png)

![SOLEXA mobile final](screenshots/mobile-final.png)

[VIDEO: create an investigation, ingest sources, run deterministic analysis, verify a proof bundle, and run an AI agent that searches and saves a note]

---

## Repository

[https://github.com/mh3nj/solexa](https://github.com/mh3nj/solexa)

Sources also live in the local workspace projects `Solexa2026aug28/Solexa2026dec17 v2` (desktop and Rust core), `Solexa 2026 dec 29` (web and shared frontend), and `Mobile/Solexa/flutter` (mobile).
