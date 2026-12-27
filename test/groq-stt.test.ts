import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { phraseSttChosen, transcribePhrase, WHISPER_MODEL } from "../src/voice/groq-stt.js";
import { startHarness, type Harness } from "./support/http.js";

describe("Whisper by phrase", () => {
  it("is chosen only when asked for and keyed", () => {
    expect(phraseSttChosen({ REALSESSIONS_STT: "whisper" })).toBe(false);
    expect(phraseSttChosen({ GROQ_API_KEY: "k" })).toBe(false);
    expect(phraseSttChosen({ REALSESSIONS_STT: "whisper", GROQ_API_KEY: "k" })).toBe(true);
  });

  it("sends the phrase whole, in its language, at temperature 0", async () => {
    const fetcher = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) =>
      new Response(JSON.stringify({ text: " Buenas tardes, ¿hablo con la señora Rosa? ", duration: 2.4 })),
    );
    const phrase = await transcribePhrase(new Uint8Array([1, 2, 3]), "audio/webm", "es", fetcher as unknown as typeof fetch);
    expect(phrase).toEqual({ text: "Buenas tardes, ¿hablo con la señora Rosa?", seconds: 2.4 });
    const form = fetcher.mock.calls[0]![1]!.body as FormData;
    expect(form.get("model")).toBe(WHISPER_MODEL);
    expect(form.get("language")).toBe("es");
    expect(form.get("temperature")).toBe("0");
    expect((form.get("file") as File).name).toBe("phrase.webm");
  });
});

describe("the phrase route", () => {
  let api: Harness;
  beforeEach(async () => {
    api = await startHarness();
  });
  afterEach(async () => {
    vi.unstubAllEnvs();
    await api.stop();
  });

  it("says it is off until chosen, and takes only audio", async () => {
    await api.authenticate();
    const body = new Uint8Array([1, 2, 3]);
    expect((await api.call("/api/voice/phrase", { method: "POST", body, headers: { "Content-Type": "audio/webm" } })).status).toBe(503);
    vi.stubEnv("REALSESSIONS_STT", "whisper");
    vi.stubEnv("GROQ_API_KEY", "test");
    expect(((await api.json("/api/voice/config")) as { stt: string }).stt).toBe("phrase");
    expect((await api.call("/api/voice/phrase", { method: "POST", body, headers: { "Content-Type": "text/plain" } })).status).toBe(415);
  });
});
