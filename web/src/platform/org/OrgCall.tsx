import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Mic, PhoneCall, PhoneOff, Send } from "lucide-react";
import { Action, Notice } from "@/design-system";
import { useVoice } from "@/hooks/useVoice";
import { practiceBcp47 } from "@/lib/practice-languages";
import {
  answerPractice,
  fetchMyAssignments,
  finishPractice,
  OrgApiError,
  startPractice,
  type AssignedPractice,
  type CallState,
} from "@/lib/org-api";

/**
 * A practice call, made for a phone held in one hand.
 *
 * The customer speaks, the microphone opens by itself when they stop, and
 * the employee's turn ends after a pause. The microphone is never open
 * while the customer is talking (see useVoice), so the customer is not
 * transcribed as the employee. Typing is there for when the browser cannot
 * listen.
 */
export function OrgCall() {
  const { assignmentId = "" } = useParams();
  const navigate = useNavigate();
  const [assigned, setAssigned] = useState<AssignedPractice | null>(null);
  const [call, setCall] = useState<CallState | null>(null);
  const [practiceId, setPracticeId] = useState<string | null>(null);
  const [busy, setBusy] = useState<"start" | "answer" | "finish" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const startedAt = useRef(Date.now());
  /** Seconds the employee's microphone carried their speech, for words per minute. */
  const spoken = useRef(0);
  const callRef = useRef<CallState | null>(null);
  callRef.current = call;

  useEffect(() => {
    fetchMyAssignments()
      .then(({ assignments }) => {
        const found = assignments.find((row) => row.assignmentId === Number(assignmentId));
        if (found) setAssigned(found);
        else setError("Esta práctica no está asignada a tu equipo.");
      })
      .catch((caught) => setError(caught instanceof OrgApiError ? caught.message : "No se pudo cargar la práctica."));
  }, [assignmentId]);

  const scenario = assigned?.scenario ?? null;
  const language = scenario?.language ?? "es";

  const sendRef = useRef<(text: string) => void>(() => {});
  const voice = useVoice({
    enabled: Boolean(call) && !call?.complete,
    sessionStartedAt: startedAt.current,
    personaId: scenario?.persona ?? "customer-f",
    language,
    bcp47: practiceBcp47(language),
    practiceId,
    onFinalAnswer: (text) => sendRef.current(text),
  });

  const lastLine = call?.messages.at(-1);

  const send = useCallback(
    async (text: string) => {
      const current = callRef.current;
      const answer = text.trim();
      if (!current || !answer || busy) return;
      const timings = voice.takeTimings();
      if (timings.answerStartedMs !== null && timings.answerEndedMs !== null && timings.answerEndedMs > timings.answerStartedMs) {
        spoken.current += (timings.answerEndedMs - timings.answerStartedMs) / 1000;
      }
      setBusy("answer");
      setError(null);
      setCall({ ...current, messages: [...current.messages, { role: "user", text: answer }] });
      try {
        const next = await answerPractice(current.token, answer);
        setCall(next);
        const reply = next.messages.at(-1);
        if (reply?.role === "assistant") voice.speakNow(reply.text);
      } catch (caught) {
        setCall(current);
        setError(caught instanceof OrgApiError ? caught.message : "El cliente no respondió. Intenta de nuevo.");
      } finally {
        setBusy(null);
      }
    },
    [busy, voice],
  );
  sendRef.current = (text) => void send(text);

  // The microphone opens by itself once the customer has finished speaking.
  useEffect(() => {
    if (!call || call.complete || busy || voice.speaking || voice.listening || !voice.inputSupported) return;
    if (lastLine?.role !== "assistant") return;
    const timer = window.setTimeout(() => voice.startListening(), 250);
    return () => window.clearTimeout(timer);
  }, [call, busy, voice.speaking, voice.listening, voice.inputSupported, lastLine, voice.startListening]);

  const dial = async () => {
    if (!assigned) return;
    setBusy("start");
    setError(null);
    try {
      const started = await startPractice(assigned.assignmentId);
      setPracticeId(started.practiceId);
      setCall(started);
      startedAt.current = Date.now();
      const first = started.messages.at(-1);
      if (first) voice.speakNow(first.text);
    } catch (caught) {
      setError(caught instanceof OrgApiError ? caught.message : "No se pudo empezar la llamada.");
    } finally {
      setBusy(null);
    }
  };

  const hangUp = async () => {
    if (!call) return;
    voice.cancelSpeech();
    if (voice.listening) voice.stopListening();
    if (!call.messages.some((turn) => turn.role === "user")) {
      navigate("/app/empresa");
      return;
    }
    setBusy("finish");
    setError(null);
    try {
      const { practice } = await finishPractice(call.token, spoken.current > 0 ? Math.round(spoken.current) : null);
      navigate(`/app/empresa/resultado/${practice.id}`, { replace: true });
    } catch (caught) {
      setError(caught instanceof OrgApiError ? caught.message : "No se pudo preparar el resultado. Intenta de nuevo.");
      setBusy(null);
    }
  };

  return (
    <main className="mx-auto flex min-h-[calc(100dvh-4rem)] w-full max-w-lg flex-col px-4 pb-6 pt-4">
      {scenario && (
        <header>
          <p className="text-xs font-semibold uppercase tracking-wide text-accent-text">Práctica de llamada</p>
          <h1 className="mt-1 text-xl font-semibold text-cream-bright">{scenario.title}</h1>
          {!call && <p className="mt-2 text-sm text-cream-dim">{scenario.brief}</p>}
        </header>
      )}

      {!call && scenario && (
        <section className="mt-5 flex flex-col gap-4">
          <div className="rounded-xl bg-surface-lift p-4">
            <p className="text-sm font-semibold text-cream-bright">Tu objetivo</p>
            <p className="mt-1 text-sm text-cream-dim">{scenario.goal}</p>
          </div>
          {scenario.checks.length > 0 && (
            <div className="rounded-xl bg-surface-lift p-4">
              <p className="text-sm font-semibold text-cream-bright">Lo que se revisa en tu llamada</p>
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-cream-dim">
                {scenario.checks.map((check) => (
                  <li key={check}>{check}</li>
                ))}
              </ol>
            </div>
          )}
          <Action className="mt-2 w-full py-4 text-lg" onClick={() => void dial()} disabled={busy === "start"}>
            <PhoneCall aria-hidden className="h-5 w-5" />
            {busy === "start" ? "Llamando…" : "Llamar al cliente"}
          </Action>
        </section>
      )}

      {call && (
        <>
          <ol className="mt-4 flex flex-1 flex-col gap-3 overflow-y-auto" aria-live="polite">
            {call.messages.map((turn, index) => (
              <li
                key={index}
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-[15px] leading-snug ${
                  turn.role === "assistant" ? "self-start bg-surface-lift text-cream-bright" : "self-end bg-accent-soft text-cream-bright"
                }`}
              >
                <span className="sr-only">{turn.role === "assistant" ? "Cliente: " : "Tú: "}</span>
                {turn.text}
              </li>
            ))}
            {voice.listening && voice.transcript && (
              <li className="max-w-[85%] self-end rounded-2xl bg-accent-soft/40 px-4 py-3 text-[15px] italic text-cream-dim">{voice.transcript}</li>
            )}
          </ol>

          <div className="sticky bottom-0 mt-3 flex flex-col gap-3 bg-surface-deep pt-2">
            <p className="text-center text-sm text-cream-dim" role="status">
              {busy === "answer"
                ? "El cliente está pensando…"
                : busy === "finish"
                  ? "Revisando tu llamada…"
                  : voice.speaking
                    ? "El cliente está hablando…"
                    : voice.listening
                      ? "Te escucho. Habla con normalidad."
                      : call.complete
                        ? "Llegaste al final de la llamada. Cuelga para ver tu resultado."
                        : voice.inputSupported
                          ? "Toca el micrófono para hablar."
                          : "Escribe tu respuesta."}
            </p>
            {voice.blocked && lastLine?.role === "assistant" && (
              <Notice tone="info">
                Tu navegador pausó el audio.{" "}
                <button type="button" className="focus-ring underline" onClick={() => voice.speakNow(lastLine.text)}>
                  Escuchar al cliente
                </button>
              </Notice>
            )}
            {!call.complete && (
              <form
                className="flex items-center gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  const text = typed;
                  setTyped("");
                  void send(text);
                }}
              >
                {voice.inputSupported && (
                  <button
                    type="button"
                    aria-label={voice.listening ? "Terminar mi turno" : "Hablar"}
                    onClick={() => (voice.listening ? voice.stopListening() : voice.startListening())}
                    disabled={voice.speaking || busy !== null}
                    className={`focus-ring flex h-14 w-14 shrink-0 items-center justify-center rounded-full transition-transform active:scale-95 disabled:opacity-40 ${
                      voice.listening ? "bg-accent text-accent-ink" : "bg-surface-lift text-cream-bright"
                    }`}
                  >
                    <Mic aria-hidden className="h-6 w-6" />
                  </button>
                )}
                <input
                  className="field-control min-w-0 flex-1 text-cream-bright"
                  placeholder="O escribe aquí…"
                  value={typed}
                  onChange={(event) => setTyped(event.target.value)}
                  disabled={busy !== null}
                  aria-label="Tu respuesta"
                />
                <button type="submit" aria-label="Enviar" disabled={!typed.trim() || busy !== null} className="focus-ring flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-surface-lift text-cream-bright disabled:opacity-40">
                  <Send aria-hidden className="h-5 w-5" />
                </button>
              </form>
            )}
            <Action tone="quiet" className="w-full py-3.5" onClick={() => void hangUp()} disabled={busy === "finish"}>
              <PhoneOff aria-hidden className="h-5 w-5 text-step-text" />
              {busy === "finish" ? "Revisando…" : "Colgar y ver mi resultado"}
            </Action>
          </div>
        </>
      )}

      {error && (
        <p role="alert" className="mt-3 text-sm text-step-text">
          {error}
        </p>
      )}
    </main>
  );
}
