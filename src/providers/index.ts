import type { ModelProvider } from "./types.js";
import { AnthropicProvider } from "./anthropic.js";
import { GeminiProvider } from "./gemini.js";
import { OpenAICompatibleProvider } from "./openai-compatible.js";
import { meterProvider } from "../usage.js";

export type { ModelProvider } from "./types.js";
export type {
  ChatRequest,
  ChatResponse,
  ChatTurn,
  JsonRequest,
  JsonResponse,
  LatencyStats,
  ProviderUsage,
} from "./types.js";
export { ZERO_USAGE } from "./types.js";
export { AnthropicProvider, supportsEffort } from "./anthropic.js";
export { GeminiProvider } from "./gemini.js";
export { OpenAICompatibleProvider } from "./openai-compatible.js";
export type { OpenAICompatibleConfig } from "./openai-compatible.js";

export type Vendor = "anthropic" | "gemini" | "qwen" | "openrouter" | "groq";

/** Vendors reached through the OpenAI wire format. */
const OPENAI_COMPATIBLE: Record<
  string,
  { baseURL: string; envKeys: string[]; label: string }
> = {
  qwen: {
    baseURL: "https://dashscope-intl.aliyuncs.com/compatible-mode/v1",
    envKeys: ["DASHSCOPE_API_KEY", "QWEN_API_KEY"],
    label: "Qwen (DashScope international)",
  },
  openrouter: {
    baseURL: "https://openrouter.ai/api/v1",
    envKeys: ["OPENROUTER_API_KEY"],
    label: "OpenRouter",
  },
  groq: {
    baseURL: "https://api.groq.com/openai/v1",
    envKeys: ["GROQ_API_KEY"],
    label: "Groq",
  },
};

/**
 * Groq's own ids also carry a slash (`openai/gpt-oss-120b`), so they would read
 * as OpenRouter ids. They are written `groq:openai/gpt-oss-120b` here, and the
 * prefix is dropped before the request leaves.
 */
export const GROQ_PREFIX = "groq:";

/** Providers are stateless per key, so one instance each is enough. */
const cache = new Map<Vendor, ModelProvider>();

/**
 * Picks the vendor from the model id, so every call site stays model-driven:
 * swapping `claude-haiku-4-5` for `qwen3.5-flash` needs no other change.
 *
 * OpenRouter ids carry a `vendor/model` slash (`deepseek/deepseek-chat`), which
 * is how they're told apart from a vendor's own id.
 */
export function vendorFor(model: string): Vendor {
  if (model.startsWith(GROQ_PREFIX)) return "groq";
  if (model.includes("/")) return "openrouter";
  if (model.startsWith("gemini-")) return "gemini";
  if (model.startsWith("claude-")) return "anthropic";
  if (model.startsWith("qwen")) return "qwen";
  throw new Error(
    `Unknown model "${model}". Expected "claude-*", "gemini-*", "qwen*", ` +
      `an OpenRouter "vendor/model" id, or a Groq "groq:model" id.`,
  );
}

export function resolveProvider(model: string): ModelProvider {
  const vendor = vendorFor(model);
  let provider = cache.get(vendor);
  if (!provider) {
    // Metered here, once, so every call any module makes is in the cost report.
    provider = meterProvider(createProvider(vendor));
    cache.set(vendor, provider);
  }
  return provider;
}

function createProvider(vendor: Vendor): ModelProvider {
  if (vendor === "anthropic") return new AnthropicProvider();
  if (vendor === "gemini") return new GeminiProvider();

  const config = OPENAI_COMPATIBLE[vendor]!;
  const apiKey = config.envKeys
    .map((name) => process.env[name])
    .find((value) => value && value.trim() !== "");
  if (!apiKey) {
    throw new Error(
      `${config.label} needs ${config.envKeys.join(" or ")} in the environment.`,
    );
  }
  const isOpenRouter = vendor === "openrouter";
  const isGroq = vendor === "groq";
  return new OpenAICompatibleProvider({
    name: vendor,
    baseURL: config.baseURL,
    apiKey,
    // OpenRouter attributes traffic with these and lists the app publicly.
    ...(isOpenRouter
      ? {
          defaultHeaders: {
            "HTTP-Referer":
              // The site this traffic came from. OpenRouter lists it publicly,
              // so a wrong value attributes our usage to somebody else's domain.
              process.env.REALSESSIONS_SITE_URL ?? "https://www.getmockio.com",
            "X-Title": process.env.REALSESSIONS_APP_NAME ?? "Mockio",
          },
          supportsModelFallback: true,
        }
      : {}),
    // Reasoning bills as output and can eat the entire max_tokens budget,
    // leaving empty content. Each vendor spells the off-switch differently.
    disableThinking: isOpenRouter ? "openrouter" : isGroq ? "groq" : "dashscope",
    ...(isGroq ? { modelPrefix: GROQ_PREFIX } : {}),
  });
}

/** Test seam: force a provider for a vendor, or clear the cache. */
export function setProvider(
  vendor: Vendor,
  provider: ModelProvider | undefined,
): void {
  if (provider) cache.set(vendor, provider);
  else cache.delete(vendor);
}
