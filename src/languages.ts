/**
 * The language the interview is conducted in.
 *
 * The product exists to rehearse English interviews, and that stays the
 * default. What this adds is the rehearsal before the rehearsal: a candidate
 * who has never said "I owned the retry queue" out loud to anyone benefits
 * from saying it in their own language first, and plenty of real interviews
 * at Latin American companies are in Spanish or Portuguese anyway.
 *
 * Three things have to agree for a language to work, and one of them is not
 * ours to decide:
 *
 *   `stt` is what Deepgram is told to transcribe.
 *   `promptLabel` is what the interviewer and the evaluator are told to use.
 *   `auraSuffix` is whether the vendor has a voice at all.
 *
 * That last one is why Portuguese is honest rather than absent. Deepgram's
 * Aura has voices for de, en, es, fr, it, ja and nl — checked against their
 * model list, not assumed — and no Portuguese at any tier. A Portuguese
 * interview transcribes correctly, is conducted correctly, and speaks through
 * the browser's own synthesiser. Worse, and said out loud in the picker
 * rather than discovered.
 */

/** Every language a rehearsal can run in. The first four also have a full interface. */
export const PRACTICE_LANGUAGE_IDS = ["en", "es", "fr", "pt", "de", "it", "zh", "ja", "ko", "hi", "ar", "sw"] as const;
export type LanguageId = (typeof PRACTICE_LANGUAGE_IDS)[number];

export interface Language {
  id: LanguageId;
  /** Shown in the picker, in the language itself. */
  label: string;
  /** How the prompts refer to it. */
  promptLabel: string;
  /** Deepgram's live-transcription language code. */
  stt: string;
  /** The model to transcribe with. */
  sttModel: string;
  /**
   * The model to fall back to when Deepgram refuses the first one for this
   * language at the handshake — an account or region where Nova-3 does not
   * hear it yet. Absent where there is nothing older to try.
   */
  sttFallback?: string;
  /**
   * The Aura voice suffix, or null when the vendor has no voice for it — in
   * which case the browser synthesiser takes over.
   */
  auraSuffix: string | null;
  /** For the browser synthesiser and the `lang` attribute. */
  bcp47: string;
  /** Said in the picker when the experience is degraded. */
  caveat?: string;
  /**
   * Whether Deepgram transcribes it. When false the browser's own speech
   * recognition listens instead, which Chrome and Edge have for all of these.
   */
  liveStt: boolean;
}

const BROWSER_VOICE =
  "Your interviewer speaks through your browser's built-in voice in this language. Everything else works the same.";

export const LANGUAGES: Language[] = [
  {
    id: "en",
    label: "English",
    promptLabel: "English",
    stt: "en-US",
    sttModel: "nova-3",
    auraSuffix: "en",
    bcp47: "en-US",
    liveStt: true,
  },
  {
    id: "es",
    label: "Español",
    promptLabel: "Spanish",
    // Latin American Spanish rather than Castilian: it is who this is for.
    stt: "es-419",
    sttModel: "nova-3",
    sttFallback: "nova-2",
    auraSuffix: "es",
    bcp47: "es-419",
    liveStt: true,
  },
  {
    id: "fr",
    label: "Français",
    promptLabel: "French",
    stt: "fr",
    sttModel: "nova-3",
    sttFallback: "nova-2",
    auraSuffix: "fr",
    bcp47: "fr-FR",
    liveStt: true,
  },
  {
    id: "pt",
    label: "Português",
    promptLabel: "Brazilian Portuguese",
    stt: "pt-BR",
    sttModel: "nova-3",
    sttFallback: "nova-2",
    auraSuffix: null,
    bcp47: "pt-BR",
    caveat:
      "Deepgram has no Portuguese voice, so your interviewer speaks through your browser's built-in one. Everything else works the same.",
    liveStt: true,
  },
  // Transcribed by Deepgram's Nova-2, spoken by the browser: Aura's German,
  // Italian and Japanese voices are not cast per interviewer yet.
  { id: "de", label: "Deutsch", promptLabel: "German", stt: "de", sttModel: "nova-3", sttFallback: "nova-2", auraSuffix: null, bcp47: "de-DE", caveat: BROWSER_VOICE, liveStt: true },
  { id: "it", label: "Italiano", promptLabel: "Italian", stt: "it", sttModel: "nova-3", sttFallback: "nova-2", auraSuffix: null, bcp47: "it-IT", caveat: BROWSER_VOICE, liveStt: true },
  { id: "zh", label: "中文（普通话）", promptLabel: "Mandarin Chinese (Simplified characters)", stt: "zh-CN", sttModel: "nova-2", auraSuffix: null, bcp47: "zh-CN", caveat: BROWSER_VOICE, liveStt: true },
  { id: "ja", label: "日本語", promptLabel: "Japanese", stt: "ja", sttModel: "nova-3", sttFallback: "nova-2", auraSuffix: null, bcp47: "ja-JP", caveat: BROWSER_VOICE, liveStt: true },
  { id: "ko", label: "한국어", promptLabel: "Korean", stt: "ko", sttModel: "nova-2", auraSuffix: null, bcp47: "ko-KR", caveat: BROWSER_VOICE, liveStt: true },
  { id: "hi", label: "हिन्दी", promptLabel: "Hindi", stt: "hi", sttModel: "nova-3", sttFallback: "nova-2", auraSuffix: null, bcp47: "hi-IN", caveat: BROWSER_VOICE, liveStt: true },
  // Deepgram's live models do not cover these two: the browser listens too.
  { id: "ar", label: "العربية", promptLabel: "Modern Standard Arabic", stt: "ar", sttModel: "nova-2", auraSuffix: null, bcp47: "ar-SA", caveat: BROWSER_VOICE, liveStt: false },
  { id: "sw", label: "Kiswahili", promptLabel: "Swahili", stt: "sw", sttModel: "nova-2", auraSuffix: null, bcp47: "sw-KE", caveat: BROWSER_VOICE, liveStt: false },
];

/** The name a prompt uses for a language, for any id the client might send. */
export function promptLanguage(id: string | null | undefined): string {
  return findLanguage(id).promptLabel;
}

export const DEFAULT_LANGUAGE: LanguageId = "en";

const BY_ID = new Map(LANGUAGES.map((language) => [language.id, language]));

/**
 * Resolves whatever the client sent.
 *
 * Falls back to English rather than throwing: an unknown code means a stale
 * client, and refusing to interview someone over it would be a worse answer
 * than running the interview the product is named for.
 */
export function findLanguage(id: string | null | undefined): Language {
  return (id ? BY_ID.get(id as LanguageId) : undefined) ?? BY_ID.get(DEFAULT_LANGUAGE)!;
}

/**
 * The Spanish voice each interviewer speaks with.
 *
 * Cast to match the person rather than assigned in order — the skeptic sounds
 * like the skeptic in either language, or the two versions are two different
 * people wearing one name. Latin American voices throughout: Castilian would
 * be a strange choice for this audience, and Aura has plenty of both.
 */
const SPANISH_VOICES: Record<string, string> = {
  measured: "aura-2-sirio-es",
  skeptic: "aura-2-selena-es",
  rapid: "aura-2-estrella-es",
  warm: "aura-2-celeste-es",
  systems: "aura-2-luciano-es",
  founder: "aura-2-olivia-es",
};

/**
 * The French voice each interviewer speaks with via Deepgram Aura-2.
 */
const FRENCH_VOICES: Record<string, string> = {
  measured: "aura-2-ector-fr",
  skeptic: "aura-2-agathe-fr",
  rapid: "aura-2-agathe-fr",
  warm: "aura-2-agathe-fr",
  systems: "aura-2-ector-fr",
  founder: "aura-2-agathe-fr",
};

/**
 * The thesis jury's voices in Spanish, by country, from the voices Aura has.
 *
 * Neutral Latin American men rather than the interviews' Mexican ones — a
 * Peruvian jury sounding Mexican is the one thing to avoid — and where Aura
 * has a voice from the country itself (Argentina, Colombia) the methodologist
 * speaks with it. Azure, when configured, gives every country its own.
 */
export function juryVoiceFor(personaId: string, country: string): string | null {
  const methodologist = country === "AR" ? "aura-2-antonia-es" : country === "CO" ? "aura-2-gloria-es" : "aura-2-selena-es";
  if (personaId === "measured") return "aura-2-javier-es";
  if (personaId === "skeptic") return methodologist;
  if (personaId === "systems") return "aura-2-aquila-es";
  return null;
}

/**
 * The voice a persona uses in a given language, or null to fall back.
 *
 * Null is a real answer, not a failure: Portuguese has no Aura voice, and the
 * client already knows how to speak through the browser when the server has
 * nothing to offer.
 */
export function voiceFor(
  personaId: string,
  englishVoice: string,
  language: Language,
): string | null {
  if (language.auraSuffix === "en") return englishVoice;
  if (language.auraSuffix === "es") return SPANISH_VOICES[personaId] ?? "aura-2-celeste-es";
  if (language.auraSuffix === "fr") return FRENCH_VOICES[personaId] ?? "aura-2-agathe-fr";
  return null;
}
