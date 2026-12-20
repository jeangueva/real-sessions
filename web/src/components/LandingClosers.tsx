import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, Check, Trash2 } from "lucide-react";
import { PRACTICE_LANGUAGES } from "@/lib/practice-languages";

/**
 * The two sections that close the public home: why it can be trusted, and the
 * two ways to go further. Both sit on the hero's own footage, so the page ends
 * in the same place it opened.
 */

const STILL = "/hero-2.jpg";

export interface TrustCopy {
  title: string;
  body: string;
  languages: string;
  privacy: string;
  terms: string;
  question: string;
  answers: string;
  points: string[];
  deleted: string;
  deletedBody: string;
}

export function TrustSection({ copy }: { copy: TrustCopy }) {
  return (
    <section aria-labelledby="trust-heading" className="grid items-center gap-12 border-t border-white/10 py-16 sm:py-24 lg:grid-cols-2 lg:gap-14">
      <div>
        <h2 id="trust-heading" className="text-balance text-3xl font-semibold leading-tight tracking-[-0.03em] text-white sm:text-4xl">
          {copy.title}
        </h2>
        <p className="mt-4 max-w-md text-base leading-relaxed text-white/75">{copy.body}</p>
        <p className="mt-8 text-sm text-white/65">{copy.languages}</p>
        <ul className="mt-3 flex max-w-md flex-wrap gap-2">
          {PRACTICE_LANGUAGES.map(({ id, label }) => (
            <li key={id} lang={id} className="rounded-full bg-white/10 px-3 py-1 text-sm text-white/85 ring-1 ring-white/10">
              {label}
            </li>
          ))}
        </ul>
        <p className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold text-white">
          {[
            ["/privacy", copy.privacy],
            ["/terms", copy.terms],
          ].map(([to, label]) => (
            <Link key={to} to={to!} className="focus-ring group inline-flex min-h-10 items-center gap-1.5 rounded">
              {label}
              <ArrowRight className="h-4 w-4 text-accent-text transition-transform duration-200 motion-safe:group-hover:translate-x-1" aria-hidden />
            </Link>
          ))}
        </p>
      </div>

      {/* Three layers: an amber sheet, the exchange over the footage, and the
          note that overlaps both. The promises are real text, not a picture. */}
      <div className="relative pb-16 pl-6 sm:pl-16">
        <div aria-hidden className="absolute bottom-24 left-0 top-0 w-1/2 rounded-[28px] bg-gradient-to-b from-accent to-[#3E2F0E]" />
        <div className="relative isolate mt-6 overflow-hidden rounded-[28px] p-5 pb-24 sm:p-7 sm:pb-24">
          <img src={STILL} alt="" loading="lazy" className="absolute inset-0 -z-20 h-full w-full object-cover object-[60%_30%]" />
          <div aria-hidden className="absolute inset-0 -z-10 bg-black/55" />
          <p className="ml-auto w-fit max-w-[85%] rounded-2xl bg-white/20 px-4 py-2.5 text-sm text-white ring-1 ring-white/20 backdrop-blur-md">{copy.question}</p>
          <p className="mt-6 flex items-center gap-2.5 text-sm font-semibold text-white">
            <img src="/avatars/level-4.png" alt="" className="h-8 w-8 rounded-full bg-[#3E2F0E] object-contain p-0.5" />
            {copy.answers}
          </p>
          <ul className="mt-4 space-y-4">
            {copy.points.map((point) => (
              <li key={point} className="flex items-start gap-3 text-base leading-snug text-white">
                <span aria-hidden className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accent text-accent-ink">
                  <Check className="h-3.5 w-3.5" strokeWidth={3} />
                </span>
                {point}
              </li>
            ))}
          </ul>
        </div>
        <div className="absolute bottom-0 left-0 w-[17rem] max-w-[88%] rounded-2xl bg-[#1C1C1E] p-4 shadow-[0_20px_40px_-12px_rgba(0,0,0,0.8)] ring-1 ring-white/15">
          <p className="flex items-center gap-2 text-sm font-semibold text-white">
            <Trash2 className="h-4 w-4 text-accent-text" aria-hidden />
            {copy.deleted}
          </p>
          <p className="mt-1 text-sm text-white/70">{copy.deletedBody}</p>
        </div>
      </div>
    </section>
  );
}

export interface WaysCopy {
  title: string;
  note: string;
  noteDim: string;
  institution: WayCopy;
  support: WayCopy;
}
interface WayCopy {
  tag: string;
  title: string;
  body: string;
  points: string[];
  cta: string;
}

export function WaysSection({ copy, supportUrl }: { copy: WaysCopy; supportUrl: string }) {
  const button = "focus-ring mt-auto inline-flex min-h-11 w-fit items-center gap-2 rounded-full bg-black px-5 text-sm font-semibold text-white transition-transform duration-150 ease-press active:scale-[0.97]";
  return (
    <section aria-labelledby="ways-heading" className="pb-16 sm:pb-24">
      <div className="relative isolate -mx-4 grid gap-8 overflow-hidden bg-[#1C1C1E] px-4 py-10 sm:mx-0 sm:rounded-[28px] sm:p-8 lg:grid-cols-[0.8fr_2fr] lg:gap-6 lg:py-14">
        {/* The footage fills the side the cards stand on; the words keep a
            plain ground. */}
        <div aria-hidden className="absolute inset-y-0 right-0 -z-10 w-full lg:w-1/2">
          <img src={STILL} alt="" loading="lazy" className="h-full w-full object-cover object-[60%_30%] opacity-70" />
          <div className="absolute inset-0 bg-[#1C1C1E]/75 lg:bg-transparent" />
        </div>
        <div className="flex flex-col justify-between gap-6">
          <h2 id="ways-heading" className="text-balance text-3xl font-semibold leading-tight tracking-[-0.03em] text-white">
            {copy.title}
          </h2>
          <p className="text-base font-medium leading-snug text-white">
            {copy.note} <span className="block text-white/65">{copy.noteDim}</span>
          </p>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <Way way={copy.institution} className="bg-accent">
            <Link to="/instituciones" className={button}>
              {copy.institution.cta} <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </Way>
          <Way way={copy.support} className="bg-white">
            <a href={supportUrl} target="_blank" rel="noreferrer" className={button}>
              {copy.support.cta} <ArrowUpRight className="h-4 w-4" aria-hidden />
            </a>
          </Way>
        </div>
      </div>
    </section>
  );
}

function Way({ way, className, children }: { way: WayCopy; className: string; children: React.ReactNode }) {
  return (
    <article className={`flex flex-col rounded-[20px] p-6 text-accent-ink ${className}`}>
      <p className="text-sm text-accent-ink/80">{way.tag}</p>
      <h3 className="mt-2 text-balance text-2xl font-semibold leading-tight tracking-[-0.02em]">{way.title}</h3>
      <p className="mt-3 text-sm leading-relaxed text-accent-ink/85">{way.body}</p>
      <ul className="mb-8 mt-6 divide-y divide-accent-ink/20 border-y border-accent-ink/20 text-sm font-medium">
        {way.points.map((point) => (
          <li key={point} className="py-3">
            {point}
          </li>
        ))}
      </ul>
      {children}
    </article>
  );
}
