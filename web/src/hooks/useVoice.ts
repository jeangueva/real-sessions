import { hasLiveStt } from "@/lib/practice-languages";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  createAuraOutput,
  createSpeechInput,
  createSpeechOutput,
  takeSpeakablePhrases,
  NEUTRAL_VOICE,
  splitJuror,
} from "@/lib/voice";
import type { VoiceProfile } from "@/lib/voice";
import { createDeepgramInput, deepgramInputSupported } from "@/lib/deepgram-input";
import { createPhraseInput } from "@/lib/phrase-input";
import { fetchVoiceConfig } from "@/lib/api";

/**
 * Wires microphone and speaker into the interview loop.
 *
 * The one rule that makes voice usable: the microphone is never open while the
 * interviewer is speaking. Otherwise the browser transcribes the synthesised
 * voice and feeds the interview its own words back.
 */
/**
 * Timings for one exchange, in milliseconds from the start of the session.
 *
 * The clock lives here because this hook holds the only facts that matter:
 * when the synthesised voice actually stopped, and when the microphone opened
 * and closed. The server's generation timings measure something else, and the
 * difference is the candidate's thinking time — the thing being measured.
 */
export interface SpeechTimings {
  interviewerEndedMs: number | null;
  answerStartedMs: number | null;
  answerEndedMs: number | null;
}

/**
 * Silence that ends a turn, in milliseconds.
 *
 * Long on purpose. Someone rehearsing an interview in a language they are
 * still learning pauses to find a word, and being answered mid-thought is
 * worse than waiting another beat — a beat costs a moment, a cut-off costs
 * them the sentence they were building.
 */
const SILENCE_MS = 2000;

/**
 * How long an open microphone waits for a first word before closing itself.
 * Live transcription is billed by the second the line is open, silence
 * included, and a phone left on a desk would otherwise run up a whole session.
 */
export const IDLE_MIC_MS = 45_000;

export function useVoice({
  enabled,
  onFinalAnswer,
  sessionStartedAt,
  voiceProfile = NEUTRAL_VOICE,
  personaId = "",
  language = "en",
  bcp47 = "en-US",
  silenceMs = SILENCE_MS,
  accent = null,
  practiceId = null,
}: {
  enabled: boolean;
  onFinalAnswer: (text: string) => void;
  /** A company practice's id: its speech and microphone are costed to it. */
  practiceId?: string | null;
  /** Epoch ms the session began. All timings are offsets from this. */
  sessionStartedAt: number;
  /**
   * The interviewer archetype's delivery through the browser synthesiser.
   * Only reached when the server has no Deepgram key.
   */
  voiceProfile?: VoiceProfile;
  /**
   * Which interviewer is speaking. Sent to the server, which owns the mapping
   * from a person to a voice — the client never names a model.
   */
  personaId?: string;
  /** What the interview is conducted in. Drives both halves of the voice. */
  language?: string;
  /** The same language as a BCP-47 tag, for the browser synthesiser. */
  bcp47?: string;
  /**
   * How long a pause ends the answer. A thesis exposition runs for minutes
   * with long pauses between slides; two seconds would cut it into pieces.
   */
  silenceMs?: number;
  /** A thesis jury's country, so the voices carry its accent. */
  accent?: string | null;
}) {
  /**
   * Null until the server has said whether live transcription is configured.
   * Deciding before that would either open a socket that gets refused, or fall
   * back to the browser when a better option was available.
   */
  const [live, setLive] = useState<boolean | null>(null);
  /** Whether the live input is Whisper by phrase rather than Deepgram's stream. */
  const [byPhrase, setByPhrase] = useState(false);
  /**
   * Whether the interviewer speaks with a real cloud voice (`true`), the
   * browser's synthesiser (`false`), or `null` while `/api/voice/config` is
   * still loading.
   */
  const [aura, setAura] = useState<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchVoiceConfig()
      .then((config) => {
        if (cancelled) return;
        setLive(config.live && deepgramInputSupported());
        setByPhrase(config.stt === "phrase");
        setAura(config.speech);
      })
      // A failure here means browser speech, which is the safe default.
      .catch(() => {
        if (!cancelled) {
          setLive(false);
          setAura(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const input = useMemo(
    // Languages the live transcription does not hear go to the browser's own.
    () =>
      live && hasLiveStt(language)
        ? (byPhrase ? createPhraseInput : createDeepgramInput)(language, practiceId ?? undefined)
        : createSpeechInput(bcp47),
    [live, byPhrase, language, bcp47, practiceId],
  );
  // Rebuilt when the profile changes, which happens once — when the session
  // reports which interviewer it gave you.
  const output = useMemo(
    () =>
      aura
        ? createAuraOutput(personaId, voiceProfile, bcp47, language, accent, practiceId)
        : createSpeechOutput(bcp47, voiceProfile),
    [
      aura,
      personaId,
      language,
      accent,
      practiceId,
      bcp47,
      voiceProfile.rate,
      voiceProfile.pitch,
      voiceProfile.prefer.join(","),
    ],
  );
  /** Latest output instance, so queued promises never speak on a torn-down output. */
  const outputRef = useRef(output);
  outputRef.current = output;

  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [error, setError] = useState<string | null>(null);
  /** True once the browser has refused to speak for lack of a user gesture. */
  const [blocked, setBlocked] = useState(false);

  /** Text streamed in but not yet handed to the speaker. */
  const pending = useRef("");
  /** Serializes utterances so phrases play in order, never on top of another. */
  const queue = useRef<Promise<void>>(Promise.resolve());
  /**
   * How many phrases are queued or playing. Inferring "speaking" from
   * `speechSynthesis.speaking` flickers false between queued utterances, which
   * re-enabled the microphone mid-turn — exactly the echo case the mic guard
   * exists to prevent.
   */
  const outstanding = useRef(0);
  /**
   * Marks for the exchange in progress. A ref rather than state: nothing
   * renders from these, and making them state would re-render the screen on
   * every microphone event for no visible reason.
   */
  const marks = useRef<SpeechTimings>({
    interviewerEndedMs: null,
    answerStartedMs: null,
    answerEndedMs: null,
  });
  /** The pending end-of-turn timer, so every path can cancel it. */
  const silence = useRef(0);
  /** Read when the timer is armed, so a change applies to the next pause. */
  const silenceRef = useRef(silenceMs);
  silenceRef.current = silenceMs;

  const since = useCallback(
    () => Math.max(0, Date.now() - sessionStartedAt),
    [sessionStartedAt],
  );

  useEffect(() => {
    return () => {
      window.clearTimeout(silence.current);
      window.clearTimeout(idle.current);
      input.stop();
      outputRef.current.cancel();
    };
  }, [input]);

  /**
   * The juror speaking, for a thesis panel. A phrase without a tag is spoken
   * by whoever spoke last, so each one is stamped before it is queued — the
   * output picks the voice per phrase and cannot remember on its own.
   */
  const juror = useRef<string | null>(null);

  /** Bumped whenever a turn is abandoned, so its late callbacks are ignored. */
  const turn = useRef(0);
  /** Closes a microphone left open with nobody speaking. */
  const idle = useRef<number | undefined>(undefined);

  const enqueue = useCallback(
    (raw: string) => {
      const opened = splitJuror(raw).juror;
      if (opened) juror.current = opened;
      const phrase = !opened && juror.current ? `[[${juror.current}]] ${raw}` : raw;
      // A phrase queued behind another is fetched now rather than when its
      // turn comes, so the round trip overlaps with the sentence still
      // playing. Without this every sentence boundary is a half-second gap.
      if (outstanding.current > 0) outputRef.current.prime?.(phrase);
      // The microphone closes while the interviewer talks. Left open it hears
      // the speaker, and live transcription is billed for every second the
      // connection stays up. Whatever it caught is dropped, not submitted.
      if (input.listening) {
        turn.current += 1;
        window.clearTimeout(silence.current);
        window.clearTimeout(idle.current);
        input.stop();
        setListening(false);
      }
      outstanding.current += 1;
      setSpeaking(true);
      queue.current = queue.current
        .then(() => outputRef.current.speak(phrase))
        .then((result) => {
          if (result === "blocked") setBlocked(true);
          outstanding.current -= 1;
          // Only the last phrase in the queue clears the flag.
          if (outstanding.current === 0) {
            setSpeaking(false);
            // The interviewer has stopped talking. Everything after this is
            // the candidate's own time.
            marks.current.interviewerEndedMs = since();
          }
        });
    },
    [since, input],
  );

  const startListening = useCallback(() => {
    if (!enabled || !input.supported || outputRef.current.speaking) return;
    setError(null);
    setTranscript("");
    setListening(true);
    marks.current.answerStartedMs = since();
    marks.current.answerEndedMs = null;

    /**
     * Ends the turn on a pause, the way a person on the other end of a call
     * would.
     *
     * Recognition runs `continuous`, so it never ends on its own — the turn
     * used to close only when someone pressed the button, which is nothing
     * like the interview it is rehearsing for. The timer restarts on every
     * piece of transcript that arrives, so it measures silence since the last
     * word rather than time since the turn began.
     *
     * It only arms once something has been said. Before that, a candidate
     * gathering their thoughts would be answered by an interviewer who heard
     * nothing.
     *
     * `SILENCE_MS` is deliberately long. Cutting someone off mid-sentence
     * because they paused to find a word in a language they are still
     * learning is worse than waiting an extra beat — and this product's
     * whole audience is people pausing to find words in English.
     */
    const mine = ++turn.current;
    // Nobody spoke for a long while: close the line rather than pay for it.
    window.clearTimeout(idle.current);
    idle.current = window.setTimeout(() => {
      if (turn.current === mine) input.stop();
    }, IDLE_MIC_MS);

    const hush = () => {
      window.clearTimeout(idle.current);
      window.clearTimeout(silence.current);
      silence.current = window.setTimeout(() => {
        input.stop();
      }, silenceRef.current);
    };

    input.start({
      onInterim: (text) => {
        if (turn.current !== mine) return;
        setTranscript(text);
        if (text.trim() !== "") hush();
      },
      onFinal: (text) => {
        window.clearTimeout(idle.current);
        if (turn.current !== mine) return;
        window.clearTimeout(silence.current);
        setListening(false);
        marks.current.answerEndedMs = since();
        if (text.trim() !== "") onFinalAnswer(text.trim());
      },
      onError: (message) => {
        window.clearTimeout(idle.current);
        if (turn.current !== mine) return;
        window.clearTimeout(silence.current);
        setError(message);
        setListening(false);
      },
    });
  }, [enabled, input, onFinalAnswer, since]);

  const stopListening = useCallback(() => {
    window.clearTimeout(silence.current);
    input.stop();
    setListening(false);
    // Recognition may deliver its final result after this, but the candidate
    // stopped speaking now. Only set it if the callback has not already.
    if (marks.current.answerEndedMs === null) marks.current.answerEndedMs = since();
  }, [input, since]);

  /**
   * Hands over the marks for the exchange just finished and clears them.
   *
   * Consuming rather than reading is deliberate: a stale mark reused on the
   * next turn would record a duration that never happened, and a wrong timing
   * is worse than a missing one — the missing one drops out of the metric, the
   * wrong one skews every trend built on it.
   */
  const takeTimings = useCallback((): SpeechTimings => {
    const taken = { ...marks.current };
    marks.current = {
      interviewerEndedMs: null,
      answerStartedMs: null,
      answerEndedMs: null,
    };
    return taken;
  }, []);

  /** Feeds streamed text in; complete sentences are spoken as they form. */
  const speakStreamed = useCallback(
    (chunk: string) => {
      if (!enabled || !outputRef.current.supported) return;
      pending.current += chunk;
      const { phrases, rest } = takeSpeakablePhrases(pending.current);
      pending.current = rest;
      for (const phrase of phrases) enqueue(phrase);
    },
    [enabled, enqueue],
  );

  /** Speaks whatever is left once the turn is complete. */
  const flushSpeech = useCallback(() => {
    if (!enabled || !outputRef.current.supported) return;
    const remainder = pending.current.trim();
    pending.current = "";
    if (remainder !== "") enqueue(remainder);
  }, [enabled, enqueue]);

  /**
   * Speaks a full turn on demand. Called from a click, which is what clears
   * Chrome's autoplay block — the first turn streams in before the user has
   * touched anything on this screen, so it can never be spoken automatically.
   */
  const speakNow = useCallback(
    (text: string) => {
      if (!outputRef.current.supported) return;
      setBlocked(false);
      // Clear any previous stalled queue so the user hears the turn right away.
      pending.current = "";
      queue.current = Promise.resolve();
      outstanding.current = 0;
      outputRef.current.cancel();
      const { phrases, rest } = takeSpeakablePhrases(text + " ");
      for (const phrase of phrases) enqueue(phrase);
      if (rest.trim() !== "") enqueue(rest.trim());
    },
    [enqueue],
  );

  const cancelSpeech = useCallback(() => {
    pending.current = "";
    queue.current = Promise.resolve();
    outstanding.current = 0;
    outputRef.current.cancel();
    setSpeaking(false);
  }, []);

  return {
    /** Voice is only offered when both halves exist. */
    supported: input.supported && output.supported,
    /** True once `/api/voice/config` has resolved so we know which output to use. */
    ready: aura !== null,
    /** The jury speaks with a real voice, which a group call can pass on. */
    realVoice: aura === true,
    outputSupported: output.supported,
    inputSupported: input.supported,
    listening,
    speaking,
    transcript,
    error,
    blocked,
    startListening,
    stopListening,
    speakStreamed,
    speakNow,
    flushSpeech,
    cancelSpeech,
    takeTimings,
    /**
     * Live loudness, read once per animation frame by the waveform rather
     * than held in state — sixty re-renders a second of the interview screen
     * would be a high price for a transform.
     *
     * Functions, not values, for the same reason, and because the underlying
     * meter is replaced as elements and streams come and go.
     */
    micLevel: () => input.meter?.level() ?? 0,
    micMeasured: () => input.meter?.measured ?? false,
    voiceLevel: () => outputRef.current.meter?.level() ?? 0,
    voiceMeasured: () => outputRef.current.meter?.measured ?? false,
  };
}
