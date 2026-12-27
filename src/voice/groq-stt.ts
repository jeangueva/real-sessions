/**
 * One spoken phrase to text, with Whisper large-v3-turbo on Groq.
 *
 * The other way to hear an employee, next to Deepgram's live stream: the
 * browser cuts the microphone into phrases at each pause (web/src/lib/
 * phrase-input.ts) and each phrase comes here whole. A phrase heard whole
 * can be heard better than a stream guessed word by word, and Groq bills the
 * audio, not an open socket. It costs a pause's worth of latency per phrase.
 *
 * Chosen with REALSESSIONS_STT=whisper and a GROQ_API_KEY.
 */
const ENDPOINT = "https://api.groq.com/openai/v1/audio/transcriptions";
export const WHISPER_MODEL = "whisper-large-v3-turbo";
/** A phrase longer than this is not a phrase. */
export const MAX_PHRASE_BYTES = 2 * 1024 * 1024;

export function groqConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.GROQ_API_KEY);
}

/** Whether employees are heard by phrase rather than by Deepgram's stream. */
export function phraseSttChosen(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.REALSESSIONS_STT === "whisper" && groqConfigured(env);
}

export interface Phrase {
  text: string;
  /** Seconds of audio, as Groq measured it. */
  seconds: number;
}

export async function transcribePhrase(
  audio: Uint8Array,
  mime: string,
  language: string,
  fetcher: typeof fetch = fetch,
): Promise<Phrase> {
  const form = new FormData();
  const extension = mime.includes("ogg") ? "ogg" : mime.includes("mp4") ? "m4a" : "webm";
  form.append("file", new Blob([audio], { type: mime }), `phrase.${extension}`);
  form.append("model", WHISPER_MODEL);
  form.append("language", language);
  form.append("response_format", "verbose_json");
  // Whisper invents text over silence and noise; zero keeps it literal.
  form.append("temperature", "0");
  const response = await fetcher(ENDPOINT, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY ?? ""}` },
    body: form,
  });
  if (!response.ok) throw new Error(`Groq transcription failed (${response.status}).`);
  const data = (await response.json()) as { text?: string; duration?: number };
  return { text: (data.text ?? "").trim(), seconds: Number(data.duration) || 0 };
}
