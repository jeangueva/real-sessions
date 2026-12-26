import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BarChart3, Eye, PhoneCall, Settings2 } from "lucide-react";
import { DIFFICULTY, fetchMyAssignments, fetchOrgSeat, OrgApiError, type AssignedPractice, type OrgSeat } from "@/lib/org-api";

/**
 * The company space's front door: the employee's assigned calls, and for a
 * manager or administrator, the way to their panel.
 */
export function OrgHome() {
  const [seat, setSeat] = useState<OrgSeat | null>(null);
  const [items, setItems] = useState<AssignedPractice[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetchOrgSeat().then(setSeat);
    fetchMyAssignments()
      .then(({ assignments }) => setItems(assignments))
      .catch((caught) => setError(caught instanceof OrgApiError ? caught.message : "No se pudieron cargar tus prácticas."));
  }, []);

  if (seat && !seat.org) {
    return <main className="mx-auto max-w-lg px-4 py-6 text-sm text-cream-dim">No perteneces a una empresa en Mockio. Pide a tu jefe el link de invitación de tu equipo.</main>;
  }
  const leads = seat?.member && seat.member.role !== "employee";

  return (
    <main className="mx-auto flex w-full max-w-lg flex-col gap-4 px-4 pb-10 pt-4">
      <header>
        <p className="text-xs font-semibold uppercase tracking-wide text-accent-text">{seat?.org?.name ?? "Mi empresa"}</p>
        <h1 className="mt-1 text-2xl font-semibold text-cream-bright">Mis prácticas</h1>
        {seat?.member?.team && <p className="mt-1 text-sm text-cream-dim">Equipo {seat.member.team.name}</p>}
      </header>

      {leads && (
        <div className="grid grid-cols-2 gap-3">
          <Link to="/app/empresa/panel" className="focus-ring flex items-center gap-3 rounded-xl bg-surface-lift p-4 text-cream-bright transition-transform active:scale-[0.99]">
            <BarChart3 aria-hidden className="h-5 w-5 text-accent-text" />
            <span className="text-sm font-semibold">Panel</span>
          </Link>
          <Link to="/app/empresa/gestion" className="focus-ring flex items-center gap-3 rounded-xl bg-surface-lift p-4 text-cream-bright transition-transform active:scale-[0.99]">
            <Settings2 aria-hidden className="h-5 w-5 text-accent-text" />
            <span className="text-sm font-semibold">Gestión</span>
          </Link>
        </div>
      )}

      <p className="flex gap-2 text-xs text-cream-faint">
        <Eye aria-hidden className="h-4 w-4 shrink-0" />
        Tu jefe ve la transcripción y el puntaje de estas prácticas. No escucha tu audio.
      </p>

      {error && <p role="alert" className="text-sm text-step-text">{error}</p>}
      {items && items.length === 0 && <p className="text-sm text-cream-dim">Todavía no tienes prácticas asignadas. Tu jefe te las asignará aquí.</p>}

      <ul className="flex flex-col gap-3">
        {items?.map((item) => {
          const out = item.attempts !== null && item.used >= item.attempts;
          return (
            <li key={item.assignmentId} className="rounded-xl bg-surface-card p-4 shadow-[inset_0_0_0_1px_var(--line)]">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-base font-semibold text-cream-bright">{item.scenario.title}</p>
                  <p className="mt-0.5 text-xs text-cream-dim">
                    {DIFFICULTY[item.scenario.difficulty]}
                    {item.attempts !== null ? ` · ${item.used} de ${item.attempts} intentos` : item.used ? ` · ${item.used} intentos` : ""}
                    {item.dueAt ? ` · hasta el ${new Date(item.dueAt).toLocaleDateString("es-PE", { day: "numeric", month: "short" })}` : ""}
                  </p>
                </div>
                {item.best !== null && (
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${item.ready ? "bg-grow-soft text-grow-text" : "bg-surface-lift text-cream-bright"}`}>
                    {item.ready ? "Lista" : `Mejor: ${item.best}`}
                  </span>
                )}
              </div>
              <div className="mt-3 flex items-center gap-3">
                {out ? (
                  <span className="text-sm text-cream-dim">Ya usaste todos los intentos.</span>
                ) : (
                  <Link
                    to={`/app/empresa/llamada/${item.assignmentId}`}
                    className="focus-ring inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink transition-transform active:scale-[0.97]"
                  >
                    <PhoneCall aria-hidden className="h-4 w-4" />
                    {item.used ? "Practicar otra vez" : "Practicar"}
                  </Link>
                )}
                {item.lastPracticeId !== null && (
                  <Link to={`/app/empresa/resultado/${item.lastPracticeId}`} className="focus-ring rounded-full px-2 py-1 text-sm text-accent-text">
                    Último resultado
                  </Link>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
