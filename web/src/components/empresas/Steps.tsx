import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Check, Link2, X } from "lucide-react";

/**
 * How a team starts, as a row of four moments. Each shows the thing itself
 * (the script, the link, the call, the result) on a flat colour, so the row
 * is read by looking and the words only name it.
 */

const WAVE = [5, 10, 16, 8, 13, 18, 9, 14, 6, 11, 5];
const paper = "rounded-2xl bg-white p-4 text-sm text-accent-ink shadow-[0_12px_28px_-12px_rgba(46,45,42,0.35)]";

const STEPS: { title: string; body: string; ground: string; art: ReactNode }[] = [
  {
    title: "Pega tu guion.",
    body: "Mockio arma los escenarios: qué debe decir el agente y qué no debe decir nunca.",
    ground: "bg-[#F9C9B4]",
    art: (
      <div className={`${paper} w-60 space-y-2.5`}>
        {[["Saluda y dice la empresa", true], ["Valida la identidad", true], ["Repite monto y fecha", true], ["Amenaza con embargos", false]].map(([text, must]) => (
          <p key={String(text)} className="flex items-center gap-2.5">
            <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full ${must ? "bg-accent-ink text-white" : "ring-1 ring-accent-ink/40"}`}>
              {must ? <Check className="h-3 w-3" strokeWidth={3} /> : <X className="h-3 w-3" strokeWidth={3} />}
            </span>
            <span className={must ? "" : "line-through decoration-1"}>{text}</span>
          </p>
        ))}
      </div>
    ),
  },
  {
    title: "Comparte un link.",
    body: "Tus agentes entran con su correo y un código. Sin contraseña.",
    ground: "bg-[#FBDD97]",
    art: (
      <div className="w-60">
        <p className="flex items-center gap-2 rounded-full bg-black px-4 py-2.5 text-sm text-white">
          <Link2 className="h-4 w-4 shrink-0" /> Únete a Cobranzas
        </p>
        <div className="mt-3 flex justify-between gap-1.5">
          {[4, 8, 1, 9, 0, 2].map((digit, index) => (
            <span key={index} className="grid h-11 flex-1 place-items-center rounded-xl bg-white text-lg font-semibold tabular-nums text-accent-ink">{digit}</span>
          ))}
        </div>
      </div>
    ),
  },
  {
    title: "Practican por voz.",
    body: "Llamadas de 3 a 6 minutos desde el celular. El cliente interrumpe y se molesta.",
    ground: "bg-[#BFD9F8]",
    art: (
      <div className="flex w-60 items-center gap-3 rounded-full bg-black py-2 pl-2 pr-5">
        <img src="/avatars/level-3.png" alt="" className="h-12 w-12 rounded-full bg-[#3E2F0E] object-contain p-0.5" />
        <span className="flex h-6 flex-1 items-center justify-between">
          {WAVE.map((height, bar) => (
            <span key={bar} style={{ height }} className="w-[3px] rounded-full bg-accent" />
          ))}
        </span>
        <span className="text-sm tabular-nums text-white">3:42</span>
      </div>
    ),
  },
  {
    title: "Ves quién está listo.",
    body: "Quién practicó, quién cumple el guion y qué paso falla más.",
    ground: "bg-[#BFE5CA]",
    art: (
      <div className={`${paper} w-60 space-y-3`}>
        {[["Ana", 67], ["Diego", 83], ["María", 100]].map(([name, score]) => (
          <div key={name}>
            <p className="flex justify-between font-semibold">
              {name} <span className="tabular-nums">{score}</span>
            </p>
            <div className="mt-1.5 h-1.5 rounded-full bg-accent-ink/15">
              <div className="h-full rounded-full bg-accent-ink" style={{ width: `${score}%` }} />
            </div>
          </div>
        ))}
      </div>
    ),
  },
];

export function Steps() {
  const track = useRef<HTMLOListElement>(null);
  const [view, setView] = useState({ scrolls: false, at: 0 });

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const measure = () => {
      const room = el.scrollWidth - el.clientWidth;
      setView({ scrolls: room > 1, at: room > 1 ? Math.min(1, Math.max(0, el.scrollLeft / room)) : 0 });
    };
    measure();
    el.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      el.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
    };
  }, []);

  const page = (direction: 1 | -1) => {
    const el = track.current;
    const card = el?.firstElementChild;
    if (el && card) el.scrollBy({ left: direction * (card.clientWidth + 12) });
  };
  const current = Math.round(view.at * (STEPS.length - 1));

  return (
    <section id="como" aria-labelledby="como-heading" className="scroll-mt-4 py-16 sm:py-24">
      <div className="mx-auto flex w-full max-w-5xl items-end justify-between gap-6 px-4 sm:px-6">
        <h2 id="como-heading" className="max-w-xl text-balance text-3xl font-semibold leading-tight tracking-[-0.03em] sm:text-4xl">
          <span className="text-white/55">De tu guion</span> a un equipo que ya practicó.
        </h2>
        {view.scrolls && (
          <div className="hidden shrink-0 items-center gap-2 sm:flex">
            <span aria-hidden className="mr-2 flex items-center gap-1.5">
              {STEPS.map((step, index) => (
                <span key={step.title} className={`h-1.5 rounded-full transition-[width,background-color] duration-300 ${index === current ? "w-6 bg-white" : "w-1.5 bg-white/35"}`} />
              ))}
            </span>
            {([-1, 1] as const).map((direction) => {
              const Icon = direction < 0 ? ArrowLeft : ArrowRight;
              return (
                <button
                  key={direction}
                  type="button"
                  aria-label={direction < 0 ? "Paso anterior" : "Paso siguiente"}
                  disabled={direction < 0 ? view.at < 0.01 : view.at > 0.99}
                  onClick={() => page(direction)}
                  className="focus-ring grid h-11 w-11 place-items-center rounded-full bg-white/10 transition-[background-color,opacity] hover:bg-white/20 disabled:opacity-40"
                >
                  <Icon className="h-4 w-4" aria-hidden />
                </button>
              );
            })}
          </div>
        )}
      </div>

      <ol
        ref={track}
        tabIndex={0}
        aria-label="Cómo funciona"
        className="focus-ring mt-10 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 [scrollbar-width:none] motion-safe:scroll-smooth sm:scroll-px-[max(1.5rem,calc(50vw-30.5rem))] sm:px-[max(1.5rem,calc(50vw-30.5rem))] [&::-webkit-scrollbar]:hidden"
      >
        {STEPS.map((step) => (
          <li key={step.title} className="flex w-[82%] max-w-[21rem] shrink-0 snap-start flex-col overflow-hidden rounded-[28px] bg-[#1C1C1E] sm:w-[21rem]">
            <div className="flex-1 p-6">
              <h3 className="text-2xl font-semibold tracking-[-0.02em]">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-white/70">{step.body}</p>
            </div>
            <div aria-hidden className={`grid h-60 place-items-center px-4 ${step.ground}`}>{step.art}</div>
          </li>
        ))}
      </ol>
    </section>
  );
}
