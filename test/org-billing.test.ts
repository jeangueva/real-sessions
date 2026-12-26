import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  closeFinishedMonths,
  createOrgBillingStore,
  dueAtFor,
  monthBounds,
  monthOf,
  monthSoFar,
  overdue,
  priceFor,
} from "../src/org-billing.js";
import { settleStatementPayment } from "../src/org-billing-routes.js";
import { startHarness, type Harness } from "./support/http.js";

const post = (body: unknown) => ({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

describe("the company price", () => {
  it("charges S/59 up to 20 active employees and S/2.50 each from the 21st, plus IGV", () => {
    expect(priceFor(0)).toEqual({ activeEmployees: 0, subtotalCents: 0, igvCents: 0, totalCents: 0 });
    expect(priceFor(1)).toMatchObject({ subtotalCents: 5_900, igvCents: 1_062, totalCents: 6_962 });
    expect(priceFor(20).subtotalCents).toBe(5_900);
    expect(priceFor(21).subtotalCents).toBe(6_150);
    // A team of 100, the comparison the price was set against.
    expect(priceFor(100).subtotalCents).toBe(25_900);
  });

  it("reads months in Lima time and is due at the end of the 10th", () => {
    // 1 January 03:00 UTC is still 31 December in Lima.
    expect(monthOf(new Date("2027-01-01T03:00:00Z"))).toBe("2026-12");
    expect(monthOf(new Date("2027-01-01T05:00:00Z"))).toBe("2027-01");
    expect(monthBounds("2026-12").from.toISOString()).toBe("2026-12-01T05:00:00.000Z");
    expect(dueAtFor("2026-12").toISOString()).toBe("2027-01-11T04:59:59.000Z");
  });
});

describe("minutes and bills", () => {
  it("counts each call from start to the last thing sent, capped, and only active employees", async () => {
    const store = createOrgBillingStore(null);
    const at = (iso: string) => new Date(iso);
    await store.callStarted({ practiceId: "p1", orgCode: "ACME", ownerId: "ana", at: at("2026-11-03T15:00:00Z") });
    await store.callTouched("p1", at("2026-11-03T15:04:30Z"));
    await store.callStarted({ practiceId: "p2", orgCode: "ACME", ownerId: "ana", at: at("2026-11-04T15:00:00Z") });
    // Left open for two hours: counts as twenty minutes.
    await store.callTouched("p2", at("2026-11-04T17:00:00Z"));
    await store.callStarted({ practiceId: "p3", orgCode: "ACME", ownerId: "luis", at: at("2026-11-05T15:00:00Z") });
    await store.callStarted({ practiceId: "p4", orgCode: "OTHER", ownerId: "rosa", at: at("2026-11-05T15:00:00Z") });

    const sofar = await monthSoFar(store, "ACME", at("2026-11-20T15:00:00Z"));
    expect(sofar.people).toEqual([
      { ownerId: "ana", calls: 2, minutes: 25, near: false, over: false },
      { ownerId: "luis", calls: 1, minutes: 0, near: false, over: false },
    ]);
    expect(sofar.estimate.activeEmployees).toBe(2);

    const bills = await closeFinishedMonths(store, "ACME", at("2026-10-15T15:00:00Z"), at("2026-12-02T15:00:00Z"));
    expect(bills.map((bill) => [bill.month, bill.status, bill.totalCents])).toEqual([
      ["2026-11", "open", 6_962],
      // Nobody practised in October: nothing to pay.
      ["2026-10", "waived", 0],
    ]);
    // Closing again writes nothing new.
    expect(await closeFinishedMonths(store, "ACME", at("2026-10-15T15:00:00Z"), at("2026-12-20T15:00:00Z"))).toHaveLength(2);
    expect(overdue(bills[0]!, at("2026-12-10T15:00:00Z"))).toBe(false);
    expect(overdue(bills[0]!, at("2026-12-11T06:00:00Z"))).toBe(true);
  });

  it("settles a bill from a Mercado Pago payment only for the full amount in soles", async () => {
    const store = createOrgBillingStore(null);
    const bill = await store.close("ACME", "2026-11", [{ ownerId: "ana", calls: 1, seconds: 60 }]);
    const payment = { id: "123", status: "approved", externalReference: `org-statement:${bill.id}`, amount: 69.62, currency: "PEN" };
    expect(await settleStatementPayment(store, { ...payment, externalReference: "pack:x" })).toBe("not-ours");
    expect(await settleStatementPayment(store, { ...payment, amount: 10 })).toBe("not-ours");
    expect(await settleStatementPayment(store, { ...payment, status: "pending" })).toBe("not-yet");
    expect(await settleStatementPayment(store, payment)).toBe("paid");
    expect(await settleStatementPayment(store, payment)).toBe("already");
    expect((await store.statement(bill.id))).toMatchObject({ status: "paid", reference: "mercadopago:123" });
  });
});

describe("the plan in the app, and the operator", () => {
  let api: Harness;
  const previous = process.env.REALSESSIONS_OPERATORS;
  beforeEach(async () => {
    api = await startHarness();
  });
  afterEach(async () => {
    process.env.REALSESSIONS_OPERATORS = previous;
    await api.stop();
  });

  async function company() {
    const org = await api.institutions.create({
      name: "Cobranzas Andinas", kind: "company", ownerId: null, seats: 30, creditsPerStudent: 1, rubric: null,
      expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
    });
    const team = await api.orgs.createTeam(org.code, "Mañana");
    const scenario = await api.orgs.createScenario(org.code, "admin", {
      title: "Promesa de pago", language: "es", difficulty: "easy", teamId: team.id, templateId: null, status: "approved",
      scenario: { role: "Rosa", brief: "Debe dos cuotas.", goal: "Cerrar una promesa de pago.", persona: "customer-f" },
      checklist: { mustSay: [{ id: "s1", text: "Saluda" }], mustNotSay: [], tone: [] },
    });
    const assignment = await api.orgs.assign(org.code, "admin", { scenarioId: scenario.id, teamId: team.id, dueAt: null, attempts: null });
    return { org, team, assignment };
  }

  it("meters a call, shows the administrator the estimate, and holds calls while a bill is past due", async () => {
    const { org, team, assignment } = await company();
    const employee = await api.authenticate();
    await api.institutions.join(employee, org.code, { role: "employee", teamId: team.id, displayName: "Ana" });
    api.provider.reply("¿Aló?");
    expect((await api.call("/api/org/practice/start", post({ assignmentId: assignment.id }))).status).toBe(201);
    // An employee does not see the plan.
    expect((await api.call("/api/org/plan")).status).toBe(403);

    api.forget();
    const admin = await api.authenticate();
    await api.institutions.join(admin, org.code, { role: "admin" });
    const plan = (await api.json("/api/org/plan")) as { people: { name: string; calls: number }[]; estimate: { totalCents: number }; blocked: boolean };
    expect(plan.people).toEqual([expect.objectContaining({ name: "Ana", calls: 1 })]);
    expect(plan.estimate.totalCents).toBe(6_962);
    expect(plan.blocked).toBe(false);

    // A month long gone, never paid.
    const old = await api.orgBilling.close(org.code, "2026-01", [{ ownerId: employee, calls: 3, seconds: 600 }]);
    expect(((await api.json("/api/org/plan")) as { blocked: boolean }).blocked).toBe(true);
    // Payments are off in tests: the administrator is told how else to pay.
    expect((await api.call(`/api/org/statements/${old.id}/checkout`, post({}))).status).toBe(503);

    api.forget();
    const again = await api.authenticate();
    await api.institutions.join(again, org.code, { role: "employee", teamId: team.id });
    const held = await api.call("/api/org/practice/start", post({ assignmentId: assignment.id }));
    expect(held.status).toBe(402);
    expect(((await held.json()) as { error: string }).error).toMatch(/pago pendiente/);

    await api.orgBilling.settle(old.id, "waived", "piloto");
    api.provider.reply("¿Aló?");
    expect((await api.call("/api/org/practice/start", post({ assignmentId: assignment.id }))).status).toBe(201);
  });

  it("lets only a verified operator create a company and settle its bills", async () => {
    const { org } = await company();
    const bill = await api.orgBilling.close(org.code, "2026-01", [{ ownerId: "x", calls: 1, seconds: 60 }]);
    const me = await api.authenticate();
    const email = (await api.accounts.findById(me))!.email!;
    process.env.REALSESSIONS_OPERATORS = email;
    // On the list but not verified: still nobody.
    expect((await api.call("/api/ops/companies")).status).toBe(404);
    await api.accounts.markEmailVerified(me);

    const listed = (await api.json("/api/ops/companies")) as { companies: { name: string; statements: { id: number; overdue: boolean }[] }[] };
    expect(listed.companies[0]).toMatchObject({ name: "Cobranzas Andinas" });
    expect(listed.companies[0]!.statements[0]).toMatchObject({ id: bill.id, overdue: true });

    const created = await api.call("/api/ops/companies", post({ name: "Ventas Lima", adminEmail: "Jefa@VentasLima.pe", adminName: "Carla" }));
    expect(created.status).toBe(201);
    const account = await api.accounts.findByEmail("jefa@ventaslima.pe");
    expect(await api.institutions.membership(account!.id)).toMatchObject({ role: "admin", email: "jefa@ventaslima.pe" });
    // The same person cannot be made admin of a second company.
    expect((await api.call("/api/ops/companies", post({ name: "Otra", adminEmail: "jefa@ventaslima.pe" }))).status).toBe(409);

    const settled = (await api.json(`/api/ops/statements/${bill.id}`, post({ status: "paid", reference: "transferencia BCP 0042" }))) as {
      statement: { status: string; reference: string };
    };
    expect(settled.statement).toMatchObject({ status: "paid", reference: "transferencia BCP 0042" });
  });
});
