/**
 * Which voices to try for one phrase, in order.
 *
 * The speak route walks this list and answers with the first voice that
 * comes through; when every one fails, the client speaks through the
 * browser, as it always has. Kept apart from the route so the order — the
 * thing the company line's costs depend on — is tested on its own.
 *
 * With Kokoro configured (the company line's stack):
 *   Azure for a thesis jury's accent → Kokoro → WaveNet → Aura-2.
 * Without it, what Mockio did before, plus WaveNet for languages Aura lacks:
 *   Azure → Aura-2 → Google (Neural2 for Portuguese and French, else WaveNet).
 */
import type { SpeechVendor } from "../usage.js";

export type SpeechCandidate =
  | { vendor: "azure"; voice: unknown }
  | { vendor: "kokoro"; voice: string }
  | { vendor: "wavenet" | "google"; voice: { name: string; languageCode: string } }
  | { vendor: "deepgram"; voice: string };

export interface SpeechChainInput {
  /** Azure's voice for a jury's country, already resolved, or null. */
  azure: unknown | null;
  kokoro: string | null;
  wavenet: { name: string; languageCode: string } | null;
  /** The legacy Google voice (Neural2) for a language Aura lacks, or null. */
  google: { name: string; languageCode: string } | null;
  /** Aura-2's voice for the persona, the jury's or null. */
  aura: string | null;
  kokoroOn: boolean;
}

export function speechChain(input: SpeechChainInput): SpeechCandidate[] {
  const out: SpeechCandidate[] = [];
  if (input.azure) out.push({ vendor: "azure", voice: input.azure });
  if (input.kokoroOn) {
    if (input.kokoro) out.push({ vendor: "kokoro", voice: input.kokoro });
    if (input.wavenet) out.push({ vendor: "wavenet", voice: input.wavenet });
    if (input.aura) out.push({ vendor: "deepgram", voice: input.aura });
    return out;
  }
  if (input.aura) {
    out.push({ vendor: "deepgram", voice: input.aura });
    return out;
  }
  const google = input.google ?? input.wavenet;
  if (google) out.push({ vendor: input.google ? "google" : "wavenet", voice: google });
  return out;
}

export const VENDOR_OF: Record<SpeechCandidate["vendor"], SpeechVendor> = {
  azure: "azure",
  kokoro: "kokoro",
  wavenet: "wavenet",
  google: "google",
  deepgram: "deepgram",
};
