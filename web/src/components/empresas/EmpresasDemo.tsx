import { HOMES } from "@/lib/homes";
import { useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Action, Segmented } from "@/design-system";
import { PanelView } from "@/platform/org/OrgPanel";
import { ResultView } from "@/platform/org/OrgResult";
import { DEMO_COMPANY, DEMO_PANEL, DEMO_RESULTS } from "./demo-data";

/**
 * The manager's panel and a call's result, filled with a made-up team, for
 * a sales meeting. Public and read-only: nothing here calls the API.
 */
export function EmpresasDemo() {
  const [params, setParams] = useSearchParams();
  const resultId = Number(params.get("resultado"));
  const result = DEMO_RESULTS.find((entry) => entry.id === resultId) ?? null;
  const view = result ? "result" : "panel";

  useEffect(() => {
    const previous = document.title;
    document.title = "Demo · Mockio para call centers";
    return () => {
      document.title = previous;
    };
  }, []);

  return (
    <main className="min-h-dvh bg-surface-deep">
      <div className="border-b border-[color:var(--line)] bg-surface-card">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Link to={HOMES.companies} className="focus-ring inline-flex items-center gap-1.5 rounded-full text-sm text-accent-text">
            <ArrowLeft aria-hidden className="h-3.5 w-3.5" />
            Mockio para call centers
          </Link>
          <p className="text-xs text-cream-faint">Demo con datos de ejemplo: {DEMO_COMPANY}</p>
        </div>
      </div>

      <div className="mx-auto flex max-w-3xl flex-col gap-4 px-4 pt-5">
        <Segmented
          options={[
            { value: "panel", label: "Panel del jefe" },
            { value: "result", label: "Una llamada" },
          ]}
          value={view}
          onChange={(next) => setParams(next === "result" ? { resultado: String(DEMO_RESULTS[0]!.id) } : {}, { replace: true })}
          label="Qué ver"
        />
      </div>

      {view === "panel" ? (
        <div className="mx-auto flex max-w-3xl flex-col gap-4 px-4 pb-6 pt-4">
          <PanelView panel={DEMO_PANEL} resultLink={(id) => `/empresas/demo?resultado=${id}`} />
        </div>
      ) : (
        <ResultView practice={result!} back={{ to: "/empresas/demo", label: "Volver al panel" }} />
      )}

      <div className="mx-auto max-w-3xl px-4 pb-12">
        <Link to="/empresas#contacto">
          <Action withArrow className="w-full px-6 py-3 text-base sm:w-auto">
            Pedir un piloto con tu guion
          </Action>
        </Link>
      </div>
    </main>
  );
}
