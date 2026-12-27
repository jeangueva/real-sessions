/**
 * The microphone heard phrase by phrase: cut at each pause, each phrase sent
 * whole to Whisper on the server (POST /api/voice/phrase).
 *
 * Same `SpeechInput` as the Deepgram stream and the browser's own, so the
 * call screen does not know which one it holds. Chosen when the server says
 * `stt: "phrase"`.
 *
 * The pause is found by loudness, on the same meter that draws the bars: a
 * phrase starts when the level stays over a threshold, and ends after
 * SILENCE_MS under it. The recorder runs the whole time and is cut at each
 * pause, so the first syllable of a phrase is never lost waiting for the
 * detector; a cut with no speech in it is thrown away, never sent.
 */
import type { SpeechInput } from "./voice";
import { meterFromStream, UNMEASURED, type LevelMeter } from "./audio-level";
import { deepgramInputSupported, pickMimeType } from "./deepgram-input";

/** Loudness that counts as speech, on the meter's 0–1 scale. */
export const SPEECH_LEVEL = 0.08;
/** This long under the level ends a phrase. */
export const SILENCE_MS = 700;
/** Speech shorter than this is a cough or a click, not a phrase. */
const MIN_SPEECH_MS = 200;
/** A cut with no speech is restarted this often, so silence never piles up. */
const IDLE_CUT_MS = 8_000;
/** A phrase never runs longer than this, so a monologue still gets heard. */
const MAX_PHRASE_MS = 25_000;
const TICK_MS = 50;

/**
 * The pause detector on its own, fed one level per tick: says when a phrase
 * with speech in it has ended and when an empty stretch should be dropped.
 */
export function phraseCutter(options: { level?: number; silenceMs?: number; tickMs?: number } = {}) {
  const threshold = options.level ?? SPEECH_LEVEL;
  const silenceMs = options.silenceMs ?? SILENCE_MS;
  const tick = options.tickMs ?? TICK_MS;
  let elapsed = 0;
  let speech = 0;
  let quiet = 0;
  return {
    /** "phrase" to send the cut, "drop" to throw it away, null to keep recording. */
    push(level: number): "phrase" | "drop" | null {
      elapsed += tick;
      if (level >= threshold) {
        speech += tick;
        quiet = 0;
      } else quiet += tick;
      const heard = speech >= MIN_SPEECH_MS;
      const verdict = heard && (quiet >= silenceMs || elapsed >= MAX_PHRASE_MS) ? "phrase" : !heard && elapsed >= IDLE_CUT_MS ? "drop" : null;
      if (verdict) elapsed = speech = quiet = 0;
      return verdict;
    },
    /** Whether the stretch so far has speech in it worth sending. */
    get heard() {
      return speech >= MIN_SPEECH_MS;
    },
  };
}

async function transcribe(blob: Blob, language: string, practiceId?: string): Promise<string> {
  const query = new URLSearchParams({ language, ...(practiceId ? { practiceId } : {}) });
  const response = await fetch(`/api/voice/phrase?${query}`, {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": blob.type.split(";")[0] || "audio/webm" },
    body: blob,
  });
  if (!response.ok) throw new Error(String(response.status));
  return String(((await response.json()) as { text?: string }).text ?? "").trim();
}

export function createPhraseInput(language = "es", practiceId?: string): SpeechInput {
  if (!deepgramInputSupported()) {
    return { supported: false, listening: false, meter: UNMEASURED, start: () => undefined, stop: () => undefined };
  }

  let listening = false;
  let stream: MediaStream | null = null;
  let meter: LevelMeter = UNMEASURED;
  let timer: ReturnType<typeof setInterval> | null = null;
  let settled = "";
  /** Phrases are transcribed in parallel but join the text in the order spoken. */
  let queue: Promise<void> = Promise.resolve();

  const teardown = () => {
    listening = false;
    if (timer) clearInterval(timer);
    timer = null;
    meter.stop();
    meter = UNMEASURED;
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
  };
  /** Set by start(): ends the turn once the last phrase is in. */
  let finishTurn: () => void = () => undefined;

  return {
    supported: true,
    get meter() {
      return meter;
    },
    get listening() {
      return listening;
    },

    start(handlers) {
      if (listening) return;
      listening = true;
      settled = "";
      queue = Promise.resolve();
      const mime = pickMimeType();
      if (!mime) {
        listening = false;
        handlers.onError("This browser cannot record audio.");
        return;
      }
      let failed = false;

      /** Starts a cut; whether it goes up is decided when it is cut. */
      const record = () => {
        const media = new MediaRecorder(stream!, { mimeType: mime });
        const parts: Blob[] = [];
        let send = false;
        let stopped: () => void = () => undefined;
        const done = new Promise<void>((resolve) => (stopped = resolve));
        media.ondataavailable = (event) => event.data.size > 0 && parts.push(event.data);
        media.onstop = () => {
          stopped();
          if (!send || parts.length === 0) return;
          const text = transcribe(new Blob(parts, { type: mime }), language, practiceId);
          queue = queue.then(async () => {
            try {
              const words = await text;
              if (words) settled = `${settled} ${words}`.trim();
              handlers.onInterim(settled);
            } catch {
              if (!failed) handlers.onError("Lost the connection to the transcription service.");
              failed = true;
            }
          });
        };
        media.start();
        return {
          /** Resolves once the cut's audio is queued (or dropped). */
          cut(keep: boolean): Promise<void> {
            send = keep;
            if (media.state === "inactive") return Promise.resolve();
            media.stop();
            return done;
          },
        };
      };
      let stopCurrent: () => Promise<void> = () => Promise.resolve();

      navigator.mediaDevices
        .getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
        .then((granted) => {
          if (!listening) {
            granted.getTracks().forEach((track) => track.stop());
            return;
          }
          stream = granted;
          meter = meterFromStream(granted);
          const cutter = phraseCutter();
          let current = record();
          const finish = (keep: boolean) => {
            current.cut(keep);
            current = record();
          };
          timer = setInterval(() => {
            const verdict = cutter.push(meter.level());
            if (verdict) finish(verdict === "phrase");
          }, TICK_MS);
          // stop() hands the last stretch over through this.
          stopCurrent = () => current.cut(cutter.heard);
        })
        .catch(() => {
          teardown();
          handlers.onError("Microphone access was blocked. Allow it in your browser to speak.");
        });

      finishTurn = () => {
        const last = stopCurrent();
        if (timer) clearInterval(timer);
        timer = null;
        // The last cut's audio first, then every phrase still in flight; the
        // tracks are released only after the recorder has let go of them.
        void last.then(() => queue).then(() => {
          teardown();
          handlers.onFinal(settled.trim());
        });
        listening = false;
      };
    },

    stop() {
      if (!listening) return;
      finishTurn();
    },
  };

}
