import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Check, Copy, FileText, LayoutTemplate, Plus, RefreshCw, Trash2 } from "lucide-react";
import { Action, Panel, Segmented } from "@/design-system";
import {
  assign,
  createScenario,
  createTeam,
  DIFFICULTY,
  draftFromScript,
  readManual,
  fetchAssignments,
  fetchMembers,
  fetchOrgSeat,
  fetchScenarios,
  fetchTeams,
  fetchTemplates,
  inviteLink,
  OrgApiError,
  personName,
  removeMember,
  ROLE,
  rotateInvite,
  scenariosFromTemplate,
  STATUS,
  unassign,
  updateMember,
  type Assignment,
  type Member,
  type OrgRole,
  type OrgScenario,
  type OrgSeat,
  type ScenarioDraft,
  type Team,
  type Template,
} from "@/lib/org-api";

type Tab = "people" | "scenarios" | "assignments";
const TABS: { value: Tab; label: string }[] = [
  { value: "people", label: "Equipos" },
  { value: "scenarios", label: "Escenarios" },
  { value: "assignments", label: "Asignaciones" },
];

const failed = (caught: unknown, fallback: string) => (caught instanceof OrgApiError ? caught.message : fallback);

/**
 * Where a manager or administrator sets the company up: teams and their
 * invitation links, people and roles, scenarios, and who practises what.
 * A manager sees only their own team; the server enforces it either way.
 */
export function OrgManage() {
  const [params, setParams] = useSearchParams();
  const tab = (TABS.some((entry) => entry.value === params.get("tab")) ? params.get("tab") : "people") as Tab;
  const [seat, setSeat] = useState<OrgSeat | null>(null);
  const [teams, setTeams] = useState<Team[]>([]);

  const loadTeams = useCallback(() => fetchTeams().then(({ teams }) => setTeams(teams)).catch(() => setTeams([])), []);
  useEffect(() => {
    void fetchOrgSeat().then(setSeat);
    void loadTeams();
  }, [loadTeams]);

  const role = seat?.member?.role;
  if (seat && (!seat.org || role === "employee")) {
    return <main className="mx-auto max-w-lg px-4 py-6 text-sm text-cream-dim">Esta sección es para jefes y administradores.</main>;
  }
  const admin = role === "admin";

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 pb-10 pt-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-accent-text">{seat?.org?.name ?? "Mi empresa"}</p>
          <h1 className="mt-1 text-2xl font-semibold text-cream-bright">Gestión</h1>
        </div>
        <Link to="/app/empresa/panel" className="focus-ring rounded-full px-2 py-1 text-sm font-semibold text-accent-text">
          Ver el panel
        </Link>
      </header>
      <Segmented options={TABS} value={tab} onChange={(next) => setParams({ tab: next }, { replace: true })} label="Sección" />
      {seat?.member && tab === "people" && <People admin={admin} teams={teams} reloadTeams={loadTeams} />}
      {seat?.member && tab === "scenarios" && <Scenarios admin={admin} teams={teams} ownTeam={seat.member.teamId} />}
      {seat?.member && tab === "assignments" && <Assignments teams={teams} />}
    </main>
  );
}

/* ------------------------------ Teams and people ------------------------------ */

function People({ admin, teams, reloadTeams }: { admin: boolean; teams: Team[]; reloadTeams: () => Promise<void> }) {
  const [members, setMembers] = useState<Member[] | null>(null);
  const [name, setName] = useState("");
  const [copied, setCopied] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => fetchMembers().then(({ members }) => setMembers(members)).catch((caught) => setError(failed(caught, "No se pudo cargar la lista."))), []);
  useEffect(() => void load(), [load]);

  const run = async (work: () => Promise<unknown>, fallback: string) => {
    setError(null);
    try {
      await work();
    } catch (caught) {
      setError(failed(caught, fallback));
    }
  };

  const addTeam = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => {
      await createTeam(name);
      setName("");
      await reloadTeams();
    }, "No se pudo crear el equipo.");
  };

  const copy = async (team: Team) => {
    if (!team.inviteToken) return;
    await navigator.clipboard?.writeText(inviteLink(team.inviteToken)).catch(() => undefined);
    setCopied(team.id);
    window.setTimeout(() => setCopied(null), 2000);
  };

  return (
    <div className="flex flex-col gap-4">
      {error && <p role="alert" className="text-sm text-step-text">{error}</p>}
      <Panel className="p-5">
        <h2 className="text-base font-semibold text-cream-bright">Equipos</h2>
        <p className="mt-1 text-sm text-cream-dim">Comparte el link de un equipo con sus empleados: entran con su correo y un código, sin contraseña.</p>
        <ul className="mt-4 flex flex-col gap-3">
          {teams.map((team) => (
            <li key={team.id} className="rounded-xl bg-surface-lift p-4">
              <p className="text-sm font-semibold text-cream-bright">{team.name}</p>
              {team.inviteToken && (
                <>
                  <p className="mt-2 break-all rounded-lg bg-surface-deep px-3 py-2 font-mono text-xs text-cream-dim">{inviteLink(team.inviteToken)}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Action tone="quiet" className="px-3 py-1.5 text-sm sm:text-sm" onClick={() => void copy(team)}>
                      {copied === team.id ? <Check aria-hidden className="h-4 w-4" /> : <Copy aria-hidden className="h-4 w-4" />}
                      {copied === team.id ? "Copiado" : "Copiar link"}
                    </Action>
                    <Action
                      tone="ghost"
                      className="px-3 py-1.5 text-sm sm:text-sm"
                      onClick={() => {
                        if (window.confirm(`¿Cambiar el link de ${team.name}? El link anterior dejará de funcionar.`)) {
                          void run(async () => {
                            await rotateInvite(team.id);
                            await reloadTeams();
                          }, "No se pudo cambiar el link.");
                        }
                      }}
                    >
                      <RefreshCw aria-hidden className="h-4 w-4" />
                      Nuevo link
                    </Action>
                  </div>
                </>
              )}
            </li>
          ))}
          {teams.length === 0 && <li className="text-sm text-cream-dim">Todavía no hay equipos.</li>}
        </ul>
        {admin && (
          <form className="mt-4 flex gap-2" onSubmit={addTeam}>
            <input className="field-control min-w-0 flex-1 text-cream-bright" placeholder="Nombre del equipo, p. ej. Cobranzas mañana" value={name} onChange={(e) => setName(e.target.value)} aria-label="Nombre del nuevo equipo" minLength={2} maxLength={80} />
            <Action type="submit" disabled={name.trim().length < 2}>
              <Plus aria-hidden className="h-4 w-4" />
              Crear
            </Action>
          </form>
        )}
      </Panel>

      <Panel className="p-5">
        <h2 className="text-base font-semibold text-cream-bright">Personas</h2>
        {!members ? (
          <p className="mt-2 text-sm text-cream-dim">Cargando…</p>
        ) : members.length === 0 ? (
          <p className="mt-2 text-sm text-cream-dim">Nadie se unió todavía. Comparte el link de un equipo.</p>
        ) : (
          <ul className="mt-3 flex flex-col divide-y divide-[color:var(--line)]">
            {members.map((member) => (
              <li key={member.studentId} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-cream-bright">{personName(member.name, member.studentId)}</p>
                  <p className="truncate text-xs text-cream-faint">{member.email ?? ""}</p>
                </div>
                {admin ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      className="field-control w-auto py-1.5 text-sm text-cream-bright"
                      aria-label={`Rol de ${personName(member.name, member.studentId)}`}
                      value={member.role}
                      onChange={(e) => void run(async () => { await updateMember(member.studentId, { role: e.target.value as OrgRole }); await load(); }, "No se pudo cambiar el rol.")}
                    >
                      {(Object.keys(ROLE) as OrgRole[]).map((role) => (
                        <option key={role} value={role}>{ROLE[role]}</option>
                      ))}
                    </select>
                    <select
                      className="field-control w-auto py-1.5 text-sm text-cream-bright"
                      aria-label={`Equipo de ${personName(member.name, member.studentId)}`}
                      value={member.teamId ?? ""}
                      onChange={(e) => void run(async () => { await updateMember(member.studentId, { teamId: e.target.value ? Number(e.target.value) : null }); await load(); }, "No se pudo cambiar el equipo.")}
                    >
                      <option value="">Sin equipo</option>
                      {teams.map((team) => (
                        <option key={team.id} value={team.id}>{team.name}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      aria-label={`Quitar a ${personName(member.name, member.studentId)}`}
                      className="focus-ring rounded-full p-2 text-cream-dim hover:text-step-text"
                      onClick={() => {
                        if (window.confirm(`¿Quitar a ${personName(member.name, member.studentId)} de la empresa? Sus prácticas se quedan en el panel.`)) {
                          void run(async () => { await removeMember(member.studentId); await load(); }, "No se pudo quitar a esta persona.");
                        }
                      }}
                    >
                      <Trash2 aria-hidden className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <span className="text-xs text-cream-dim">{ROLE[member.role]}</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

/* ---------------------------------- Scenarios --------------------------------- */

function Scenarios({ admin, teams, ownTeam }: { admin: boolean; teams: Team[]; ownTeam: number | null }) {
  const [scenarios, setScenarios] = useState<OrgScenario[] | null>(null);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [mode, setMode] = useState<"none" | "template" | "script">("none");
  const [teamId, setTeamId] = useState<number | null>(admin ? null : ownTeam);
  const [script, setScript] = useState("");
  const [manual, setManual] = useState<string | null>(null);
  const [proposals, setProposals] = useState<ScenarioDraft[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => fetchScenarios().then(({ scenarios }) => setScenarios(scenarios)).catch((caught) => setError(failed(caught, "No se pudieron cargar los escenarios."))), []);
  useEffect(() => {
    void load();
    fetchTemplates().then(({ templates }) => setTemplates(templates)).catch(() => setTemplates([]));
  }, [load]);

  const readFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const read = await readManual(file);
      setScript(read.text);
      setManual(`${read.filename}: ${read.pages} ${read.pages === 1 ? "página" : "páginas"}${read.truncated ? ". Es largo: se usa el comienzo" : ""}.`);
    } catch (caught) {
      setError(failed(caught, "No se pudo leer ese archivo."));
    } finally {
      setBusy(false);
    }
  };

  const teamName = (id: number | null) => (id === null ? "Toda la empresa" : teams.find((team) => team.id === id)?.name ?? "Equipo");

  const fromTemplate = async (templateId: string) => {
    setBusy(true);
    setError(null);
    try {
      await scenariosFromTemplate(templateId, teamId);
      setMode("none");
      await load();
    } catch (caught) {
      setError(failed(caught, "No se pudo usar la plantilla."));
    } finally {
      setBusy(false);
    }
  };

  const fromScript = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setProposals(null);
    try {
      setProposals((await draftFromScript(script)).proposals);
    } catch (caught) {
      setError(failed(caught, "No se pudieron preparar los escenarios."));
    } finally {
      setBusy(false);
    }
  };

  const keep = async (draft: ScenarioDraft, index: number) => {
    setError(null);
    try {
      await createScenario({ ...draft, teamId });
      setProposals((current) => current?.filter((_, i) => i !== index) ?? null);
      await load();
    } catch (caught) {
      setError(failed(caught, "No se pudo guardar el escenario."));
    }
  };

  const teamPicker = admin && (
    <label className="flex flex-col gap-1 text-sm text-cream-dim">
      Para
      <select className="field-control text-cream-bright" value={teamId ?? ""} onChange={(e) => setTeamId(e.target.value ? Number(e.target.value) : null)}>
        <option value="">Toda la empresa</option>
        {teams.map((team) => (
          <option key={team.id} value={team.id}>{team.name}</option>
        ))}
      </select>
    </label>
  );

  return (
    <div className="flex flex-col gap-4">
      {error && <p role="alert" className="text-sm text-step-text">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Action tone={mode === "template" ? "solid" : "quiet"} onClick={() => setMode(mode === "template" ? "none" : "template")}>
          <LayoutTemplate aria-hidden className="h-4 w-4" />
          Desde una plantilla
        </Action>
        <Action tone={mode === "script" ? "solid" : "quiet"} onClick={() => setMode(mode === "script" ? "none" : "script")}>
          <FileText aria-hidden className="h-4 w-4" />
          Desde tu guion
        </Action>
        <Link to="/app/empresa/escenarios/nuevo" className="focus-ring inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold text-accent-text">
          <Plus aria-hidden className="h-4 w-4" />
          En blanco
        </Link>
      </div>

      {mode === "template" && (
        <Panel className="flex flex-col gap-4 p-5">
          {teamPicker}
          <ul className="flex flex-col gap-3">
            {templates.map((template) => (
              <li key={template.id} className="rounded-xl bg-surface-lift p-4">
                <p className="text-sm font-semibold text-cream-bright">{template.name}</p>
                <p className="mt-1 text-sm text-cream-dim">{template.summary}</p>
                <p className="mt-2 text-xs text-cream-faint">{template.scenarios.map((scenario) => scenario.title).join(" · ")}</p>
                <Action className="mt-3" disabled={busy} onClick={() => void fromTemplate(template.id)}>
                  Usar {template.scenarios.length} escenarios
                </Action>
              </li>
            ))}
          </ul>
          <p className="text-xs text-cream-faint">Se guardan como borradores para que los ajustes a tu guion antes de aprobarlos.</p>
        </Panel>
      )}

      {mode === "script" && (
        <Panel className="flex flex-col gap-3 p-5">
          <form className="flex flex-col gap-3" onSubmit={(event) => void fromScript(event)}>
            {teamPicker}
            <label className="flex flex-col gap-1 text-sm text-cream-dim">
              Pega el guion o el manual de atención, o describe la llamada en dos líneas
              <textarea className="field-control min-h-40 text-sm text-cream-bright" value={script} onChange={(e) => setScript(e.target.value)} maxLength={40000} />
            </label>
            <label className="flex cursor-pointer flex-wrap items-center gap-2 text-sm font-semibold text-accent-text">
              <input
                type="file"
                accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                className="sr-only"
                disabled={busy}
                onChange={(event) => {
                  void readFile(event.target.files?.[0]);
                  event.target.value = "";
                }}
              />
              O sube el manual en PDF o Word
            </label>
            {manual && <p role="status" className="text-xs text-cream-dim">{manual} Cada paso dirá de qué página salió.</p>}
            <Action type="submit" disabled={busy || script.trim().length < 10}>
              {busy ? "Preparando escenarios…" : "Proponer escenarios"}
            </Action>
          </form>
          {proposals?.map((draft, index) => (
            <div key={`${draft.title}-${index}`} className="rounded-xl bg-surface-lift p-4">
              <p className="text-sm font-semibold text-cream-bright">{draft.title}</p>
              <p className="mt-1 text-xs text-cream-faint">{DIFFICULTY[draft.difficulty]}</p>
              <p className="mt-2 text-sm text-cream-dim">{draft.scenario.brief}</p>
              <p className="mt-3 text-xs font-semibold text-cream-bright">Debe decir</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm text-cream-dim">
                {draft.checklist.mustSay.map((item) => (
                  <li key={item.text}>
                    {item.text}
                    {item.source && <span className="text-cream-faint"> ({item.source})</span>}
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs font-semibold text-cream-bright">No debe decir</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm text-cream-dim">
                {draft.checklist.mustNotSay.map((item) => (
                  <li key={item.text}>{item.text}</li>
                ))}
              </ul>
              <div className="mt-3 flex gap-2">
                <Action onClick={() => void keep(draft, index)}>Guardar como borrador</Action>
                <Action tone="ghost" onClick={() => setProposals((current) => current?.filter((_, i) => i !== index) ?? null)}>
                  Descartar
                </Action>
              </div>
            </div>
          ))}
        </Panel>
      )}

      <Panel className="p-5">
        <h2 className="text-base font-semibold text-cream-bright">Escenarios</h2>
        {!scenarios ? (
          <p className="mt-2 text-sm text-cream-dim">Cargando…</p>
        ) : scenarios.length === 0 ? (
          <p className="mt-2 text-sm text-cream-dim">Empieza con una plantilla o con tu guion.</p>
        ) : (
          <ul className="mt-3 flex flex-col divide-y divide-[color:var(--line)]">
            {scenarios.map((scenario) => (
              <li key={scenario.id}>
                <Link to={`/app/empresa/escenarios/${scenario.id}`} className="focus-ring flex items-center justify-between gap-3 py-3">
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-cream-bright">{scenario.title}</span>
                    <span className="block text-xs text-cream-faint">
                      {teamName(scenario.teamId)} · {DIFFICULTY[scenario.difficulty]} · {scenario.checklist.mustSay.length} pasos
                    </span>
                  </span>
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${scenario.status === "approved" ? "bg-grow-soft text-grow-text" : "bg-surface-lift text-cream-dim"}`}>
                    {STATUS[scenario.status]}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {!admin && <p className="mt-3 text-xs text-cream-faint">Un administrador aprueba cada escenario antes de que lo puedas asignar.</p>}
      </Panel>
    </div>
  );
}

/* --------------------------------- Assignments -------------------------------- */

function Assignments({ teams }: { teams: Team[] }) {
  const [rows, setRows] = useState<Assignment[] | null>(null);
  const [scenarios, setScenarios] = useState<OrgScenario[]>([]);
  const [scenarioId, setScenarioId] = useState("");
  const [teamId, setTeamId] = useState("");
  const [attempts, setAttempts] = useState("");
  const [due, setDue] = useState("");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [{ assignments }, { scenarios }] = await Promise.all([fetchAssignments(), fetchScenarios()]);
      setRows(assignments);
      setScenarios(scenarios);
    } catch (caught) {
      setError(failed(caught, "No se pudieron cargar las asignaciones."));
    }
  }, []);
  useEffect(() => void load(), [load]);
  useEffect(() => {
    if (!teamId && teams.length === 1) setTeamId(String(teams[0]!.id));
  }, [teams, teamId]);

  const approved = scenarios.filter((scenario) => scenario.status === "approved" && (scenario.teamId === null || String(scenario.teamId) === teamId));
  const title = (id: number) => scenarios.find((scenario) => scenario.id === id)?.title ?? "Escenario";
  const teamName = (id: number) => teams.find((team) => team.id === id)?.name ?? "Equipo";

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    try {
      await assign({
        scenarioId: Number(scenarioId),
        teamId: Number(teamId),
        attempts: attempts ? Number(attempts) : null,
        dueAt: due ? new Date(`${due}T23:59:00`).toISOString() : null,
      });
      setScenarioId("");
      setAttempts("");
      setDue("");
      await load();
    } catch (caught) {
      setError(failed(caught, "No se pudo asignar."));
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {error && <p role="alert" className="text-sm text-step-text">{error}</p>}
      <Panel className="p-5">
        <h2 className="text-base font-semibold text-cream-bright">Asignar una práctica</h2>
        <form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={(event) => void submit(event)}>
          <label className="flex flex-col gap-1 text-sm text-cream-dim">
            Equipo
            <select className="field-control text-cream-bright" value={teamId} onChange={(e) => { setTeamId(e.target.value); setScenarioId(""); }} required>
              <option value="">Elige un equipo</option>
              {teams.map((team) => (
                <option key={team.id} value={team.id}>{team.name}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm text-cream-dim">
            Escenario aprobado
            <select className="field-control text-cream-bright" value={scenarioId} onChange={(e) => setScenarioId(e.target.value)} required disabled={!teamId}>
              <option value="">{approved.length ? "Elige un escenario" : "No hay escenarios aprobados"}</option>
              {approved.map((scenario) => (
                <option key={scenario.id} value={scenario.id}>{scenario.title}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm text-cream-dim">
            Intentos (vacío: sin límite)
            <input className="field-control text-cream-bright" type="number" min={1} max={50} inputMode="numeric" value={attempts} onChange={(e) => setAttempts(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1 text-sm text-cream-dim">
            Hasta (opcional)
            <input className="field-control text-cream-bright" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
          </label>
          <Action type="submit" className="sm:col-span-2" disabled={!scenarioId || !teamId}>
            Asignar
          </Action>
        </form>
      </Panel>

      <Panel className="p-5">
        <h2 className="text-base font-semibold text-cream-bright">Asignadas</h2>
        {!rows ? (
          <p className="mt-2 text-sm text-cream-dim">Cargando…</p>
        ) : rows.length === 0 ? (
          <p className="mt-2 text-sm text-cream-dim">Todavía no asignaste prácticas.</p>
        ) : (
          <ul className="mt-3 flex flex-col divide-y divide-[color:var(--line)]">
            {rows.map((row) => (
              <li key={row.id} className="flex items-center justify-between gap-3 py-3">
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-cream-bright">{title(row.scenarioId)}</span>
                  <span className="block text-xs text-cream-faint">
                    {teamName(row.teamId)}
                    {row.attempts ? ` · ${row.attempts} intentos` : " · sin límite"}
                    {row.dueAt ? ` · hasta el ${new Date(row.dueAt).toLocaleDateString("es-PE", { day: "numeric", month: "short" })}` : ""}
                  </span>
                </span>
                <button
                  type="button"
                  aria-label={`Quitar ${title(row.scenarioId)}`}
                  className="focus-ring rounded-full p-2 text-cream-dim hover:text-step-text"
                  onClick={() => {
                    if (window.confirm("¿Quitar esta asignación? Las prácticas hechas se quedan en el panel.")) {
                      void unassign(row.id).then(load).catch((caught) => setError(failed(caught, "No se pudo quitar.")));
                    }
                  }}
                >
                  <Trash2 aria-hidden className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
