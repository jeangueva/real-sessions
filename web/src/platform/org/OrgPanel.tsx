import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Panel as Card, Segmented } from "@/design-system";
import { fetchPanel, OrgApiError, personName, type Panel, type Progress } from "@/lib/org-api";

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

          <div className="grid gap-4 sm:grid-cols-2">
            <BeforeAfter panel={panel} />
            <WeekFocus panel={panel} names={names} />
          </div>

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
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="text-xs text-cream-faint">
                  <tr>
                    <th className="py-2 font-medium">Nombre</th>
                    <th className="py-2 font-medium">Prácticas</th>
                    <th className="py-2 font-medium">Promedio</th>
                    <th className="py-2 font-medium">Antes → después</th>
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
                      <td className="py-2 tabular-nums text-cream-dim">{person.progress ? <Change progress={person.progress} /> : "—"}</td>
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

const points = ({ first, last }: Progress) => {
  const change = last - first;
  const size = `${Math.abs(change)} ${Math.abs(change) === 1 ? "punto" : "puntos"}`;
  return change > 0 ? `+${size}` : change < 0 ? `−${size}` : "Sin cambio";
};

function Change({ progress }: { progress: Progress }) {
  return (
    <span className="whitespace-nowrap">
      {progress.first} → <span className={progress.last > progress.first ? "font-semibold text-grow-text" : "text-cream-bright"}>{progress.last}</span>
    </span>
  );
}

/** How much people improved between their first and latest try at the same call. */
function BeforeAfter({ panel }: { panel: Panel }) {
  const { progress } = panel;
  const teams = panel.teams.filter((team) => team.progress);
  return (
    <Card className="p-5">
      <h2 className="text-base font-semibold text-cream-bright">Antes y después</h2>
      {progress ? (
        <>
          <p className="mt-3 flex flex-wrap items-baseline gap-x-3 tabular-nums">
            <span className="whitespace-nowrap text-3xl font-semibold text-cream-bright">
              {progress.first} → {progress.last}
            </span>
            <span className={`text-sm font-semibold ${progress.last > progress.first ? "text-grow-text" : "text-cream-dim"}`}>{points(progress)}</span>
          </p>
          <p className="mt-2 text-sm text-cream-dim">Puntaje promedio del primer y del último intento en la misma llamada, en los últimos {panel.days} días.</p>
          {panel.teams.length > 1 && (
            <ul className="mt-3 flex flex-col gap-1.5 text-sm">
              {teams.map((team) => (
                <li key={team.id} className="flex justify-between gap-3 tabular-nums text-cream-dim">
                  <span className="text-cream-bright">{team.name}</span>
                  <Change progress={team.progress!} />
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <p className="mt-2 text-sm text-cream-dim">Cuando alguien repita una llamada, aquí verás cuánto cambió su puntaje.</p>
      )}
    </Card>
  );
}

/** One thing to work on this week, and with whom. */
function WeekFocus({ panel, names }: { panel: Panel; names: Map<string, string> }) {
  const { focus } = panel;
  const practisedThisWeek = panel.people.some((person) => person.lastAt && Date.now() - Date.parse(person.lastAt) < 7 * 86_400_000);
  return (
    <Card className="p-5">
      <h2 className="text-base font-semibold text-cream-bright">Foco de la semana</h2>
      {focus ? (
        <>
          <p className="mt-3 text-[15px] font-semibold text-cream-bright">
            {focus.kind === "missed" ? "Falta: " : "Hay que evitar: "}
            {focus.item}
          </p>
          <p className="mt-1 text-sm text-cream-dim">
            {focus.people.length} de {focus.of} en «{focus.scenario}»: {focus.people.map((id) => names.get(id) ?? personName(null, id)).join(", ")}.
          </p>
          {focus.example && <p className="mt-2 text-sm text-cream-dim">Así lo dijo bien alguien del equipo: “{focus.example}”</p>}
          <p className="mt-3 text-sm text-cream-bright">Repásalo en la próxima reunión y pídeles que repitan la llamada.</p>
        </>
      ) : (
        <p className="mt-2 text-sm text-cream-dim">
          {practisedThisWeek ? "Nadie tiene errores pendientes en sus prácticas de esta semana." : "Nadie practicó en los últimos 7 días."}
        </p>
      )}
    </Card>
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
