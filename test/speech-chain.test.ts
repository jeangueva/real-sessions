import { describe, expect, it } from "vitest";
import { speechChain } from "../src/voice/speech-chain.js";
import { kokoroLanguages, kokoroVoiceFor, personaIsMale } from "../src/voice/kokoro-tts.js";
import { wavenetVoiceFor } from "../src/voice/google-tts.js";

const wavenet = { name: "es-US-Wavenet-A", languageCode: "es-US" };

describe("the order voices are tried in", () => {
  it("puts Kokoro first, then WaveNet, then Aura-2, when Kokoro is on", () => {
    const chain = speechChain({ azure: null, kokoroOn: true, kokoro: "ef_dora", wavenet, google: null, aura: "aura-2-celeste-es" });
    expect(chain.map((c) => c.vendor)).toEqual(["kokoro", "wavenet", "deepgram"]);
  });

  it("keeps a jury's accent ahead of everything", () => {
    const chain = speechChain({ azure: { name: "es-PE-AlexNeural" }, kokoroOn: true, kokoro: "ef_dora", wavenet, google: null, aura: null });
    expect(chain[0]?.vendor).toBe("azure");
  });

  it("goes straight to WaveNet for a language Kokoro was turned off for", () => {
    const chain = speechChain({ azure: null, kokoroOn: true, kokoro: null, wavenet, google: null, aura: "aura-2-celeste-es" });
    expect(chain.map((c) => c.vendor)).toEqual(["wavenet", "deepgram"]);
  });

  it("does what it did before when Kokoro is off", () => {
    expect(speechChain({ azure: null, kokoroOn: false, kokoro: null, wavenet, google: null, aura: "aura-2-celeste-es" }).map((c) => c.vendor)).toEqual(["deepgram"]);
    const pt = { name: "pt-BR-Neural2-A", languageCode: "pt-BR" };
    expect(speechChain({ azure: null, kokoroOn: false, kokoro: null, wavenet, google: pt, aura: null }).map((c) => c.vendor)).toEqual(["google"]);
    expect(speechChain({ azure: null, kokoroOn: false, kokoro: null, wavenet, google: null, aura: null }).map((c) => c.vendor)).toEqual(["wavenet"]);
  });

  it("is empty when nothing speaks the language, so the browser does", () => {
    expect(speechChain({ azure: null, kokoroOn: true, kokoro: null, wavenet: null, google: null, aura: null })).toEqual([]);
  });
});

describe("Kokoro's cast", () => {
  it("speaks the five pilot languages by default, and not German", () => {
    expect([...kokoroLanguages({})].sort()).toEqual(["en", "es", "fr", "it", "pt"]);
    expect(kokoroVoiceFor("warm", "de", {})).toBeNull();
  });

  it("drops a language that failed the listening test", () => {
    const env = { REALSESSIONS_KOKORO_LANGUAGES: "pt,it" };
    expect(kokoroVoiceFor("warm", "es", env)).toBeNull();
    expect(kokoroVoiceFor("warm", "pt", env)).toBe("pf_dora");
  });

  it("matches the voice to the face", () => {
    expect(personaIsMale("measured")).toBe(true);
    expect(personaIsMale("customer-f")).toBe(false);
    expect(kokoroVoiceFor("customer-f", "es", {})).toBe("ef_dora");
    expect(kokoroVoiceFor("customer-m", "es", {})?.startsWith("em_")).toBe(true);
    expect(wavenetVoiceFor(true, "es")?.name).toBe("es-US-Wavenet-B");
    expect(wavenetVoiceFor(false, "sw")).toBeNull();
  });
});
