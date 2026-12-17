import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowUp, Play } from "lucide-react";
import { HeroVideo, Wordmark } from "@/design-system";
import { useLocale } from "@/hooks/useLocale";
import { savePendingAsk } from "@/lib/pending-ask";

/**
 * The public home: the app's own first screen, over the video.
 *
 * One question, one box, a short row of popular rehearsals. Nothing to read
 * first. What a visitor types (or picks) waits while they sign in, and the
 * app prepares it on arrival — so the first thing anyone does here is the
 * thing Mockio is for.
 */

const HERO_VIDEO = import.meta.env.VITE_HERO_VIDEO ?? "/hero-2.mp4";
const HERO_POSTER = "/hero-2.jpg";
const SUPPORT_URL = "https://ko-fi.com/mockio";

type Card = { title: string; subtitle: string; ask: string; avatar: string };

const COPY = {
  es: {
    meta: "Ensaya con IA tu sustentación, una entrevista o una conversación difícil. Gratis.",
    title: "¿Qué quieres ensayar?",
    lede: "Sustentaciones, entrevistas y conversaciones difíciles. Gratis.",
    placeholder: "Cuéntame la situación…",
    send: "Empezar",
    signIn: "Iniciar sesión",
    popular: "Populares",
    terms: "Términos",
    privacy: "Privacidad",
    support: "Apoyar",
    cards: [
      { title: "Sustentación", subtitle: "Jurado de tres", ask: "Ensayar mi sustentación de tesis", avatar: "/avatars/level-3.png" },
      { title: "Entrevista", subtitle: "Product Manager", ask: "Entrevista para Product Manager", avatar: "/avatars/level-4.png" },
      { title: "Pedir aumento", subtitle: "Con tu jefa", ask: "Pedirle un aumento a mi jefa", avatar: "/avatars/level-5.png" },
      { title: "Examen oral", subtitle: "Académico", ask: "Ensayar un examen oral", avatar: "/avatars/level-2.png" },
      { title: "Decir que no", subtitle: "En el trabajo", ask: "Decirle que no a un pedido urgente de mi jefe", avatar: "/avatars/level-6.png" },
    ] as Card[],
  },
  en: {
    meta: "Rehearse your thesis defence, a job interview or a difficult conversation with AI. Free.",
    title: "What do you want to rehearse?",
    lede: "Defences, interviews and difficult conversations. Free.",
    placeholder: "Describe the situation…",
    send: "Start",
    signIn: "Sign in",
    popular: "Popular",
    terms: "Terms",
    privacy: "Privacy",
    support: "Support",
    cards: [
      { title: "Thesis defence", subtitle: "A jury of three", ask: "Rehearse my thesis defence", avatar: "/avatars/level-3.png" },
      { title: "Interview", subtitle: "Product Manager", ask: "Product Manager interview", avatar: "/avatars/level-4.png" },
      { title: "Ask for a raise", subtitle: "With your manager", ask: "Ask my manager for a raise", avatar: "/avatars/level-5.png" },
      { title: "Oral exam", subtitle: "Academic", ask: "Rehearse an oral exam", avatar: "/avatars/level-2.png" },
      { title: "Say no", subtitle: "At work", ask: "Say no to an urgent request from my manager", avatar: "/avatars/level-6.png" },
    ] as Card[],
  },
  pt: {
    meta: "Ensaie com IA sua defesa, uma entrevista ou uma conversa difícil. Grátis.",
    title: "O que você quer ensaiar?",
    lede: "Defesas, entrevistas e conversas difíceis. Grátis.",
    placeholder: "Conte a situação…",
    send: "Começar",
    signIn: "Entrar",
    popular: "Populares",
    terms: "Termos",
    privacy: "Privacidade",
    support: "Apoiar",
    cards: [
      { title: "Defesa", subtitle: "Banca de três", ask: "Ensaiar minha defesa", avatar: "/avatars/level-3.png" },
      { title: "Entrevista", subtitle: "Product Manager", ask: "Entrevista para Product Manager", avatar: "/avatars/level-4.png" },
      { title: "Pedir aumento", subtitle: "Com sua chefe", ask: "Pedir um aumento à minha chefe", avatar: "/avatars/level-5.png" },
      { title: "Prova oral", subtitle: "Acadêmico", ask: "Ensaiar uma prova oral", avatar: "/avatars/level-2.png" },
      { title: "Dizer não", subtitle: "No trabalho", ask: "Dizer não a um pedido urgente do meu chefe", avatar: "/avatars/level-6.png" },
    ] as Card[],
  },
  fr: {
    meta: "Répétez votre soutenance, un entretien ou une conversation difficile avec l'IA. Gratuit.",
    title: "Que voulez-vous répéter ?",
    lede: "Soutenances, entretiens et conversations difficiles. Gratuit.",
    placeholder: "Décrivez la situation…",
    send: "Commencer",
    signIn: "Se connecter",
    popular: "Populaires",
    terms: "Conditions",
    privacy: "Confidentialité",
    support: "Soutenir",
    cards: [
      { title: "Soutenance", subtitle: "Un jury de trois", ask: "Répéter ma soutenance", avatar: "/avatars/level-3.png" },
      { title: "Entretien", subtitle: "Product Manager", ask: "Entretien de Product Manager", avatar: "/avatars/level-4.png" },
      { title: "Augmentation", subtitle: "Avec votre manager", ask: "Demander une augmentation", avatar: "/avatars/level-5.png" },
      { title: "Examen oral", subtitle: "Académique", ask: "Répéter un examen oral", avatar: "/avatars/level-2.png" },
      { title: "Dire non", subtitle: "Au travail", ask: "Dire non à une demande urgente de mon manager", avatar: "/avatars/level-6.png" },
    ] as Card[],
  },
};

export function PublicLanding() {
  const { locale } = useLocale();
  const c = COPY[locale as keyof typeof COPY] ?? COPY.en;
  const navigate = useNavigate();
  const [text, setText] = useState("");
  const boxRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    document.title = `Mockio | ${c.title}`;
    document.querySelector('meta[name="description"]')?.setAttribute("content", c.meta);
    document.querySelector('meta[property="og:title"]')?.setAttribute("content", document.title);
    document.querySelector('meta[property="og:description"]')?.setAttribute("content", c.meta);
  }, [c]);

  // The box grows with what is typed, up to a few lines.
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    box.style.height = "auto";
    box.style.height = `${Math.min(box.scrollHeight, 180)}px`;
  }, [text]);

  /** Into the app with the request; signing in happens on the way if needed. */
  const go = (ask: string) => {
    const typed = ask.trim();
    if (typed.length < 3) return;
    savePendingAsk(typed);
    navigate("/app");
  };

  return (
    <main className="on-media relative isolate flex min-h-[100svh] flex-col overflow-hidden bg-black text-white">
      <HeroVideo bare focus="object-[50%_20%] md:object-[65%_15%]" src={HERO_VIDEO} poster={HERO_POSTER} />
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-black/55" />

      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-4 pt-[calc(1rem+env(safe-area-inset-top,0px))] sm:px-6">
        <Wordmark className="text-xl font-semibold text-white" />
        <Link to="/signin" className="focus-ring rounded-full px-3 py-1.5 text-sm text-white/80 transition-colors hover:text-white">
          {c.signIn}
        </Link>
      </header>

      <section className="relative z-10 mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-4 py-10 sm:px-6">
        <h1 className="text-balance text-center text-4xl font-semibold tracking-[-0.03em] sm:text-5xl">{c.title}</h1>
        <p className="mt-3 text-center text-base text-white/75">{c.lede}</p>

        <form
          className="mt-8 w-full"
          onSubmit={(event) => {
            event.preventDefault();
            go(text);
          }}
        >
          <div className="flex items-end gap-2 rounded-3xl bg-white/10 p-2 pl-4 ring-1 ring-white/20 backdrop-blur-md transition-shadow focus-within:ring-2 focus-within:ring-white/60">
            <textarea
              ref={boxRef}
              rows={1}
              maxLength={6000}
              value={text}
              aria-label={c.title}
              placeholder={c.placeholder}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  go(text);
                }
              }}
              className="block min-h-10 flex-1 resize-none bg-transparent py-2 text-base leading-relaxed text-white outline-none placeholder:text-white/55"
            />
            <button
              type="submit"
              aria-label={c.send}
              disabled={text.trim().length < 3}
              className="focus-ring grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent text-accent-ink transition-[transform,opacity] duration-150 ease-press active:scale-[0.94] disabled:opacity-40"
            >
              <ArrowUp className="h-5 w-5" aria-hidden />
            </button>
          </div>
        </form>
      </section>

      <section aria-labelledby="popular-heading" className="relative z-10 pb-4">
        <h2 id="popular-heading" className="mx-auto mb-3 w-full max-w-6xl px-4 text-sm font-medium text-white/70 sm:px-6">
          {c.popular}
        </h2>
        <ul className="mx-auto flex w-full max-w-6xl snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:px-6 [&::-webkit-scrollbar]:hidden">
          {c.cards.map((card) => (
            <li key={card.title} className="w-[58%] shrink-0 snap-start sm:w-[32%] lg:w-[19%]">
              <button
                type="button"
                onClick={() => go(card.ask)}
                className="focus-ring group flex w-full items-center gap-3 rounded-2xl bg-white/10 p-3 text-left ring-1 ring-white/15 backdrop-blur-md transition-[transform,background-color] duration-200 ease-press hover:-translate-y-0.5 hover:bg-white/15"
              >
                <span className="relative grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-white/10">
                  <img src={card.avatar} alt="" className="h-11 w-auto object-contain" />
                  <span aria-hidden className="absolute inset-0 grid place-items-center bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
                    <Play className="h-4 w-4 fill-current" />
                  </span>
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{card.title}</span>
                  <span className="block truncate text-xs text-white/65">{card.subtitle}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <footer className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-center gap-5 px-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] pt-2 text-xs text-white/55 sm:px-6">
        <Link to="/terms" className="focus-ring rounded py-1.5 hover:text-white">
          {c.terms}
        </Link>
        <Link to="/privacy" className="focus-ring rounded py-1.5 hover:text-white">
          {c.privacy}
        </Link>
        <a href={SUPPORT_URL} target="_blank" rel="noreferrer" className="focus-ring rounded py-1.5 hover:text-white">
          {c.support}
        </a>
      </footer>
    </main>
  );
}
