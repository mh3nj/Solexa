export type AiApiFormat = "openai" | "ollama" | "anthropic" | "gemini" | "cohere";

export type AiProviderGroup = "local" | "online";

export interface AiProviderPreset {
  id: string;
  name: string;
  group: AiProviderGroup;
  format: AiApiFormat;
  defaultEndpoint: string;
  defaultModel: string;
  requiresKey: boolean;
  notes: string;
}

export interface AiProviderConfig {
  presetId: string;
  name: string;
  group: AiProviderGroup;
  format: AiApiFormat;
  endpoint: string;
  apiKey: string;
  model: string;
  enabled: boolean;
  lastStatus?: string;
  lastCheckedAt?: string;
}

export interface ProviderProbeResult {
  ok: boolean;
  models: string[];
  message: string;
}

export const AI_PROVIDER_CATALOG: AiProviderPreset[] = [
  {
    id: "ollama",
    name: "Ollama",
    group: "local",
    format: "ollama",
    defaultEndpoint: "http://127.0.0.1:11434",
    defaultModel: "llama3.1",
    requiresKey: false,
    notes: "Native Ollama API on this computer. No key needed.",
  },
  {
    id: "lmstudio",
    name: "LM Studio",
    group: "local",
    format: "openai",
    defaultEndpoint: "http://127.0.0.1:1234/v1",
    defaultModel: "local-model",
    requiresKey: false,
    notes: "Start the LM Studio local server and enable the OpenAI-compatible endpoint.",
  },
  {
    id: "vllm",
    name: "vLLM",
    group: "local",
    format: "openai",
    defaultEndpoint: "http://127.0.0.1:8000/v1",
    defaultModel: "default",
    requiresKey: false,
    notes: "OpenAI-compatible server started with vllm serve.",
  },
  {
    id: "atomic-chat",
    name: "Atomic Chat",
    group: "local",
    format: "openai",
    defaultEndpoint: "http://127.0.0.1:1337/v1",
    defaultModel: "local-model",
    requiresKey: false,
    notes: "Local OpenAI-compatible server from Atomic Chat. Set the port in its settings if it differs.",
  },
  {
    id: "llama-cpp",
    name: "llama.cpp server",
    group: "local",
    format: "openai",
    defaultEndpoint: "http://127.0.0.1:8080/v1",
    defaultModel: "default",
    requiresKey: false,
    notes: "llama-server exposes an OpenAI-compatible endpoint.",
  },
  {
    id: "localai",
    name: "LocalAI",
    group: "local",
    format: "openai",
    defaultEndpoint: "http://127.0.0.1:8080/v1",
    defaultModel: "default",
    requiresKey: false,
    notes: "Self-hosted LocalAI OpenAI-compatible endpoint.",
  },
  {
    id: "jan",
    name: "Jan",
    group: "local",
    format: "openai",
    defaultEndpoint: "http://127.0.0.1:1337/v1",
    defaultModel: "local-model",
    requiresKey: false,
    notes: "Enable the Jan local API server.",
  },
  {
    id: "textgen-webui",
    name: "Text Generation WebUI",
    group: "local",
    format: "openai",
    defaultEndpoint: "http://127.0.0.1:5000/v1",
    defaultModel: "default",
    requiresKey: false,
    notes: "Start Oobabooga with the --api flag.",
  },
  {
    id: "custom-local",
    name: "Custom local endpoint",
    group: "local",
    format: "openai",
    defaultEndpoint: "http://127.0.0.1:11434/v1",
    defaultModel: "default",
    requiresKey: false,
    notes: "Any OpenAI-compatible server on your machine or local network.",
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    group: "online",
    format: "openai",
    defaultEndpoint: "https://openrouter.ai/api/v1",
    defaultModel: "openai/gpt-4o-mini",
    requiresKey: true,
    notes: "One key for many models from many vendors.",
  },
  {
    id: "openai",
    name: "OpenAI",
    group: "online",
    format: "openai",
    defaultEndpoint: "https://api.openai.com/v1",
    defaultModel: "gpt-4o-mini",
    requiresKey: true,
    notes: "Official OpenAI API.",
  },
  {
    id: "anthropic",
    name: "Anthropic Claude",
    group: "online",
    format: "anthropic",
    defaultEndpoint: "https://api.anthropic.com/v1",
    defaultModel: "claude-3-5-sonnet-latest",
    requiresKey: true,
    notes: "Anthropic Messages API.",
  },
  {
    id: "gemini",
    name: "Google Gemini",
    group: "online",
    format: "gemini",
    defaultEndpoint: "https://generativelanguage.googleapis.com/v1beta",
    defaultModel: "gemini-2.0-flash",
    requiresKey: true,
    notes: "Google Generative Language API.",
  },
  {
    id: "groq",
    name: "Groq",
    group: "online",
    format: "openai",
    defaultEndpoint: "https://api.groq.com/openai/v1",
    defaultModel: "llama-3.3-70b-versatile",
    requiresKey: true,
    notes: "Fast inference API with an OpenAI-compatible endpoint.",
  },
  {
    id: "mistral",
    name: "Mistral AI",
    group: "online",
    format: "openai",
    defaultEndpoint: "https://api.mistral.ai/v1",
    defaultModel: "mistral-large-latest",
    requiresKey: true,
    notes: "Mistral platform API.",
  },
  {
    id: "deepseek",
    name: "DeepSeek",
    group: "online",
    format: "openai",
    defaultEndpoint: "https://api.deepseek.com/v1",
    defaultModel: "deepseek-chat",
    requiresKey: true,
    notes: "DeepSeek API.",
  },
  {
    id: "together",
    name: "Together AI",
    group: "online",
    format: "openai",
    defaultEndpoint: "https://api.together.xyz/v1",
    defaultModel: "meta-llama/Llama-3.3-70B-Instruct-Turbo",
    requiresKey: true,
    notes: "Together hosted open models.",
  },
  {
    id: "xai",
    name: "xAI Grok",
    group: "online",
    format: "openai",
    defaultEndpoint: "https://api.x.ai/v1",
    defaultModel: "grok-2-latest",
    requiresKey: true,
    notes: "xAI API.",
  },
  {
    id: "perplexity",
    name: "Perplexity",
    group: "online",
    format: "openai",
    defaultEndpoint: "https://api.perplexity.ai",
    defaultModel: "sonar",
    requiresKey: true,
    notes: "Perplexity chat completions API.",
  },
  {
    id: "fireworks",
    name: "Fireworks AI",
    group: "online",
    format: "openai",
    defaultEndpoint: "https://api.fireworks.ai/inference/v1",
    defaultModel: "accounts/fireworks/models/llama-v3p1-8b-instruct",
    requiresKey: true,
    notes: "Fireworks inference API.",
  },
  {
    id: "cohere",
    name: "Cohere",
    group: "online",
    format: "cohere",
    defaultEndpoint: "https://api.cohere.com/v2",
    defaultModel: "command-r-plus",
    requiresKey: true,
    notes: "Cohere Chat v2 API.",
  },
  {
    id: "huggingface",
    name: "Hugging Face Router",
    group: "online",
    format: "openai",
    defaultEndpoint: "https://router.huggingface.co/v1",
    defaultModel: "meta-llama/Llama-3.1-8B-Instruct",
    requiresKey: true,
    notes: "Hugging Face inference router, OpenAI-compatible.",
  },
  {
    id: "azure-openai",
    name: "Azure OpenAI",
    group: "online",
    format: "openai",
    defaultEndpoint: "https://YOUR-RESOURCE.openai.azure.com/openai/deployments/YOUR-DEPLOYMENT",
    defaultModel: "YOUR-DEPLOYMENT",
    requiresKey: true,
    notes: "Set endpoint to the deployment URL. SOLEXA adds api-version when missing.",
  },
  {
    id: "custom-online",
    name: "Custom OpenAI-compatible API",
    group: "online",
    format: "openai",
    defaultEndpoint: "https://api.example.com/v1",
    defaultModel: "default",
    requiresKey: true,
    notes: "Any online API with an OpenAI-compatible chat endpoint.",
  },
];

const KEY_PROVIDERS = "solexa.aiProviders.v2";

export function findPreset(presetId: string): AiProviderPreset | undefined {
  return AI_PROVIDER_CATALOG.find((p) => p.id === presetId);
}

export function createProviderConfig(presetId: string): AiProviderConfig | null {
  const preset = findPreset(presetId);
  if (!preset) return null;
  return {
    presetId: preset.id,
    name: preset.name,
    group: preset.group,
    format: preset.format,
    endpoint: preset.defaultEndpoint,
    apiKey: "",
    model: preset.defaultModel,
    enabled: false,
  };
}

export function loadAiProviders(): AiProviderConfig[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY_PROVIDERS);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is AiProviderConfig => Boolean(item) && typeof (item as AiProviderConfig).presetId === "string")
      .map((item) => ({
        presetId: item.presetId,
        name: typeof item.name === "string" ? item.name : item.presetId,
        group: item.group === "local" ? "local" : "online",
        format: ["openai", "ollama", "anthropic", "gemini", "cohere"].includes(item.format)
          ? item.format
          : "openai",
        endpoint: typeof item.endpoint === "string" ? item.endpoint : "",
        apiKey: typeof item.apiKey === "string" ? item.apiKey : "",
        model: typeof item.model === "string" ? item.model : "",
        enabled: Boolean(item.enabled),
        lastStatus: typeof item.lastStatus === "string" ? item.lastStatus : undefined,
        lastCheckedAt: typeof item.lastCheckedAt === "string" ? item.lastCheckedAt : undefined,
      }));
  } catch {
    return [];
  }
}

export function saveAiProviders(providers: AiProviderConfig[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY_PROVIDERS, JSON.stringify(providers));
  } catch {
    // Ignore quota errors
  }
}

function trimSlash(url: string): string {
  return url.trim().replace(/\/+$/, "");
}

function isAzureEndpoint(endpoint: string): boolean {
  return /\.openai\.azure\.com/i.test(endpoint);
}

function buildHeaders(config: AiProviderConfig, jsonBody: boolean): Record<string, string> {
  const headers: Record<string, string> = {};
  if (jsonBody) headers["Content-Type"] = "application/json";
  const key = config.apiKey.trim();
  if (config.format === "anthropic") {
    if (key) headers["x-api-key"] = key;
    headers["anthropic-version"] = "2023-06-01";
    headers["anthropic-dangerous-direct-browser-access"] = "true";
  } else if (config.format === "gemini") {
    // Key goes in the query string for Gemini.
  } else if (config.format === "openai" && isAzureEndpoint(config.endpoint)) {
    if (key) headers["api-key"] = key;
  } else if (key) {
    headers["Authorization"] = `Bearer ${key}`;
  }
  return headers;
}

async function readErrorMessage(res: Response): Promise<string> {
  try {
    const text = await res.text();
    if (!text) return `HTTP ${res.status}`;
    try {
      const parsed = JSON.parse(text) as {
        error?: { message?: string } | string;
        message?: string;
      };
      const msg =
        typeof parsed.error === "string"
          ? parsed.error
          : parsed.error?.message ?? parsed.message;
      if (msg) return `HTTP ${res.status}: ${msg}`;
    } catch {
      // Keep raw text fallback
    }
    return `HTTP ${res.status}: ${text.slice(0, 200)}`;
  } catch {
    return `HTTP ${res.status}`;
  }
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = 15000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function probeProvider(config: AiProviderConfig): Promise<ProviderProbeResult> {
  const base = trimSlash(config.endpoint);
  if (!base) {
    return { ok: false, models: [], message: "Endpoint is empty." };
  }
  try {
    if (config.format === "ollama") {
      const res = await fetchWithTimeout(`${base}/api/tags`, { method: "GET" });
      if (!res.ok) return { ok: false, models: [], message: await readErrorMessage(res) };
      const data = (await res.json()) as { models?: Array<{ name?: string }> };
      const models = (data.models ?? []).map((m) => m.name ?? "").filter(Boolean);
      return { ok: true, models, message: "Ollama answered." };
    }
    if (config.format === "gemini") {
      const key = encodeURIComponent(config.apiKey.trim());
      const res = await fetchWithTimeout(`${base}/models?key=${key}`, { method: "GET" });
      if (!res.ok) return { ok: false, models: [], message: await readErrorMessage(res) };
      const data = (await res.json()) as { models?: Array<{ name?: string }> };
      const models = (data.models ?? [])
        .map((m) => (m.name ?? "").replace(/^models\//, ""))
        .filter(Boolean);
      return { ok: true, models, message: "Gemini answered." };
    }
    const url =
      config.format === "openai" && isAzureEndpoint(base) && !base.includes("api-version=")
        ? `${base}?api-version=2024-06-01`
        : `${base}/models`;
    const res = await fetchWithTimeout(url, {
      method: "GET",
      headers: buildHeaders(config, false),
    });
    if (!res.ok) return { ok: false, models: [], message: await readErrorMessage(res) };
    const data = (await res.json()) as {
      data?: Array<{ id?: string }>;
      models?: Array<{ name?: string }>;
    };
    const models = [
      ...(data.data ?? []).map((m) => m.id ?? ""),
      ...(data.models ?? []).map((m) => m.name ?? ""),
    ].filter(Boolean);
    return { ok: true, models, message: "Endpoint answered." };
  } catch (err) {
    const msg =
      err instanceof Error
        ? err.name === "AbortError"
          ? "Request timed out."
          : err.message
        : String(err);
    return { ok: false, models: [], message: msg };
  }
}

export async function sendProviderPrompt(
  config: AiProviderConfig,
  prompt: string,
  system = "You are a careful research assistant. Be concise and do not invent facts."
): Promise<{ ok: boolean; text: string; error?: string }> {
  const base = trimSlash(config.endpoint);
  const model = config.model.trim();
  if (!base) return { ok: false, text: "", error: "Endpoint is empty." };
  if (!model) return { ok: false, text: "", error: "Model is empty." };
  if (!prompt.trim()) return { ok: false, text: "", error: "Prompt is empty." };

  try {
    if (config.format === "ollama") {
      const res = await fetchWithTimeout(
        `${base}/api/chat`,
        {
          method: "POST",
          headers: buildHeaders(config, true),
          body: JSON.stringify({
            model,
            stream: false,
            messages: [
              { role: "system", content: system },
              { role: "user", content: prompt },
            ],
          }),
        },
        120000
      );
      if (!res.ok) return { ok: false, text: "", error: await readErrorMessage(res) };
      const data = (await res.json()) as { message?: { content?: string } };
      return { ok: true, text: data.message?.content ?? "" };
    }

    if (config.format === "anthropic") {
      const res = await fetchWithTimeout(
        `${base}/messages`,
        {
          method: "POST",
          headers: buildHeaders(config, true),
          body: JSON.stringify({
            model,
            max_tokens: 1024,
            system,
            messages: [{ role: "user", content: prompt }],
          }),
        },
        120000
      );
      if (!res.ok) return { ok: false, text: "", error: await readErrorMessage(res) };
      const data = (await res.json()) as {
        content?: Array<{ type?: string; text?: string }>;
      };
      const text = (data.content ?? [])
        .filter((c) => c.type === "text" && c.text)
        .map((c) => c.text)
        .join("\n");
      return { ok: true, text };
    }

    if (config.format === "gemini") {
      const key = encodeURIComponent(config.apiKey.trim());
      const res = await fetchWithTimeout(
        `${base}/models/${encodeURIComponent(model)}:generateContent?key=${key}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: system }] },
            contents: [{ role: "user", parts: [{ text: prompt }] }],
          }),
        },
        120000
      );
      if (!res.ok) return { ok: false, text: "", error: await readErrorMessage(res) };
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = (data.candidates?.[0]?.content?.parts ?? [])
        .map((p) => p.text ?? "")
        .join("");
      return { ok: true, text };
    }

    if (config.format === "cohere") {
      const res = await fetchWithTimeout(
        `${base}/chat`,
        {
          method: "POST",
          headers: buildHeaders(config, true),
          body: JSON.stringify({
            model,
            messages: [{ role: "user", content: prompt }],
          }),
        },
        120000
      );
      if (!res.ok) return { ok: false, text: "", error: await readErrorMessage(res) };
      const data = (await res.json()) as {
        message?: { content?: Array<{ text?: string }> };
        text?: string;
      };
      const text =
        data.message?.content?.map((c) => c.text ?? "").join("") ?? data.text ?? "";
      return { ok: true, text };
    }

    const azure = isAzureEndpoint(base);
    let url = `${base}/chat/completions`;
    if (azure) {
      url = base.includes("api-version=")
        ? `${base}/chat/completions`
        : `${base}/chat/completions?api-version=2024-06-01`;
    }
    const res = await fetchWithTimeout(
      url,
      {
        method: "POST",
        headers: buildHeaders(config, true),
        body: JSON.stringify({
          model,
          temperature: 0.2,
          stream: false,
          messages: [
            { role: "system", content: system },
            { role: "user", content: prompt },
          ],
        }),
      },
      120000
    );
    if (!res.ok) return { ok: false, text: "", error: await readErrorMessage(res) };
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string | Array<{ text?: string }> } }>;
    };
    const raw = data.choices?.[0]?.message?.content;
    const text =
      typeof raw === "string" ? raw : Array.isArray(raw) ? raw.map((p) => p.text ?? "").join("") : "";
    return { ok: true, text };
  } catch (err) {
    const msg =
      err instanceof Error
        ? err.name === "AbortError"
          ? "Request timed out."
          : err.message
        : String(err);
    return { ok: false, text: "", error: msg };
  }
}
