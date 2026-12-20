import { useEffect, useId, useRef, useState } from "react";
import { Check, Globe } from "lucide-react";
import { useLocale } from "@/hooks/useLocale";
import { fetchPreferences, updatePreferences } from "@/lib/api";
import { PRACTICE_LANGUAGES, isPracticeLanguage, type PracticeLanguageId } from "@/lib/practice-languages";

/**
 * The language rehearsals start in, from the top bar: a quiet globe and the
 * language's code, and the twelve languages under it. Saved to the learner's
 * preferences, and announced so the home picks it up without a reload.
 */

export const PRACTICE_LANGUAGE_EVENT = "mockio:practice-language";

const LABEL = {
  es: "Idioma para ensayar",
  en: "Rehearsal language",
  pt: "Idioma para ensaiar",
  fr: "Langue de répétition",
};

export function PracticeLanguageMenu() {
  const { locale } = useLocale();
  const reading: PracticeLanguageId = locale === "es" || locale === "pt" || locale === "fr" ? locale : "en";
  const label = LABEL[reading as keyof typeof LABEL] ?? LABEL.en;
  const [chosen, setChosen] = useState<PracticeLanguageId | null>(null);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => {
    fetchPreferences()
      .then((result) => {
        const saved = result.preferences.practiceLanguage;
        if (saved && isPracticeLanguage(saved)) setChosen(saved);
      })
      .catch(() => undefined);
    const onChange = (event: Event) => {
      const next = String((event as CustomEvent<string>).detail ?? "");
      if (isPracticeLanguage(next)) setChosen(next);
    };
    window.addEventListener(PRACTICE_LANGUAGE_EVENT, onChange);
    return () => window.removeEventListener(PRACTICE_LANGUAGE_EVENT, onChange);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const current = chosen ?? reading;
  const pick = (next: PracticeLanguageId) => {
    setOpen(false);
    setChosen(next);
    window.dispatchEvent(new CustomEvent(PRACTICE_LANGUAGE_EVENT, { detail: next }));
    void updatePreferences({ practiceLanguage: next }).catch(() => undefined);
  };

  return (
    <div ref={box} className="relative shrink-0">
      <button
        ref={button}
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={id}
        aria-label={`${label}: ${PRACTICE_LANGUAGES.find((entry) => entry.id === current)?.label ?? current}`}
        title={label}
        onClick={() => setOpen((value) => !value)}
        className="focus-ring inline-flex h-9 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium uppercase tracking-wide text-cream-dim transition-colors hover:bg-surface-lift hover:text-cream-bright aria-expanded:bg-surface-lift aria-expanded:text-cream-bright"
      >
        <Globe className="h-4 w-4" aria-hidden />
        {current}
      </button>
      {open && (
        <div id={id} className="absolute right-0 top-full z-50 mt-2 w-56 rounded-2xl bg-surface-card p-2 shadow-float ring-1 ring-[color:var(--line)]">
          <p className="border-b border-line px-3 pb-2 pt-1 text-xs font-medium text-cream-faint">{label}</p>
          <ul className="mt-1 max-h-[60vh] overflow-y-auto">
            {PRACTICE_LANGUAGES.map((entry) => (
              <li key={entry.id}>
                <button
                  type="button"
                  aria-pressed={entry.id === current}
                  onClick={() => pick(entry.id)}
                  className="focus-ring flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm text-cream-dim transition-colors hover:bg-surface-lift hover:text-cream-bright aria-pressed:font-semibold aria-pressed:text-cream-bright"
                >
                  {entry.label}
                  {entry.id === current && <Check className="h-4 w-4 text-accent-text" aria-hidden />}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
