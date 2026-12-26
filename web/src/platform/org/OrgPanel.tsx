import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Panel as Card, Segmented } from "@/design-system";
import { fetchPanel, OrgApiError, personName, type Panel } from "@/lib/org-api";

const RANGES = [
  { value: "7", label: "7 días" },
  { value: "30", label: "30 días" },
  { value: "90", label: "90 días" },
];

/**
 * The manager's panel: who is practising, who is ready to take real calls,
 * and what goes wrong most. Transcript and score, never audio.
 */
export function OrgPanel() {
  const [days, setDays] = useState("30");
  const [panel, setPanel] = useState<Panel | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    fetchPanel(Number(days))
      .then(setPanel)
      .catch((caught) => setError(caught instanceof OrgApiError ? caught.message : "No se pudo cargar el panel."));
  }, [days]);

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 pb-10 pt-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-accent-text">Panel</p>
          <h1 className="mt-1 text-2xl font-semibold text-cream-bright">{panel?.teams.map((team) => team.name).join(", ") || "Mi equipo"}</h1>
        </div>
        <div className="flex items-center gap-3">
          <Link to="/app/empresa/plan" className="focus-ring rounded-full px-2 py-1 text-sm font-semibold text-accent-text">
            Plan
          </Link>
          <Link to="/app/empresa/gestion" className="focus-ring rounded-full px-2 py-1 text-sm font-semibold text-accent-text">
            Gestión
          </Link>
          <Segmented options={RANGES} value={days} onChange={setDays} label="Periodo" />
        </div>
      </header>
      {error && <p role="alert" className="text-sm text-step-text">{error}</p>}

      {panel && <PanelView panel={panel} resultLink={(id) => `/app/empresa/resultado/${id}`} />}
    </main>
  );
}

/** Every practice's score averaged, weighting each person by how often they practised. */
function average(panel: Panel): number | null {
  const done = panel.people.filter((person) => person.averageScore !== null && person.practices > 0);
  const total = done.reduce((sum, person) => sum + person.practices, 0);
  return total ? Math.round(done.reduce((sum, person) => sum + person.averageScore! * person.practices, 0) / total) : null;
}

/** The panel itself, drawn from its data: the app and the public demo share it. */
export function PanelView({ panel, resultLink }: { panel: Panel; resultLink: (id: number) => string }) {
  const names = new Map(panel.people.map((person) => [person.studentId, personName(person.name, person.studentId)]));
  return (
    <>
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Participación">
            <Stat label="Practicaron" value={`${panel.participation.practised} de ${panel.participation.employees}`} />
            <Stat label="Listos para atender" value={`${panel.participation.ready}`} />
            <Stat label="Prácticas" value={`${panel.participation.practices}`} />
            <Stat label="Puntaje promedio" value={average(panel) === null ? "—" : String(average(panel))} />
          </section>

          <Card className="p-5">
            <h2 className="text-base font-semibold text-cream-bright">Lo que más falla</h2>
            {panel.commonFailures.length === 0 ? (
              <p className="mt-2 text-sm text-cream-dim">Nada que repita todavía.</p>
            ) : (
              <ol className="mt-3 flex flex-col gap-3">
                {panel.commonFailures.map((failure) => (
                  <li key={`${failure.scenarioId}:${failure.item}`} className="flex items-start justify-between gap-3 text-sm">
                    <div>
                      <p className="text-cream-bright">
                        {failure.kind === "missed" ? "Faltó: " : "Dijeron: "}
                        {failure.item}
                      </p>
                      <p className="text-xs text-cream-faint">{failure.scenario}</p>
                    </div>
                    <span className="shrink-0 tabular-nums text-cream-dim">
                      {failure.count} de {failure.of}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="text-base font-semibold text-cream-bright">Personas</h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[480px] text-left text-sm">
                <thead className="text-xs text-cream-faint">
                  <tr>
                    <th className="py-2 font-medium">Nombre</th>
                    <th className="py-2 font-medium">Prácticas</th>
                    <th className="py-2 font-medium">Promedio</th>
                    <th className="py-2 font-medium">Escenarios listos</th>
                    <th className="py-2 font-medium">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[color:var(--line)]">
                  {panel.people.map((person) => (
                    <tr key={person.studentId}>
                      <td className="py-2 text-cream-bright">{personName(person.name, person.studentId)}</td>
                      <td className="py-2 tabular-nums text-cream-dim">{person.practices}</td>
                      <td className="py-2 tabular-nums text-cream-dim">{person.averageScore ?? "—"}</td>
                      <td className="py-2 tabular-nums text-cream-dim">
                        {person.readyOn} de {person.assigned}
                      </td>
                      <td className="py-2">
                        {person.ready ? (
                          <span className="rounded-full bg-grow-soft px-2 py-0.5 text-xs font-semibold text-grow-text">Listo</span>
                        ) : person.practices === 0 ? (
                          <span className="text-xs text-step-text">Sin practicar</span>
                        ) : (
                          <span className="text-xs text-cream-dim">En camino</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="text-base font-semibold text-cream-bright">Últimas prácticas</h2>
            <ul className="mt-3 flex flex-col divide-y divide-[color:var(--line)]">
              {panel.recent.map((row) => (
                <li key={row.id}>
                  <Link to={resultLink(row.id)} className="focus-ring flex items-center justify-between gap-3 py-2.5 text-sm">
                    <span>
                      <span className="text-cream-bright">{names.get(row.ownerId) ?? personName(null, row.ownerId)}</span>
                      <span className="block text-xs text-cream-faint">
                        {row.scenario} · {new Date(row.createdAt).toLocaleDateString("es-PE", { day: "numeric", month: "short" })}
                        {row.wordsPerMinute ? ` · ${row.wordsPerMinute} ppm` : ""}
                      </span>
                    </span>
                    <span className={`tabular-nums font-semibold ${row.ready ? "text-grow-text" : "text-cream-bright"}`}>{row.score}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-cream-faint">Ves transcripción y puntaje. Mockio no guarda el audio de las llamadas.</p>
          </Card>
        </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-surface-card p-4 shadow-[inset_0_0_0_1px_var(--line)]">
      <p className="text-xs text-cream-faint">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums text-cream-bright">{value}</p>
    </div>
  );
}
