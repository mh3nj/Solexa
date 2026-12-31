import type { AiProviderConfig } from "./aiProviders";
import {
  TOOL_SPECS,
  executeToolCall,
  type AgentResult,
  type AgentToolEvent,
  type AgentToolHost,
  type AiSearchConfig,
} from "./aiTools";

export interface ToolCall {
  id: string;
  name: string;
  args: Record<string, unknown>;
}

type Turn =
  | { role: "user"; text: string }
  | { role: "assistant"; text: string; calls: ToolCall[] }
  | { role: "tool"; id: string; name: string; content: string };

interface ModelReply {
  text: string;
  calls: ToolCall[];
}

export const AGENT_SYSTEM_PROMPT =
  "You are a careful research assistant. You can call tools when useful: web_search to verify facts and find sources, write_file and edit_file to save or change notes in the workspace folder the user picked. File paths must be relative to that folder. Never invent facts or URLs. Be concise and answer in the user's language.";

function trimSlash(url: string): string {
  return url.trim().replace(/\/+$/, "");
}

function isAzureEndpoint(endpoint: string): boolean {
  return /\.openai\.azure\.com/i.test(endpoint);
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function parseArgs(raw: unknown): Record<string, unknown> {
  if (raw && typeof raw === "object") return raw as Record<string, unknown>;
  if (typeof raw === "string") {
    try {
      return asRecord(JSON.parse(raw));
    } catch {
      return {};
    }
  }
  return {};
}

function authHeaders(config: AiProviderConfig, jsonBody: boolean): Record<string, string> {
  const headers: Record<string, string> = {};
  if (jsonBody) headers["Content-Type"] = "application/json";
  const key = config.apiKey.trim();
  if (config.format === "anthropic") {
    if (key) headers["x-api-key"] = key;
    headers["anthropic-version"] = "2023-06-01";
    headers["anthropic-dangerous-direct-browser-access"] = "true";
  } else if (config.format === "openai" && isAzureEndpoint(config.endpoint)) {
    if (key) headers["api-key"] = key;
  } else if (config.format !== "gemini" && key) {
    headers["Authorization"] = `Bearer ${key}`;
  }
  return headers;
}

async function readError(res: Response): Promise<string> {
  try {
    const text = await res.text();
    if (!text) return `HTTP ${res.status}`;
    try {
      const parsed = asRecord(JSON.parse(text));
      const err = parsed.error;
      const msg =
        typeof err === "string"
          ? err
          : typeof asRecord(err).message === "string"
            ? (asRecord(err).message as string)
            : typeof parsed.message === "string"
              ? (parsed.message as string)
              : "";
      if (msg) return `HTTP ${res.status}: ${msg}`;
    } catch {
      // Use raw text below.
    }
    return `HTTP ${res.status}: ${text.slice(0, 200)}`;
  } catch {
    return `HTTP ${res.status}`;
  }
}

async function fetchJson(
  url: string,
  init: RequestInit,
  timeoutMs = 120000
): Promise<Record<string, unknown>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    if (!res.ok) throw new Error(await readError(res));
    return asRecord(await res.json());
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error("Request timed out.");
    }
    throw err instanceof Error ? err : new Error(String(err));
  } finally {
    clearTimeout(timer);
  }
}

function activeTools(options: { search: AiSearchConfig; host?: AgentToolHost }) {
  const tools: Array<{ name: string; description: string; parameters: unknown }> = [];
  if (options.search.provider !== "none") tools.push(TOOL_SPECS[0]);
  if (options.host) {
    tools.push(TOOL_SPECS[1], TOOL_SPECS[2]);
  }
  return tools;
}

function openAiMessages(system: string, turns: Turn[]): unknown[] {
  const messages: unknown[] = [{ role: "system", content: system }];
  for (const turn of turns) {
    if (turn.role === "user") {
      messages.push({ role: "user", content: turn.text });
    } else if (turn.role === "assistant") {
      messages.push({
        role: "assistant",
        content: turn.text || null,
        tool_calls: turn.calls.map((call) => ({
          id: call.id,
          type: "function",
          function: { name: call.name, arguments: JSON.stringify(call.args) },
        })),
      });
    } else {
      messages.push({ role: "tool", tool_call_id: turn.id, content: turn.content });
    }
  }
  return messages;
}

function ollamaMessages(system: string, turns: Turn[]): unknown[] {
  const messages: unknown[] = [{ role: "system", content: system }];
  for (const turn of turns) {
    if (turn.role === "user") {
      messages.push({ role: "user", content: turn.text });
    } else if (turn.role === "assistant") {
      messages.push({
        role: "assistant",
        content: turn.text,
        tool_calls: turn.calls.map((call) => ({
          function: { name: call.name, arguments: call.args },
        })),
      });
    } else {
      messages.push({ role: "tool", content: turn.content, tool_name: turn.name });
    }
  }
  return messages;
}

function anthropicMessages(turns: Turn[]): unknown[] {
  const messages: Array<{ role: "user" | "assistant"; content: unknown[] }> = [];
  for (const turn of turns) {
    if (turn.role === "user") {
      messages.push({ role: "user", content: [{ type: "text", text: turn.text }] });
    } else if (turn.role === "assistant") {
      const blocks: unknown[] = [];
      if (turn.text) blocks.push({ type: "text", text: turn.text });
      for (const call of turn.calls) {
        blocks.push({ type: "tool_use", id: call.id, name: call.name, input: call.args });
      }
      messages.push({ role: "assistant", content: blocks });
    } else {
      const block = { type: "tool_result", tool_use_id: turn.id, content: turn.content };
      const last = messages[messages.length - 1];
      if (last && last.role === "user") {
        last.content.push(block);
      } else {
        messages.push({ role: "user", content: [block] });
      }
    }
  }
  return messages;
}

function geminiContents(turns: Turn[]): unknown[] {
  const contents: Array<{ role: "user" | "model"; parts: unknown[] }> = [];
  for (const turn of turns) {
    if (turn.role === "user") {
      contents.push({ role: "user", parts: [{ text: turn.text }] });
    } else if (turn.role === "assistant") {
      const parts: unknown[] = [];
      if (turn.text) parts.push({ text: turn.text });
      for (const call of turn.calls) {
        parts.push({ functionCall: { name: call.name, args: call.args } });
      }
      contents.push({ role: "model", parts });
    } else {
      const part = { functionResponse: { name: turn.name, response: { result: turn.content } } };
      const last = contents[contents.length - 1];
      if (last && last.role === "user") {
        last.parts.push(part);
      } else {
        contents.push({ role: "user", parts: [part] });
      }
    }
  }
  return contents;
}

function parseOpenAiReply(data: Record<string, unknown>, round: number): ModelReply {
  const choices = Array.isArray(data.choices) ? data.choices : [];
  const message = asRecord(asRecord(choices[0]).message);
  const rawContent = message.content;
  const text =
    typeof rawContent === "string"
      ? rawContent
      : Array.isArray(rawContent)
        ? rawContent.map((p) => (typeof asRecord(p).text === "string" ? String(asRecord(p).text) : "")).join("")
        : "";
  const rawCalls = Array.isArray(message.tool_calls) ? message.tool_calls : [];
  const calls: ToolCall[] = rawCalls.map((item, index) => {
    const call = asRecord(item);
    const fn = asRecord(call.function);
    return {
      id: typeof call.id === "string" && call.id ? call.id : `call_${round}_${index}`,
      name: typeof fn.name === "string" ? fn.name : "",
      args: parseArgs(fn.arguments),
    };
  }).filter((c) => c.name);
  return { text, calls };
}

function parseOllamaReply(data: Record<string, unknown>, round: number): ModelReply {
  const message = asRecord(data.message);
  const text = typeof message.content === "string" ? message.content : "";
  const rawCalls = Array.isArray(message.tool_calls) ? message.tool_calls : [];
  const calls: ToolCall[] = rawCalls.map((item, index) => {
    const call = asRecord(item);
    const fn = asRecord(call.function);
    return {
      id: typeof call.id === "string" && call.id ? call.id : `call_${round}_${index}`,
      name: typeof fn.name === "string" ? fn.name : "",
      args: parseArgs(fn.arguments),
    };
  }).filter((c) => c.name);
  return { text, calls };
}

function parseAnthropicReply(data: Record<string, unknown>): ModelReply {
  const blocks = Array.isArray(data.content) ? data.content : [];
  const textParts: string[] = [];
  const calls: ToolCall[] = [];
  for (const item of blocks) {
    const block = asRecord(item);
    if (block.type === "text" && typeof block.text === "string") textParts.push(block.text);
    if (block.type === "tool_use" && typeof block.name === "string") {
      calls.push({
        id: typeof block.id === "string" && block.id ? block.id : "call",
        name: block.name,
        args: parseArgs(block.input),
      });
    }
  }
  return { text: textParts.join("\n"), calls };
}

function parseGeminiReply(data: Record<string, unknown>, round: number): ModelReply {
  const candidates = Array.isArray(data.candidates) ? data.candidates : [];
  const parts = asRecord(asRecord(candidates[0]).content).parts;
  const list = Array.isArray(parts) ? parts : [];
  const textParts: string[] = [];
  const calls: ToolCall[] = [];
  list.forEach((item, index) => {
    const part = asRecord(item);
    if (typeof part.text === "string") textParts.push(part.text);
    const fn = asRecord(part.functionCall);
    if (typeof fn.name === "string" && fn.name) {
      calls.push({
        id: `call_${round}_${index}`,
        name: fn.name,
        args: parseArgs(fn.args),
      });
    }
  });
  return { text: textParts.join(""), calls };
}

async function requestModelTurn(
  config: AiProviderConfig,
  system: string,
  turns: Turn[],
  tools: ReturnType<typeof activeTools>,
  round: number
): Promise<ModelReply> {
  const base = trimSlash(config.endpoint);
  const model = config.model.trim();
  if (!base) throw new Error("Endpoint is empty.");
  if (!model) throw new Error("Model is empty.");
  const toolList = tools.map((tool) => ({
    type: "function",
    function: { name: tool.name, description: tool.description, parameters: tool.parameters },
  }));

  if (config.format === "ollama") {
    const body: Record<string, unknown> = {
      model,
      stream: false,
      messages: ollamaMessages(system, turns),
    };
    if (toolList.length > 0) body.tools = toolList;
    const data = await fetchJson(`${base}/api/chat`, {
      method: "POST",
      headers: authHeaders(config, true),
      body: JSON.stringify(body),
    });
    return parseOllamaReply(data, round);
  }

  if (config.format === "anthropic") {
    const body: Record<string, unknown> = {
      model,
      max_tokens: 2048,
      system,
      messages: anthropicMessages(turns),
    };
    if (tools.length > 0) {
      body.tools = tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        input_schema: tool.parameters,
      }));
    }
    const data = await fetchJson(`${base}/messages`, {
      method: "POST",
      headers: authHeaders(config, true),
      body: JSON.stringify(body),
    });
    return parseAnthropicReply(data);
  }

  if (config.format === "gemini") {
    const key = encodeURIComponent(config.apiKey.trim());
    const body: Record<string, unknown> = {
      systemInstruction: { parts: [{ text: system }] },
      contents: geminiContents(turns),
    };
    if (tools.length > 0) {
      body.tools = [{ functionDeclarations: tools }];
    }
    const data = await fetchJson(
      `${base}/models/${encodeURIComponent(model)}:generateContent?key=${key}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }
    );
    return parseGeminiReply(data, round);
  }

  const azure = isAzureEndpoint(base);
  const url = azure
    ? base.includes("api-version=")
      ? `${base}/chat/completions`
      : `${base}/chat/completions?api-version=2024-06-01`
    : `${base}/chat/completions`;
  const body: Record<string, unknown> = {
    model,
    temperature: 0.2,
    stream: false,
    messages: openAiMessages(system, turns),
  };
  if (toolList.length > 0) body.tools = toolList;
  const data = await fetchJson(url, {
    method: "POST",
    headers: authHeaders(config, true),
    body: JSON.stringify(body),
  });
  return parseOpenAiReply(data, round);
}

async function requestCoherePlain(
  config: AiProviderConfig,
  system: string,
  prompt: string
): Promise<string> {
  const base = trimSlash(config.endpoint);
  const model = config.model.trim();
  if (!base) throw new Error("Endpoint is empty.");
  if (!model) throw new Error("Model is empty.");
  const data = await fetchJson(`${base}/chat`, {
    method: "POST",
    headers: authHeaders(config, true),
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: system },
        { role: "user", content: prompt },
      ],
    }),
  });
  const message = asRecord(data.message);
  const blocks = Array.isArray(message.content) ? message.content : [];
  const joined = blocks
    .map((b) => (typeof asRecord(b).text === "string" ? String(asRecord(b).text) : ""))
    .join("");
  return joined || (typeof data.text === "string" ? data.text : "");
}

export async function runAgent(options: {
  config: AiProviderConfig;
  prompt: string;
  search: AiSearchConfig;
  host?: AgentToolHost;
  maxRounds?: number;
  fetchImpl?: typeof fetch;
}): Promise<AgentResult> {
  const { config, search, host } = options;
  const prompt = (options.prompt ?? "").trim();
  const events: AgentToolEvent[] = [];
  if (!prompt) return { ok: false, text: "", events, error: "Prompt is empty." };

  if (config.format === "cohere") {
    try {
      const text = await requestCoherePlain(config, AGENT_SYSTEM_PROMPT, prompt);
      return { ok: true, text, events };
    } catch (err) {
      return {
        ok: false,
        text: "",
        events,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  const tools = activeTools({ search, host });
  const maxRounds = options.maxRounds ?? 6;
  const turns: Turn[] = [{ role: "user", text: prompt }];
  try {
    for (let round = 1; round <= maxRounds; round += 1) {
      const reply = await requestModelTurn(config, AGENT_SYSTEM_PROMPT, turns, tools, round);
      if (reply.calls.length === 0) {
        return { ok: true, text: reply.text, events };
      }
      turns.push({ role: "assistant", text: reply.text, calls: reply.calls });
      for (const call of reply.calls) {
        const result = await executeToolCall(call.name, call.args, {
          search,
          host,
          fetchImpl: options.fetchImpl,
        });
        events.push({
          round,
          name: call.name,
          ok: result.ok,
          summary: result.summary,
        });
        turns.push({ role: "tool", id: call.id, name: call.name, content: result.content });
      }
    }
    return {
      ok: false,
      text: "",
      events,
      error: `The model asked for more tools than the ${maxRounds} round limit.`,
    };
  } catch (err) {
    return {
      ok: false,
      text: "",
      events,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
