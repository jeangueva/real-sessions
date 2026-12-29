import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight, Check, PhoneCall, X } from "lucide-react";
import { Action } from "@/design-system";
import { DEMO_PANEL, DEMO_RESULTS } from "./demo-data";

/**
 * One practice from start to finish, on the company page: the call, its
 * score, the advice, the progress and what to practise next.
 *
 * The visitor picks the agent's reply, and everything after follows from it,
 * because that is the product's claim: the score comes from what was said.
 * It uses the demo team's own result, the same steps and arithmetic as the
 * real one, and calls no API.
 */

const STEPS = ["Llamada", "Nota", "Consejo", "Avance", "Sigue"] as const;

const CALL = DEMO_RESULTS[0]!;
const CONFIRM = "s5";

const REPLIES = [
  { confirms: false, text: CALL.transcript[7]!.text, customer: CALL.transcript[8]!.text },
  { confirms: true, text: "Entonces quedamos en 300 soles este viernes. ¿Me lo confirma, señora Rosa?", customer: "Sí, el viernes le pago los 300." },
];

/** The demo call's result, given how the agent answered the offer. */
export function resultFor(confirms: boolean) {
  const steps = CALL.evaluation.mustSay.map((step) =>
    step.id === CONFIRM && confirms ? { ...step, hit: true, quote: "quedamos en 300 soles este viernes. ¿Me lo confirma", note: null } : step,
  );
  const done = steps.filter((step) => step.hit).length;
  return { steps, done, score: Math.round((done / steps.length) * 100), missed: steps.find((step) => !step.hit)! };
}

export function GuidedDemo() {
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const answer = useRef<HTMLDivElement>(null);
  const opened = useRef(false);

  // What was pressed is replaced by what comes next, so focus goes there;
  // never on arrival, which would pull the page down to the demo.
  useEffect(() => {
    if (!opened.current) return;
    (step === 0 && picked !== null ? answer : heading).current?.focus({ preventScroll: true });
  }, [step, picked]);

  const reply = REPLIES[picked ?? 0]!;
  const result = resultFor(reply.confirms);
  const first = CALL.progress!.first;
  const team = DEMO_PANEL.progress!;

  const go = (next: number) => {
    opened.current = true;
    setStep(next);
  };
  const restart = () => {
    setPicked(null);
    go(0);
  };

  const title = "text-lg font-semibold text-cream-bright outline-none";

  return (
    // Not a ScreenFrame: that one is a picture, hidden from screen readers.
    <div className="overflow-hidden rounded-card bg-surface-card ring-1 ring-line">
      <ol className="grid grid-cols-5 border-b border-[color:var(--line)]" aria-label="Pasos de la práctica">
        {STEPS.map((name, index) => (
          <li key={name}>
            <button
              type="button"
              // Nothing to score until the visitor has answered the customer.
              disabled={picked === null && index > 0}
              aria-current={index === step ? "step" : undefined}
              onClick={() => go(index)}
              className={`focus-ring flex min-h-14 w-full flex-col items-center justify-center gap-0.5 border-b-2 py-2 text-xs font-semibold tracking-tight transition-colors disabled:cursor-not-allowed sm:text-sm ${
                index === step ? "border-accent text-cream-bright" : "border-transparent text-cream-dim enabled:hover:text-cream-bright"
              }`}
            >
              <span className={`tabular-nums ${index === step ? "text-accent-text" : ""}`}>{index + 1}</span>
              {name}
            </button>
          </li>
        ))}
      </ol>

      <div className="flex min-h-[29rem] flex-col p-5 sm:min-h-[27rem] sm:p-6">
        {step === 0 && (
          <>
            <h3 ref={heading} tabIndex={-1} className={title}>¿Qué le responderías a Rosa?</h3>
            <p className="mt-1 text-sm text-cream-dim">Ana llama por dos cuotas vencidas. Ya saludó y validó la identidad.</p>
            <div className="mt-4 flex flex-col gap-3 text-sm">
              <Bubble who="Ana, agente" mine text={CALL.transcript[5]!.text} />
              <Bubble who="Rosa, cliente simulada" text={CALL.transcript[6]!.text} />
              {picked === null ? (
                <div className="mt-1 flex flex-col gap-2" role="group" aria-label="Elige la respuesta de Ana">
                  {REPLIES.map((option, index) => (
                    <button
                      key={option.text}
                      type="button"
                      onClick={() => {
                        opened.current = true;
                        setPicked(index);
                      }}
                      className="focus-ring rounded-2xl px-4 py-3 text-left text-cream-bright shadow-[inset_0_0_0_1.5px_rgb(var(--accent)/0.6)] transition-colors hover:bg-surface-lift"
                    >
                      {option.text}
                    </button>
                  ))}
                </div>
              ) : (
                <div ref={answer} tabIndex={-1} className="flex flex-col gap-3 outline-none">
                  <Bubble who="Ana, agente" mine text={reply.text} />
                  <Bubble who="Rosa, cliente simulada" text={reply.customer} />
                </div>
              )}
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 ref={heading} tabIndex={-1} className={title}>Cumplió {result.done} de {result.steps.length} pasos del guion</h3>
                <p className="mt-1 text-sm text-cream-dim">Un paso solo cuenta si el agente dijo la frase.</p>
              </div>
              <p className="text-4xl font-semibold tabular-nums text-cream-bright" aria-label={`Puntaje ${result.score} de 100`}>{result.score}</p>
            </div>
            <ul className="mt-4 flex flex-col gap-2.5 text-sm">
              {result.steps.map((item) => (
                <li key={item.id} className="flex gap-3">
                  {item.hit ? <Check aria-label="Cumplido" className="mt-0.5 h-4 w-4 shrink-0 text-grow-text" /> : <X aria-label="Faltó" className="mt-0.5 h-4 w-4 shrink-0 text-step-text" />}
                  <div>
                    <p className="text-cream-bright">{item.text}</p>
                    {item.id === CONFIRM && item.quote && <p className="mt-0.5 text-cream-dim">Dijo: “{item.quote}”</p>}
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}

        {step === 2 && (
          <>
            <h3 ref={heading} tabIndex={-1} className={title}>Qué corregir</h3>
            <p className="mt-4 text-sm font-semibold text-step-text">Faltó: {result.missed.text}</p>
            <p className="mt-1 text-sm text-cream-dim">
              {reply.confirms ? "Rosa confirmó los 300 soles, pero los otros 460 quedaron sin fecha." : result.missed.note}
            </p>
            <p className="mt-5 rounded-2xl bg-surface-lift px-4 py-3 text-base text-cream-bright">
              <span className="block text-xs font-semibold text-accent-text">Podría decir</span>
              {reply.confirms ? "“Y los 460 soles que faltan, ¿los dejamos para el 31, señora Rosa?”" : `“${REPLIES[1]!.text}”`}
            </p>
          </>
        )}

        {step === 3 && (
          <>
            <h3 ref={heading} tabIndex={-1} className={title}>Antes y después</h3>
            <dl className="mt-4 grid gap-3 sm:grid-cols-2">
              <Change who="Ana, en esta llamada" from={first} to={result.score} />
              <Change who="Todo su equipo, en 30 días" from={team.first} to={team.last} />
            </dl>
            <p className="mt-4 text-sm text-cream-dim">
              Se compara el primer intento con el último en la misma llamada y con el mismo guion. El jefe lo ve por persona y por equipo.
            </p>
          </>
        )}

        {step === 4 && (
          <>
            <h3 ref={heading} tabIndex={-1} className={title}>La siguiente práctica de Ana</h3>
            <div className="mt-4 rounded-2xl bg-surface-lift p-4">
              <p className="flex items-center gap-2 text-base font-semibold text-cream-bright">
                <PhoneCall aria-hidden className="h-4 w-4 text-accent-text" />
                Promesa de pago
              </p>
              <p className="mt-1 text-sm text-cream-dim">Esta vez no te olvides de: {result.missed.text}</p>
            </div>
            <p className="mt-4 text-sm text-cream-dim">Repite la llamada hasta cumplir el guion completo. Después pasa a la siguiente que tenga asignada.</p>
            <Link to="/empresas/demo" className="focus-ring mt-5 inline-flex items-center gap-1 self-start rounded-full text-sm font-semibold text-accent-text">
              Ver lo que ve el jefe
              <ArrowRight aria-hidden className="h-4 w-4" />
            </Link>
          </>
        )}

        <div className="mt-auto flex items-center justify-between gap-3 pt-6">
          {step > 0 ? (
            <button type="button" onClick={() => go(step - 1)} className="focus-ring inline-flex min-h-11 items-center gap-1.5 rounded-full text-sm font-semibold text-cream-dim hover:text-cream-bright">
              <ArrowLeft aria-hidden className="h-4 w-4" />
              Atrás
            </button>
          ) : (
            <span className="text-xs text-cream-dim">{picked === null ? "Elige una respuesta para seguir." : "En Mockio, esta llamada es por voz."}</span>
          )}
          {step === STEPS.length - 1 ? (
            <Action onClick={restart} className="px-5 py-2.5 text-sm">Probar otra respuesta</Action>
          ) : (
            (step > 0 || picked !== null) && (
              <Action withArrow onClick={() => go(step + 1)} className="px-5 py-2.5 text-sm">
                {["Ver la nota", "Ver el consejo", "Ver el avance", "Ver qué sigue"][step]}
              </Action>
            )
          )}
        </div>
      </div>
    </div>
  );
}

function Bubble({ who, text, mine = false }: { who: string; text: string; mine?: boolean }) {
  return (
    <div className={`max-w-[88%] rounded-2xl px-4 py-2.5 ${mine ? "self-end bg-accent-soft" : "self-start bg-surface-lift"}`}>
      <p className="text-xs font-semibold text-cream-dim">{who}</p>
      <p className="mt-0.5 text-cream-bright">{text}</p>
    </div>
  );
}

function Change({ who, from, to }: { who: string; from: number; to: number }) {
  return (
    <div className="rounded-2xl bg-surface-lift p-4">
      <dt className="text-sm text-cream-dim">{who}</dt>
      <dd className="mt-1 flex flex-wrap items-baseline gap-x-2 tabular-nums">
        <span className="whitespace-nowrap text-2xl font-semibold text-cream-bright">{from} → {to}</span>
        <span className="text-sm font-semibold text-grow-text">+{to - from} puntos</span>
      </dd>
    </div>
  );
}
