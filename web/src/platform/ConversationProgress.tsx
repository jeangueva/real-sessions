import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { RotateCcw } from "lucide-react";
import { Panel } from "@/design-system";
import { useLocale } from "@/hooks/useLocale";
import { launch } from "@/lib/launch";

/**
 * The conversations practised, each with its last and best score.
 *
 * A short list rather than a dashboard: one line per scenario is enough to
 * see where you stand, and "Repeat" is the only action, because repeating is
 * how the number moves. Nothing at all is shown before the first result.
 */

interface ScenarioProgress {
  scenarioKey: string;
  title: string;
  domain: "education" | "professional";
  attempts: number;
  last: number | null;
  best: number | null;
}

const COPY = {
  es: { title: "Tus conversaciones", attempts: (n: number) => (n === 1 ? "1 intento" : `${n} intentos`), last: "Última", best: "Mejor", repeat: "Repetir" },
  en: { title: "Your conversations", attempts: (n: number) => (n === 1 ? "1 attempt" : `${n} attempts`), last: "Last", best: "Best", repeat: "Repeat" },
  pt: { title: "Suas conversas", attempts: (n: number) => (n === 1 ? "1 tentativa" : `${n} tentativas`), last: "Última", best: "Melhor", repeat: "Repetir" },
  fr: { title: "Vos conversations", attempts: (n: number) => (n === 1 ? "1 essai" : `${n} essais`), last: "Dernière", best: "Meilleure", repeat: "Recommencer" },
};

export function ConversationProgress() {
  const { locale } = useLocale();
  const copy = COPY[locale as keyof typeof COPY] ?? COPY.en;
  const navigate = useNavigate();
  const [rows, setRows] = useState<ScenarioProgress[]>([]);

  useEffect(() => {
    let alive = true;
    fetch("/api/training/progress")
      .then(async (res) => (res.ok ? ((await res.json()) as { scenarios?: ScenarioProgress[] }) : { scenarios: [] }))
      .then((body) => {
        if (alive) setRows(body.scenarios ?? []);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  if (rows.length === 0) return null;
  return (
    <Panel variant="raised" className="p-6 sm:p-8">
      <h2 className="text-lg font-semibold text-cream-bright">{copy.title}</h2>
      <ul className="mt-4 divide-y divide-line">
        {rows.map((row) => (
          <li key={row.scenarioKey} className="flex flex-wrap items-center gap-x-6 gap-y-2 py-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-cream-bright">{row.title}</p>
              <p className="text-xs text-cream-dim">{copy.attempts(row.attempts)}</p>
            </div>
            <p className="text-sm tabular-nums text-cream-dim">
              {copy.last} <span className="font-semibold text-cream-bright">{row.last ?? "—"}</span>
              <span className="mx-2 text-cream-faint">·</span>
              {copy.best} <span className="font-semibold text-cream-bright">{row.best ?? "—"}</span>
            </p>
            {/* A described scenario's details are not kept, so it cannot be
                started again from here; a catalogue one can, in one click. */}
            {!row.scenarioKey.startsWith("custom:") && (
              <button
                type="button"
                onClick={() => launch(navigate, { kind: "catalogue", domain: row.domain, id: row.scenarioKey })}
                className="focus-ring inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-cream-dim hover:bg-surface-lift hover:text-cream-bright"
              >
                <RotateCcw className="h-4 w-4" aria-hidden />
                {copy.repeat}
              </button>
            )}
          </li>
        ))}
      </ul>
    </Panel>
  );
}
