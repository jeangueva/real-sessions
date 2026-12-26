/**
 * How an employee enters their company's Mockio.
 *
 * Their manager shares the team's invitation link. The employee opens it,
 * reads which company it is and that their manager will see their practice,
 * types their email and gets a 6-digit code. Typing the code creates their
 * account if they had none, joins them to the team and signs them in. No
 * password: a call-centre agent on a shared phone should not have to invent
 * one on day one.
 *
 * Public routes, in front of the identity gate:
 *   GET  /api/org/invite/:token          which company and team, and the notice
 *   POST /api/org/invite/:token/code     { email, name }   → mails a code
 *   POST /api/org/invite/:token/verify   { email, code, accepted: true }
 */
import { createHash, randomInt } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { z } from "zod";
import type { AccountStore } from "./accounts.js";
import { orgCodeEmail, type EmailMessage } from "./email.js";
import type { InstitutionStore } from "./institutions.js";
import type { OrgStore, Team } from "./org.js";
import { RULES } from "./rate-limit.js";

export const CODE_TTL_SECONDS = 10 * 60;

/** Shown before the email is asked for, and again on the employee's home. */
export const MANAGER_NOTICE =
  "Tu jefe o jefa verá tus prácticas en este equipo: la transcripción, el puntaje y qué puntos del guion cumpliste. No escucha tu audio. Tus prácticas personales fuera de la empresa no las ve.";

export interface InviteDeps {
  accounts: AccountStore;
  institutions: InstitutionStore;
  orgs: OrgStore;
  ip: string;
  json: (res: ServerResponse, status: number, data: unknown) => void;
  readJson: (req: IncomingMessage) => Promise<Record<string, unknown>>;
  limited: (res: ServerResponse, key: string, rule: (typeof RULES)[keyof typeof RULES]) => Promise<boolean>;
  deliver: (message: EmailMessage) => Promise<void>;
  normalizeEmail: (value: unknown) => string | null;
  signIn: (accountId: string) => Promise<void>;
}

const INVITE = /^\/api\/org\/invite\/([A-Za-z0-9_-]{8,64})(\/code|\/verify)?$/;
const Name = z.string().trim().min(2).max(80);
const Code = z.string().regex(/^\d{6}$/);

function hashOf(token: string, email: string, code: string): string {
  return createHash("sha256").update(`${token}:${email}:${code}`).digest("hex");
}

/** A 6-digit code, uniformly drawn, leading zeros kept. */
export function newCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

interface Found {
  team: Team;
  name: string;
  open: boolean;
  full: boolean;
}

async function lookup(token: string, deps: InviteDeps): Promise<Found | null> {
  const team = await deps.orgs.teamByInvite(token);
  if (!team) return null;
  const org = await deps.institutions.byCode(team.orgCode);
  if (!org || org.kind !== "company") return null;
  const members = await deps.institutions.members(org.code);
  return {
    team,
    name: org.name,
    open: Date.parse(org.expiresAt) > Date.now(),
    full: members.filter((member) => member.role === "employee").length >= org.seats,
  };
}

/** Handles the route and returns true, or returns false when it is not one. */
export async function orgInviteRoute(req: IncomingMessage, res: ServerResponse, path: string, deps: InviteDeps): Promise<boolean> {
  const match = INVITE.exec(path);
  if (!match) return false;
  const [, token, step] = match as unknown as [string, string, string | undefined];
  const { json } = deps;
  res.setHeader("Cache-Control", "no-store");

  if (await deps.limited(res, `invite-ip:${deps.ip}`, RULES.verifyByIp)) return true;
  const found = await lookup(token, deps);
  // One answer for a wrong token and a rotated one: a link either works or not.
  if (!found) {
    json(res, 404, { error: "Este link de invitación ya no funciona. Pídele uno nuevo a tu jefe." });
    return true;
  }
  if (!found.open) {
    json(res, 410, { error: "El plan de tu empresa en Mockio venció. Avísale a tu jefe." });
    return true;
  }

  if (req.method === "GET" && !step) {
    json(res, 200, { company: found.name, team: found.team.name, notice: MANAGER_NOTICE, full: found.full });
    return true;
  }
  if (req.method !== "POST" || !step) {
    json(res, 404, { error: "Ruta no encontrada." });
    return true;
  }

  const body = await deps.readJson(req).catch(() => ({}) as Record<string, unknown>);
  const email = deps.normalizeEmail(body["email"]);
  if (!email) {
    json(res, 400, { error: "Escribe un correo válido." });
    return true;
  }

  if (step === "/code") {
    if (found.full) {
      json(res, 409, { error: "Tu empresa ya usó todos sus cupos. Avísale a tu jefe." });
      return true;
    }
    const name = Name.safeParse(body["name"]);
    if (!name.success) {
      json(res, 400, { error: "Escribe tu nombre (2 a 80 letras)." });
      return true;
    }
    // Per address too, so the link cannot flood someone's inbox.
    if (await deps.limited(res, `invite-mail:${email}`, RULES.forgotByEmail)) return true;
    const code = newCode();
    await deps.accounts.putToken("org-code", hashOf(token, email, code), name.data, CODE_TTL_SECONDS);
    await deps.deliver(orgCodeEmail(email, code, found.name));
    json(res, 202, { sent: true, expiresInSeconds: CODE_TTL_SECONDS });
    return true;
  }

  // Every guess counts against the address, right or wrong: eight tries in
  // fifteen minutes against a million codes that expire in ten.
  if (await deps.limited(res, `invite-try:${email}`, RULES.loginByEmail)) return true;
  if (body["accepted"] !== true) {
    json(res, 400, { error: "Confirma que leíste que tu jefe verá tus prácticas." });
    return true;
  }
  const code = Code.safeParse(body["code"]);
  const name = code.success ? await deps.accounts.consumeToken("org-code", hashOf(token, email, code.data)) : null;
  if (!name) {
    json(res, 400, { error: "Ese código no es correcto o ya venció." });
    return true;
  }

  const account = (await deps.accounts.findByEmail(email)) ?? (await deps.accounts.create(email, null));
  if (!account) {
    json(res, 409, { error: "No se pudo crear tu cuenta. Intenta de nuevo." });
    return true;
  }
  // The code went to the address, so the address is proven.
  if (!account.emailVerifiedAt) await deps.accounts.markEmailVerified(account.id);

  const current = await deps.institutions.membership(account.id);
  if (current && current.code !== found.team.orgCode) {
    json(res, 409, { error: "Esta cuenta ya pertenece a otra institución en Mockio. Usa otro correo o pide que te liberen." });
    return true;
  }
  if (current) {
    // Already in this company: the link moves an employee to its team, and
    // never demotes a manager or an administrator who opened it.
    if (current.role === "employee") await deps.institutions.updateMember(account.id, { teamId: found.team.id });
  } else {
    if (found.full) {
      json(res, 409, { error: "Tu empresa ya usó todos sus cupos. Avísale a tu jefe." });
      return true;
    }
    await deps.institutions.join(account.id, found.team.orgCode, { role: "employee", teamId: found.team.id, displayName: name, email });
  }
  await deps.signIn(account.id);
  json(res, 200, { joined: true, company: found.name, team: found.team.name });
  return true;
}
