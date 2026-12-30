/**
 * The company door for somebody who already has a seat.
 *
 *   POST /api/empresas/signin/code    { email }
 *   POST /api/empresas/signin/verify  { email, code }
 *
 * Employees and administrators come in with a code, never a password
 * (org-invite.ts, org-signup.ts), so without this a closed session left them
 * outside. The code proves the address, exactly as it did the first time.
 *
 * Asking for a code answers the same whether or not the address has a seat:
 * who works at which company is not something this route tells strangers.
 */
import { createHash } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { z } from "zod";
import type { Account, AccountStore } from "./accounts.js";
import { companySigninEmail, type EmailMessage } from "./email.js";
import type { Institution, InstitutionStore } from "./institutions.js";
import { CODE_TTL_SECONDS, newCode } from "./org-invite.js";
import { RULES } from "./rate-limit.js";

export interface SigninDeps {
  accounts: AccountStore;
  institutions: InstitutionStore;
  ip: string;
  json: (res: ServerResponse, status: number, data: unknown) => void;
  readJson: (req: IncomingMessage) => Promise<Record<string, unknown>>;
  limited: (res: ServerResponse, key: string, rule: (typeof RULES)[keyof typeof RULES]) => Promise<boolean>;
  deliver: (message: EmailMessage) => Promise<void>;
  normalizeEmail: (value: unknown) => string | null;
  signIn: (accountId: string) => Promise<void>;
}

const Code = z.string().regex(/^\d{6}$/);
const hashOf = (email: string, code: string) => createHash("sha256").update(`company-signin:${email}:${code}`).digest("hex");

async function seatOf(email: string, deps: SigninDeps): Promise<{ account: Account; org: Institution } | null> {
  const account = await deps.accounts.findByEmail(email);
  const member = account && (await deps.institutions.membership(account.id));
  const org = member && (await deps.institutions.byCode(member.code));
  return account && org && org.kind === "company" ? { account, org } : null;
}

export async function companySigninRoute(req: IncomingMessage, res: ServerResponse, path: string, deps: SigninDeps): Promise<boolean> {
  const step = /^\/api\/empresas\/signin\/(code|verify)$/.exec(path)?.[1];
  if (!step || req.method !== "POST") return false;
  const { json } = deps;
  res.setHeader("Cache-Control", "no-store");
  if (await deps.limited(res, `company-signin-ip:${deps.ip}`, RULES.verifyByIp)) return true;

  const body = await deps.readJson(req).catch(() => ({}) as Record<string, unknown>);
  const email = deps.normalizeEmail(body["email"]);
  if (!email) {
    json(res, 400, { error: "Escribe un correo válido." });
    return true;
  }

  if (step === "code") {
    if (await deps.limited(res, `company-signin-mail:${email}`, RULES.forgotByEmail)) return true;
    const seat = await seatOf(email, deps);
    if (seat) {
      const code = newCode();
      await deps.accounts.putToken("company-signin", hashOf(email, code), seat.account.id, CODE_TTL_SECONDS);
      // Not awaited: the wait for the mail server would tell who has a seat.
      void deps.deliver(companySigninEmail(email, code, seat.org.name)).catch(() => undefined);
    }
    json(res, 202, { sent: true, expiresInSeconds: CODE_TTL_SECONDS });
    return true;
  }

  // Every guess counts, right or wrong.
  if (await deps.limited(res, `company-signin-try:${email}`, RULES.loginByEmail)) return true;
  const code = Code.safeParse(body["code"]);
  const accountId = code.success ? await deps.accounts.consumeToken("company-signin", hashOf(email, code.data)) : null;
  // The seat is read again: it may have been taken away since the code left.
  const seat = accountId ? await seatOf(email, deps) : null;
  if (!seat || seat.account.id !== accountId) {
    json(res, 400, { error: "Ese código no es correcto o ya venció." });
    return true;
  }
  if (!seat.account.emailVerifiedAt) await deps.accounts.markEmailVerified(seat.account.id);
  await deps.signIn(seat.account.id);
  json(res, 200, { company: seat.org.name });
  return true;
}
