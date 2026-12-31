export type SearchProviderId = "none" | "tavily" | "brave" | "serper" | "searxng";

export interface AiSearchConfig {
  provider: SearchProviderId;
  apiKey: string;
  localUrl: string;
}

export interface SearchHit {
  title: string;
  url: string;
  snippet: string;
}

export interface AgentToolEvent {
  round: number;
  name: string;
  ok: boolean;
  summary: string;
}

export interface AgentToolHost {
  writeFile(path: string, content: string): Promise<void>;
  editFile(path: string, oldText: string, newText: string): Promise<void>;
}

export interface AgentResult {
  ok: boolean;
  text: string;
  events: AgentToolEvent[];
  error?: string;
}

export const DEFAULT_SEARCH_CONFIG: AiSearchConfig = {
  provider: "none",
  apiKey: "",
  localUrl: "http://127.0.0.1:8080",
};

const KEY_TOOL_SETTINGS = "solexa.aiTools.v1";
const KEY_WORKSPACE_ROOT = "solexa.aiTools.v1.workspaceRoot";

function normalizeSearchProvider(value: unknown): SearchProviderId {
  return value === "tavily" || value === "brave" || value === "serper" || value === "searxng"
    ? value
    : "none";
}

export function loadAiToolSettings(): AiSearchConfig {
  if (typeof window === "undefined") return { ...DEFAULT_SEARCH_CONFIG };
  try {
    const raw = window.localStorage.getItem(KEY_TOOL_SETTINGS);
    if (!raw) return { ...DEFAULT_SEARCH_CONFIG };
    const parsed = JSON.parse(raw) as Partial<AiSearchConfig>;
    return {
      provider: normalizeSearchProvider(parsed.provider),
      apiKey: typeof parsed.apiKey === "string" ? parsed.apiKey : "",
      localUrl:
        typeof parsed.localUrl === "string" && parsed.localUrl.trim()
          ? parsed.localUrl.trim()
          : DEFAULT_SEARCH_CONFIG.localUrl,
    };
  } catch {
    return { ...DEFAULT_SEARCH_CONFIG };
  }
}

export function saveAiToolSettings(config: AiSearchConfig): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY_TOOL_SETTINGS, JSON.stringify(config));
  } catch {
    // Ignore quota errors.
  }
}

export function loadDesktopWorkspaceRoot(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(KEY_WORKSPACE_ROOT) ?? "";
  } catch {
    return "";
  }
}

export function saveDesktopWorkspaceRoot(root: string): void {
  if (typeof window === "undefined") return;
  try {
    if (root) {
      window.localStorage.setItem(KEY_WORKSPACE_ROOT, root);
    } else {
      window.localStorage.removeItem(KEY_WORKSPACE_ROOT);
    }
  } catch {
    // Ignore quota errors.
  }
}

export function sanitizeRelativePath(input: string): string {
  const raw = (input ?? "").replace(/\\/g, "/").trim();
  if (!raw) throw new Error("Path is empty.");
  if (raw.startsWith("/") || /^[a-zA-Z]:/.test(raw)) {
    throw new Error("Path must be relative to the selected folder.");
  }
  if (raw.includes("\0") || raw.includes(":")) {
    throw new Error("Path contains a forbidden character.");
  }
  const parts: string[] = [];
  for (const part of raw.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") throw new Error("Path cannot leave the selected folder.");
    parts.push(part);
  }
  if (parts.length === 0) throw new Error("Path is empty.");
  return parts.join("/");
}

export function sanitizeQuery(input: string): string {
  const q = (input ?? "").trim();
  if (!q) throw new Error("Search query is empty.");
  if (q.length > 400) throw new Error("Search query is too long.");
  return q;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function firstString(record: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value;
  }
  return "";
}

export async function runWebSearch(
  config: AiSearchConfig,
  query: string,
  fetchImpl: typeof fetch = fetch
): Promise<SearchHit[]> {
  const q = sanitizeQuery(query);
  const provider = normalizeSearchProvider(config.provider);
  if (provider === "none") {
    throw new Error("Web search is not configured. Set a search provider in AI settings.");
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    if (provider === "searxng") {
      const base = (config.localUrl || DEFAULT_SEARCH_CONFIG.localUrl).trim().replace(/\/+$/, "");
      if (!/^https?:\/\//i.test(base)) throw new Error("Local search URL must start with http.");
      const res = await fetchImpl(`${base}/search?q=${encodeURIComponent(q)}&format=json`, {
        method: "GET",
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`Search failed with HTTP ${res.status}`);
      const data = asRecord(await res.json());
      const results = Array.isArray(data.results) ? data.results : [];
      return results.slice(0, 5).map((item) => {
        const r = asRecord(item);
        return {
          title: firstString(r, ["title", "name"]),
          url: firstString(r, ["url", "link"]),
          snippet: firstString(r, ["content", "snippet", "description"]),
        };
      });
    }
    if (provider === "tavily") {
      const key = config.apiKey.trim();
      if (!key) throw new Error("Search API key is missing.");
      const res = await fetchImpl("https://api.tavily.com/search", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${key}`,
        },
        body: JSON.stringify({ api_key: key, query: q, max_results: 5 }),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`Search failed with HTTP ${res.status}`);
      const data = asRecord(await res.json());
      const results = Array.isArray(data.results) ? data.results : [];
      return results.slice(0, 5).map((item) => {
        const r = asRecord(item);
        return {
          title: firstString(r, ["title"]),
          url: firstString(r, ["url"]),
          snippet: firstString(r, ["content", "snippet"]),
        };
      });
    }
    if (provider === "brave") {
      const key = config.apiKey.trim();
      if (!key) throw new Error("Search API key is missing.");
      const res = await fetchImpl(
        `https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(q)}&count=5`,
        {
          method: "GET",
          headers: { Accept: "application/json", "X-Subscription-Token": key },
          signal: controller.signal,
        }
      );
      if (!res.ok) throw new Error(`Search failed with HTTP ${res.status}`);
      const data = asRecord(await res.json());
      const web = asRecord(data.web);
      const results = Array.isArray(web.results) ? web.results : [];
      return results.slice(0, 5).map((item) => {
        const r = asRecord(item);
        return {
          title: firstString(r, ["title"]),
          url: firstString(r, ["url"]),
          snippet: firstString(r, ["description", "snippet"]),
        };
      });
    }
    // serper
    const key = config.apiKey.trim();
    if (!key) throw new Error("Search API key is missing.");
    const res = await fetchImpl("https://google.serper.dev/search", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-API-KEY": key },
      body: JSON.stringify({ q, num: 5 }),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`Search failed with HTTP ${res.status}`);
    const data = asRecord(await res.json());
    const results = Array.isArray(data.organic) ? data.organic : [];
    return results.slice(0, 5).map((item) => {
      const r = asRecord(item);
      return {
        title: firstString(r, ["title"]),
        url: firstString(r, ["link", "url"]),
        snippet: firstString(r, ["snippet", "description"]),
      };
    });
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error("Search request timed out.");
    }
    throw err instanceof Error ? err : new Error(String(err));
  } finally {
    clearTimeout(timer);
  }
}

export function formatSearchResults(results: SearchHit[]): string {
  if (results.length === 0) return "No search results found.";
  return results
    .map((hit, index) => `${index + 1}. ${hit.title || "(no title)"}\n${hit.url}\n${hit.snippet}`)
    .join("\n\n");
}

// Minimal File System Access API types so the code compiles without extra DOM libs.
export interface BrowserFileHandle {
  getFile(): Promise<{ text(): Promise<string> }>;
  createWritable(): Promise<{
    write(data: string): Promise<void>;
    close(): Promise<void>;
  }>;
}

export interface BrowserDirectoryHandle {
  name: string;
  getFileHandle(name: string, options?: { create?: boolean }): Promise<BrowserFileHandle>;
  getDirectoryHandle(name: string, options?: { create?: boolean }): Promise<BrowserDirectoryHandle>;
}

export async function pickBrowserFolder(): Promise<BrowserDirectoryHandle | null> {
  if (typeof window === "undefined") return null;
  const picker = (
    window as unknown as {
      showDirectoryPicker?: (options?: { mode?: "read" | "readwrite" }) => Promise<BrowserDirectoryHandle>;
    }
  ).showDirectoryPicker;
  if (typeof picker !== "function") {
    throw new Error("This browser cannot pick a folder. Use desktop SOLEXA or a Chromium browser.");
  }
  return picker({ mode: "readwrite" });
}

export function createBrowserHost(root: BrowserDirectoryHandle): AgentToolHost {
  async function resolveFile(relativePath: string, create: boolean): Promise<BrowserFileHandle> {
    const clean = sanitizeRelativePath(relativePath);
    const segments = clean.split("/");
    const fileName = segments.pop() as string;
    let dir = root;
    for (const segment of segments) {
      dir = await dir.getDirectoryHandle(segment, { create });
    }
    return dir.getFileHandle(fileName, { create });
  }
  return {
    async writeFile(path, content) {
      const handle = await resolveFile(path, true);
      const writable = await handle.createWritable();
      await writable.write(content);
      await writable.close();
    },
    async editFile(path, oldText, newText) {
      const handle = await resolveFile(path, false);
      const file = await handle.getFile();
      const current = await file.text();
      if (!current.includes(oldText)) {
        throw new Error("old_text was not found in the file.");
      }
      const next = current.split(oldText).join(newText);
      const writable = await handle.createWritable();
      await writable.write(next);
      await writable.close();
    },
  };
}

export interface ExecuteToolOptions {
  search: AiSearchConfig;
  host?: AgentToolHost;
  fetchImpl?: typeof fetch;
}

export interface ToolExecution {
  ok: boolean;
  content: string;
  summary: string;
}

export const TOOL_SPECS = [
  {
    name: "web_search",
    description:
      "Search the web and return the top results with titles, URLs and short snippets. Use this to verify facts or find current sources.",
    parameters: {
      type: "object",
      properties: {
        query: { type: "string", description: "Search query." },
      },
      required: ["query"],
    },
  },
  {
    name: "write_file",
    description:
      "Create or replace a text file inside the workspace folder the user selected. The path must be relative to that folder.",
    parameters: {
      type: "object",
      properties: {
        path: { type: "string", description: "Relative file path inside the workspace folder." },
        content: { type: "string", description: "Full text content of the file." },
      },
      required: ["path", "content"],
    },
  },
  {
    name: "edit_file",
    description:
      "Edit an existing text file inside the workspace folder the user selected by replacing old_text with new_text. The path must be relative to that folder.",
    parameters: {
      type: "object",
      properties: {
        path: { type: "string", description: "Relative file path inside the workspace folder." },
        old_text: { type: "string", description: "Exact text to replace." },
        new_text: { type: "string", description: "Replacement text." },
      },
      required: ["path", "old_text", "new_text"],
    },
  },
] as const;

export async function executeToolCall(
  name: string,
  args: Record<string, unknown>,
  options: ExecuteToolOptions
): Promise<ToolExecution> {
  try {
    if (name === "web_search") {
      const query = typeof args.query === "string" ? args.query : "";
      const results = await runWebSearch(options.search, query, options.fetchImpl);
      return {
        ok: true,
        content: formatSearchResults(results),
        summary: `${results.length} ${results.length === 1 ? "result" : "results"} for "${query.trim().slice(0, 60)}"`,
      };
    }
    if (name === "write_file") {
      if (!options.host) {
        return {
          ok: false,
          content: "Error: No workspace folder is selected. Ask the user to pick a folder.",
          summary: "No workspace folder selected",
        };
      }
      const path = sanitizeRelativePath(typeof args.path === "string" ? args.path : "");
      if (typeof args.content !== "string") {
        return { ok: false, content: "Error: content must be a string.", summary: "Invalid content" };
      }
      await options.host.writeFile(path, args.content);
      return {
        ok: true,
        content: `Wrote ${path} (${args.content.length} characters).`,
        summary: `Wrote ${path}`,
      };
    }
    if (name === "edit_file") {
      if (!options.host) {
        return {
          ok: false,
          content: "Error: No workspace folder is selected. Ask the user to pick a folder.",
          summary: "No workspace folder selected",
        };
      }
      const path = sanitizeRelativePath(typeof args.path === "string" ? args.path : "");
      const oldText = typeof args.old_text === "string" ? args.old_text : "";
      const newText = typeof args.new_text === "string" ? args.new_text : "";
      if (!oldText) {
        return { ok: false, content: "Error: old_text is empty.", summary: "Invalid edit" };
      }
      await options.host.editFile(path, oldText, newText);
      return {
        ok: true,
        content: `Edited ${path}.`,
        summary: `Edited ${path}`,
      };
    }
    return { ok: false, content: `Error: Unknown tool ${name}.`, summary: `Unknown tool ${name}` };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { ok: false, content: `Error: ${message}`, summary: message };
  }
}
