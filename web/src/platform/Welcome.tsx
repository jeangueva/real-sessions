import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import { DisclosureMark } from "@/design-system";
import { useT } from "@/hooks/useLocale";
import { fetchApplications, fetchPreferences } from "@/lib/api";
import type { SessionSummary } from "@/lib/api";
import type { MessageKey } from "@/lib/i18n";

const DISMISSED = "mockio.welcome.dismissed";

interface Step {
  id: string;
  label: MessageKey;
  done: boolean;
  /** Where to go to do it. Absent when the Begin button below is the way. */
  to?: string;
}

/**
 * The first five things to do, as a checklist with a bar.
 *
 * Open University's lesson: a short list with a visible end gets finished,
 * and each tick is its own small reward. Every item is a fact the product
 * already stores — nothing is ticked for having looked at a screen — and
 * each one is a step deeper into it: a name the interviewer greets you by,
 * a first interview, one without coaching, a shared report, a real search.
 *
 * It leaves on its own once everything is ticked, and can be hidden sooner.
 * Hiding is per browser: it is a convenience, not a setting.
 */
export function Welcome({ sessions }: { sessions: SessionSummary[] }) {
  const t = useT();
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem(DISMISSED) === "1";
    } catch {
      return false;
    }
  });
  const [named, setNamed] = useState<boolean | null>(null);
  const [tracking, setTracking] = useState<boolean | null>(null);

  useEffect(() => {
    if (hidden) return;
    fetchPreferences()
      .then((result) => setNamed(result.preferences.candidateName.trim().length > 0))
      .catch(() => setNamed(false));
    fetchApplications()
      .then((result) => setTracking(result.applications.length > 0))
      .catch(() => setTracking(false));
  }, [hidden]);

  // Until both reads land the list would flash items as undone.
  if (hidden || named === null || tracking === null) return null;

  const completed = sessions.filter((entry) => entry.completedAt !== null);
  const steps: Step[] = [
    { id: "name", label: "welcome.name", done: named, to: "/app/settings#account" },
    { id: "first", label: "welcome.first", done: completed.length > 0 },
    { id: "real", label: "welcome.real", done: completed.some((entry) => entry.mode === "real") },
    { id: "share", label: "welcome.share", done: sessions.some((entry) => Boolean(entry.shareToken)), to: "/app/progress#sessions" },
    { id: "track", label: "welcome.track", done: tracking, to: "/app/applications" },
  ];
  const done = steps.filter((step) => step.done).length;
  if (done === steps.length) return null;

  const hide = () => {
    try {
      localStorage.setItem(DISMISSED, "1");
    } catch {
      /* private window: hidden for this visit only */
    }
    setHidden(true);
  };

  return (
    /* Folded to one line: the count is the part worth seeing every visit,
       and the list is there for whoever wants the next step. */
    <details className="group rounded-2xl bg-surface-card shadow-card">
      <summary className="focus-ring flex cursor-pointer list-none items-center gap-3 rounded-2xl px-4 py-3">
        <span className="min-w-0 flex-1 text-sm font-semibold text-cream-bright">{t("welcome.title")}</span>
        <span className="shrink-0 text-xs tabular-nums text-cream-dim">
          {t("welcome.progress", { done, total: steps.length })}
        </span>
        <DisclosureMark />
      </summary>

      <div className="px-4 pb-4">
      <div className="h-2 overflow-hidden rounded-full bg-surface-lift">
        <span
          className="block h-full origin-left rounded-full bg-grow rtl:origin-right"
          style={{ transform: `scaleX(${done / steps.length})` }}
        />
      </div>

      <ol className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {steps.map((step) => {
          const body = (
            <>
              <span
                aria-hidden
                className={`grid h-6 w-6 shrink-0 place-items-center rounded-full ${
                  step.done ? "bg-grow text-white" : "border-2 border-line-strong"
                }`}
              >
                {step.done && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
              </span>
              <span className={step.done ? "text-cream-faint line-through" : "text-cream-bright"}>
                {t(step.label)}
              </span>
              <span className="sr-only">. {t(step.done ? "journey.done" : "journey.ahead")}</span>
            </>
          );
          const className = "flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm";
          return (
            <li key={step.id}>
              {step.to && !step.done ? (
                <Link to={step.to} className={`${className} focus-ring bg-surface-lift transition-colors hover:bg-accent-soft`}>
                  {body}
                </Link>
              ) : (
                <span className={`${className} ${step.done ? "" : "bg-surface-lift"}`}>{body}</span>
              )}
            </li>
          );
        })}
      </ol>
      <button
        type="button"
        onClick={hide}
        className="focus-ring mt-3 rounded-full px-3 py-1.5 text-xs font-semibold text-cream-dim transition-colors hover:text-cream-bright"
      >
        {t("welcome.hide")}
      </button>
      </div>
    </details>
  );
}
