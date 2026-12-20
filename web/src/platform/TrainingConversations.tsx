import { PRACTICE_LANGUAGES, isPracticeLanguage, type PracticeLanguageId } from "@/lib/practice-languages";
import { useEffect, useRef, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { SCENARIO_ES, SCENARIO_FR, SCENARIO_PT } from "@/lib/training-copy";
import { Globe2, GraduationCap, Lightbulb, MessagesSquare, RotateCcw, Terminal } from "lucide-react";
import { Action, CheckItem, Chip, FadeRise, Field, IconTile, InsetPanel, InterviewerPresence, Meter, MonoLabel, Notice, Panel, Waveform, Widget } from "@/design-system";
import { useLocale } from "@/hooks/useLocale";
import { PageBody, PageHeader } from "./AppShell";

export interface ScenarioItem {
  id: string;
  domain: "education" | "professional";
  personal?: boolean;
  title: string;
  role: string;
  brief: string;
  goal: string;
}

export interface CultureItem {
  id: "neutral" | "latam" | "north-america";
  label: string;
  detail: string;
}

interface Turn {
  role: "user" | "assistant";
  text: string;
}

interface ConversationState {
  token: string;
  messages: Turn[];
  answers: number;
  maxAnswers: number;
  complete: boolean;
}

interface FeedbackData {
  /** 0–100; absent from feedback written before scores existed. */
  score?: number;
  summary: string;
  strengths: string[];
  improvements: string[];
  suggestedReply: string;
  nextPractice: string;
}

type TrackFilter = "all" | "tech" | "personal";

/** The id a described scenario takes in the list; never a catalogue id. */
const CUSTOM_ID = "custom";


const CULTURE_ES: Record<CultureItem["id"], { label: string; detail: string }> = {
  neutral: {
    label: "Sin contexto regional específico",
    detail: "Pregunta por las preferencias individuales sin asumir normas regionales.",
  },
  latam: {
    label: "Latinoamérica",
    detail: "El contexto es Latinoamérica. Considera matices de cercanía, manejo de la armonía y respeto relacional sin caer en estereotipos.",
  },
  "north-america": {
    label: "Norteamérica",
    detail: "El contexto es Norteamérica. Considera acuerdos explícitos y comunicación directa adaptada a cada equipo o familia.",
  },
};


const CULTURE_FR: Record<CultureItem["id"], { label: string; detail: string }> = {
  neutral: {
    label: "Sans contexte régional spécifique",
    detail: "Interrogez les préférences individuelles sans présumer de normes régionales.",
  },
  latam: {
    label: "Amérique latine",
    detail: "Le cadre est l'Amérique latine. Tenez compte de la proximité relationnelle et du tact sans tomber dans les stéréotypes.",
  },
  "north-america": {
    label: "Amérique du Nord",
    detail: "Le cadre est l'Amérique du Nord. Privilégiez des accords explicites et une communication directe adaptée à chaque équipe ou famille.",
  },
};


const CULTURE_PT: Record<CultureItem["id"], { label: string; detail: string }> = {
  neutral: {
    label: "Sem contexto regional específico",
    detail: "Pergunte pelas preferências individuais sem assumir normas regionais.",
  },
  latam: {
    label: "América Latina",
    detail: "O contexto é a América Latina. Considere nuances de proximidade, harmonia e respeito relacional sem cair em estereótipos.",
  },
  "north-america": {
    label: "América do Norte",
    detail: "O contexto é a América do Norte. Considere acordos explícitos e comunicação direta adaptada a cada equipe ou família.",
  },
};

const COPY = {
  en: {
    eduTitle: "Academic conversations",
    eduIntro: "Pick a situation from your studies and rehearse it before it happens.",
    proTitle: "Conversations at work and in life",
    proIntro: "Pick the conversation you find hard and rehearse it first.",
    trackLabel: "Focus area",
    trackAll: "All",
    trackTech: "Work",
    trackPersonal: "Personal and family",
    scenarioHeading: "Choose a situation",
    cultureHeading: "Where it happens",
    languageHeading: "Language",
    partnerRole: "You will talk to",
    situation: "Situation",
    goal: "Your objective",
    startBtn: "Start rehearsal",
    startingBtn: "Opening conversation…",
    turnCount: (answers: number, max: number) => `Exchange ${answers} of ${max}`,
    partnerTag: "Counterpart",
    youTag: "You",
    replyLabel: "Your response",
    replyPlaceholder: "Write what you would actually say in this conversation…",
    sendBtn: "Send response",
    sendingBtn: "Responding…",
    feedbackBtn: "Get coaching feedback",
    feedbackLoading: "Preparing coaching feedback…",
    resetBtn: "Choose another scenario",
    hintBtn: "Give me a hint",
    hintLoading: "Thinking…",
    retryBtn: "Rehearse again",
    scoreLabel: "Score",
    progressLine: (previous: number, now: number) => `Last time ${previous} → now ${now}`,
    firstAttempt: "First attempt at this scenario. Repeat it to see your progress.",
    feedbackEyebrow: "Coaching observation",
    feedbackTitle: "What worked and what to try next",
    strengths: "What worked well",
    improvements: "Where to sharpen",
    suggestedReply: "Alternative phrasing in your voice",
    nextPractice: "Next deliberate practice",
    loadingCatalogue: "Loading conversation catalogue…",
    personalBadge: "Personal & family",
    techBadge: "Tech & workplace",
    academicBadge: "Academic",
  },
  es: {
    eduTitle: "Conversaciones académicas",
    eduIntro: "Elige una situación de tus estudios y ensáyala antes de que pase.",
    proTitle: "Conversaciones de trabajo y de la vida",
    proIntro: "Elige la conversación que te cuesta y ensáyala primero.",
    trackLabel: "Área de práctica",
    trackAll: "Todas",
    trackTech: "Trabajo",
    trackPersonal: "Personal y familiar",
    scenarioHeading: "Elige una situación",
    cultureHeading: "Dónde ocurre",
    languageHeading: "Idioma",
    partnerRole: "Hablarás con",
    situation: "Situación",
    goal: "Tu objetivo",
    startBtn: "Comenzar simulación",
    startingBtn: "Iniciando simulación…",
    turnCount: (answers: number, max: number) => `Intercambio ${answers} de ${max}`,
    partnerTag: "Contraparte",
    youTag: "Tú",
    replyLabel: "Tu respuesta",
    replyPlaceholder: "Escribe lo que dirías con tus propias palabras…",
    sendBtn: "Enviar respuesta",
    sendingBtn: "Respondiendo…",
    feedbackBtn: "Pedir feedback de la práctica",
    feedbackLoading: "Preparando observaciones…",
    resetBtn: "Cambiar de escenario",
    hintBtn: "Dame una pista",
    hintLoading: "Pensando…",
    retryBtn: "Repetir",
    scoreLabel: "Nota",
    progressLine: (previous: number, now: number) => `La vez anterior ${previous} → ahora ${now}`,
    firstAttempt: "Primer intento en este escenario. Repítelo para ver tu progreso.",
    feedbackEyebrow: "Observaciones de práctica",
    feedbackTitle: "Qué funcionó y qué ajustar en el siguiente intento",
    strengths: "Puntos sólidos",
    improvements: "Ajustes recomendados",
    suggestedReply: "Propuesta de respuesta con tu propia voz",
    nextPractice: "Siguiente ejercicio sugerido",
    loadingCatalogue: "Cargando catálogo de escenarios…",
    personalBadge: "Personal y familiar",
    techBadge: "Tech y trabajo",
    academicBadge: "Académico",
  },
  pt: {
    eduTitle: "Conversas acadêmicas",
    eduIntro: "Escolha uma situação dos seus estudos e ensaie antes que aconteça.",
    proTitle: "Conversas do trabalho e da vida",
    proIntro: "Escolha a conversa que é difícil para você e ensaie primeiro.",
    trackLabel: "Área de prática",
    trackAll: "Todas",
    trackTech: "Trabalho",
    trackPersonal: "Pessoal e familiar",
    scenarioHeading: "Escolha uma situação",
    cultureHeading: "Onde acontece",
    languageHeading: "Idioma",
    partnerRole: "Você vai falar com",
    situation: "Situação",
    goal: "Seu objetivo",
    startBtn: "Iniciar simulação",
    startingBtn: "Iniciando simulação…",
    turnCount: (answers: number, max: number) => `Interação ${answers} de ${max}`,
    partnerTag: "Contraparte",
    youTag: "Você",
    replyLabel: "Sua resposta",
    replyPlaceholder: "Escreva o que você diria com suas próprias palavras…",
    sendBtn: "Enviar resposta",
    sendingBtn: "Respondendo…",
    feedbackBtn: "Solicitar feedback da prática",
    feedbackLoading: "Preparando observações…",
    resetBtn: "Escolher outro cenário",
    hintBtn: "Me dê uma dica",
    hintLoading: "Pensando…",
    retryBtn: "Repetir",
    scoreLabel: "Nota",
    progressLine: (previous: number, now: number) => `Da última vez ${previous} → agora ${now}`,
    firstAttempt: "Primeira tentativa neste cenário. Repita para ver seu progresso.",
    feedbackEyebrow: "Observações da prática",
    feedbackTitle: "O que funcionou e o que ajustar na próxima tentativa",
    strengths: "Pontos fortes",
    improvements: "Ajustes recomendados",
    suggestedReply: "Sugestão de resposta na sua voz",
    nextPractice: "Próximo exercício sugerido",
    loadingCatalogue: "Carregando catálogo de cenários…",
    personalBadge: "Pessoal e familiar",
    techBadge: "Tech e trabalho",
    academicBadge: "Acadêmico",
  },
  fr: {
    eduTitle: "Conversations académiques",
    eduIntro: "Choisissez une situation de vos études et répétez-la avant qu'elle n'arrive.",
    proTitle: "Conversations au travail et dans la vie",
    proIntro: "Choisissez la conversation qui vous coûte et répétez-la d'abord.",
    trackLabel: "Domaine de pratique",
    trackAll: "Toutes",
    trackTech: "Travail",
    trackPersonal: "Personnel et familial",
    scenarioHeading: "Choisissez une situation",
    cultureHeading: "Où cela se passe",
    languageHeading: "Langue",
    partnerRole: "Vous parlerez avec",
    situation: "Situation",
    goal: "Votre objectif",
    startBtn: "Démarrer la simulation",
    startingBtn: "Ouverture de la simulation…",
    turnCount: (answers: number, max: number) => `Échange ${answers} sur ${max}`,
    partnerTag: "Interlocuteur",
    youTag: "Vous",
    replyLabel: "Votre réponse",
    replyPlaceholder: "Écrivez ce que vous diriez réellement dans cette conversation…",
    sendBtn: "Envoyer la réponse",
    sendingBtn: "Réponse en cours…",
    feedbackBtn: "Obtenir le retour de coaching",
    feedbackLoading: "Préparation des observations…",
    resetBtn: "Choisir un autre scénario",
    hintBtn: "Donne-moi un indice",
    hintLoading: "Réflexion…",
    retryBtn: "Recommencer",
    scoreLabel: "Note",
    progressLine: (previous: number, now: number) => `La dernière fois ${previous} → maintenant ${now}`,
    firstAttempt: "Premier essai sur ce scénario. Recommencez pour voir vos progrès.",
    feedbackEyebrow: "Observations de coaching",
    feedbackTitle: "Ce qui a fonctionné et quoi ajuster au prochain essai",
    strengths: "Points forts",
    improvements: "Axes d'amélioration",
    suggestedReply: "Reformulation suggérée avec votre propre voix",
    nextPractice: "Prochain exercice recommandé",
    loadingCatalogue: "Chargement du catalogue de scénarios…",
    personalBadge: "Personnel et familial",
    techBadge: "Tech et travail",
    academicBadge: "Académique",
  },
} as const;

export function TrainingConversations({ domain }: { domain: "education" | "professional" }) {
  const { locale } = useLocale();
  const copy = locale === "es" ? COPY.es : locale === "pt" ? COPY.pt : locale === "fr" ? COPY.fr : COPY.en;

  // A scenario the learner described and confirmed on the "make one for you"
  // screen. Read once: it stays on the history entry, and re-reading it would
  // put it back after they chose another.
  const location = useLocation();
  const [custom] = useState<ScenarioItem | null>(() => {
    const arrived = (location.state as { custom?: Omit<ScenarioItem, "id"> } | null)?.custom;
    return arrived && arrived.domain === domain ? { ...arrived, id: CUSTOM_ID } : null;
  });
  // Opened from a card or the search: that scenario, preselected.
  const [params] = useSearchParams();
  const wanted = params.get("id");
  // Sent with one click from the home screen: start the partner as soon as
  // the catalogue is in, once, instead of waiting for a second click here.
  const [autostart] = useState(() => Boolean((location.state as { autostart?: boolean } | null)?.autostart));
  const autostarted = useRef(false);

  const [scenarios, setScenarios] = useState<ScenarioItem[]>([]);
  const [cultures, setCultures] = useState<CultureItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [track, setTrack] = useState<TrackFilter>(params.get("track") === "personal" ? "personal" : "all");
  const [selectedId, setSelectedId] = useState<string>("");
  const [culture, setCulture] = useState<CultureItem["id"]>(domain === "professional" ? "latam" : "neutral");
  // Chosen on the home card's "Adjust", when the learner opened it.
  const [arrivedSettings] = useState(
    () => (location.state as { language?: string; difficulty?: string; tier?: string } | null) ?? {},
  );
  const [language, setLanguage] = useState<PracticeLanguageId>(() => {
    const asked = arrivedSettings.language;
    if (isPracticeLanguage(asked)) return asked;
    return locale === "es" ? "es" : locale === "pt" ? "pt" : locale === "fr" ? "fr" : "en";
  });
  const difficulty = arrivedSettings.difficulty === "easy" || arrivedSettings.difficulty === "hard" ? arrivedSettings.difficulty : "normal";
  const tier = arrivedSettings.tier === "free" ? "free" : "standard";
  const [hint, setHint] = useState<string | null>(null);
  /** This scenario's scores, oldest first, as returned with the feedback. */
  const [history, setHistory] = useState<{ score: number | null }[]>([]);

  const [session, setSession] = useState<ConversationState | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState<"start" | "answer" | "feedback" | "hint" | null>(null);
  const [feedback, setFeedback] = useState<FeedbackData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch("/api/training/catalogue")
      .then(async (res) => {
        if (!res.ok) throw new Error("Could not load training catalogue.");
        return (await res.json()) as { scenarios: ScenarioItem[]; cultures: CultureItem[] };
      })
      .then((data) => {
        if (!active) return;
        const domainScenarios = [
          ...(custom ? [custom] : []),
          ...(data.scenarios ?? []).filter((s) => s.domain === domain),
        ];
        setScenarios(domainScenarios);
        setCultures(data.cultures ?? []);
        const first = domainScenarios.find((s) => s.id === wanted) ?? domainScenarios[0];
        if (first) setSelectedId(first.id);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "Could not load catalogue.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [domain]);

  const filteredScenarios = scenarios.filter((s) => {
    if (domain !== "professional" || track === "all") return true;
    return track === "personal" ? Boolean(s.personal) : !s.personal;
  });

  const activeScenario =
    filteredScenarios.find((s) => s.id === selectedId) ??
    filteredScenarios[0] ??
    scenarios[0] ??
    null;

  function localizeScenario(item: ScenarioItem) {
    if (language === "es" && SCENARIO_ES[item.id]) return SCENARIO_ES[item.id]!;
    if (language === "fr" && SCENARIO_FR[item.id]) return SCENARIO_FR[item.id]!;
    if (language === "pt" && SCENARIO_PT[item.id]) return SCENARIO_PT[item.id]!;
    return item;
  }

  function localizeCulture(item: CultureItem) {
    if (language === "es" && CULTURE_ES[item.id]) return CULTURE_ES[item.id]!;
    if (language === "fr" && CULTURE_FR[item.id]) return CULTURE_FR[item.id]!;
    if (language === "pt" && CULTURE_PT[item.id]) return CULTURE_PT[item.id]!;
    return item;
  }

  async function handleStart() {
    if (!activeScenario) return;
    setBusy("start");
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch("/api/training/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(activeScenario.id === CUSTOM_ID
            ? {
                custom: {
                  domain: activeScenario.domain,
                  title: activeScenario.title,
                  role: activeScenario.role,
                  brief: activeScenario.brief,
                  goal: activeScenario.goal,
                },
              }
            : { scenarioId: activeScenario.id }),
          culture,
          language,
          difficulty,
          tier,
        }),
      });
      const body = (await res.json()) as ConversationState & { error?: string };
      if (!res.ok) throw new Error(body.error || "Could not start rehearsal.");
      setSession(body);
      setDraft("");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not start rehearsal.");
    } finally {
      setBusy(null);
    }
  }

  async function handleSend() {
    if (!session || !draft.trim()) return;
    setBusy("answer");
    setError(null);
    try {
      const res = await fetch("/api/training/conversations/answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: session.token,
          answer: draft.trim(),
        }),
      });
      const body = (await res.json()) as ConversationState & { error?: string };
      if (!res.ok) throw new Error(body.error || "Could not send response.");
      setSession(body);
      setDraft("");
      setHint(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not send response.");
    } finally {
      setBusy(null);
    }
  }

  async function handleFeedback() {
    if (!session) return;
    setBusy("feedback");
    setError(null);
    try {
      const res = await fetch("/api/training/conversations/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: session.token }),
      });
      const body = (await res.json()) as { feedback?: FeedbackData; history?: { score: number | null }[]; error?: string };
      if (!res.ok || !body.feedback) throw new Error(body.error || "Could not prepare feedback.");
      setFeedback(body.feedback);
      setHistory(body.history ?? []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not prepare feedback.");
    } finally {
      setBusy(null);
    }
  }

  async function handleHint() {
    if (!session) return;
    setBusy("hint");
    setError(null);
    try {
      const res = await fetch("/api/training/conversations/hint", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: session.token }),
      });
      const body = (await res.json()) as { hint?: string; error?: string };
      if (!res.ok || !body.hint) throw new Error(body.error || "Could not prepare a hint.");
      setHint(body.hint);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not prepare a hint.");
    } finally {
      setBusy(null);
    }
  }

  /** The same scenario again, from the start, with the same settings. */
  async function handleRetry() {
    setFeedback(null);
    setHint(null);
    setSession(null);
    await handleStart();
  }

  useEffect(() => {
    if (!autostart || autostarted.current || loading || session || !activeScenario) return;
    autostarted.current = true;
    void handleStart();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autostart, loading, activeScenario?.id]);

  return (
    <main>
      <PageHeader
        title={domain === "education" ? copy.eduTitle : copy.proTitle}
        meta={domain === "education" ? copy.eduIntro : copy.proIntro}
      />

      <PageBody className="space-y-6 pt-2">
        {error && <Notice tone="error">{error}</Notice>}

        {loading ? (
          <Widget label="CATALOGUE" className="p-6">
            <p role="status" className="text-sm text-cream-dim">
              {copy.loadingCatalogue}
            </p>
          </Widget>
        ) : !session ? (
          <div className="grid gap-5 pb-20 lg:grid-cols-12 lg:gap-6 lg:pb-0">
            {/* The situations. On a phone each one is its name until it is the
                chosen one: nine cards with their brief and their counterpart
                were four screens of reading before the button. */}
            <section aria-labelledby="scenario-picker-heading" className="min-w-0 space-y-3 lg:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
                <h2 id="scenario-picker-heading" className="text-base font-medium text-cream-bright">
                  {copy.scenarioHeading}
                </h2>
                {domain === "professional" && (
                  <fieldset className="flex min-w-0 gap-1.5 overflow-x-auto [scrollbar-width:none]">
                    <legend className="sr-only">{copy.trackLabel}</legend>
                    {(
                      [
                        ["all", copy.trackAll],
                        ["tech", copy.trackTech],
                        ["personal", copy.trackPersonal],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={track === id}
                        onClick={() => {
                          setTrack(id);
                          const nextList = scenarios.filter((s) =>
                            id === "all" ? true : id === "personal" ? Boolean(s.personal) : !s.personal,
                          );
                          if (nextList[0]) setSelectedId(nextList[0].id);
                        }}
                        className="focus-ring shrink-0 rounded-full bg-surface-card px-3.5 py-2 text-sm font-medium text-cream-dim transition-colors hover:text-cream-bright aria-pressed:bg-cream-bright aria-pressed:text-surface-base"
                      >
                        {label}
                      </button>
                    ))}
                  </fieldset>
                )}
              </div>

              <div className="grid gap-2 md:grid-cols-2 md:gap-3">
                {filteredScenarios.map((item, idx) => {
                  const localized = localizeScenario(item);
                  const selected = activeScenario?.id === item.id;
                  const Icon =
                    item.domain === "education"
                      ? GraduationCap
                      : item.personal
                        ? Globe2
                        : Terminal;
                  return (
                    <FadeRise key={item.id} delay={idx * 0.03}>
                      <button
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setSelectedId(item.id)}
                        className={`focus-ring flex h-full w-full items-start gap-3 rounded-2xl border px-4 py-3 text-left transition-colors ${
                          selected
                            ? "border-accent-border bg-surface-lift shadow-card"
                            : "border-line bg-surface-card hover:border-line-bright hover:bg-surface-lift"
                        }`}
                      >
                        <Icon className="mt-1 h-4 w-4 shrink-0 text-accent-text" aria-hidden />
                        <span className="min-w-0">
                          <h3 className="text-sm font-medium leading-snug text-cream-bright sm:text-base">
                            {localized.title}
                          </h3>
                          <span
                            className={`mt-1 text-xs leading-relaxed text-cream-dim md:line-clamp-2 ${selected ? "block" : "hidden"}`}
                          >
                            {localized.brief}
                          </span>
                        </span>
                      </button>
                    </FadeRise>
                  );
                })}
              </div>
            </section>

            {/* The chosen one: who it is with and what to get out of it, then
                the two settings as fields. Twelve languages as pills and three
                places with a paragraph each were most of this panel. */}
            <div className="min-w-0 lg:col-span-4">
              <Panel className="flex flex-col gap-4 p-4 sm:p-5">
                {activeScenario && (
                  <dl className="flex flex-col gap-3 text-sm">
                    <div>
                      <dt className="text-xs text-cream-dim">{copy.partnerRole}</dt>
                      <dd className="mt-0.5 text-cream-bright">{localizeScenario(activeScenario).role}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-cream-dim">{copy.goal}</dt>
                      <dd className="mt-0.5 text-cream-bright">{localizeScenario(activeScenario).goal}</dd>
                    </div>
                  </dl>
                )}

                <div className="grid grid-cols-2 gap-3 lg:grid-cols-1 xl:grid-cols-2">
                  {cultures.length > 0 && (
                    <label className="flex min-w-0 flex-col gap-1 text-xs font-semibold text-cream-dim">
                      {copy.cultureHeading}
                      <select
                        value={culture}
                        onChange={(event) => setCulture(event.target.value as CultureItem["id"])}
                        className="focus-ring w-full truncate rounded-xl bg-surface-lift px-3 py-2.5 text-sm font-normal text-cream-bright"
                      >
                        {cultures.map((item) => (
                          <option key={item.id} value={item.id}>
                            {localizeCulture(item).label}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <label className="flex min-w-0 flex-col gap-1 text-xs font-semibold text-cream-dim">
                    {copy.languageHeading}
                    <select
                      value={language}
                      onChange={(event) => setLanguage(event.target.value as PracticeLanguageId)}
                      className="focus-ring w-full truncate rounded-xl bg-surface-lift px-3 py-2.5 text-sm font-normal text-cream-bright"
                    >
                      {PRACTICE_LANGUAGES.map(({ id: code, label }) => (
                        <option key={code} value={code}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {/* Pinned above the tab bar until there is room beside the
                    list, so starting is never a scroll away. */}
                <div className="nav-lifted fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom,0px))] z-20 !border-b-0 border-t border-line px-4 py-3 md:bottom-0 md:px-6 lg:static lg:!border-0 lg:!bg-transparent lg:!bg-none lg:p-0 lg:![backdrop-filter:none]">
                  <Action
                    type="button"
                    withArrow
                    disabled={!activeScenario || busy === "start"}
                    onClick={handleStart}
                    className="w-full justify-center"
                  >
                    {busy === "start" ? copy.startingBtn : copy.startBtn}
                  </Action>
                </div>
              </Panel>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {activeScenario && (
              <Panel variant="raised" className="p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <InterviewerPresence
                      initials="AI"
                      speaking={busy === "answer"}
                      size={52}
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Chip>
                          {copy.turnCount(session.answers, session.maxAnswers)}
                        </Chip>
                        <Waveform
                          active={busy === "answer"}
                          level={() => (busy === "answer" ? 0.55 : 0.12)}
                          measured={() => false}
                          label={copy.partnerTag}
                          className="h-4 text-accent-text"
                        />
                      </div>
                      <h2 className="mt-1.5 text-lg font-medium text-cream-bright">
                        {localizeScenario(activeScenario).title}
                      </h2>
                      <p className="mt-0.5 text-xs text-cream-dim">
                        <strong className="text-cream-bright">{copy.goal}:</strong>{" "}
                        {localizeScenario(activeScenario).goal}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="hidden w-36 sm:block">
                      <Meter
                        value={Math.round((session.answers / Math.max(1, session.maxAnswers)) * 100)}
                        label={copy.turnCount(session.answers, session.maxAnswers)}
                      />
                    </div>
                    <Action
                      type="button"
                      tone="quiet"
                      onClick={() => {
                        setSession(null);
                        setFeedback(null);
                        setError(null);
                      }}
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden />
                      {copy.resetBtn}
                    </Action>
                  </div>
                </div>
              </Panel>
            )}

            <div className="space-y-3" aria-live="polite">
              {session.messages.map((turn, idx) => (
                <Widget
                  key={idx}
                  label={`${turn.role === "assistant" ? copy.partnerTag : copy.youTag} · #${String(idx + 1).padStart(2, "0")}`}
                  className={`p-5 ${
                    turn.role === "user" ? "border-accent-border bg-accent-soft" : ""
                  }`}
                >
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-cream-bright">
                    {turn.text}
                  </p>
                </Widget>
              ))}
            </div>

            {!session.complete && (
              <Widget
                label="RESPONSE"
                className="p-5 sm:p-6"
              >
                <div className="flex items-center gap-2.5">
                  <IconTile>
                    <MessagesSquare className="h-3.5 w-3.5" aria-hidden />
                  </IconTile>
                  <MonoLabel>{copy.replyLabel}</MonoLabel>
                </div>

                <Field label={copy.replyLabel} htmlFor="conversation-reply">
                  <textarea
                    id="conversation-reply"
                    rows={3}
                    maxLength={2000}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={copy.replyPlaceholder}
                    className="focus-ring mt-1 w-full rounded-xl border border-line bg-surface-base p-3.5 text-sm text-cream-bright"
                  />
                </Field>

                {hint && (
                  <p role="status" className="mt-3 flex items-start gap-2 rounded-xl bg-accent-soft px-3.5 py-2.5 text-sm text-cream-bright">
                    <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-accent-text" aria-hidden />
                    {hint}
                  </p>
                )}

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Action
                      type="button"
                      withArrow
                      disabled={!draft.trim() || busy !== null}
                      onClick={handleSend}
                    >
                      {busy === "answer" ? copy.sendingBtn : copy.sendBtn}
                    </Action>
                    {/* On demand only: a coach that talks unasked is noise. */}
                    <Action type="button" tone="ghost" disabled={busy !== null} onClick={handleHint}>
                      <Lightbulb className="h-4 w-4" aria-hidden />
                      {busy === "hint" ? copy.hintLoading : copy.hintBtn}
                    </Action>
                  </div>
                  {session.answers >= 1 && (
                    <Action
                      type="button"
                      tone="quiet"
                      disabled={busy !== null}
                      onClick={handleFeedback}
                    >
                      {busy === "feedback" ? copy.feedbackLoading : copy.feedbackBtn}
                    </Action>
                  )}
                </div>
              </Widget>
            )}

            {session.complete && !feedback && (
              <div className="flex justify-end">
                <Action
                  type="button"
                  withArrow
                  disabled={busy !== null}
                  onClick={handleFeedback}
                >
                  {busy === "feedback" ? copy.feedbackLoading : copy.feedbackBtn}
                </Action>
              </div>
            )}

            {feedback && (
              <Widget
                label="COACHING REPORT"
                className="p-6 sm:p-7"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <MonoLabel>{copy.feedbackEyebrow}</MonoLabel>
                    <h3 className="mt-2 text-xl font-medium tracking-[-0.02em] text-cream-bright">
                      {copy.feedbackTitle}
                    </h3>
                  </div>
                  {typeof feedback.score === "number" && (
                    <div className="text-right">
                      <p className="text-xs text-cream-dim">{copy.scoreLabel}</p>
                      <p className="text-3xl font-semibold tabular-nums text-cream-bright">{feedback.score}</p>
                    </div>
                  )}
                </div>
                <ProgressLine history={history} copy={copy} />
                <p className="mt-2 text-sm leading-relaxed text-cream-dim">{feedback.summary}</p>

                <div className="mt-5 grid gap-4 md:grid-cols-2">
                  <InsetPanel className="p-4">
                    <MonoLabel className="text-ok">{copy.strengths}</MonoLabel>
                    <ul className="mt-3 space-y-2">
                      {feedback.strengths.map((item, i) => (
                        <CheckItem key={i}>{item}</CheckItem>
                      ))}
                    </ul>
                  </InsetPanel>
                  <InsetPanel className="p-4">
                    <MonoLabel className="text-step">{copy.improvements}</MonoLabel>
                    <ul className="mt-3 space-y-2">
                      {feedback.improvements.map((item, i) => (
                        <CheckItem key={i}>{item}</CheckItem>
                      ))}
                    </ul>
                  </InsetPanel>
                </div>

                <InsetPanel className="mt-4 p-4">
                  <MonoLabel>{copy.suggestedReply}</MonoLabel>
                  <p className="mt-2 text-sm leading-relaxed text-cream-bright">
                    {feedback.suggestedReply}
                  </p>
                </InsetPanel>

                <p className="mt-4 text-xs text-cream-dim">
                  <strong className="text-cream-bright">{copy.nextPractice}:</strong>{" "}
                  {feedback.nextPractice}
                </p>

                <div className="mt-5">
                  <Action type="button" withArrow disabled={busy !== null} onClick={handleRetry}>
                    <RotateCcw className="h-4 w-4" aria-hidden />
                    {copy.retryBtn}
                  </Action>
                </div>
              </Widget>
            )}
          </div>
        )}
      </PageBody>
    </main>
  );
}

/**
 * One line of progress, not a chart: the last score against this one. Enough
 * to see whether the second attempt went better, and nothing to read beyond it.
 */
function ProgressLine({
  history,
  copy,
}: {
  history: { score: number | null }[];
  copy: { progressLine: (previous: number, now: number) => string; firstAttempt: string };
}) {
  const scored = history.map((point) => point.score).filter((score): score is number => typeof score === "number");
  if (scored.length === 0) return null;
  if (scored.length === 1) return <p className="mt-2 text-xs text-cream-dim">{copy.firstAttempt}</p>;
  const previous = scored[scored.length - 2]!;
  const now = scored[scored.length - 1]!;
  const better = now > previous;
  return (
    <p className={`mt-2 text-sm font-medium ${better ? "text-grow-text" : "text-cream-dim"}`}>
      {better ? "↑ " : ""}
      {copy.progressLine(previous, now)}
    </p>
  );
}
