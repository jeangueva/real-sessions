/**
 * A company signing itself up from /empresas: no card, no call with Mockio.
 *
 *   POST /api/empresas/signup/code    { name, email, phone, company, line, size }
 *   POST /api/empresas/signup/verify  { email, code }
 *   POST /api/empresas/signup/access  { name, email }
 *
 * A work email only: the company's space is keyed by the email's domain, so a
 * Gmail or Hotmail address would claim gmail.com for one company. A second
 * person from a domain that already has a space is not given another one; they
 * are offered to ask its administrators, who get an email.
 *
 * The 6-digit code works like an employee's (org-invite.ts): proving the
 * address is what makes the person its administrator.
 */
import { createHash } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { z } from "zod";
import type { AccountStore } from "./accounts.js";
import { CALL_LINES, type B2bLead } from "./b2b.js";
import { companyAccessRequestEmail, companySignupEmail, type EmailMessage } from "./email.js";
import type { Institution, InstitutionStore } from "./institutions.js";
import { CODE_TTL_SECONDS, newCode } from "./org-invite.js";
import type { OrgStore } from "./org.js";
import { RULES } from "./rate-limit.js";

/** Addresses anyone can get: their domain says nothing about an employer. */
export const FREE_DOMAINS = new Set([
  "gmail.com", "googlemail.com", "hotmail.com", "hotmail.es", "outlook.com", "outlook.es", "live.com", "live.com.pe",
  "msn.com", "yahoo.com", "yahoo.es", "ymail.com", "icloud.com", "me.com", "aol.com", "proton.me", "protonmail.com",
  "gmx.com", "mail.com", "yandex.com", "zoho.com",
]);

export function domainOf(email: string): string {
  return email.slice(email.lastIndexOf("@") + 1).toLowerCase();
}

export const TEAM_SIZES = ["1-10", "11-30", "31-100", "100+"] as const;

const Form = z.object({
  name: z.string().trim().min(2, "Escribe tu nombre.").max(80),
  phone: z.string().trim().regex(/^\+?[\d\s-]{7,20}$/, "Escribe un teléfono válido."),
  company: z.string().trim().min(2, "Escribe el nombre de tu empresa.").max(120),
  line: z.enum(CALL_LINES, { message: "Elige el rubro de tu equipo." }),
  size: z.enum(TEAM_SIZES, { message: "Elige el tamaño de tu equipo." }),
});
type Form = z.infer<typeof Form>;
const Code = z.string().regex(/^\d{6}$/);

export interface SignupDeps {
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
  /** Tells Mockio a company signed up, as a lead with its phone and size. */
  recordLead: (lead: B2bLead) => Promise<void>;
}

const hashOf = (email: string, code: string) => createHash("sha256").update(`company-signup:${email}:${code}`).digest("hex");

async function companyFor(institutions: InstitutionStore, domain: string): Promise<Institution | null> {
  return (await institutions.companies()).find((org) => org.domain === domain) ?? null;
}

export async function companySignupRoute(req: IncomingMessage, res: ServerResponse, path: string, deps: SignupDeps): Promise<boolean> {
  const step = /^\/api\/empresas\/signup\/(code|verify|access)$/.exec(path)?.[1];
  if (!step || req.method !== "POST") return false;
  const { json } = deps;
  res.setHeader("Cache-Control", "no-store");
  if (await deps.limited(res, `company-signup-ip:${deps.ip}`, RULES.verifyByIp)) return true;

  const body = await deps.readJson(req).catch(() => ({}) as Record<string, unknown>);
  const email = deps.normalizeEmail(body["email"]);
  if (!email) {
    json(res, 400, { error: "Escribe un correo válido." });
    return true;
  }
  const domain = domainOf(email);
  if (FREE_DOMAINS.has(domain)) {
    json(res, 400, { error: "Usa el correo de tu empresa: con Gmail u Hotmail no sabemos a qué empresa perteneces.", code: "freeEmail" });
    return true;
  }
  const taken = await companyFor(deps.institutions, domain);

  if (step === "access") {
    const name = z.string().trim().min(2).max(80).safeParse(body["name"]);
    if (!taken || !name.success) {
      json(res, 400, { error: "No hay a quién pedirle acceso." });
      return true;
    }
    if (await deps.limited(res, `company-access:${email}`, RULES.forgotByEmail)) return true;
    const admins = (await deps.institutions.members(taken.code)).filter((member) => member.role === "admin" && member.email);
    for (const admin of admins) await deps.deliver(companyAccessRequestEmail(admin.email!, taken.name, { name: name.data, email }));
    json(res, 202, { sent: admins.length > 0 });
    return true;
  }

  // One space per domain: the second person asks the first.
  if (taken) {
    json(res, 409, { error: `${taken.name} ya tiene su espacio en Mockio.`, code: "domainTaken", company: taken.name });
    return true;
  }

  if (step === "code") {
    const form = Form.safeParse(body);
    if (!form.success) {
      json(res, 400, { error: form.error.issues[0]?.message ?? "Revisa los datos." });
      return true;
    }
    if (await deps.limited(res, `company-signup-mail:${email}`, RULES.forgotByEmail)) return true;
    const code = newCode();
    await deps.accounts.putToken("company-signup", hashOf(email, code), JSON.stringify(form.data), CODE_TTL_SECONDS);
    await deps.deliver(companySignupEmail(email, code, form.data.company));
    json(res, 202, { sent: true, expiresInSeconds: CODE_TTL_SECONDS });
    return true;
  }

  // Every guess counts, right or wrong.
  if (await deps.limited(res, `company-signup-try:${email}`, RULES.loginByEmail)) return true;
  const code = Code.safeParse(body["code"]);
  const saved = code.success ? await deps.accounts.consumeToken("company-signup", hashOf(email, code.data)) : null;
  if (!saved) {
    json(res, 400, { error: "Ese código no es correcto o ya venció." });
    return true;
  }
  const form = JSON.parse(saved) as Form;

  const account = (await deps.accounts.findByEmail(email)) ?? (await deps.accounts.create(email, null));
  if (!account) {
    json(res, 409, { error: "No se pudo crear tu cuenta. Intenta de nuevo." });
    return true;
  }
  if (!account.emailVerifiedAt) await deps.accounts.markEmailVerified(account.id);
  const current = await deps.institutions.membership(account.id);
  if (current && current.role !== "student") {
    json(res, 409, { error: "Esta cuenta ya pertenece a una empresa o institución en Mockio." });
    return true;
  }

  const org = await deps.institutions.create({
    name: form.company,
    ownerId: account.id,
    // As in /app/ops: a company is held by its bills, not by seats or expiry.
    seats: 100_000,
    creditsPerStudent: 0,
    rubric: null,
    expiresAt: "2099-12-31T00:00:00.000Z",
    kind: "company",
    domain,
  });
  const team = await deps.orgs.createTeam(org.code, "Mi equipo");
  await deps.institutions.join(account.id, org.code, { role: "admin", teamId: team.id, email, displayName: form.name });
  await deps.recordLead({
    kind: "company", line: form.line, name: form.name, email, institution: form.company,
    role: "Se registró solo", country: "Perú", students: null, platform: null,
    message: `Teléfono: ${form.phone}\nTamaño del equipo: ${form.size}`,
  });
  await deps.signIn(account.id);
  json(res, 201, { company: { code: org.code, name: org.name }, team: { id: team.id, name: team.name } });
  return true;
}
