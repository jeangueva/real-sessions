/**
 * Every language a rehearsal can run in, in the client.
 *
 * Mirrors `src/languages.ts` on the server, which owns the prompts and the
 * transcription. The interface itself is translated into the first four only;
 * the rest are languages to practise in, not to read the app in.
 */
export const PRACTICE_LANGUAGES = [
  { id: "es", label: "Español", bcp47: "es-PE", liveStt: true },
  { id: "en", label: "English", bcp47: "en-US", liveStt: true },
  { id: "pt", label: "Português", bcp47: "pt-BR", liveStt: true },
  { id: "fr", label: "Français", bcp47: "fr-FR", liveStt: true },
  { id: "de", label: "Deutsch", bcp47: "de-DE", liveStt: true },
  { id: "it", label: "Italiano", bcp47: "it-IT", liveStt: true },
  { id: "zh", label: "中文（普通话）", bcp47: "zh-CN", liveStt: true },
  { id: "ja", label: "日本語", bcp47: "ja-JP", liveStt: true },
  { id: "ko", label: "한국어", bcp47: "ko-KR", liveStt: true },
  { id: "hi", label: "हिन्दी", bcp47: "hi-IN", liveStt: true },
  // No live transcription upstream: the browser listens instead.
  { id: "ar", label: "العربية", bcp47: "ar-SA", liveStt: false },
  { id: "sw", label: "Kiswahili", bcp47: "sw-KE", liveStt: false },
] as const;

export type PracticeLanguageId = (typeof PRACTICE_LANGUAGES)[number]["id"];

const BY_ID = new Map<string, (typeof PRACTICE_LANGUAGES)[number]>(PRACTICE_LANGUAGES.map((entry) => [entry.id, entry]));

export function isPracticeLanguage(value: unknown): value is PracticeLanguageId {
  return typeof value === "string" && BY_ID.has(value);
}

/** The language's own name, for pickers. */
export function practiceLanguageLabel(id: string): string {
  return BY_ID.get(id)?.label ?? id;
}

export function practiceBcp47(id: string): string {
  return BY_ID.get(id)?.bcp47 ?? "en-US";
}

/** Whether the server's live transcription hears this language. */
export function hasLiveStt(id: string): boolean {
  return BY_ID.get(id)?.liveStt ?? true;
}
