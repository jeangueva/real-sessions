import { useState } from "react";
import { Check, X } from "lucide-react";
import { useLocale } from "@/hooks/useLocale";
import { LOCALES, type Locale } from "@/lib/i18n";
import { updatePreferences, type Preferences } from "@/lib/api";
import { PRACTICE_LANGUAGES } from "@/lib/practice-languages";
import { TOPIC_CATEGORIES } from "./rehearsal-topics";

/**
 * The few questions asked once, after signing up: the language to read
 * Mockio in, the language to rehearse in, and what kinds of rehearsal matter
 * (a category, or topics inside it). Every step can be skipped, and so can
 * all of them; whatever is answered is saved, and the questions never come
 * back either way.
 */

const COPY = {
  es: {
    skipAll: "Omitir todo",
    skip: "Omitir",
    next: "Siguiente",
    done: "Listo",
    back: "Atrás",
    steps: [
      ["¿En qué idioma quieres leer Mockio?", "Lo puedes cambiar cuando quieras en Ajustes. Recuerda que este idioma es para leer la información, no para las conversaciones."],
      ["¿En qué idioma quieres ensayar?", "Tus entrevistas y conversaciones empezarán en este idioma."],
      ["¿Qué te gustaría ensayar?", "Elige categorías o temas concretos. Es opcional."],
    ],
    career: "¿Qué estudias o estudiaste?",
    careerHint: "Ej. Ingeniería industrial",
    role: "¿A qué puesto postulas?",
    roleHint: "Ej. Analista de datos",
  },
  en: {
    skipAll: "Skip all",
    skip: "Skip",
    next: "Next",
    done: "Done",
    back: "Back",
    steps: [
      ["Which language do you want to read Mockio in?", "You can change it any time in Settings. This language is for reading the site, not for your conversations."],
      ["Which language do you want to rehearse in?", "Your interviews and conversations will start in this language."],
      ["What would you like to rehearse?", "Pick categories or specific topics. Optional."],
    ],
    career: "What do you study, or what did you study?",
    careerHint: "E.g. Industrial engineering",
    role: "Which role are you applying for?",
    roleHint: "E.g. Data analyst",
  },
  pt: {
    skipAll: "Pular tudo",
    skip: "Pular",
    next: "Próximo",
    done: "Pronto",
    back: "Voltar",
    steps: [
      ["Em que idioma você quer ler o Mockio?", "Você pode mudar quando quiser em Ajustes. Lembre-se: este idioma é para ler as informações, não para as conversas."],
      ["Em que idioma você quer ensaiar?", "Suas entrevistas e conversas vão começar neste idioma."],
      ["O que você gostaria de ensaiar?", "Escolha categorias ou temas específicos. É opcional."],
    ],
    career: "O que você estuda ou estudou?",
    careerHint: "Ex. Engenharia de produção",
    role: "Para qual vaga você está se candidatando?",
    roleHint: "Ex. Analista de dados",
  },
  fr: {
    skipAll: "Tout passer",
    skip: "Passer",
    next: "Suivant",
    done: "Terminé",
    back: "Retour",
    steps: [
      ["Dans quelle langue voulez-vous lire Mockio ?", "Vous pouvez la changer à tout moment dans les Réglages. Cette langue sert à lire les informations, pas aux conversations."],
      ["Dans quelle langue voulez-vous vous entraîner ?", "Vos entretiens et conversations commenceront dans cette langue."],
      ["Qu'aimeriez-vous répéter ?", "Choisissez des catégories ou des thèmes précis. Facultatif."],
    ],
    career: "Qu'étudiez-vous, ou qu'avez-vous étudié ?",
    careerHint: "Ex. Génie industriel",
    role: "À quel poste postulez-vous ?",
    roleHint: "Ex. Analyste de données",
  },
};

type Lang = keyof typeof COPY;

export function Onboarding({ onDone }: { onDone: (preferences: Partial<Preferences>) => void }) {
  const { locale, setLocale } = useLocale();
  const lang: Lang = locale === "es" || locale === "pt" || locale === "fr" ? locale : "en";
  const copy = COPY[lang];
  const [step, setStep] = useState(0);
  const [practice, setPractice] = useState<string>("");
  const [favourites, setFavourites] = useState<string[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [career, setCareer] = useState("");
  const [role, setRole] = useState("");

  const finish = (answers: Partial<Preferences>) => {
    const changes: Partial<Preferences> = { ...answers, onboarded: true };
    // Saved in the background: the home is usable at once, and a failed save
    // only means the questions are asked again next time.
    void updatePreferences(changes).catch(() => undefined);
    onDone(changes);
  };

  const answers = (): Partial<Preferences> => ({
    ...(practice ? { practiceLanguage: practice } : {}),
    ...(favourites.length ? { favourites } : {}),
    ...(career.trim() ? { career: career.trim() } : {}),
    ...(role.trim() ? { defaultRole: role.trim() } : {}),
  });

  const toggle = (id: string) =>
    setFavourites((current) => (current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id]));

  const last = step === copy.steps.length - 1;
  const advance = () => (last ? finish(answers()) : setStep(step + 1));
  const [title, hint] = copy.steps[step]!;

  const pill = (pressed: boolean) =>
    `focus-ring inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition-colors ${
      pressed ? "bg-cream-bright text-surface-base" : "bg-surface-lift text-cream-dim hover:text-cream-bright"
    }`;

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="onboarding-title" className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl bg-surface-card shadow-float">
        <div className="flex items-center justify-between gap-3 px-5 pt-5 sm:px-6">
          <div className="flex gap-1.5" aria-hidden>
            {copy.steps.map((_, i) => (
              <span key={i} className={`h-1.5 w-8 rounded-full ${i <= step ? "bg-accent" : "bg-surface-lift"}`} />
            ))}
          </div>
          <button type="button" onClick={() => finish(answers())} className="focus-ring inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-sm text-cream-dim hover:bg-surface-lift hover:text-cream-bright">
            {copy.skipAll}
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        <div className="overflow-y-auto px-5 pb-2 pt-4 sm:px-6">
          <h2 id="onboarding-title" className="text-xl font-semibold text-cream-bright">{title}</h2>
          <p className="mt-1 text-sm text-cream-dim">{hint}</p>

          {step === 0 && (
            <div className="mt-5 flex flex-wrap gap-2">
              {LOCALES.map((entry) => (
                <button key={entry.id} type="button" aria-pressed={locale === entry.id} onClick={() => setLocale(entry.id as Locale)} className={pill(locale === entry.id)}>
                  {entry.label}
                </button>
              ))}
            </div>
          )}

          {step === 1 && (
            <div className="mt-5 flex flex-wrap gap-2">
              {PRACTICE_LANGUAGES.map((entry) => (
                <button key={entry.id} type="button" aria-pressed={practice === entry.id} onClick={() => setPractice(practice === entry.id ? "" : entry.id)} className={pill(practice === entry.id)}>
                  {entry.label}
                </button>
              ))}
            </div>
          )}

          {step === 2 && (
            <div className="mt-5 space-y-3">
              {TOPIC_CATEGORIES.map((category) => {
                const whole = favourites.includes(category.id);
                const some = category.topics.some((topic) => favourites.includes(topic.id));
                return (
                  <div key={category.id} className="rounded-2xl bg-surface-lift/60 p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <button type="button" aria-pressed={whole} onClick={() => toggle(category.id)} className={pill(whole)}>
                        {whole && <Check className="h-4 w-4" aria-hidden />}
                        {category.label[lang]}
                      </button>
                      <button
                        type="button"
                        aria-expanded={open === category.id || some}
                        onClick={() => setOpen(open === category.id ? null : category.id)}
                        className="focus-ring rounded-full px-3 py-1.5 text-xs text-cream-dim hover:text-cream-bright"
                      >
                        {open === category.id || some ? "−" : "+"} {lang === "es" ? "Temas" : lang === "pt" ? "Temas" : lang === "fr" ? "Thèmes" : "Topics"}
                      </button>
                    </div>
                    {(open === category.id || some) && (
                      <div className="mt-2 flex flex-wrap gap-1.5 pl-1">
                        {category.topics.map((topic) => {
                          const on = whole || favourites.includes(topic.id);
                          return (
                            <button key={topic.id} type="button" aria-pressed={on} disabled={whole} onClick={() => toggle(topic.id)} className={`${pill(on)} px-3 py-1.5 text-xs disabled:opacity-70`}>
                              {topic.label[lang]}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
              <div className="grid gap-3 pt-2 sm:grid-cols-2">
                <label className="block text-sm text-cream-dim">
                  {copy.career}
                  <input value={career} maxLength={80} onChange={(event) => setCareer(event.target.value)} placeholder={copy.careerHint} className="mt-1 block w-full rounded-xl bg-surface-lift px-3 py-2 text-cream-bright outline-none placeholder:text-cream-faint focus:ring-2 focus:ring-[color:rgb(var(--accent-text))]" />
                </label>
                <label className="block text-sm text-cream-dim">
                  {copy.role}
                  <input value={role} maxLength={80} onChange={(event) => setRole(event.target.value)} placeholder={copy.roleHint} className="mt-1 block w-full rounded-xl bg-surface-lift px-3 py-2 text-cream-bright outline-none placeholder:text-cream-faint focus:ring-2 focus:ring-[color:rgb(var(--accent-text))]" />
                </label>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-line px-5 py-4 sm:px-6">
          <button type="button" onClick={() => setStep(step - 1)} disabled={step === 0} className="focus-ring rounded-full px-4 py-2 text-sm text-cream-dim hover:text-cream-bright disabled:invisible">
            {copy.back}
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                // Skipping a step drops what was picked on it.
                if (step === 1) setPractice("");
                if (step === 2) {
                  setFavourites([]);
                  setCareer("");
                  setRole("");
                  finish({ ...(practice ? { practiceLanguage: practice } : {}) });
                  return;
                }
                setStep(step + 1);
              }}
              className="focus-ring rounded-full px-4 py-2 text-sm font-medium text-cream-dim hover:bg-surface-lift hover:text-cream-bright"
            >
              {copy.skip}
            </button>
            <button type="button" onClick={advance} className="focus-ring rounded-full bg-accent px-5 py-2 text-sm font-semibold text-accent-ink hover:brightness-105">
              {last ? copy.done : copy.next}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
