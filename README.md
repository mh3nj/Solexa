# SOLEXA Web App

[![License: PolyForm Noncommercial 1.0.0](https://img.shields.io/badge/License-PolyForm%20Noncommercial%201.0.0-blue.svg)](LICENSE)

SOLEXA is a local-first investigation tool. It starts empty. Nothing is shown until you create an investigation and add your own evidence sources.

The same React UI runs in two places:

- **Browser web app**: create investigations, ingest local text or uploaded text files, run deterministic analysis and store data in browser local storage. No account and no AI model are needed.
- **Desktop app (Tauri + Rust core)**: adds local file paths, SSRF-guarded URL retrieval, SQLite storage, audit chain, themes and settings.

## Run locally

```bash
bun install
bun run dev
```

Open http://localhost:3000.

Other commands:

```bash
bun run lint    # TypeScript check
bun run test    # Unit and contract tests
bun run build   # Production build into dist/
```

## How it works without AI

Analysis is deterministic:

1. A source is hashed with SHA-256 and checked against your source policy rules.
2. The first claim sentence is extracted from the text.
3. Findings are scored by policy status, trust score and shared keywords across domains.
4. Contradictions are flagged when two sources report different numbers or opposite polarity.

No LLM is called. Optional local models (for example Ollama) can be added later for extra review, but they are not required.

## License

Licensed under the PolyForm Noncommercial License 1.0.0. See [LICENSE](LICENSE).
