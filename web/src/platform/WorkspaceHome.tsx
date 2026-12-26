import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowUp, ChevronLeft, ChevronRight, FileText, Link2, Paperclip, Pencil, Play, SlidersHorizontal, X } from "lucide-react";
import { useLocale } from "@/hooks/useLocale";
import { ApiError, fetchPreferences, fetchThesis, uploadThesis, type Preferences } from "@/lib/api";
import { launch, launchOf, type Language, type Launch, type LaunchSettings, type Plan } from "@/lib/launch";
import { isThesisSection, thesisPath, type Space } from "@/lib/spaces";
import { useHomeCatalogue, type HomeCatalogue } from "./useHomeCatalogue";
import { HeroVideo } from "@/design-system";
import { takePendingAsk } from "@/lib/pending-ask";
import { PRACTICE_LANGUAGES, isPracticeLanguage } from "@/lib/practice-languages";
import { TOPIC_CATEGORIES, topicsFor } from "./rehearsal-topics";
import { Onboarding } from "./Onboarding";
import { ScenarioScene, sceneFor } from "./ScenarioScene";
import { PRACTICE_LANGUAGE_EVENT } from "./PracticeLanguageMenu";

/**
 * Mockio's one entry point.
 *
 * One box: type what you want to rehearse, paste a job advertisement or its
 * link, or attach your thesis. Mockio reads it, answers with one card — who it is about
 * to become and what you will rehearse — and one button starts it. Under the
 * box, the popular rehearsals start with a single click, no box needed.
 *
 * Nothing else lives here on purpose. Every setting has a default good enough
 * to start with; the screens a rehearsal opens on still hold them for whoever
 * wants to change one.
 */

const COPY = {
  es: {
    title: "¿Qué quieres ensayar?",
    placeholder: "Cuéntame la situación, pega un aviso de trabajo o adjunta tu tesis…",
    attach: "Adjuntar tesis",
    link: "URL de oferta",
    removeLink: "Quitar enlace",
    readingLink: "Mocki está leyendo la oferta…",
    send: "Preparar ensayo",
    remove: "Quitar archivo",
    reading: "Mocki está leyendo tu tesis. Toma alrededor de un minuto…",
    planning: "Mocki está preparando tu ensayo…",
    start: "Empezar",
    edit: "Cambiar",
    becomes: "Mocki será",
    needsThesis: "Adjunta tu tesis y el jurado la leerá antes de preguntarte.",
    kinds: { defense: "Sustentación", interview: "Entrevista", conversation: "Conversación" },
    suggestions: ["Ensayar mi sustentación", "Entrevista para Product Manager", "Pedirle un aumento a mi jefa", "Presentar mi proyecto al equipo"],
    popular: "Escenarios populares",
    prev: "Anteriores",
    next: "Siguientes",
    failed: "No se pudo preparar el ensayo. Intenta de nuevo.",
    wrongFile: "Mockio lee tesis en PDF, Word (.docx) o fotos (JPG, PNG).",
    jury: ["Presidente", "Metodólogo", "Especialista"],
    adjust: "Ajustar",
    language: "Idioma",
    difficulty: "Dificultad",
    levels: { easy: "Fácil", normal: "Normal", hard: "Difícil" },
    model: "Modelo",
    tiers: { standard: "Estándar", free: "Gratis (más lento)" },
    rows: { forYou: "Para ti", academic: "Escenarios académicos", work: "Escenarios de trabajo", personal: "Personales y familiares", role: "Entrevistas para {role}", career: "Para estudiantes de {career}", interviewAt: "Entrevista en {company}", internship: "Prácticas de {career}", internshipSub: "Entrevista para practicante", setCareer: "Dinos tu carrera", setUp: "Configurar entrevista", all: "Ver todas", more: "Más opciones" },
    cards: {
      defense: ["Ensayo de sustentación", "Tu jurado de tres, con tu tesis"],
      pm: ["Entrevista de Product Manager", "Discovery, prioridades y métricas"],
      founder: ["", "Conversación de trabajo"],
      exam: ["", "Examen oral"],
      advisor: ["", "Con tu asesor"],
      designer: ["", "Feedback difícil"],
      family: ["", "Personal y familiar"],
      checkout: ["", "Caso de producto"],
    },
  },
  en: {
    title: "What do you want to rehearse?",
    placeholder: "Describe the situation, paste a job ad or attach your thesis…",
    attach: "Attach thesis",
    link: "Job ad URL",
    removeLink: "Remove link",
    readingLink: "Mocki is reading the job ad…",
    send: "Prepare rehearsal",
    remove: "Remove file",
    reading: "Mocki is reading your thesis. It takes about a minute…",
    planning: "Mocki is preparing your rehearsal…",
    start: "Start",
    edit: "Change",
    becomes: "Mocki becomes",
    needsThesis: "Attach your thesis and the jury will read it before they ask.",
    kinds: { defense: "Defence", interview: "Interview", conversation: "Conversation" },
    suggestions: ["Rehearse my thesis defence", "Product Manager interview", "Ask my manager for a raise", "Present my project to the team"],
    popular: "Popular scenarios",
    prev: "Previous",
    next: "Next",
    failed: "The rehearsal could not be prepared. Please try again.",
    wrongFile: "Mockio reads theses as PDF, Word (.docx) or photos (JPG, PNG).",
    jury: ["Chair", "Methodologist", "Specialist"],
    adjust: "Adjust",
    language: "Language",
    difficulty: "Difficulty",
    levels: { easy: "Easy", normal: "Normal", hard: "Hard" },
    model: "Model",
    tiers: { standard: "Standard", free: "Free (slower)" },
    rows: { forYou: "For you", academic: "Academic scenarios", work: "Work scenarios", personal: "Personal and family", role: "Interviews for {role}", career: "For {career} students", interviewAt: "Interview at {company}", internship: "{career} internship", internshipSub: "Internship interview", setCareer: "Tell us your degree", setUp: "Set up an interview", all: "See all", more: "More options" },
    cards: {
      defense: ["Thesis defence rehearsal", "Your jury of three, with your thesis"],
      pm: ["Product Manager interview", "Discovery, priorities and metrics"],
      founder: ["", "Work conversation"],
      exam: ["", "Oral exam"],
      advisor: ["", "With your advisor"],
      designer: ["", "Difficult feedback"],
      family: ["", "Personal and family"],
      checkout: ["", "Product case"],
    },
  },
  pt: {
    title: "O que você quer ensaiar?",
    placeholder: "Conte a situação, cole uma vaga ou anexe seu trabalho…",
    attach: "Anexar trabalho",
    link: "URL da vaga",
    removeLink: "Remover link",
    readingLink: "Mocki está lendo a vaga…",
    send: "Preparar ensaio",
    remove: "Remover arquivo",
    reading: "Mocki está lendo seu trabalho. Leva cerca de um minuto…",
    planning: "Mocki está preparando seu ensaio…",
    start: "Começar",
    edit: "Mudar",
    becomes: "Mocki será",
    needsThesis: "Anexe seu trabalho e a banca vai lê-lo antes de perguntar.",
    kinds: { defense: "Defesa", interview: "Entrevista", conversation: "Conversa" },
    suggestions: ["Ensaiar minha defesa", "Entrevista para Product Manager", "Pedir um aumento à minha chefe", "Apresentar meu projeto à equipe"],
    popular: "Cenários populares",
    prev: "Anteriores",
    next: "Próximos",
    failed: "Não foi possível preparar o ensaio. Tente de novo.",
    wrongFile: "O Mockio lê trabalhos em PDF, Word (.docx) ou fotos (JPG, PNG).",
    jury: ["Presidente", "Metodólogo", "Especialista"],
    adjust: "Ajustar",
    language: "Idioma",
    difficulty: "Dificuldade",
    levels: { easy: "Fácil", normal: "Normal", hard: "Difícil" },
    model: "Modelo",
    tiers: { standard: "Padrão", free: "Grátis (mais lento)" },
    rows: { forYou: "Para você", academic: "Cenários acadêmicos", work: "Cenários de trabalho", personal: "Pessoais e familiares", role: "Entrevistas para {role}", career: "Para estudantes de {career}", interviewAt: "Entrevista na {company}", internship: "Estágio em {career}", internshipSub: "Entrevista de estágio", setCareer: "Conte seu curso", setUp: "Configurar entrevista", all: "Ver todas", more: "Mais opções" },
    cards: {
      defense: ["Ensaio de defesa", "Sua banca de três, com seu trabalho"],
      pm: ["Entrevista de Product Manager", "Discovery, prioridades e métricas"],
      founder: ["", "Conversa de trabalho"],
      exam: ["", "Prova oral"],
      advisor: ["", "Com seu orientador"],
      designer: ["", "Feedback difícil"],
      family: ["", "Pessoal e familiar"],
      checkout: ["", "Caso de produto"],
    },
  },
  fr: {
    title: "Que voulez-vous répéter ?",
    placeholder: "Décrivez la situation, collez une offre d'emploi ou joignez votre mémoire…",
    attach: "Joindre le mémoire",
    link: "URL de l'offre",
    removeLink: "Retirer le lien",
    readingLink: "Mocki lit l'offre…",
    send: "Préparer la répétition",
    remove: "Retirer le fichier",
    reading: "Mocki lit votre mémoire. Cela prend environ une minute…",
    planning: "Mocki prépare votre répétition…",
    start: "Commencer",
    edit: "Modifier",
    becomes: "Mocki devient",
    needsThesis: "Joignez votre mémoire et le jury le lira avant de vous interroger.",
    kinds: { defense: "Soutenance", interview: "Entretien", conversation: "Conversation" },
    suggestions: ["Répéter ma soutenance", "Entretien de Product Manager", "Demander une augmentation", "Présenter mon projet à l'équipe"],
    popular: "Scénarios populaires",
    prev: "Précédents",
    next: "Suivants",
    failed: "La répétition n'a pas pu être préparée. Réessayez.",
    wrongFile: "Mockio lit les mémoires en PDF, Word (.docx) ou photos (JPG, PNG).",
    jury: ["Président", "Méthodologue", "Spécialiste"],
    adjust: "Ajuster",
    language: "Langue",
    difficulty: "Difficulté",
    levels: { easy: "Facile", normal: "Normal", hard: "Difficile" },
    model: "Modèle",
    tiers: { standard: "Standard", free: "Gratuit (plus lent)" },
    rows: { forYou: "Pour vous", academic: "Scénarios académiques", work: "Scénarios professionnels", personal: "Personnel et familial", role: "Entretiens pour {role}", career: "Pour les étudiants en {career}", interviewAt: "Entretien chez {company}", internship: "Stage en {career}", internshipSub: "Entretien de stage", setCareer: "Indiquez vos études", setUp: "Configurer un entretien", all: "Tout voir", more: "Plus d'options" },
    cards: {
      defense: ["Répétition de soutenance", "Votre jury de trois, avec votre mémoire"],
      pm: ["Entretien de Product Manager", "Discovery, priorités et métriques"],
      founder: ["", "Conversation au travail"],
      exam: ["", "Examen oral"],
      advisor: ["", "Avec votre directeur"],
      designer: ["", "Feedback difficile"],
      family: ["", "Personnel et familial"],
      checkout: ["", "Cas produit"],
    },
  },
};

type Copy = (typeof COPY)["es"];

const HERO_VIDEO = import.meta.env.VITE_HERO_VIDEO ?? "/hero-2.mp4";
const HERO_POSTER = "/hero-2.jpg";

/** Mocki's forms, one per voice, so a jury of three is three faces. */
const AVATARS = ["/avatars/level-4.png", "/avatars/level-3.png", "/avatars/level-5.png"];

/** A lone address in the box is a job ad's link, whichever way it got there. */
const isLink = (value: string) => /^https?:\/\/\S+$/i.test(value);

type Status = { phase: "idle" } | { phase: "busy"; message: string } | { phase: "plan"; plan: Plan } | { phase: "error"; message: string };

export function WorkspaceHome(_props: { space: Space }) {
  const { locale } = useLocale();
  const copy: Copy = COPY[locale as keyof typeof COPY] ?? COPY.en;
  const language = locale === "es" || locale === "pt" || locale === "fr" ? locale : "en";
  const navigate = useNavigate();
  const { hash } = useLocation();
  // "/app#diagnostico" and friends were the thesis's tabs when the thesis was
  // the home; a link saved back then still opens that tab.
  useEffect(() => {
    const section = hash.slice(1);
    if (isThesisSection(section)) navigate(thesisPath(section), { replace: true });
  }, [hash, navigate]);
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  /** The job ad's link while that field is open; null when it is closed. */
  const [link, setLink] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>({ phase: "idle" });
  const [hasThesis, setHasThesis] = useState(false);
  const [preferences, setPreferences] = useState<Preferences | null>(null);
  const catalogue = useHomeCatalogue();
  const fileRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLTextAreaElement>(null);
  const linkRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchThesis()
      .then((result) => setHasThesis(Boolean(result.thesis)))
      .catch(() => undefined);
    fetchPreferences()
      .then((result) => setPreferences(result.preferences))
      .catch(() => undefined);
  }, []);

  // Changed from the top bar: taken at once, without fetching again.
  useEffect(() => {
    const onChange = (event: Event) => {
      const next = String((event as CustomEvent<string>).detail ?? "");
      setPreferences((current) => (current ? { ...current, practiceLanguage: next } : current));
    };
    window.addEventListener(PRACTICE_LANGUAGE_EVENT, onChange);
    return () => window.removeEventListener(PRACTICE_LANGUAGE_EVENT, onChange);
  }, []);

  const preferred = preferences?.practiceLanguage && isPracticeLanguage(preferences.practiceLanguage) ? preferences.practiceLanguage : undefined;
  /** The learner's rehearsal language, or the reading one when they chose none. */
  const practice: Language = preferred ?? language;

  // The box grows with what is typed, up to a few lines, like a chat.
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    box.style.height = "auto";
    box.style.height = `${Math.min(box.scrollHeight, 220)}px`;
  }, [text, link]);

  const prepare = async (value: string, asLink = isLink(value.trim())) => {
    const typed = value.trim();
    // A thesis attached is a defence, whatever else was typed: read it, then
    // the jury starts on its own.
    if (file) {
      setStatus({ phase: "busy", message: copy.reading });
      try {
        await uploadThesis(file);
        launch(navigate, { kind: "defense" });
      } catch (error) {
        setStatus({ phase: "error", message: error instanceof ApiError ? error.message : copy.failed });
      }
      return;
    }
    if (typed.length < 3) return;
    setStatus({ phase: "busy", message: asLink ? copy.readingLink : copy.planning });
    try {
      const res = await fetch("/api/training/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...(asLink ? { url: typed } : { text: typed }), language }),
      });
      const body = (await res.json().catch(() => ({}))) as { plan?: Plan; error?: string };
      if (!res.ok || !body.plan) throw new Error(body.error || copy.failed);
      setStatus({ phase: "plan", plan: body.plan });
    } catch (error) {
      setStatus({ phase: "error", message: error instanceof Error ? error.message : copy.failed });
    }
  };

  // Typed on the public home before signing in: prepared on arrival.
  const pendingTaken = useRef(false);
  useEffect(() => {
    if (pendingTaken.current) return;
    pendingTaken.current = true;
    const pending = takePendingAsk();
    if (!pending) return;
    setText(pending);
    void prepare(pending);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const busy = status.phase === "busy";

  return (
    <main className="pb-16">
      {/* The same footage as the public home, behind the box, so signing in
          feels like walking further into one room rather than into another. */}
      <div className="relative isolate overflow-hidden">
        <HeroVideo bare focus="object-[50%_20%] md:object-[65%_15%]" src={HERO_VIDEO} poster={HERO_POSTER} />
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-0 bg-black/60" />
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-b from-transparent to-surface-deep" />
      <section className="relative z-10 mx-auto flex w-full max-w-3xl flex-col items-center px-4 pb-14 pt-10 sm:px-6 sm:pt-16">
        <img src="/avatars/level-4.png" alt="" className="h-20 w-20 object-contain sm:h-24 sm:w-24" />
        <h1 className="mt-3 text-balance text-center text-3xl font-semibold tracking-[-0.03em] text-white sm:text-4xl">
          {copy.title}
        </h1>

        <form
          className="mt-6 w-full"
          onSubmit={(event) => {
            event.preventDefault();
            if (busy) return;
            void (link === null ? prepare(text) : prepare(link, true));
          }}
        >
          <div className="rounded-3xl bg-surface-card p-3 shadow-card ring-1 ring-[color:var(--line)] transition-shadow focus-within:shadow-lift focus-within:ring-2 focus-within:ring-[color:rgb(var(--accent-text))]">
            {file && (
              <div className="mb-2 flex items-center gap-2 rounded-2xl bg-surface-lift px-3 py-2 text-sm text-cream-bright">
                <FileText className="h-4 w-4 shrink-0 text-accent-text" aria-hidden />
                <span className="min-w-0 flex-1 truncate">{file.name}</span>
                <button type="button" aria-label={copy.remove} onClick={() => setFile(null)} className="focus-ring grid h-7 w-7 place-items-center rounded-full hover:bg-surface-card">
                  <X className="h-4 w-4" aria-hidden />
                </button>
              </div>
            )}
            {link !== null ? (
              // In place of the box, not above it: the ad is the whole request.
              <div className="flex items-center gap-2 rounded-2xl bg-surface-lift px-3 py-2 text-cream-bright">
                <Link2 className="h-4 w-4 shrink-0 text-accent-text" aria-hidden />
                <input
                  ref={linkRef}
                  autoFocus
                  type="text"
                  inputMode="url"
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  maxLength={2000}
                  value={link}
                  aria-label={copy.link}
                  placeholder="https://…"
                  onChange={(event) => setLink(event.target.value)}
                  className="min-w-0 flex-1 bg-transparent py-1 text-base outline-none placeholder:text-cream-faint"
                />
                <button type="button" aria-label={copy.removeLink} onClick={() => setLink(null)} className="focus-ring grid h-7 w-7 shrink-0 place-items-center rounded-full hover:bg-surface-card">
                  <X className="h-4 w-4" aria-hidden />
                </button>
              </div>
            ) : (
              <textarea
                ref={boxRef}
                rows={2}
                maxLength={6000}
                value={text}
                aria-label={copy.title}
                placeholder={copy.placeholder}
                onChange={(event) => setText(event.target.value)}
                onKeyDown={(event) => {
                  // Enter sends, as in a chat; Shift+Enter is a new line.
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void prepare(text);
                  }
                }}
                className="block w-full resize-none bg-transparent px-2 py-1 text-base leading-relaxed text-cream-bright outline-none placeholder:text-cream-faint"
              />
            )}
            <div className="mt-1 flex items-end justify-between gap-2">
              <div className="flex min-w-0 flex-wrap">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="focus-ring inline-flex min-h-10 items-center gap-1.5 rounded-full px-2 text-sm sm:gap-2 sm:px-3 font-medium text-cream-dim hover:bg-surface-lift hover:text-cream-bright"
              >
                <Paperclip className="h-4 w-4" aria-hidden />
                {copy.attach}
              </button>
              <button
                type="button"
                aria-pressed={link !== null}
                onClick={() => {
                  if (link !== null) {
                    setLink(null);
                    return;
                  }
                  setFile(null);
                  // A link already typed in the box moves into its field.
                  const typed = text.trim();
                  setLink(isLink(typed) ? typed : "");
                  setStatus((now) => (now.phase === "busy" ? now : { phase: "idle" }));
                }}
                className="focus-ring inline-flex min-h-10 items-center gap-1.5 rounded-full px-2 text-sm sm:gap-2 sm:px-3 font-medium text-cream-dim hover:bg-surface-lift hover:text-cream-bright aria-pressed:text-cream-bright"
              >
                <Link2 className="h-4 w-4" aria-hidden />
                {copy.link}
              </button>
              </div>
              <input
                ref={fileRef}
                type="file"
                // The same files the thesis screen reads.
                accept=".pdf,.docx,.jpg,.jpeg,.png,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/jpeg,image/png"
                className="hidden"
                onChange={(event) => {
                  const picked = event.target.files?.[0] ?? null;
                  event.target.value = "";
                  if (!picked) return;
                  if (!/\.(pdf|docx|jpe?g|png)$/i.test(picked.name)) {
                    setStatus({ phase: "error", message: copy.wrongFile });
                    return;
                  }
                  setFile(picked);
                  setLink(null);
                  setStatus({ phase: "idle" });
                }}
              />
              <button
                type="submit"
                aria-label={copy.send}
                disabled={busy || (!file && (link ?? text).trim().length < (link === null ? 3 : 4))}
                className="focus-ring grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent text-accent-ink transition-[transform,filter,opacity] duration-150 ease-press hover:brightness-105 active:scale-[0.94] disabled:opacity-40"
              >
                <ArrowUp className="h-5 w-5" aria-hidden />
              </button>
            </div>
          </div>
        </form>

        {status.phase === "idle" && !file && link === null && (
          <ul className="mt-4 flex flex-wrap justify-center gap-2">
            {copy.suggestions.map((suggestion) => (
              <li key={suggestion}>
                <button
                  type="button"
                  onClick={() => {
                    setText(suggestion);
                    void prepare(suggestion);
                  }}
                  className="focus-ring rounded-full bg-surface-card px-4 py-2 text-sm text-cream-dim shadow-card transition-colors hover:text-cream-bright"
                >
                  {suggestion}
                </button>
              </li>
            ))}
          </ul>
        )}

        <div aria-live="polite" className="mt-5 w-full">
          {status.phase === "busy" && (
            <p role="status" className="flex items-center justify-center gap-3 text-sm text-cream-dim">
              <span aria-hidden className="h-2 w-2 animate-pulse rounded-full bg-accent" />
              {status.message}
            </p>
          )}
          {status.phase === "error" && (
            <p role="alert" className="rounded-2xl bg-step-soft px-4 py-3 text-center text-sm text-cream-bright">
              {status.message}
            </p>
          )}
          {status.phase === "plan" && (
            <PlanCard
              plan={status.plan}
              copy={copy}
              hasThesis={hasThesis}
              freeTier={catalogue.freeTier}
              readingLanguage={language}
              preferred={preferred}
              onAttach={() => fileRef.current?.click()}
              onEdit={() => {
                setStatus({ phase: "idle" });
                (linkRef.current ?? boxRef.current)?.focus();
              }}
              onStart={(target, settings) => launch(navigate, target, settings)}
            />
          )}
        </div>
      </section>
      </div>

      <HomeRows
        copy={copy}
        catalogue={catalogue}
        language={practice}
        lang={language}
        preferences={preferences}
        onPick={(card) => {
          if ("launch" in card.target) {
            launch(navigate, card.target.launch, preferred ? { language: preferred } : {});
            return;
          }
          setLink(null);
          setText(card.target.ask);
          window.scrollTo({ top: 0, behavior: "smooth" });
          void prepare(card.target.ask);
        }}
      />

      {preferences && !preferences.onboarded && (
        <Onboarding
          onDone={(changes) => {
            setPreferences({ ...preferences, ...changes });
            if (changes.practiceLanguage) window.dispatchEvent(new CustomEvent(PRACTICE_LANGUAGE_EVENT, { detail: changes.practiceLanguage }));
          }}
        />
      )}
    </main>
  );
}

/**
 * What Mockio made of the request: who it becomes, what is rehearsed, and the
 * one button. A defence without a thesis asks for the file instead, since the
 * jury cannot question a thesis it has not read.
 */
function PlanCard({
  plan,
  copy,
  hasThesis,
  freeTier,
  readingLanguage,
  preferred,
  onAttach,
  onEdit,
  onStart,
}: {
  plan: Plan;
  copy: Copy;
  hasThesis: boolean;
  freeTier: boolean;
  readingLanguage: Language;
  preferred?: Language;
  onAttach: () => void;
  onEdit: () => void;
  onStart: (target: Launch, settings: LaunchSettings) => void;
}) {
  // Folded by default: the defaults are good enough to start with, and the
  // card's job is the one button.
  const [adjusting, setAdjusting] = useState(false);
  const [settings, setSettings] = useState<LaunchSettings>({});
  const avatars = plan.kind === "defense" ? (plan.avatars.length ? plan.avatars : copy.jury) : plan.avatars;
  const blocked = plan.kind === "defense" && !hasThesis;
  // A language the request named wins; one Mockio only guessed from the words
  // typed gives way to the language the learner chose to rehearse in.
  const named = plan.language && plan.language !== readingLanguage ? plan.language : undefined;
  const languageNow: Language = settings.language ?? named ?? preferred ?? plan.language ?? readingLanguage;
  return (
    <div className="rounded-3xl bg-surface-card p-5 shadow-lift sm:p-6">
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
      <div className="flex shrink-0 -space-x-4">
        {avatars.slice(0, 3).map((name, i) => (
          <img key={name + i} src={AVATARS[i % AVATARS.length]} alt="" title={name} className="h-14 w-14 rounded-full bg-accent-soft object-contain p-1 ring-2 ring-[color:rgb(var(--surface-card))]" />
        ))}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-accent-text">{copy.kinds[plan.kind]}</p>
        <h2 className="mt-1 text-lg font-semibold leading-snug text-cream-bright">{plan.title}</h2>
        {avatars.length > 0 && (
          <p className="mt-1 text-sm text-cream-dim">
            {copy.becomes}: {avatars.join(" · ")}
          </p>
        )}
        {blocked && <p className="mt-2 text-sm text-cream-dim">{copy.needsThesis}</p>}
      </div>
      {/* On a phone the one button comes first, full width; the two quiet
          ones sit under it instead of pushing it off the edge. */}
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <button
          type="button"
          aria-expanded={adjusting}
          onClick={() => setAdjusting((value) => !value)}
          className="focus-ring inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-sm font-medium text-cream-dim hover:bg-surface-lift hover:text-cream-bright aria-expanded:bg-surface-lift aria-expanded:text-cream-bright"
        >
          <SlidersHorizontal className="h-4 w-4" aria-hidden />
          {copy.adjust}
        </button>
        <button
          type="button"
          onClick={onEdit}
          className="focus-ring inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-sm font-medium text-cream-dim hover:bg-surface-lift hover:text-cream-bright"
        >
          <Pencil className="h-4 w-4" aria-hidden />
          {copy.edit}
        </button>
        <button
          type="button"
          onClick={() => (blocked ? onAttach() : onStart(launchOf(plan), { ...settings, language: languageNow }))}
          className="focus-ring order-first inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-accent px-6 sm:order-none sm:w-auto text-sm font-semibold text-accent-ink transition-[transform,filter] duration-150 ease-press hover:brightness-105 active:scale-[0.97]"
        >
          {blocked ? <Paperclip className="h-4 w-4" aria-hidden /> : <Play className="h-4 w-4 fill-current" aria-hidden />}
          {blocked ? copy.attach : copy.start}
        </button>
      </div>
    </div>
    {adjusting && (
      <div className="mt-4 grid gap-4 border-t border-line pt-4 sm:grid-cols-3">
        <Choice
          label={copy.language}
          value={languageNow}
          options={PRACTICE_LANGUAGES.map(({ id, label }) => ({ id, label }))}
          onChange={(id) => setSettings({ ...settings, language: id as Language })}
        />
        <Choice
          label={copy.difficulty}
          value={settings.difficulty ?? "normal"}
          options={(["easy", "normal", "hard"] as const).map((id) => ({ id, label: copy.levels[id] }))}
          onChange={(id) => setSettings({ ...settings, difficulty: id as LaunchSettings["difficulty"] })}
        />
        {/* The rest of an interview's settings — round, level, interviewer —
            on their own screen, with what was read here already in it. */}
        {plan.kind === "interview" && (
          <Link
            to="/app/practice"
            state={{ role: plan.role, company: plan.company, jobPosting: plan.jobPosting }}
            className="focus-ring self-end justify-self-start rounded-full py-1.5 text-sm font-medium text-accent-text underline-offset-4 hover:underline"
          >
            {copy.rows.more}
          </Link>
        )}
        {/* Only where it means something: the free model plays conversations. */}
        {freeTier && plan.kind === "conversation" && (
          <Choice
            label={copy.model}
            value={settings.tier ?? "standard"}
            options={(["standard", "free"] as const).map((id) => ({ id, label: copy.tiers[id] }))}
            onChange={(id) => setSettings({ ...settings, tier: id as LaunchSettings["tier"] })}
          />
        )}
      </div>
    )}
    </div>
  );
}


/** A small segmented choice: a label and a row of pills, one pressed. */
function Choice({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { id: string; label: string }[];
  onChange: (id: string) => void;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-xs font-medium text-cream-dim">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            aria-pressed={value === option.id}
            onClick={() => onChange(option.id)}
            className="focus-ring rounded-full bg-surface-lift px-3 py-1.5 text-xs font-medium text-cream-dim transition-colors hover:text-cream-bright aria-pressed:bg-cream-bright aria-pressed:text-surface-base"
          >
            {option.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

interface RowCard {
  id: string;
  title: string;
  subtitle: string;
  avatar: string;
  /** Either a rehearsal that starts on the click, or words typed into the box. */
  target: { launch: Launch } | { ask: string };
}

/** The way from a row to the screen where that kind is set up by hand. */
interface RowLink {
  to: string;
  label: string;
  state?: { role: string };
}

const CARD_AVATARS = ["/avatars/level-1.png", "/avatars/level-2.png", "/avatars/level-3.png", "/avatars/level-4.png", "/avatars/level-5.png", "/avatars/level-6.png"];
const avatarAt = (i: number) => CARD_AVATARS[i % CARD_AVATARS.length]!;
const fill = (template: string, values: Record<string, string>) => template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? "");

/**
 * The rows under the box, Netflix's way: what is popular, then what this
 * learner said they care about, then the catalogue by kind, then rows built
 * from their role and their degree. A row with nothing in it is not shown.
 */
function HomeRows({
  copy,
  catalogue,
  language,
  lang,
  preferences,
  onPick,
}: {
  copy: Copy;
  catalogue: HomeCatalogue;
  language: Language;
  lang: "es" | "en" | "pt" | "fr";
  preferences: Preferences | null;
  onPick: (card: RowCard) => void;
}) {
  const scenario = (id: string) => catalogue.scenarios.find((item) => item.id === id);
  const caseItem = catalogue.cases.find((item) => item.id === "case-d");
  const fromCatalogue = (key: keyof Copy["cards"], id: string, avatar: string): RowCard | null => {
    const item = scenario(id);
    return item
      ? { id: key, title: item.title, subtitle: copy.cards[key][1] ?? "", avatar, target: { launch: { kind: "catalogue", domain: item.domain, id: item.id } } }
      : null;
  };
  const defenseCard: RowCard = { id: "defense", title: copy.cards.defense[0] ?? "", subtitle: copy.cards.defense[1] ?? "", avatar: "/avatars/level-3.png", target: { launch: { kind: "defense" } } };
  const interview = (role: string, company = ""): Launch => ({ kind: "interview", role, company, jobPosting: "", language });
  const popular: RowCard[] = [
    defenseCard,
    { id: "pm", title: copy.cards.pm[0] ?? "", subtitle: copy.cards.pm[1] ?? "", avatar: "/avatars/level-4.png", target: { launch: interview("Product Manager") } },
    fromCatalogue("founder", "founder-no", "/avatars/level-5.png"),
    fromCatalogue("exam", "oral-exam-question", "/avatars/level-2.png"),
    fromCatalogue("advisor", "advisor-scope", "/avatars/level-6.png"),
    fromCatalogue("designer", "designer-feedback", "/avatars/level-1.png"),
    fromCatalogue("family", "family-money", "/avatars/level-2.png"),
    caseItem ? { id: "checkout", title: caseItem.title, subtitle: copy.cards.checkout[1], avatar: "/avatars/level-6.png", target: { launch: { kind: "case", id: caseItem.id } } } : null,
  ].filter((card): card is RowCard => card !== null);

  const ofKind = (match: (item: HomeCatalogue["scenarios"][number]) => boolean): RowCard[] =>
    catalogue.scenarios.filter(match).map((item, i) => ({
      id: item.id,
      title: item.title,
      subtitle: item.category,
      avatar: avatarAt(i + 1),
      target: { launch: { kind: "catalogue", domain: item.domain, id: item.id } },
    }));

  const forYou: RowCard[] = topicsFor(preferences?.favourites ?? []).map((topic, i) => ({
    id: topic.id,
    title: topic.label[lang],
    subtitle: topic.ask[lang],
    avatar: avatarAt(i),
    target: { ask: topic.ask[lang] },
  }));

  const role = preferences?.defaultRole?.trim() ?? "";
  const roleRow: RowCard[] = role
    ? [
        { id: "role", title: role, subtitle: copy.kinds.interview, avatar: "/avatars/level-4.png", target: { launch: interview(role) } },
        ...catalogue.companies.slice(0, 10).map((company, i) => ({
          id: `role-${company.id}`,
          title: fill(copy.rows.interviewAt, { company: company.name }),
          subtitle: role,
          avatar: avatarAt(i + 2),
          target: { launch: interview(role, company.name) },
        })),
      ]
    : [];

  const career = preferences?.career?.trim() ?? "";
  const academicTopics = TOPIC_CATEGORIES.find((category) => category.id === "academic")?.topics ?? [];
  const careerRow: RowCard[] = career
    ? [
        defenseCard,
        { id: "internship", title: fill(copy.rows.internship, { career }), subtitle: copy.rows.internshipSub, avatar: "/avatars/level-5.png", target: { launch: interview(fill(copy.rows.internship, { career })) } },
        ...academicTopics
          .filter((topic) => topic.id !== "academic:thesis")
          .map((topic, i) => ({
            id: `career-${topic.id}`,
            title: topic.label[lang],
            subtitle: career,
            avatar: avatarAt(i + 3),
            target: { ask: `${topic.ask[lang]} (${career})` },
          })),
      ]
    : [];

  /* Each kind's own screen, linked from its row. The cards start a rehearsal
     on the spot, which left the screens where one is set up by hand with no
     door from here. */
  const setUp = { to: "/app/practice", label: copy.rows.setUp };
  const rows: { id: string; title: string; cards: RowCard[]; link?: RowLink }[] = [
    { id: "popular", title: copy.popular, cards: popular },
    { id: "for-you", title: copy.rows.forYou, cards: forYou },
    { id: "role", title: fill(copy.rows.role, { role }), cards: roleRow, link: { ...setUp, state: { role } } },
    { id: "career", title: fill(copy.rows.career, { career }), cards: careerRow },
    { id: "academic", title: copy.rows.academic, cards: [defenseCard, ...ofKind((item) => item.domain === "education")], link: { to: "/app/training/education", label: copy.rows.all } },
    { id: "work", title: copy.rows.work, cards: [popular[1]!, ...ofKind((item) => item.domain === "professional" && !item.personal)], link: role ? { to: "/app/training/professional", label: copy.rows.all } : setUp },
    { id: "personal", title: copy.rows.personal, cards: ofKind((item) => Boolean(item.personal)), link: { to: "/app/training/professional?track=personal", label: copy.rows.all } },
  ];

  return (
    <>
      {rows
        .filter((row) => row.cards.length > 0)
        .map((row) => (
          <CardRow key={row.id} id={row.id} title={row.title} cards={row.cards} link={row.link} copy={copy} onPick={onPick} />
        ))}
    </>
  );
}

/** One horizontal row of cards, with paging buttons on wide screens. */
function CardRow({ id, title, cards, link, copy, onPick }: { id: string; title: string; cards: RowCard[]; link?: RowLink; copy: Copy; onPick: (card: RowCard) => void }) {
  const track = useRef<HTMLUListElement>(null);
  const page = (direction: 1 | -1) => {
    const el = track.current;
    if (el) el.scrollBy({ left: direction * el.clientWidth * 0.9, behavior: "smooth" });
  };
  const headingId = `${id}-heading`;

  return (
    <section aria-labelledby={headingId} className="group/row relative mt-6 first:mt-4">
      <div className="mx-auto mb-3 flex w-full max-w-[110rem] items-baseline justify-between gap-4 px-4 sm:px-6 lg:px-10">
        <h2 id={headingId} className="min-w-0 text-lg font-semibold text-cream-bright sm:text-xl">
          {title}
        </h2>
        {link && (
          <Link
            to={link.to}
            state={link.state}
            aria-label={`${link.label}: ${title}`}
            className="focus-ring shrink-0 rounded-full py-1 text-sm font-medium text-accent-text underline-offset-4 hover:underline"
          >
            {link.label}
          </Link>
        )}
      </div>
      <ul
        ref={track}
        // The last card fades at the edge on wide screens: there is more.
        className="flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-4 pt-1 [scrollbar-width:none] sm:scroll-px-6 sm:gap-4 sm:px-6 md:pr-24 md:[mask-image:linear-gradient(to_right,#000_calc(100%-6rem),transparent)] lg:scroll-px-10 lg:pl-10 [&::-webkit-scrollbar]:hidden"
      >
        {cards.map((card, i) => (
          <li key={card.id} className="w-[72%] shrink-0 snap-start sm:w-[38%] md:w-[29%] lg:w-[22%] 2xl:w-[17%]">
            <button
              type="button"
              onClick={() => onPick(card)}
              className="focus-ring group/card relative isolate flex aspect-[3/4] w-full items-end sm:aspect-[4/5] overflow-hidden rounded-[20px] bg-black text-left shadow-card transition-shadow duration-200 hover:shadow-lift"
            >
              <ScenarioScene scene={sceneFor(card.id, i)} avatar={card.avatar} />
              <span className="relative flex w-full items-end gap-3 p-4">
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 text-base font-semibold leading-snug text-white">{card.title}</span>
                  <span className="mt-1 line-clamp-1 text-sm leading-snug text-white/80 sm:line-clamp-2">{card.subtitle}</span>
                </span>
                <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent text-accent-ink transition-transform duration-200 ease-press motion-safe:group-hover/card:scale-110">
                  <Play className="h-4 w-4 fill-current" />
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {(["left", "right"] as const).map((side) => {
        const Icon = side === "left" ? ChevronLeft : ChevronRight;
        return (
          <button
            key={side}
            type="button"
            aria-label={side === "left" ? copy.prev : copy.next}
            onClick={() => page(side === "left" ? -1 : 1)}
            className={`focus-ring absolute top-[55%] z-10 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-surface-card text-cream-bright opacity-0 shadow-float transition-opacity duration-150 focus-visible:opacity-100 group-hover/row:opacity-100 md:grid ${
              side === "left" ? "left-2 lg:left-4" : "right-2 lg:right-4"
            }`}
          >
            <Icon className="h-5 w-5" aria-hidden />
          </button>
        );
      })}
    </section>
  );
}
