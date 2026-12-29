import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { post, startHarness, type Harness } from "./support/http.js";

let api: Harness;
beforeEach(async () => {
  api = await startHarness();
});
afterEach(async () => {
  await api.stop();
});

const FORM = { name: "Rosa Díaz", phone: "+51 987 654 321", company: "Cobranzas Andinas", line: "cobranzas", size: "11-30" };

function codeFor(email: string): string {
  const message = [...api.mailer.sent].reverse().find((entry) => entry.to === email);
  return message?.subject.match(/^(\d{6})/)?.[1] ?? "";
}

describe("a company signing itself up", () => {
  it("refuses a Gmail or Hotmail address", async () => {
    for (const email of ["rosa@gmail.com", "rosa@hotmail.com"]) {
      const res = await api.call("/api/empresas/signup/code", post({ ...FORM, email }));
      expect(res.status).toBe(400);
      expect(((await res.json()) as { code: string }).code).toBe("freeEmail");
    }
  });

  it("creates the company on its domain with the person as administrator, and a first team", async () => {
    const email = "rosa@cobranzasandinas.pe";
    expect((await api.call("/api/empresas/signup/code", post({ ...FORM, email }))).status).toBe(202);
    const code = codeFor(email);
    expect(code).toMatch(/^\d{6}$/);
    expect((await api.call("/api/empresas/signup/verify", post({ email, code: "000000" === code ? "111111" : "000000" }))).status).toBe(400);
    const made = await api.call("/api/empresas/signup/verify", post({ email, code }));
    expect(made.status).toBe(201);

    const me = (await api.json("/api/org/me")) as { org: { name: string }; member: { role: string } };
    expect(me).toMatchObject({ org: { name: "Cobranzas Andinas" }, member: { role: "admin" } });
    const org = (await api.institutions.companies())[0]!;
    expect(org.domain).toBe("cobranzasandinas.pe");
    expect(await api.orgs.teams(org.code)).toHaveLength(1);
    // The code works once.
    expect((await api.call("/api/empresas/signup/verify", post({ email, code }))).status).toBe(409);
  });

  it("sends a second person from the domain to its administrators instead of a second space", async () => {
    const email = "rosa@cobranzasandinas.pe";
    await api.call("/api/empresas/signup/code", post({ ...FORM, email }));
    await api.call("/api/empresas/signup/verify", post({ email, code: codeFor(email) }));
    api.forget();

    const other = "luis@cobranzasandinas.pe";
    const taken = await api.call("/api/empresas/signup/code", post({ ...FORM, name: "Luis", email: other }));
    expect(taken.status).toBe(409);
    expect(await taken.json()).toMatchObject({ code: "domainTaken", company: "Cobranzas Andinas" });

    expect((await api.call("/api/empresas/signup/access", post({ name: "Luis", email: other }))).status).toBe(202);
    const asked = api.mailer.sent.find((entry) => entry.to === email && entry.subject.includes("pide entrar"));
    expect(asked?.text).toContain(other);
  });
});
