import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { AiProviderConfig } from "./aiProviders";
import {
  executeToolCall,
  runWebSearch,
  sanitizeRelativePath,
  type AgentToolHost,
  type AiSearchConfig,
} from "./aiTools";
import { runAgent } from "./aiAgent";

declare const Bun: {
  serve(options: {
    port: number;
    hostname?: string;
    fetch: (req: Request) => Promise<Response> | Response;
  }): { port: number; stop(force?: boolean): void };
};

test("path guard rejects escapes and absolute paths", () => {
  assert.equal(sanitizeRelativePath("notes/report.md"), "notes/report.md");
  assert.throws(() => sanitizeRelativePath("../outside.txt"));
  assert.throws(() => sanitizeRelativePath("notes/../../outside.txt"));
  assert.throws(() => sanitizeRelativePath("/etc/passwd"));
  assert.throws(() => sanitizeRelativePath("C:\\Windows\\win.ini"));
  assert.throws(() => sanitizeRelativePath("   "));
});

test("web search requires a configured provider or key", async () => {
  const none: AiSearchConfig = { provider: "none", apiKey: "", localUrl: "http://127.0.0.1:8080" };
  await assert.rejects(() => runWebSearch(none, "battery"));
  const tavily: AiSearchConfig = {
    provider: "tavily",
    apiKey: "",
    localUrl: "http://127.0.0.1:8080",
  };
  await assert.rejects(() => runWebSearch(tavily, "battery"), /API key/);
});

test("file tools fail cleanly without a selected folder or on escape attempts", async () => {
  const noFolder = await executeToolCall(
    "write_file",
    { path: "notes/a.txt", content: "x" },
    { search: { provider: "none", apiKey: "", localUrl: "" } }
  );
  assert.equal(noFolder.ok, false);
  assert.match(noFolder.content, /No workspace folder/);

  let touched = false;
  const host: AgentToolHost = {
    async writeFile() {
      touched = true;
    },
    async editFile() {
      touched = true;
    },
  };
  const escape = await executeToolCall(
    "write_file",
    { path: "../escape.txt", content: "bad" },
    { search: { provider: "none", apiKey: "", localUrl: "" }, host }
  );
  assert.equal(escape.ok, false);
  assert.equal(touched, false);
});

test("actual agent run: mock model calls web_search, write_file and edit_file", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "solexa-web-agent-"));
  const host: AgentToolHost = {
    async writeFile(rel, content) {
      const target = path.join(root, sanitizeRelativePath(rel));
      const { mkdir, writeFile } = await import("node:fs/promises");
      await mkdir(path.dirname(target), { recursive: true });
      await writeFile(target, content, "utf8");
    },
    async editFile(rel, oldText, newText) {
      const target = path.join(root, sanitizeRelativePath(rel));
      const current = await readFile(target, "utf8");
      if (!current.includes(oldText)) throw new Error("old_text was not found in the file.");
      const { writeFile } = await import("node:fs/promises");
      await writeFile(target, current.split(oldText).join(newText), "utf8");
    },
  };

  let chatRound = 0;
  let sawSearchResultInSecondRound = false;
  let sawWriteResultInSecondRound = false;
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(req: Request) {
      const url = new URL(req.url);
      if (url.pathname === "/search") {
        assert.equal(url.searchParams.get("format"), "json");
        return Response.json({
          results: [
            {
              title: "NIST battery note",
              url: "https://nist.gov/a",
              content: "Runtime is 18 hours",
            },
          ],
        });
      }
      if (url.pathname === "/v1/chat/completions") {
        const body = (await req.json()) as { messages?: Array<{ role?: string; content?: string }> };
        chatRound += 1;
        if (chatRound === 1) {
          assert.ok(JSON.stringify(body).includes("web_search"));
          assert.ok(JSON.stringify(body).includes("write_file"));
          assert.ok(JSON.stringify(body).includes("edit_file"));
          return Response.json({
            choices: [
              {
                message: {
                  role: "assistant",
                  content: null,
                  tool_calls: [
                    {
                      id: "call_1",
                      type: "function",
                      function: {
                        name: "write_file",
                        arguments: JSON.stringify({
                          path: "notes/report.md",
                          content: "Runtime is 18 hours",
                        }),
                      },
                    },
                    {
                      id: "call_2",
                      type: "function",
                      function: {
                        name: "web_search",
                        arguments: JSON.stringify({ query: "battery runtime" }),
                      },
                    },
                  ],
                },
              },
            ],
          });
        }
        if (chatRound === 2) {
          const all = JSON.stringify(body.messages ?? []);
          sawSearchResultInSecondRound = all.includes("NIST battery note");
          sawWriteResultInSecondRound = all.includes("Wrote notes/report.md");
          return Response.json({
            choices: [
              {
                message: {
                  role: "assistant",
                  content: "",
                  tool_calls: [
                    {
                      id: "call_3",
                      type: "function",
                      function: {
                        name: "edit_file",
                        arguments: JSON.stringify({
                          path: "notes/report.md",
                          old_text: "18 hours",
                          new_text: "19 hours",
                        }),
                      },
                    },
                  ],
                },
              },
            ],
          });
        }
        const all = JSON.stringify(body.messages ?? []);
        assert.ok(all.includes("Edited notes/report.md"));
        return Response.json({
          choices: [
            {
              message: {
                role: "assistant",
                content: "Saved and verified with the NIST source.",
              },
            },
          ],
        });
      }
      return new Response("not found", { status: 404 });
    },
  });

  try {
    const base = `http://127.0.0.1:${server.port}`;
    const config: AiProviderConfig = {
      presetId: "custom-local",
      name: "Mock local server",
      group: "local",
      format: "openai",
      endpoint: `${base}/v1`,
      apiKey: "",
      model: "mock-model",
      enabled: true,
    };
    const search: AiSearchConfig = {
      provider: "searxng",
      apiKey: "",
      localUrl: base,
    };
    const result = await runAgent({
      config,
      prompt: "Check battery runtime and save a note.",
      search,
      host,
    });
    assert.equal(result.ok, true, result.error);
    assert.equal(result.text, "Saved and verified with the NIST source.");
    assert.deepEqual(
      result.events.map((e) => e.name),
      ["write_file", "web_search", "edit_file"]
    );
    assert.ok(result.events.every((e) => e.ok));
    assert.equal(sawSearchResultInSecondRound, true);
    assert.equal(sawWriteResultInSecondRound, true);
    const saved = await readFile(path.join(root, "notes/report.md"), "utf8");
    assert.equal(saved, "Runtime is 19 hours");
  } finally {
    server.stop(true);
    await rm(root, { recursive: true, force: true });
  }
});
