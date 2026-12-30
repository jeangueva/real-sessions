import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { post, startHarness, type Harness } from "./support/http.js";

let api: Harness;
const email = "rosa@cobranzasandinas.pe";
const FORM = { name: "Rosa Díaz", phone: "+51 987 654 321", company: "Cobranzas Andinas", line: "cobranzas", size: "11-30" };

const codeFor = (to: string) => [...api.mailer.sent].reverse().find((entry) => entry.to === to)?.subject.match(/^(\d{6})/)?.[1] ?? "";

beforeEach(async () => {
  api = await startHarness();
  await api.call("/api/empresas/signup/code", post({ ...FORM, email }));
  await api.call("/api/empresas/signup/verify", post({ email, code: codeFor(email) }));
  api.forget();
  api.mailer.sent.length = 0;
});
afterEach(async () => {
  await api.stop();
});

describe("coming back through the company door", () => {
  it("signs a member in with a code, once", async () => {
    expect((await api.json("/api/org/me")) as object).not.toMatchObject({ org: { name: "Cobranzas Andinas" } });
    expect((await api.call("/api/empresas/signin/code", post({ email }))).status).toBe(202);
    const code = codeFor(email);
    expect(code).toMatch(/^\d{6}$/);

    const wrong = code === "000000" ? "111111" : "000000";
    expect((await api.call("/api/empresas/signin/verify", post({ email, code: wrong }))).status).toBe(400);
    expect((await api.call("/api/empresas/signin/verify", post({ email, code }))).status).toBe(200);
    expect(await api.json("/api/org/me")).toMatchObject({ org: { name: "Cobranzas Andinas" }, member: { role: "admin" } });
    expect((await api.call("/api/empresas/signin/verify", post({ email, code }))).status).toBe(400);
  });

  it("answers a stranger the same, and mails nothing", async () => {
    const known = await api.call("/api/empresas/signin/code", post({ email }));
    const stranger = await api.call("/api/empresas/signin/code", post({ email: "nadie@otra.pe" }));
    expect(stranger.status).toBe(known.status);
    expect(await stranger.json()).toEqual(await known.json());
    expect(api.mailer.sent.map((entry) => entry.to)).toEqual([email]);
  });

  it("does not open the door to somebody who left the company", async () => {
    await api.call("/api/empresas/signin/code", post({ email }));
    const org = (await api.institutions.companies())[0]!;
    const member = (await api.institutions.members(org.code))[0]!;
    await api.institutions.leave(member.studentId);
    expect((await api.call("/api/empresas/signin/verify", post({ email, code: codeFor(email) }))).status).toBe(400);
  });
});
