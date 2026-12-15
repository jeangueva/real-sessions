import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { post, startHarness, type Harness } from "./support/http.js";
import { freeConversationModel } from "../src/training/conversation.js";
import { scenarioKeyFor } from "../src/training/results.js";

const FEEDBACK = (score: number) =>
  JSON.stringify({
    score,
    summary: "Planteaste el límite con claridad.",
    strengths: ["Nombraste el riesgo."],
    improvements: ["Propón una fecha concreta."],
    suggestedReply: "Lancemos el piloto interno el viernes.",
    nextPractice: "Mantén el límite si insiste.",
  });

describe("conversation feedback, hints and progress", () => {
  let api: Harness;
  beforeEach(async () => {
    api = await startHarness();
  });
  afterEach(async () => {
    await api.stop();
    delete process.env.REALSESSIONS_FREE_CONVERSATION_MODEL;
  });

  const rehearse = async (difficulty = "normal") => {
    api.provider.reply("¿Lanzamos el viernes?");
    const started = await api.json<{ token: string }>(
      "/api/training/conversations",
      post({ scenarioId: "founder-no", language: "es", difficulty }),
    );
    api.provider.reply("¿Y qué propones?");
    const answered = await api.json<{ token: string }>(
      "/api/training/conversations/answer",
      post({ token: started.token, answer: "Propongo lanzar solo para cuentas internas." }),
    );
    return answered.token;
  };

  it("keeps each attempt's score, so the next feedback shows the progress", async () => {
    await api.authenticate();
    const firstToken = await rehearse();
    api.provider.reply(FEEDBACK(55));
    const first = await api.json<{ feedback: { score: number }; history: { score: number }[] }>(
      "/api/training/conversations/feedback",
      post({ token: firstToken }),
    );
    expect(first.feedback.score).toBe(55);
    expect(first.history.map((point) => point.score)).toEqual([55]);

    const secondToken = await rehearse();
    api.provider.reply(FEEDBACK(78));
    const second = await api.json<{ history: { score: number }[] }>(
      "/api/training/conversations/feedback",
      post({ token: secondToken }),
    );
    expect(second.history.map((point) => point.score)).toEqual([55, 78]);

    const progress = await api.json<{ scenarios: { scenarioKey: string; attempts: number; last: number; best: number }[] }>(
      "/api/training/progress",
    );
    expect(progress.scenarios[0]).toMatchObject({ scenarioKey: "founder-no", attempts: 2, last: 78, best: 78 });
  });

  it("keeps one learner's results away from another's", async () => {
    await api.authenticate();
    const token = await rehearse();
    api.provider.reply(FEEDBACK(60));
    await api.call("/api/training/conversations/feedback", post({ token }));
    await api.authenticate();
    const progress = await api.json<{ scenarios: unknown[] }>("/api/training/progress");
    expect(progress.scenarios).toEqual([]);
  });

  it("asks the partner to push harder on a hard rehearsal", async () => {
    await api.authenticate();
    await rehearse("hard");
    expect(api.provider.prompts.some((prompt) => prompt.includes("demanding counterpart"))).toBe(true);
  });

  it("gives a hint for the next reply only when asked", async () => {
    await api.authenticate();
    const token = await rehearse();
    api.provider.reply(JSON.stringify({ hint: "Pregunta qué pasa si el pago falla el viernes." }));
    const res = await api.json<{ hint: string }>("/api/training/conversations/hint", post({ token }));
    expect(res.hint).toContain("viernes");
  });

  it("offers the free tier only when a free model is configured", async () => {
    await api.authenticate();
    expect((await api.json<{ tiers: string[] }>("/api/training/catalogue")).tiers).toEqual(["standard"]);
    process.env.REALSESSIONS_FREE_CONVERSATION_MODEL = "vendor/free-model:free";
    expect(freeConversationModel()).toBe("vendor/free-model:free");
    expect((await api.json<{ tiers: string[] }>("/api/training/catalogue")).tiers).toEqual(["standard", "free"]);
  });

  it("tracks a described scenario under its title", () => {
    expect(scenarioKeyFor({ scenarioId: "founder-no" })).toBe("founder-no");
    expect(scenarioKeyFor({ custom: { title: "  Pedir un   Aumento " } })).toBe("custom:pedir un aumento");
  });
});
