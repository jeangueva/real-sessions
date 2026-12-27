import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { startHarness, type Harness } from "./support/http.js";

function upload(name: string, type: string, text: string) {
  const form = new FormData();
  form.append("file", new File([text], name, { type }));
  return { method: "POST", body: form };
}

describe("a company's manual", () => {
  let api: Harness;
  beforeEach(async () => {
    api = await startHarness();
  });
  afterEach(async () => {
    await api.stop();
  });

  async function seat(role: "admin" | "manager" | "employee") {
    const org = await api.institutions.create({
      name: "Cobranzas Andinas", kind: "company", ownerId: null, seats: 30, creditsPerStudent: 1, rubric: null,
      expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
    });
    const team = await api.orgs.createTeam(org.code, "Mañana");
    const me = await api.authenticate();
    await api.institutions.join(me, org.code, { role, teamId: team.id });
  }

  it("reads it to text marked by page, for whoever writes scenarios", async () => {
    await seat("manager");
    const response = await api.call("/api/org/manual", upload("guion.txt", "text/plain", "Saludo: Buenos días, le habla [nombre] de Cobranzas Andinas. Validar DNI antes de dar el monto."));
    expect(response.status).toBe(200);
    const body = (await response.json()) as { text: string; pages: number; truncated: boolean };
    expect(body.text).toMatch(/^\[p\. 1/);
    expect(body.text).toContain("Validar DNI");
    expect(body.truncated).toBe(false);
  });

  it("refuses an employee and a format it cannot read", async () => {
    await seat("employee");
    expect((await api.call("/api/org/manual", upload("guion.txt", "text/plain", "Saludo y validación de identidad."))).status).toBe(403);
    api.forget();
    await seat("admin");
    expect((await api.call("/api/org/manual", upload("foto.heic", "image/heic", "xx"))).status).toBe(415);
  });
});
