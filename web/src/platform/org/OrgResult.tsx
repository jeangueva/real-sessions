import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Check, PhoneCall, X } from "lucide-react";
import { Panel } from "@/design-system";
import { fetchPractice, OrgApiError, type NextPractice, type PracticeResult } from "@/lib/org-api";

const PACE: Record<NonNullable<PracticeResult["evaluation"]["pace"]>, string> = {
  slow: "algo lento para una llamada",
  good: "buen ritmo para una llamada",
  fast: "rápido: el cliente puede perderse",
};

/** One practice's result: what the employee sees, and what their manager opens from the panel. */
export function OrgResult() {
  const { id = "" } = useParams();
  const [practice, setPractice] = useState<PracticeResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setPractice(null);
    fetchPractice(Number(id))
      .then(({ practice }) => setPractice(practice))
      .catch((caught) => setError(caught instanceof OrgApiError ? caught.message : "No se pudo cargar el resultado."));
  }, [id]);

  if (error) return <main className="mx-auto max-w-lg px-4 py-6 text-sm text-step-text" role="alert">{error}</main>;
  if (!practice) return <main className="mx-auto max-w-lg px-4 py-6 text-sm text-cream-dim">Cargando…</main>;
  return <ResultView practice={practice} back={{ to: "/app/empresa", label: "Volver a mis prácticas" }} callLink={(assignmentId) => `/app/empresa/llamada/${assignmentId}`} />;
}

/** One result, drawn from its data: the app and the public demo share it. */
export function ResultView({ practice, back, callLink }: {
  practice: PracticeResult;
  back?: { to: string; label: string };
  /** Where a practice is started; without it, as in the demo, the next one is only described. */
  callLink?: (assignmentId: number) => string;
}) {
  const { evaluation } = practice;

  return (
    <main className="mx-auto flex w-full max-w-lg flex-col gap-4 px-4 pb-10 pt-4">
      <header className="flex items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-accent-text">Tu resultado</p>
          <p className="mt-1 text-sm text-cream-dim">{new Date(practice.createdAt).toLocaleString("es-PE", { dateStyle: "medium", timeStyle: "short" })}</p>
        </div>
        <p className="text-5xl font-semibold tabular-nums text-cream-bright" aria-label={`Puntaje ${practice.score} de 100`}>
          {practice.score}
        </p>
      </header>
      <p className={`rounded-xl px-4 py-3 text-sm font-semibold ${practice.ready ? "bg-grow-soft text-grow-text" : "bg-step-soft text-step-text"}`}>
        {practice.ready ? "Lista para atender: cumpliste todos los pasos sin decir nada prohibido." : "Todavía no: revisa los pasos que faltaron y vuelve a intentarlo."}
      </p>
      {practice.progress && (
        <p className="text-sm tabular-nums text-cream-dim">
          Tu primer intento en esta llamada: {practice.progress.first}. Ahora: <span className="font-semibold text-cream-bright">{practice.progress.last}</span>.
        </p>
      )}
      <p className="text-[15px] text-cream-bright">{evaluation.summary}</p>

      <Panel className="p-5">
        <h2 className="text-base font-semibold text-cream-bright">Pasos del guion</h2>
        <ul className="mt-3 flex flex-col gap-3">
          {evaluation.mustSay.map((item) => (
            <li key={item.id} className="flex gap-3">
              {item.hit ? <Check aria-label="Cumplido" className="mt-0.5 h-5 w-5 shrink-0 text-grow-text" /> : <X aria-label="Faltó" className="mt-0.5 h-5 w-5 shrink-0 text-step-text" />}
              <div className="text-sm">
                <p className="text-cream-bright">{item.text}</p>
                {item.quote && <p className="mt-1 text-cream-dim">Dijiste: “{item.quote}”</p>}
                {item.note && <p className="mt-1 text-cream-faint">{item.note}</p>}
              </div>
            </li>
          ))}
        </ul>
        {evaluation.mustNotSay.some((item) => item.hit) && (
          <>
            <h3 className="mt-5 text-sm font-semibold text-step-text">Lo que no se debe decir</h3>
            <ul className="mt-2 flex flex-col gap-2">
              {evaluation.mustNotSay.filter((item) => item.hit).map((item) => (
                <li key={item.id} className="text-sm">
                  <p className="text-cream-bright">{item.text}</p>
                  {item.quote && <p className="mt-1 text-cream-dim">Dijiste: “{item.quote}”</p>}
                </li>
              ))}
            </ul>
          </>
        )}
      </Panel>

      {evaluation.wordsPerMinute !== null && (
        <Panel className="p-5">
          <h2 className="text-base font-semibold text-cream-bright">Ritmo</h2>
          <p className="mt-1 text-sm text-cream-dim">
            <span className="text-cream-bright tabular-nums">{evaluation.wordsPerMinute}</span> palabras por minuto
            {evaluation.pace ? `: ${PACE[evaluation.pace]}.` : "."}
          </p>
        </Panel>
      )}

      <Panel className="p-5">
        <h2 className="text-base font-semibold text-cream-bright">Para la próxima</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-cream-dim">
          {evaluation.improvements.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        <p className="mt-3 rounded-xl bg-surface-lift px-4 py-3 text-sm text-cream-bright">
          <span className="block text-xs font-semibold text-accent-text">Podrías decir</span>“{evaluation.suggestedReply}”
        </p>
      </Panel>

      {practice.next && <Next next={practice.next} callLink={callLink} />}

      <details className="rounded-xl bg-surface-card p-4">
        <summary className="cursor-pointer text-sm font-semibold text-cream-bright">Transcripción de la llamada</summary>
        <ol className="mt-3 flex flex-col gap-2 text-sm">
          {practice.transcript.map((turn, index) => (
            <li key={index} className={turn.role === "assistant" ? "text-cream-dim" : "text-cream-bright"}>
              <span className="font-semibold">{turn.role === "assistant" ? "Cliente" : "Agente"}:</span> {turn.text}
            </li>
          ))}
        </ol>
      </details>

      {back && (
        <Link to={back.to} className="focus-ring self-start rounded-full px-1 text-sm font-semibold text-accent-text">
          {back.label}
        </Link>
      )}
    </main>
  );
}

/** The one thing to do after reading a result. */
function Next({ next, callLink }: { next: NextPractice; callLink?: (assignmentId: number) => string }) {
  return (
    <Panel className="p-5">
      <h2 className="text-base font-semibold text-cream-bright">Tu siguiente práctica</h2>
      <p className="mt-2 text-[15px] font-semibold text-cream-bright">{next.title}</p>
      {next.focus && (
        <p className="mt-1 text-sm text-cream-dim">
          {next.focus.kind === "missed" ? "Esta vez no te olvides de: " : "Esta vez evita: "}
          {next.focus.item}
        </p>
      )}
      {callLink && (
        <Link
          to={callLink(next.assignmentId)}
          className="focus-ring mt-4 inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink transition-transform active:scale-[0.97]"
        >
          <PhoneCall aria-hidden className="h-4 w-4" />
          {next.kind === "repeat" ? "Repetir esta llamada" : "Practicar esta llamada"}
        </Link>
      )}
    </Panel>
  );
}
