import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";

/**
 * The four kinds of rehearsal, each shown as a moment from one.
 *
 * Daylight cards on the black page, unlike anything around them: the sections
 * above and below are lines of text, so this is the one place the page shows
 * what a rehearsal feels like. Every card starts that rehearsal.
 */

export interface ScenarioKind {
  name: string;
  body: string;
  /** Where the moment happens, as the small heading of the scene. */
  scene: string;
  who: string;
  line: string;
  reply: string;
  ask: string;
  /** One face per voice: a jury is three. */
  avatars: string[];
}

export interface ScenarioKindsCopy {
  lead: string;
  title: string;
  aside: string;
  you: string;
  cta: string;
  prev: string;
  next: string;
  items: ScenarioKind[];
}

const WAVE = [5, 10, 16, 8, 13, 18, 9, 14, 6, 11, 5];

export function ScenarioKinds({ copy, onPick, onStart }: { copy: ScenarioKindsCopy; onPick: (ask: string) => void; onStart: () => void }) {
  const track = useRef<HTMLUListElement>(null);
  /** How much of the row is in view and how far along it is, both 0–1. */
  const [view, setView] = useState({ size: 1, at: 0 });

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const measure = () => {
      if (!el.scrollWidth) return;
      const room = el.scrollWidth - el.clientWidth;
      setView({ size: room > 1 ? el.clientWidth / el.scrollWidth : 1, at: room > 1 ? Math.min(1, Math.max(0, el.scrollLeft / room)) : 0 });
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
    if (el && card) el.scrollBy({ left: direction * (card.clientWidth + 16) });
  };

  return (
    <section aria-labelledby="kinds-heading" className="border-t border-white/10 py-16 sm:py-24">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between sm:gap-10">
        <h2 id="kinds-heading" className="max-w-xl text-balance text-3xl font-semibold leading-tight tracking-[-0.03em] text-white sm:text-4xl">
          <span className="text-white/55">{copy.lead}</span> {copy.title}
        </h2>
        <p className="max-w-xs text-sm text-white/65 sm:pb-1">{copy.aside}</p>
      </div>

      {/* The row runs to the screen's edges while its first card stays on the
          page's margin, so it is plain there is more to the right. */}
      <ul
        ref={track}
        className="mx-[calc(50%-50vw)] mt-10 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 py-1 [scrollbar-width:none] motion-safe:scroll-smooth sm:scroll-px-[max(1.5rem,calc(50vw-30.5rem))] sm:px-[max(1.5rem,calc(50vw-30.5rem))] [&::-webkit-scrollbar]:hidden"
      >
        {copy.items.map((item, i) => (
          <li key={item.name} className="w-[82%] max-w-[21rem] shrink-0 snap-start sm:w-[21rem]">
            <button
              type="button"
              aria-labelledby={`kind-${i}-name`}
              aria-describedby={`kind-${i}-body`}
              onClick={() => onPick(item.ask)}
              className="focus-ring group block h-full w-full rounded-[28px] text-left"
            >
              <span
                aria-hidden
                className="flex h-[25rem] flex-col justify-center gap-3 overflow-hidden rounded-[28px] bg-gradient-to-b from-[#CFE3FB] via-[#F7F1E6] to-[#FBDD97] p-5 text-accent-ink"
              >
                <span className="block rounded-2xl bg-white p-4 shadow-[0_12px_28px_-12px_rgba(46,45,42,0.35)] transition-transform duration-300 ease-press motion-safe:group-hover:-translate-y-1">
                  <span className="block text-xs text-accent-ink/70">{item.scene}</span>
                  <span className="mt-3 block text-xs font-semibold">{item.who}</span>
                  <span className="mt-1 block text-base leading-snug">{item.line}</span>
                </span>
                <span className="mx-auto flex items-center gap-3 rounded-full bg-black py-1.5 pl-2 pr-4">
                  <span className="flex -space-x-2">
                    {item.avatars.map((src) => (
                      <img key={src} src={src} alt="" loading="lazy" className="h-9 w-9 rounded-full bg-[#3E2F0E] object-contain p-0.5 ring-2 ring-black" />
                    ))}
                  </span>
                  <span className="flex h-5 items-center gap-[3px]">
                    {WAVE.map((height, bar) => (
                      <span key={bar} style={{ height }} className="w-[3px] rounded-full bg-accent" />
                    ))}
                  </span>
                </span>
                <span className="ml-8 block rounded-2xl bg-accent-ink p-4 text-white shadow-[0_12px_28px_-12px_rgba(46,45,42,0.5)] transition-transform duration-300 ease-press motion-safe:group-hover:translate-y-1">
                  <span className="block text-xs text-white/70">{copy.you}</span>
                  <span className="mt-1 block text-base leading-snug">{item.reply}</span>
                </span>
              </span>
              <span className="mt-4 flex items-center gap-2 px-1 text-lg font-semibold text-white">
                <span id={`kind-${i}-name`}>{item.name}</span>
                <ArrowRight className="h-4 w-4 text-accent-text transition-transform duration-200 motion-safe:group-hover:translate-x-1" aria-hidden />
              </span>
              <span id={`kind-${i}-body`} className="mt-1 block px-1 pb-1 text-sm text-white/65">
                {item.body}
              </span>
            </button>
          </li>
        ))}
      </ul>

      <div className="mt-8 flex items-center justify-between gap-6">
        <button
          type="button"
          onClick={onStart}
          className="focus-ring inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-black transition-transform duration-150 ease-press active:scale-[0.97]"
        >
          {copy.cta}
        </button>
        {view.size < 1 && (
          <div className="flex items-center gap-2">
            <span aria-hidden className="relative mr-2 hidden h-0.5 w-32 overflow-hidden rounded-full bg-white/15 sm:block">
              <span className="absolute inset-y-0 rounded-full bg-white/80" style={{ width: `${view.size * 100}%`, left: `${view.at * (1 - view.size) * 100}%` }} />
            </span>
            {([-1, 1] as const).map((direction) => {
              const Icon = direction < 0 ? ArrowLeft : ArrowRight;
              return (
                <button
                  key={direction}
                  type="button"
                  aria-label={direction < 0 ? copy.prev : copy.next}
                  disabled={direction < 0 ? view.at < 0.01 : view.at > 0.99}
                  onClick={() => page(direction)}
                  className="focus-ring grid h-11 w-11 place-items-center rounded-full bg-white/10 text-white transition-[background-color,opacity] hover:bg-white/20 disabled:opacity-40"
                >
                  <Icon className="h-4 w-4" aria-hidden />
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
