import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, ArrowUp, Check, Play } from "lucide-react";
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
    more: {
      howTitle: "Así de simple",
      steps: [
        ["Cuéntalo", "Escribe la situación o elige un escenario."],
        ["Ensaya en voz alta", "Mocki hace de jurado, entrevistador o tu jefa."],
        ["Mejora", "Recibe un feedback corto y vuelve a intentarlo."],
      ],
      whoTitle: "Para quién",
      who: [
        ["Estudiantes", "Sustenta tu tesis ante un jurado de tres que la leyó completa."],
        ["Profesionales", "Entrevistas, feedback difícil y conversaciones que no quieres improvisar."],
      ],
      trustTitle: "Gratis y privado",
      trust: ["Todo abierto, sin límites semanales.", "Tus ensayos son tuyos; los borras con un clic.", "No entrenamos modelos con tus datos."],
      instTitle: "¿Universidad o instituto?",
      instBody: "Intégralo en Moodle, Canvas o Blackboard.",
      instCta: "Ver integración",
      supportTitle: "¿Te sirve Mockio?",
      supportBody: "Es gratis. Si quieres, apóyalo desde USD 1.",
      supportCta: "Apoyar en Ko-fi",
    },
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
    more: {
      howTitle: "It's this simple",
      steps: [
        ["Say it", "Describe the situation or pick a scenario."],
        ["Rehearse out loud", "Mocki plays the jury, the interviewer or your manager."],
        ["Improve", "Get short feedback and try again."],
      ],
      whoTitle: "Who it's for",
      who: [
        ["Students", "Defend your thesis before a jury of three that read all of it."],
        ["Professionals", "Interviews, hard feedback and conversations you'd rather not improvise."],
      ],
      trustTitle: "Free and private",
      trust: ["Everything open, no weekly limits.", "Your rehearsals are yours; delete them in one click.", "We don't train models on your data."],
      instTitle: "University or institute?",
      instBody: "Add it to Moodle, Canvas or Blackboard.",
      instCta: "See integration",
      supportTitle: "Is Mockio useful?",
      supportBody: "It's free. If you like, support it from USD 1.",
      supportCta: "Support on Ko-fi",
    },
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
    more: {
      howTitle: "Simples assim",
      steps: [
        ["Conte", "Descreva a situação ou escolha um cenário."],
        ["Ensaie em voz alta", "O Mocki faz a banca, o entrevistador ou sua chefe."],
        ["Melhore", "Receba um feedback curto e tente de novo."],
      ],
      whoTitle: "Para quem",
      who: [
        ["Estudantes", "Defenda seu trabalho diante de uma banca de três que o leu inteiro."],
        ["Profissionais", "Entrevistas, feedback difícil e conversas que você não quer improvisar."],
      ],
      trustTitle: "Grátis e privado",
      trust: ["Tudo aberto, sem limites semanais.", "Seus ensaios são seus; apague com um clique.", "Não treinamos modelos com seus dados."],
      instTitle: "Universidade ou instituto?",
      instBody: "Integre ao Moodle, Canvas ou Blackboard.",
      instCta: "Ver integração",
      supportTitle: "O Mockio te ajuda?",
      supportBody: "É grátis. Se quiser, apoie a partir de USD 1.",
      supportCta: "Apoiar no Ko-fi",
    },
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
    more: {
      howTitle: "C'est simple",
      steps: [
        ["Racontez", "Décrivez la situation ou choisissez un scénario."],
        ["Répétez à voix haute", "Mocki joue le jury, le recruteur ou votre manager."],
        ["Progressez", "Un retour court, puis un nouvel essai."],
      ],
      whoTitle: "Pour qui",
      who: [
        ["Étudiants", "Soutenez votre mémoire devant un jury de trois qui l'a lu en entier."],
        ["Professionnels", "Entretiens, retours difficiles et conversations à ne pas improviser."],
      ],
      trustTitle: "Gratuit et privé",
      trust: ["Tout est ouvert, sans limite hebdomadaire.", "Vos répétitions vous appartiennent ; supprimez-les en un clic.", "Nous n'entraînons pas de modèles avec vos données."],
      instTitle: "Université ou école ?",
      instBody: "Intégrez-le à Moodle, Canvas ou Blackboard.",
      instCta: "Voir l'intégration",
      supportTitle: "Mockio vous aide ?",
      supportBody: "C'est gratuit. Si vous voulez, soutenez-le dès 1 USD.",
      supportCta: "Soutenir sur Ko-fi",
    },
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
    <main className="bg-black text-white">
      <div className="on-media relative isolate flex min-h-[100svh] flex-col overflow-hidden">
      <HeroVideo bare focus="object-[50%_20%] md:object-[65%_15%]" src={HERO_VIDEO} poster={HERO_POSTER} />
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-black/55" />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-black" />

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

      <section aria-labelledby="popular-heading" className="relative z-10 pb-8">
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

      </div>

      <More m={c.more} />

      <footer className="mx-auto flex w-full max-w-6xl items-center justify-center gap-5 border-t border-white/10 px-4 py-6 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] text-xs text-white/55 sm:px-6">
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

type More = (typeof COPY)["es"]["more"];

/**
 * Everything else the old landing said, cut to a line each: how it works,
 * who it is for, why it can be trusted, and the two ways to go further.
 * Nothing here asks to be read before the box above can be used.
 */
function More({ m }: { m: More }) {
  const title = "text-xs font-medium uppercase tracking-[0.14em] text-white/50";
  return (
    <div className="mx-auto w-full max-w-5xl px-4 sm:px-6">
      <section aria-labelledby="how-heading" className="py-16">
        <h2 id="how-heading" className={title}>
          {m.howTitle}
        </h2>
        <ol className="mt-6 grid gap-6 sm:grid-cols-3">
          {m.steps.map(([name, body], index) => (
            <li key={name}>
              <span className="text-sm text-accent-text">{index + 1}</span>
              <p className="mt-1 text-lg font-semibold">{name}</p>
              <p className="mt-1 text-sm text-white/65">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="who-heading" className="border-t border-white/10 py-16">
        <h2 id="who-heading" className={title}>
          {m.whoTitle}
        </h2>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2">
          {m.who.map(([name, body]) => (
            <li key={name} className="rounded-2xl bg-white/5 p-5 ring-1 ring-white/10">
              <p className="text-lg font-semibold">{name}</p>
              <p className="mt-1 text-sm text-white/65">{body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="trust-heading" className="border-t border-white/10 py-16">
        <h2 id="trust-heading" className={title}>
          {m.trustTitle}
        </h2>
        <ul className="mt-6 grid gap-3 sm:grid-cols-3">
          {m.trust.map((line) => (
            <li key={line} className="flex gap-2 text-sm text-white/80">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent-text" aria-hidden />
              {line}
            </li>
          ))}
        </ul>
      </section>

      <section className="grid gap-4 border-t border-white/10 py-16 sm:grid-cols-2">
        <div className="rounded-2xl bg-white/5 p-5 ring-1 ring-white/10">
          <h2 className="text-lg font-semibold">{m.instTitle}</h2>
          <p className="mt-1 text-sm text-white/65">{m.instBody}</p>
          <Link to="/instituciones" className="focus-ring mt-4 inline-flex items-center gap-1 rounded text-sm font-medium text-accent-text hover:underline">
            {m.instCta} <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
        <div className="rounded-2xl bg-white/5 p-5 ring-1 ring-white/10">
          <h2 className="text-lg font-semibold">{m.supportTitle}</h2>
          <p className="mt-1 text-sm text-white/65">{m.supportBody}</p>
          <a href={SUPPORT_URL} target="_blank" rel="noreferrer" className="focus-ring mt-4 inline-flex items-center gap-1 rounded text-sm font-medium text-accent-text hover:underline">
            {m.supportCta} <ArrowRight className="h-4 w-4" aria-hidden />
          </a>
        </div>
      </section>
    </div>
  );
}
