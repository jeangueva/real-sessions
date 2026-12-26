/**
 * Kokoro-82M through DeepInfra: the company line's main voice.
 *
 * An open-source model (Apache 2.0) at about a thirtieth of Aura-2's price,
 * with voices in Spanish, Brazilian Portuguese, Italian, French and English,
 * and also Hindi, Japanese and Mandarin. No German: that stays with Aura-2.
 * The same contract as every other voice here — a phrase in, MP3 bytes out,
 * a persona mapped to a voice on the server.
 *
 * Off unless `DEEPINFRA_API_KEY` is set. Which languages it speaks is
 * `REALSESSIONS_KOKORO_LANGUAGES` (comma-separated ids), so a language that
 * fails the blind listening test drops to WaveNet without a deploy of code.
 */
import process from "node:process";
import { MAX_SPEECH_CHARS, SpeechError } from "./tts.js";

const DEFAULT_LANGUAGES = ["es", "pt", "it", "fr", "en"];

/** Female and male voices per language, first one the default. */
const VOICES: Record<string, { female: string[]; male: string[] }> = {
  es: { female: ["ef_dora"], male: ["em_alex", "em_santa"] },
  pt: { female: ["pf_dora"], male: ["pm_alex", "pm_santa"] },
  it: { female: ["if_sara"], male: ["im_nicola"] },
  fr: { female: ["ff_siwis"], male: ["ff_siwis"] },
  en: { female: ["af_heart", "af_bella", "af_nicole"], male: ["am_michael", "am_fenrir", "am_puck"] },
  hi: { female: ["hf_alpha", "hf_beta"], male: ["hm_omega", "hm_psi"] },
  ja: { female: ["jf_alpha", "jf_gongitsune"], male: ["jm_kumo"] },
  zh: { female: ["zf_xiaobei", "zf_xiaoni"], male: ["zm_yunjian", "zm_yunxi"] },
};

/** Who sounds like a man and who like a woman, so a voice matches its face. */
const MALE = new Set(["measured", "skeptic", "systems", "customer-m"]);
const FEMALE = new Set(["rapid", "warm", "founder", "customer-f"]);

export function personaIsMale(personaId: string): boolean {
  if (MALE.has(personaId)) return true;
  if (FEMALE.has(personaId)) return false;
  let hash = 0;
  for (const char of personaId) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash % 2 === 0;
}

export function kokoroConfigured(): boolean {
  return Boolean(process.env.DEEPINFRA_API_KEY);
}

export function kokoroLanguages(env: NodeJS.ProcessEnv = process.env): Set<string> {
  const listed = (env.REALSESSIONS_KOKORO_LANGUAGES ?? "").split(",").map((id) => id.trim()).filter(Boolean);
  return new Set((listed.length ? listed : DEFAULT_LANGUAGES).filter((id) => id in VOICES));
}

/** The Kokoro voice for a persona in a language, or null when it does not speak it. */
export function kokoroVoiceFor(personaId: string, languageId: string, env: NodeJS.ProcessEnv = process.env): string | null {
  if (!kokoroLanguages(env).has(languageId)) return null;
  const cast = VOICES[languageId]!;
  const pool = personaIsMale(personaId) ? cast.male : cast.female;
  let hash = 0;
  for (const char of personaId) hash = (hash * 33 + char.charCodeAt(0)) >>> 0;
  return pool[hash % pool.length] ?? null;
}

export async function synthesizeKokoro(text: string, voice: string, timeoutMs = 12_000): Promise<Uint8Array> {
  const key = process.env.DEEPINFRA_API_KEY;
  if (!key) throw new SpeechError("Kokoro is not configured.", 0);
  const trimmed = text.trim();
  if (trimmed === "") throw new SpeechError("Nothing to say.", 0);
  if (trimmed.length > MAX_SPEECH_CHARS) throw new SpeechError("Phrase too long to synthesize.", 0);

  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), timeoutMs);
  try {
    const response = await fetch("https://api.deepinfra.com/v1/openai/audio/speech", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: "hexgrad/Kokoro-82M", input: trimmed, voice, response_format: "mp3" }),
      signal: abort.signal,
    });
    if (!response.ok) throw new SpeechError(`Kokoro failed (${response.status})`, response.status);
    const audio = new Uint8Array(await response.arrayBuffer());
    if (audio.byteLength === 0) throw new SpeechError("Kokoro returned no audio.", 502);
    return audio;
  } catch (error) {
    if (error instanceof SpeechError) throw error;
    throw new SpeechError(error instanceof Error ? error.message : "Kokoro failed", 0);
  } finally {
    clearTimeout(timer);
  }
}
