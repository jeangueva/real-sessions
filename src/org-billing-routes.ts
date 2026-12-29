/**
 * The company's plan, and the operator's view of every company.
 *
 *   GET  /api/org/plan                         the month so far; bills for the administrator
 *   POST /api/org/statements/:id/checkout      a Mercado Pago link for an open bill (administrator)
 *
 *   GET  /api/ops/companies                    every company with this month's activity and bills
 *   POST /api/ops/companies                    { name, adminEmail, adminName? } → a new company
 *   POST /api/ops/statements/:id               { status: "paid" | "waived", reference }
 *   POST /api/ops/companies/:code/pilot        starts the pilot and files its bill
 *
 * The /api/ops routes answer only to an operator: a verified account whose
 * address is in REALSESSIONS_OPERATORS, an allowlist outside the database for
 * the same reason as the reviewers' (see reviewers.ts). Anyone else gets 404.
 */
import process from "node:process";
import type { IncomingMessage, ServerResponse } from "node:http";
import { z } from "zod";
import { normalizeEmail } from "./accounts.js";
import type { InstitutionStore } from "./institutions.js";
import type { OrgSeat } from "./org-access.js";
import { can } from "./org-access.js";
import { closeFinishedMonths, inPilot, monthOf, monthSoFar, overdue, PILOT, PRICE, type OrgBillingStore, type Statement } from "./org-billing.js";
import { OrgError, requireCan } from "./org-routes-shared.js";
import { usageStore } from "./usage.js";

/** Makes a payment link for a bill; absent when payments are not set up. */
export type StatementCheckout = (input: { statement: Statement; companyName: string; payerEmail: string }) => Promise<string>;

export function operatorEmails(): Set<string> {
  return new Set(
    (process.env.REALSESSIONS_OPERATORS ?? "")
      .split(",")
      .map((entry) => normalizeEmail(entry))
      .filter((entry): entry is string => Boolean(entry)),
  );
}

export function isOperator(account: { email: string | null; emailVerifiedAt?: string | null } | null): boolean {
  if (!account?.emailVerifiedAt) return false;
  const email = normalizeEmail(account.email);
  return email !== null && operatorEmails().has(email);
}

/** Whether a company may start new calls: false while a bill is past due. */
export async function callsAllowed(billing: OrgBillingStore, org: { code: string; createdAt: string }, now = new Date()): Promise<boolean> {
  const bills = await closeFinishedMonths(billing, org.code, new Date(org.createdAt), now);
  return !bills.some((bill) => overdue(bill, now));
}

function bill(statement: Statement, now: Date) {
  return { ...statement, overdue: overdue(statement, now) };
}

/** The pilot as the screens show it, or null when there is none. */
async function pilotView(billing: OrgBillingStore, orgCode: string, now: Date) {
  const pilot = await billing.pilot(orgCode);
  if (!pilot) return null;
  return {
    startsAt: pilot.startsAt,
    endsAt: pilot.endsAt,
    active: inPilot(pilot, now),
    employees: (await billing.pilotUsage(orgCode)).length,
    maxEmployees: PILOT.maxEmployees,
    statementId: pilot.statementId,
    credited: pilot.creditedStatementId !== null,
  };
}

export interface PlanRouteDeps {
  seat: OrgSeat;
  institutions: InstitutionStore;
  billing: OrgBillingStore;
  checkout?: StatementCheckout;
  payerEmail: string | null;
  json: (res: ServerResponse, status: number, data: unknown) => void;
}

/** The company side. True when it answered. */
export async function planRoute(req: IncomingMessage, res: ServerResponse, path: string, deps: PlanRouteDeps): Promise<boolean> {
  const { seat, billing, json } = deps;
  const code = seat.org.code;
  const now = new Date();

  if (req.method === "GET" && path === "/api/org/plan") {
    requireCan(seat, "panel.view");
    const members = await deps.institutions.members(code);
    const visible = new Map(
      members
        .filter((member) => can(seat.member, "panel.view", member.teamId ?? null) || seat.member.role === "admin")
        .map((member) => [member.studentId, member]),
    );
    const sofar = await monthSoFar(billing, code, now);
    const people = sofar.people
      .filter((person) => visible.has(person.ownerId))
      .map((person) => ({ ...person, name: visible.get(person.ownerId)?.displayName ?? null }));
    const admin = can(seat.member, "billing");
    const statements = admin ? await closeFinishedMonths(billing, code, new Date(seat.org.createdAt), now) : [];
    json(res, 200, {
      month: sofar.month,
      price: PRICE,
      people,
      pilot: await pilotView(billing, code, now),
      ...(admin && {
        estimate: sofar.estimate,
        statements: statements.map((statement) => bill(statement, now)),
        blocked: statements.some((statement) => overdue(statement, now)),
        payOnline: Boolean(deps.checkout),
      }),
    });
    return true;
  }

  const pay = req.method === "POST" ? /^\/api\/org\/statements\/(\d+)\/checkout$/.exec(path) : null;
  if (pay) {
    requireCan(seat, "billing");
    const statement = await billing.statement(Number(pay[1]));
    if (!statement || statement.orgCode !== code) throw new OrgError(404, "Esa cuenta no existe.");
    if (statement.status !== "open" || statement.totalCents === 0) throw new OrgError(409, "Esa cuenta ya está saldada.");
    if (!deps.checkout) throw new OrgError(503, "El pago en línea todavía no está activo. Escríbenos a hello@getmockio.com para pagar por transferencia.");
    if (!deps.payerEmail) throw new OrgError(400, "Tu cuenta no tiene un correo para el comprobante.");
    const url = await deps.checkout({ statement, companyName: seat.org.name, payerEmail: deps.payerEmail });
    json(res, 201, { url });
    return true;
  }
  return false;
}

const NewCompany = z.object({
  name: z.string().trim().min(2).max(120),
  adminEmail: z.string().trim().toLowerCase().email().max(200),
  adminName: z.string().trim().max(120).optional(),
});
const Settle = z.object({ status: z.enum(["paid", "waived"]), reference: z.string().trim().min(2).max(200) });

export interface OpsRouteDeps {
  institutions: InstitutionStore;
  billing: OrgBillingStore;
  /** The account for an address, made when there is none. */
  accountFor: (email: string) => Promise<{ id: string } | null>;
  json: (res: ServerResponse, status: number, data: unknown) => void;
  readJson: (req: IncomingMessage) => Promise<Record<string, unknown>>;
}

/** The operator side. Assumes the caller is an operator. */
export async function opsRoute(req: IncomingMessage, res: ServerResponse, path: string, deps: OpsRouteDeps): Promise<void> {
  const { institutions, billing, json } = deps;
  res.setHeader("Cache-Control", "no-store");
  const now = new Date();
  try {
    if (req.method === "GET" && path === "/api/ops/companies") {
      const month = monthOf(now);
      const companies = await Promise.all(
        (await institutions.companies()).map(async (org) => {
          const [members, sofar, statements, ids] = await Promise.all([
            institutions.members(org.code),
            monthSoFar(billing, org.code, now),
            closeFinishedMonths(billing, org.code, new Date(org.createdAt), now),
            billing.callIds(org.code, month),
          ]);
          const costs = (await usageStore().costs?.(ids)) ?? new Map<string, number>();
          return {
            code: org.code,
            name: org.name,
            createdAt: org.createdAt,
            admins: members.filter((member) => member.role === "admin").map((member) => member.email ?? member.studentId),
            members: members.length,
            month: {
              active: sofar.people.length,
              minutes: sofar.people.reduce((sum, person) => sum + person.minutes, 0),
              calls: sofar.people.reduce((sum, person) => sum + person.calls, 0),
              estimate: sofar.estimate,
              costUsd: [...costs.values()].reduce((sum, cost) => sum + cost, 0),
            },
            statements: statements.map((statement) => bill(statement, now)),
            pilot: await pilotView(billing, org.code, now),
          };
        }),
      );
      return json(res, 200, { month, companies });
    }

    if (req.method === "POST" && path === "/api/ops/companies") {
      const input = NewCompany.parse(await deps.readJson(req));
      const account = await deps.accountFor(input.adminEmail);
      if (!account) throw new OrgError(400, "No se pudo crear la cuenta de ese correo.");
      const current = await institutions.membership(account.id);
      if (current && current.role !== "student") throw new OrgError(409, "Ese correo ya pertenece a una empresa.");
      const org = await institutions.create({
        name: input.name,
        ownerId: account.id,
        // Seats and expiry are a school's limits; a company is held by its bills.
        seats: 100_000,
        creditsPerStudent: 0,
        rubric: null,
        expiresAt: "2099-12-31T00:00:00.000Z",
        kind: "company",
      });
      await institutions.join(account.id, org.code, { role: "admin", email: input.adminEmail, displayName: input.adminName || null });
      return json(res, 201, { company: { code: org.code, name: org.name, adminEmail: input.adminEmail } });
    }

    const startPilot = req.method === "POST" ? /^\/api\/ops\/companies\/([A-Za-z0-9_-]{1,40})\/pilot$/.exec(path) : null;
    if (startPilot) {
      const org = await institutions.byCode(startPilot[1]!);
      if (!org || org.kind !== "company") throw new OrgError(404, "Esa empresa no existe.");
      if (await billing.pilot(org.code)) throw new OrgError(409, "Esa empresa ya tuvo su piloto.");
      await billing.startPilot(org.code, now);
      return json(res, 201, { pilot: await pilotView(billing, org.code, now) });
    }

    const settle = req.method === "POST" ? /^\/api\/ops\/statements\/(\d+)$/.exec(path) : null;
    if (settle) {
      const { status, reference } = Settle.parse(await deps.readJson(req));
      const statement = await billing.settle(Number(settle[1]), status, reference, now);
      if (!statement) throw new OrgError(404, "Esa cuenta no existe.");
      return json(res, 200, { statement: bill(statement, now) });
    }

    json(res, 404, { error: "Not found." });
  } catch (error) {
    if (error instanceof OrgError) return json(res, error.status, { error: error.message });
    if (error instanceof z.ZodError) return json(res, 400, { error: error.issues[0]?.message ?? "Datos inválidos." });
    throw error;
  }
}

/**
 * Settles a bill from a Mercado Pago payment read back from the API. The
 * reference is "org-statement:<id>"; anything else is not ours to settle.
 */
export async function settleStatementPayment(
  billing: OrgBillingStore,
  payment: { id: string; status: string; externalReference: string | null; amount: number; currency: string },
): Promise<"paid" | "already" | "not-yet" | "not-ours"> {
  const match = /^org-statement:(\d+)$/.exec(payment.externalReference ?? "");
  if (!match) return "not-ours";
  const statement = await billing.statement(Number(match[1]));
  if (!statement) return "not-ours";
  if (payment.status !== "approved") return "not-yet";
  if (payment.currency !== "PEN" || Math.round(payment.amount * 100) < statement.totalCents) return "not-ours";
  if (statement.status !== "open") return "already";
  await billing.settle(statement.id, "paid", `mercadopago:${payment.id}`);
  return "paid";
}
