import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { resolveProvider, setProvider, vendorFor } from "../src/providers/index.js";

type Sent = { url: string; body: Record<string, unknown>; auth: string | null };

function stubGroq(reply: (body: Record<string, unknown>, call: number) => Response): Sent[] {
  const sent: Sent[] = [];
  vi.stubGlobal("fetch", async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
    const headers = new Headers(init?.headers);
    sent.push({ url, body, auth: headers.get("authorization") });
    return reply(body, sent.length);
  });
  return sent;
}

function completion(content: string): Response {
  return new Response(
    JSON.stringify({
      id: "x", object: "chat.completion", created: 0, model: "openai/gpt-oss-120b",
      choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content } }],
      usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
    }),
    { status: 200, headers: { "content-type": "application/json" } },
  );
}

function fresh() {
  setProvider("groq", undefined);
  process.env.GROQ_API_KEY = "test-groq-key";
}

afterEach(() => {
  vi.unstubAllGlobals();
  setProvider("groq", undefined);
  delete process.env.GROQ_API_KEY;
});

describe("Groq", () => {
  it("routes groq: ids to Groq, ahead of the OpenRouter slash rule", () => {
    expect(vendorFor("groq:openai/gpt-oss-120b")).toBe("groq");
    expect(vendorFor("groq:llama-3.3-70b-versatile")).toBe("groq");
    expect(vendorFor("openai/gpt-oss-120b")).toBe("openrouter");
  });

  it("needs GROQ_API_KEY", () => {
    setProvider("groq", undefined);
    delete process.env.GROQ_API_KEY;
    expect(() => resolveProvider("groq:openai/gpt-oss-120b")).toThrow(/GROQ_API_KEY/);
  });

  it("calls Groq with the bare model id and turns gpt-oss reasoning down", async () => {
    const sent = stubGroq(() => completion("Hola"));
    fresh();
    const reply = await resolveProvider("groq:openai/gpt-oss-120b").chat({
      model: "groq:openai/gpt-oss-120b", system: "s", messages: [{ role: "user", text: "hi" }], maxTokens: 50,
      fallbacks: ["google/gemini-3.5-flash-lite"],
    });
    expect(reply.text).toBe("Hola");
    expect(sent).toHaveLength(1);
    expect(sent[0]!.url).toBe("https://api.groq.com/openai/v1/chat/completions");
    expect(sent[0]!.auth).toBe("Bearer test-groq-key");
    expect(sent[0]!.body.model).toBe("openai/gpt-oss-120b");
    expect(sent[0]!.body.reasoning_effort).toBe("low");
    expect(sent[0]!.body.include_reasoning).toBe(false);
    // Nothing Groq would refuse: no OpenRouter or DashScope fields.
    for (const field of ["reasoning", "enable_thinking", "models", "usage", "provider"]) {
      expect(sent[0]!.body).not.toHaveProperty(field);
    }
  });

  it("turns qwen3 reasoning off and sends nothing extra to other models", async () => {
    const sent = stubGroq(() => completion("ok"));
    fresh();
    const provider = resolveProvider("groq:qwen/qwen3-32b");
    await provider.chat({ model: "groq:qwen/qwen3-32b", system: "s", messages: [{ role: "user", text: "hi" }], maxTokens: 50 });
    await provider.chat({ model: "groq:llama-3.3-70b-versatile", system: "s", messages: [{ role: "user", text: "hi" }], maxTokens: 50 });
    expect(sent[0]!.body.reasoning_effort).toBe("none");
    expect(sent[1]!.body.model).toBe("llama-3.3-70b-versatile");
    expect(sent[1]!.body).not.toHaveProperty("reasoning_effort");
  });

  it("retries without the reasoning switch when a model refuses it", async () => {
    const sent = stubGroq((body) =>
      "reasoning_effort" in body
        ? new Response(JSON.stringify({ error: { message: "`reasoning_effort` is not supported with this model" } }), {
            status: 400, headers: { "content-type": "application/json" },
          })
        : completion("ok"),
    );
    fresh();
    const reply = await resolveProvider("groq:qwen/qwen3-32b").chat({
      model: "groq:qwen/qwen3-32b", system: "s", messages: [{ role: "user", text: "hi" }], maxTokens: 50,
    });
    expect(reply.text).toBe("ok");
    expect(sent).toHaveLength(2);
    expect(sent[1]!.body).not.toHaveProperty("reasoning_effort");
  });

  it("asks for a strict schema only where Groq enforces one", async () => {
    const sent = stubGroq(() => completion('{"score":3}'));
    fresh();
    const schema = z.object({ score: z.number() });
    const provider = resolveProvider("groq:openai/gpt-oss-20b");
    const strict = await provider.json({ model: "groq:openai/gpt-oss-20b", system: "s", prompt: "p", maxTokens: 50, schema });
    await provider.json({ model: "groq:llama-3.3-70b-versatile", system: "s", prompt: "p", maxTokens: 50, schema });
    expect(strict.value).toEqual({ score: 3 });
    const format = (i: number) => (sent[i]!.body.response_format as { json_schema: { strict: boolean } }).json_schema.strict;
    expect(format(0)).toBe(true);
    expect(format(1)).toBe(false);
  });
});
