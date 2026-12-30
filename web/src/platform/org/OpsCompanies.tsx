import { useEffect, useState } from "react";
import { Action } from "@/design-system";
import {
  createOpsCompany,
  fetchOpsCompanies,
  monthName,
  OrgApiError,
  settleOpsStatement,
  soles,
  startOpsPilot,
  statementName,
  type OpsCompany,
  type Statement,
} from "@/lib/org-api";

/**
 * The operator's screen: every company, this month's activity, what it
 * costs Mockio, and the bills to settle by hand (a bank transfer, or a
 * pilot month waived). The server answers 404 to anyone not on the list,
 * so this page shows nothing to them.
 */
export function OpsCompanies() {
  const [data, setData] = useState<{ month: string; companies: OpsCompany[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", adminEmail: "", adminName: "" });
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () =>
    fetchOpsCompanies()
      .then(setData)
      .catch((caught) => setError(caught instanceof OrgApiError && caught.status === 404 ? "Esta página es solo para el operador." : "No se pudo cargar."));
  useEffect(() => {
    void load();
  }, []);

  const field = "field-control text-base text-cream-bright";
  const label = "flex min-w-0 flex-col gap-1.5 text-sm font-semibold text-cream-dim";

  const settle = (statement: Statement, status: "paid" | "waived") => {
    const reference = window.prompt(status === "paid" ? "Referencia del pago (banco y número de operación)" : "Motivo (por ejemplo: mes de piloto)");
    if (!reference?.trim()) return;
    settleOpsStatement(statement.id, status, reference.trim())
      .then(() => load())
      .catch((caught) => setError(caught instanceof OrgApiError ? caught.message : "No se pudo guardar."));
  };

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-5 px-4 pb-10 pt-4">
      <header>
        <p className="text-xs font-semibold uppercase tracking-wide text-accent-text">Operador</p>
        <h1 className="mt-1 text-2xl font-semibold text-cream-bright">Empresas</h1>
      </header>
      {error && <p role="alert" className="rounded-xl bg-step-soft px-3 py-2 text-sm text-step-text">{error}</p>}

      {data && (
        <>
          <section className="rounded-2xl bg-surface-card p-5 shadow-[inset_0_0_0_1px_var(--line)]">
            <h2 className="text-base font-semibold text-cream-bright">Nueva empresa</h2>
            <p className="mt-1 text-sm text-cream-dim">El administrador entra con su correo y un código, sin contraseña, y desde ahí invita a su equipo.</p>
            <form
              className="mt-4 grid gap-3 sm:grid-cols-3"
              onSubmit={(event) => {
                event.preventDefault();
                setBusy(true);
                setNotice(null);
                setError(null);
                createOpsCompany({ name: form.name, adminEmail: form.adminEmail, adminName: form.adminName || undefined })
                  .then(({ company }) => {
                    setNotice(`Listo: ${company.name}. Dile a ${company.adminEmail} que entre en getmockio.com/empresas/ingresar con ese correo.`);
                    setForm({ name: "", adminEmail: "", adminName: "" });
                    return load();
                  })
                  .catch((caught) => setError(caught instanceof OrgApiError ? caught.message : "No se pudo crear."))
                  .finally(() => setBusy(false));
              }}
            >
              <label className={label}>
                Empresa
                <input required minLength={2} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className={field} />
              </label>
              <label className={label}>
                Correo del administrador
                <input required type="email" value={form.adminEmail} onChange={(event) => setForm({ ...form, adminEmail: event.target.value })} className={field} />
              </label>
              <label className={label}>
                Su nombre
                <input value={form.adminName} onChange={(event) => setForm({ ...form, adminName: event.target.value })} className={field} />
              </label>
              <div className="sm:col-span-3">
                <Action type="submit" disabled={busy} className="px-5 py-2.5 text-sm">
                  Crear empresa
                </Action>
              </div>
            </form>
            {notice && <p role="status" className="mt-3 rounded-xl bg-grow-soft px-3 py-2 text-sm text-grow-text">{notice}</p>}
          </section>

          {data.companies.length === 0 && <p className="text-sm text-cream-dim">Todavía no hay empresas.</p>}
          {data.companies.map((company) => (
            <section key={company.code} className="rounded-2xl bg-surface-card p-5 shadow-[inset_0_0_0_1px_var(--line)]">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-lg font-semibold text-cream-bright">{company.name}</h2>
                <p className="text-xs text-cream-faint">
                  {company.admins.join(", ") || "sin administrador"} · {company.members} personas
                </p>
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-5">
                {[
                  ["Activos", String(company.month.active)],
                  ["Llamadas", String(company.month.calls)],
                  ["Minutos", String(company.month.minutes)],
                  ["Cobraríamos", soles(company.month.estimate.totalCents)],
                  ["Nos cuesta", `US$ ${company.month.costUsd.toFixed(2)}`],
                ].map(([term, value]) => (
                  <div key={term}>
                    <dt className="text-cream-dim">{term}</dt>
                    <dd className="mt-0.5 font-semibold tabular-nums text-cream-bright">{value}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-1 text-xs text-cream-faint">{monthName(data.month)}, hasta hoy</p>
              {company.pilot ? (
                <p className="mt-3 text-sm text-cream-dim">
                  Piloto {company.pilot.active ? "activo" : "terminado"} hasta el{" "}
                  {new Date(company.pilot.endsAt).toLocaleDateString("es-PE", { day: "numeric", month: "short", timeZone: "America/Lima" })} · {company.pilot.employees} de{" "}
                  {company.pilot.maxEmployees} agentes{company.pilot.credited ? " · ya descontado" : ""}
                </p>
              ) : (
                <button
                  type="button"
                  className="focus-ring mt-3 rounded-full text-sm font-semibold text-accent-text"
                  onClick={() => {
                    if (!window.confirm(`¿Activar el piloto de ${company.name}? Son S/199 + IGV por 30 días y hasta 30 agentes, desde hoy.`)) return;
                    startOpsPilot(company.code)
                      .then(() => load())
                      .catch((caught) => setError(caught instanceof OrgApiError ? caught.message : "No se pudo activar el piloto."));
                  }}
                >
                  Activar piloto
                </button>
              )}
              {company.statements.length > 0 && (
                <ul className="mt-4 divide-y divide-[color:var(--line)] border-t border-[color:var(--line)]">
                  {company.statements.map((statement) => (
                    <li key={statement.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm">
                      <span className="text-cream-bright">
                        {statementName(statement)}
                        {statement.month === "piloto" ? "" : ` · ${statement.activeEmployees} activos`} · {soles(statement.totalCents)}
                      </span>
                      {statement.status === "open" ? (
                        <span className="flex items-center gap-3">
                          {statement.overdue && <span className="text-xs font-semibold text-step-text">Vencida</span>}
                          <button type="button" onClick={() => settle(statement, "paid")} className="focus-ring rounded-full text-sm font-semibold text-accent-text">
                            Marcar pagada
                          </button>
                          <button type="button" onClick={() => settle(statement, "waived")} className="focus-ring rounded-full text-sm text-cream-dim">
                            Exonerar
                          </button>
                        </span>
                      ) : (
                        <span className="text-xs text-cream-dim">
                          {statement.status === "paid" ? "Pagada" : "Exonerada"}
                          {statement.reference ? ` · ${statement.reference}` : ""}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </>
      )}
    </main>
  );
}
