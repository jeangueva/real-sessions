import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Action } from "@/design-system";
import { fetchPlan, monthName, OrgApiError, payStatement, personName, soles, statementName, type Plan, type Statement } from "@/lib/org-api";

/**
 * The company's plan: this month's minutes per person for whoever manages
 * them, and for the administrator what the month will cost and the bills of
 * the months before, with a way to pay them.
 */
export function OrgPlan() {
  const [plan, setPlan] = useState<Plan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [paying, setPaying] = useState<number | null>(null);

  useEffect(() => {
    fetchPlan()
      .then(setPlan)
      .catch((caught) => setError(caught instanceof OrgApiError ? caught.message : "No se pudo cargar el plan."));
  }, []);

  const pay = (statement: Statement) => {
    setPaying(statement.id);
    setError(null);
    payStatement(statement.id)
      .then(({ url }) => window.location.assign(url))
      .catch((caught) => {
        setError(caught instanceof OrgApiError ? caught.message : "No se pudo abrir el pago.");
        setPaying(null);
      });
  };

  const included = plan?.price.minutesPerEmployee ?? 60;
  const warned = plan?.people.filter((person) => person.near || person.over) ?? [];

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 pb-10 pt-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-accent-text">Plan</p>
          <h1 className="mt-1 text-2xl font-semibold text-cream-bright">{plan ? monthName(plan.month) : "Este mes"}</h1>
        </div>
        <Link to="/app/empresa/panel" className="focus-ring rounded-full px-2 py-1 text-sm font-semibold text-accent-text">
          Volver al panel
        </Link>
      </header>
      {error && <p role="alert" className="rounded-xl bg-step-soft px-3 py-2 text-sm text-step-text">{error}</p>}

      {plan?.blocked && (
        <p role="alert" className="rounded-xl bg-step-soft px-4 py-3 text-sm font-semibold text-step-text">
          Hay una cuenta vencida: tus agentes no pueden empezar llamadas nuevas hasta que se pague.
        </p>
      )}

      {plan?.pilot?.active && (
        <section className="rounded-2xl bg-surface-card p-5 shadow-[inset_0_0_0_1px_var(--line)]">
          <p className="text-sm font-semibold text-accent-text">Piloto</p>
          <p className="mt-1 text-sm text-cream-bright">
            Hasta el {new Date(plan.pilot.endsAt).toLocaleDateString("es-PE", { day: "numeric", month: "long", timeZone: "America/Lima" })}.{" "}
            {plan.pilot.employees} de {plan.pilot.maxEmployees} agentes ya practicaron.
          </p>
          <p className="mt-1 text-sm text-cream-dim">Las llamadas del piloto no se cobran por mes. Si siguen después, lo pagado se descuenta de la primera cuenta.</p>
        </section>
      )}

      {plan?.estimate && (
        <section className="rounded-2xl bg-surface-card p-5 shadow-[inset_0_0_0_1px_var(--line)]">
          <p className="text-sm text-cream-dim">Lo que va del mes</p>
          <p className="mt-1 text-3xl font-semibold tabular-nums text-cream-bright">
            {soles(plan.estimate.totalCents)} <span className="text-sm font-medium text-cream-dim">con IGV</span>
          </p>
          <p className="mt-2 text-sm text-cream-dim">
            {plan.estimate.activeEmployees === 0
              ? "Nadie practicó todavía este mes: si sigue así, no pagas nada."
              : `${plan.estimate.activeEmployees} ${plan.estimate.activeEmployees === 1 ? "agente activo" : "agentes activos"}. S/59 + IGV hasta ${plan.price.includedEmployees}, y ${soles(plan.price.extraEmployeeCents)} + IGV por cada uno desde el ${plan.price.includedEmployees + 1}.`}
          </p>
        </section>
      )}

      {plan && (
        <section className="rounded-2xl bg-surface-card p-5 shadow-[inset_0_0_0_1px_var(--line)]">
          <h2 className="text-base font-semibold text-cream-bright">Minutos de práctica</h2>
          <p className="mt-1 text-sm text-cream-dim">Cada agente tiene {included} minutos al mes.</p>
          {warned.length > 0 && (
            <p className="mt-3 rounded-xl bg-surface-lift px-3 py-2 text-sm text-cream-bright">
              {warned.length === 1 ? "1 agente está" : `${warned.length} agentes están`} cerca o por encima de sus {included} minutos. Pueden seguir practicando.
            </p>
          )}
          {plan.people.length === 0 ? (
            <p className="mt-4 text-sm text-cream-dim">Todavía nadie practicó este mes.</p>
          ) : (
            <ul className="mt-4 flex flex-col gap-3">
              {plan.people.map((person) => (
                <li key={person.ownerId}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="text-cream-bright">{personName(person.name, person.ownerId)}</span>
                    <span className={`tabular-nums ${person.over ? "font-semibold text-step-text" : person.near ? "text-accent-text" : "text-cream-dim"}`}>
                      {person.minutes} de {included} min
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-lift" aria-hidden>
                    <div
                      className={`h-full rounded-full ${person.over ? "bg-step-text" : person.near ? "bg-accent" : "bg-grow-text"}`}
                      style={{ width: `${Math.min(100, (person.minutes / included) * 100)}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {plan?.statements && (
        <section className="rounded-2xl bg-surface-card p-5 shadow-[inset_0_0_0_1px_var(--line)]">
          <h2 className="text-base font-semibold text-cream-bright">Cuentas</h2>
          {plan.statements.length === 0 ? (
            <p className="mt-2 text-sm text-cream-dim">La primera cuenta se cierra al terminar este mes. Se paga hasta el día {plan.price.dueDay} del mes siguiente.</p>
          ) : (
            <ul className="mt-3 divide-y divide-[color:var(--line)]">
              {plan.statements.map((statement) => (
                <li key={statement.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="text-sm font-semibold text-cream-bright">{statementName(statement)}</p>
                    <p className="text-xs text-cream-dim">
                      {statement.month === "piloto"
                        ? `Hasta ${plan.pilot?.maxEmployees ?? 30} agentes · ${soles(statement.totalCents)}`
                        : `${statement.activeEmployees} activos · ${statement.minutes} min · ${soles(statement.totalCents)}`}
                      {statement.creditCents > 0 && ` · descontado el piloto (${soles(statement.creditCents)} + IGV)`}
                    </p>
                  </div>
                  {statement.status === "open" ? (
                    <div className="flex items-center gap-3">
                      <span className={`text-xs font-semibold ${statement.overdue ? "text-step-text" : "text-cream-dim"}`}>
                        {statement.overdue ? "Vencida" : `Vence el ${new Date(statement.dueAt).toLocaleDateString("es-PE", { day: "numeric", month: "short", timeZone: "America/Lima" })}`}
                      </span>
                      {plan.payOnline ? (
                        <Action onClick={() => pay(statement)} disabled={paying !== null} className="px-4 py-2 text-sm">
                          Pagar
                        </Action>
                      ) : (
                        <a href="mailto:hello@getmockio.com" className="text-sm font-semibold text-accent-text">Pagar por transferencia</a>
                      )}
                    </div>
                  ) : (
                    <span className="rounded-full bg-grow-soft px-2 py-0.5 text-xs font-semibold text-grow-text">
                      {statement.status === "paid" ? "Pagada" : statement.totalCents === 0 ? "Sin actividad" : "Exonerada"}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </main>
  );
}
