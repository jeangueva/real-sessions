import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { post, startHarness, type Harness } from "./support/http.js";
import { newCode } from "../src/org-invite.js";

let api: Harness;
beforeEach(async () => {
  api = await startHarness();
});
afterEach(async () => {
  await api.stop();
});

async function invite(seats = 30, days = 1) {
  const org = await api.institutions.create({
    name: "Cobranzas Andinas", kind: "company", ownerId: null, seats, creditsPerStudent: 1, rubric: null,
    expiresAt: new Date(Date.now() + days * 86_400_000).toISOString(),
  });
  const team = await api.orgs.createTeam(org.code, "Turno mañana");
  return { org, team };
}

function codeFor(email: string): string {
  const message = [...api.mailer.sent].reverse().find((entry) => entry.to === email);
  return message?.subject.match(/^(\d{6})/)?.[1] ?? "";
}

describe("an employee's invitation", () => {
  it("names the company and tells the employee their manager sees their practice", async () => {
    const { team } = await invite();
    const page = (await api.json(`/api/org/invite/${team.inviteToken}`)) as { company: string; team: string; notice: string };
    expect(page.company).toBe("Cobranzas Andinas");
    expect(page.team).toBe("Turno mañana");
    expect(page.notice).toMatch(/jefe/);
    expect(page.notice).toMatch(/No escucha tu audio/);
  });

  it("joins the team and signs in with the 6-digit code", async () => {
    const { org, team } = await invite();
    const email = "agente@example.com";
    const sent = await api.call(`/api/org/invite/${team.inviteToken}/code`, post({ email, name: "Ana Quispe" }));
    expect(sent.status).toBe(202);
    const code = codeFor(email);
    expect(code).toMatch(/^\d{6}$/);

    // Without accepting the notice there is no way in.
    expect((await api.call(`/api/org/invite/${team.inviteToken}/verify`, post({ email, code }))).status).toBe(400);
    const joined = await api.call(`/api/org/invite/${team.inviteToken}/verify`, post({ email, code, accepted: true }));
    expect(joined.status).toBe(200);

    const me = (await api.json("/api/org/me")) as { org: { code: string }; member: { role: string; teamId: number } };
    expect(me.org.code).toBe(org.code);
    expect(me.member).toMatchObject({ role: "employee", teamId: team.id });
    const member = (await api.institutions.members(org.code))[0]!;
    expect(member).toMatchObject({ displayName: "Ana Quispe", email });
  });

  it("uses a code once, and refuses a wrong one", async () => {
    const { team } = await invite();
    const email = "otro@example.com";
    await api.call(`/api/org/invite/${team.inviteToken}/code`, post({ email, name: "Luis" }));
    const code = codeFor(email);
    const wrong = code === "000000" ? "000001" : "000000";
    expect((await api.call(`/api/org/invite/${team.inviteToken}/verify`, post({ email, code: wrong, accepted: true }))).status).toBe(400);
    expect((await api.call(`/api/org/invite/${team.inviteToken}/verify`, post({ email, code, accepted: true }))).status).toBe(200);
    api.forget();
    expect((await api.call(`/api/org/invite/${team.inviteToken}/verify`, post({ email, code, accepted: true }))).status).toBe(400);
  });

  it("stops working when the manager rotates the link", async () => {
    const { org, team } = await invite();
    const old = team.inviteToken;
    const rotated = await api.orgs.rotateInvite(org.code, team.id);
    expect((await api.call(`/api/org/invite/${old}`)).status).toBe(404);
    expect((await api.call(`/api/org/invite/${rotated!.inviteToken}`)).status).toBe(200);
  });

  it("refuses when the company's plan has run out or its seats are taken", async () => {
    const expired = await invite(30, -1);
    expect((await api.call(`/api/org/invite/${expired.team.inviteToken}`)).status).toBe(410);
    const full = await invite(1);
    await api.institutions.join("ya-esta", full.org.code, { role: "employee", teamId: full.team.id });
    expect((await api.call(`/api/org/invite/${full.team.inviteToken}/code`, post({ email: "x@example.com", name: "Equis" }))).status).toBe(409);
  });

  it("draws codes with six digits, leading zeros kept", () => {
    for (let i = 0; i < 200; i++) expect(newCode()).toMatch(/^\d{6}$/);
  });
});
