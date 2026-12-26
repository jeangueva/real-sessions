import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Plus, X } from "lucide-react";
import { Action, Panel } from "@/design-system";
import {
  createScenario,
  fetchOrgSeat,
  fetchScenarios,
  fetchTeams,
  OrgApiError,
  STATUS,
  updateScenario,
  type ChecklistItem,
  type OrgScenario,
  type OrgSeat,
  type ScenarioDraft,
  type Team,
} from "@/lib/org-api";

const BLANK: ScenarioDraft = {
  title: "",
  language: "es",
  difficulty: "normal",
  teamId: null,
  scenario: { role: "", brief: "", goal: "", persona: "customer-f" },
  checklist: { mustSay: [], mustNotSay: [], tone: [] },
};

/**
 * One scenario, as the manager shapes it: the customer, the situation, the
 * goal, and the checklist the call is scored against. Saving a change to an
 * approved scenario sends it back for approval unless you approve yourself.
 */
export function ScenarioEditor() {
  const { id = "nuevo" } = useParams();
  const navigate = useNavigate();
  const fresh = id === "nuevo";
  const [seat, setSeat] = useState<OrgSeat | null>(null);
  const [teams, setTeams] = useState<Team[]>([]);
  const [current, setCurrent] = useState<OrgScenario | null>(null);
  const [draft, setDraft] = useState<ScenarioDraft | null>(fresh ? BLANK : null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    void fetchOrgSeat().then((value) => {
      setSeat(value);
      if (fresh && value.member?.role === "manager") setDraft((d) => (d ? { ...d, teamId: value.member!.teamId } : d));
    });
    fetchTeams().then(({ teams }) => setTeams(teams)).catch(() => setTeams([]));
    if (!fresh) {
      fetchScenarios()
        .then(({ scenarios }) => {
          const found = scenarios.find((scenario) => scenario.id === Number(id));
          if (!found) return setError("Ese escenario no existe o es de otro equipo.");
          setCurrent(found);
          setDraft({ title: found.title, language: found.language, difficulty: found.difficulty, teamId: found.teamId, scenario: { ...found.scenario }, checklist: found.checklist });
        })
        .catch((caught) => setError(caught instanceof OrgApiError ? caught.message : "No se pudo cargar el escenario."));
    }
  }, [fresh, id]);

  const admin = seat?.member?.role === "admin";
  if (error && !draft) return <main className="mx-auto max-w-lg px-4 py-6 text-sm text-step-text" role="alert">{error}</main>;
  if (!draft) return <main className="mx-auto max-w-lg px-4 py-6 text-sm text-cream-dim">Cargando…</main>;

  const set = (patch: Partial<ScenarioDraft>) => {
    setSaved(false);
    setDraft({ ...draft, ...patch });
  };
  const setBody = (patch: Partial<ScenarioDraft["scenario"]>) => set({ scenario: { ...draft.scenario, ...patch } });
  const setList = (key: "mustSay" | "mustNotSay", items: ChecklistItem[]) => set({ checklist: { ...draft.checklist, [key]: items } });

  const act = async (work: () => Promise<OrgScenario>) => {
    setBusy(true);
    setError(null);
    try {
      const scenario = await work();
      setCurrent(scenario);
      setSaved(true);
      if (fresh) navigate(`/app/empresa/escenarios/${scenario.id}`, { replace: true });
    } catch (caught) {
      setError(caught instanceof OrgApiError ? caught.message : "No se pudo guardar.");
    } finally {
      setBusy(false);
    }
  };

  // Empty rows are left out rather than refused.
  const clean = (value: ScenarioDraft): ScenarioDraft => ({
    ...value,
    checklist: {
      mustSay: value.checklist.mustSay.filter((item) => item.text.trim()),
      mustNotSay: value.checklist.mustNotSay.filter((item) => item.text.trim()),
      tone: value.checklist.tone.filter((tone) => tone.trim()),
    },
  });

  const save = (event: FormEvent) => {
    event.preventDefault();
    const value = clean(draft);
    void act(async () => (fresh ? (await createScenario(value)).scenario : (await updateScenario(current!.id, value)).scenario));
  };

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 pb-10 pt-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link to="/app/empresa/gestion?tab=scenarios" className="focus-ring rounded-full text-sm text-accent-text">
            ← Escenarios
          </Link>
          <h1 className="mt-1 text-2xl font-semibold text-cream-bright">{fresh ? "Nuevo escenario" : draft.title || "Escenario"}</h1>
        </div>
        {current && (
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${current.status === "approved" ? "bg-grow-soft text-grow-text" : "bg-surface-lift text-cream-dim"}`}>
            {STATUS[current.status]}
          </span>
        )}
      </header>

      <form className="flex flex-col gap-4" onSubmit={save}>
        <Panel className="flex flex-col gap-3 p-5">
          <Text label="Título" value={draft.title} onChange={(title) => set({ title })} max={90} />
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="flex flex-col gap-1 text-sm text-cream-dim">
              Dificultad
              <select className="field-control text-cream-bright" value={draft.difficulty} onChange={(e) => set({ difficulty: e.target.value as ScenarioDraft["difficulty"] })}>
                <option value="easy">Fácil</option>
                <option value="normal">Normal</option>
                <option value="hard">Difícil</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm text-cream-dim">
              Voz del cliente
              <select className="field-control text-cream-bright" value={draft.scenario.persona ?? "customer-f"} onChange={(e) => setBody({ persona: e.target.value as "customer-f" | "customer-m" })}>
                <option value="customer-f">Mujer</option>
                <option value="customer-m">Hombre</option>
              </select>
            </label>
            {admin && (
              <label className="flex flex-col gap-1 text-sm text-cream-dim">
                Para
                <select className="field-control text-cream-bright" value={draft.teamId ?? ""} onChange={(e) => set({ teamId: e.target.value ? Number(e.target.value) : null })}>
                  <option value="">Toda la empresa</option>
                  {teams.map((team) => (
                    <option key={team.id} value={team.id}>{team.name}</option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <Text label="El cliente: nombre, edad, carácter, su objeción principal" value={draft.scenario.role} onChange={(role) => setBody({ role })} max={300} area />
          <Text label="La situación, con montos y fechas" value={draft.scenario.brief} onChange={(brief) => setBody({ brief })} max={800} area />
          <Text label="Qué logra una buena llamada" value={draft.scenario.goal} onChange={(goal) => setBody({ goal })} max={400} area />
        </Panel>

        <Panel className="flex flex-col gap-4 p-5">
          <h2 className="text-base font-semibold text-cream-bright">Lista de control</h2>
          <Items title="Debe decir o hacer" items={draft.checklist.mustSay} onChange={(items) => setList("mustSay", items)} />
          <Items title="No debe decir nunca" items={draft.checklist.mustNotSay} onChange={(items) => setList("mustNotSay", items)} />
          <Items
            title="Tono"
            items={draft.checklist.tone.map((text) => ({ text }))}
            onChange={(items) => set({ checklist: { ...draft.checklist, tone: items.map((item) => item.text) } })}
            max={6}
          />
        </Panel>

        {error && <p role="alert" className="text-sm text-step-text">{error}</p>}
        {saved && <p role="status" className="text-sm text-grow-text">Guardado.</p>}
        <div className="flex flex-wrap gap-2">
          <Action type="submit" disabled={busy}>
            {busy ? "Guardando…" : "Guardar"}
          </Action>
          {admin && current && current.status !== "approved" && (
            <Action tone="quiet" disabled={busy} onClick={() => void act(async () => (await updateScenario(current.id, { ...clean(draft), status: "approved" })).scenario)}>
              Guardar y aprobar
            </Action>
          )}
          {current && current.status !== "archived" && (
            <Action
              tone="ghost"
              disabled={busy}
              onClick={() => {
                if (window.confirm("¿Archivar este escenario? Deja de aparecer para asignar.")) {
                  void act(async () => (await updateScenario(current.id, { status: "archived" })).scenario).then(() => navigate("/app/empresa/gestion?tab=scenarios"));
                }
              }}
            >
              Archivar
            </Action>
          )}
        </div>
        {!admin && current?.status === "approved" && <p className="text-xs text-cream-faint">Si lo cambias, vuelve a borrador hasta que un administrador lo apruebe.</p>}
      </form>
    </main>
  );
}

function Text({ label, value, onChange, max, area = false }: { label: string; value: string; onChange: (value: string) => void; max: number; area?: boolean }) {
  return (
    <label className="flex flex-col gap-1 text-sm text-cream-dim">
      {label}
      {area ? (
        <textarea className="field-control min-h-20 text-sm text-cream-bright" value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input className="field-control text-cream-bright" value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} />
      )}
    </label>
  );
}

function Items({ title, items, onChange, max = 12 }: { title: string; items: ChecklistItem[]; onChange: (items: ChecklistItem[]) => void; max?: number }) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold text-cream-bright">{title}</legend>
      <ol className="mt-2 flex flex-col gap-2">
        {items.map((item, index) => (
          <li key={index} className="flex items-start gap-2">
            <span className="mt-2.5 w-5 shrink-0 text-right text-xs tabular-nums text-cream-faint">{index + 1}.</span>
            <div className="min-w-0 flex-1">
              <input
                className="field-control w-full text-sm text-cream-bright"
                value={item.text}
                maxLength={200}
                aria-label={`${title} ${index + 1}`}
                onChange={(e) => onChange(items.map((entry, i) => (i === index ? { ...entry, text: e.target.value } : entry)))}
              />
              {item.source && <p className="mt-1 text-xs text-cream-faint">Del guion: {item.source}</p>}
            </div>
            <button type="button" aria-label={`Quitar ${title} ${index + 1}`} className="focus-ring mt-1.5 rounded-full p-1.5 text-cream-dim hover:text-step-text" onClick={() => onChange(items.filter((_, i) => i !== index))}>
              <X aria-hidden className="h-4 w-4" />
            </button>
          </li>
        ))}
      </ol>
      {items.length < max && (
        <button type="button" className="focus-ring mt-2 inline-flex items-center gap-1 rounded-full px-2 py-1 text-sm font-semibold text-accent-text" onClick={() => onChange([...items, { text: "" }])}>
          <Plus aria-hidden className="h-4 w-4" />
          Agregar
        </button>
      )}
    </fieldset>
  );
}
