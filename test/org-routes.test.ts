import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { post, startHarness, type Harness } from "./support/http.js";
import { can } from "../src/org-access.js";

let api: Harness;
beforeEach(async () => {
  api = await startHarness();
});
afterEach(async () => {
  await api.stop();
});

async function company() {
  return api.institutions.create({
    name: "Cobranzas Andinas",
    kind: "company",
    ownerId: null,
    seats: 30,
    creditsPerStudent: 1,
    rubric: null,
    expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
  });
}

function patch(body: unknown): RequestInit {
  return { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
}

describe("what each role may do", () => {
  it("gives an admin everything, a manager their team and an employee only practice", () => {
    const admin = { role: "admin" as const, teamId: null };
    const manager = { role: "manager" as const, teamId: 1 };
    const employee = { role: "employee" as const, teamId: 1 };
    expect(can(admin, "billing")).toBe(true);
    expect(can(manager, "billing")).toBe(false);
    expect(can(manager, "scenarios.edit", 1)).toBe(true);
    expect(can(manager, "scenarios.edit", 2)).toBe(false);
    expect(can(manager, "scenarios.edit", null)).toBe(false);
    expect(can(manager, "scenarios.approve", 1)).toBe(false);
    expect(can(employee, "panel.view", 1)).toBe(false);
    expect(can(employee, "practice")).toBe(true);
    expect(can({ role: "student", teamId: null }, "practice")).toBe(false);
  });
});

describe("the company routes", () => {
  it("do not exist for someone outside a company", async () => {
    await api.authenticate();
    expect(await api.json("/api/org/me")).toEqual({ org: null });
    expect((await api.call("/api/org/teams")).status).toBe(404);
  });

  it("let the admin build teams and set roles, and keep employees out", async () => {
    const org = await company();
    const adminId = await api.authenticate();
    await api.institutions.join(adminId, org.code, { role: "admin" });
    const created = await api.call("/api/org/teams", post({ name: "Cobranzas mañana" }));
    expect(created.status).toBe(201);
    const { team } = (await created.json()) as { team: { id: number; inviteToken: string } };
    expect(team.inviteToken).toBeTruthy();

    api.forget();
    const employeeId = await api.authenticate();
    await api.institutions.join(employeeId, org.code, { role: "employee", teamId: team.id });
    expect(((await api.json("/api/org/me")) as { member: { role: string } }).member.role).toBe("employee");
    expect((await api.call("/api/org/teams")).status).toBe(403);
    expect((await api.call("/api/org/members")).status).toBe(403);
    expect((await api.call("/api/org/members", patch({ studentId: employeeId, role: "admin" }))).status).toBe(403);
    expect((await api.call("/api/org/teams", post({ name: "Mío" }))).status).toBe(403);
  });

  it("show a manager only their own team", async () => {
    const org = await company();
    const mine = await api.orgs.createTeam(org.code, "Ventas");
    const other = await api.orgs.createTeam(org.code, "Reclamos");
    const peer = "someone-else";
    await api.institutions.join(peer, org.code, { role: "employee", teamId: other.id });
    const managerId = await api.authenticate();
    await api.institutions.join(managerId, org.code, { role: "manager", teamId: mine.id });

    const teams = (await api.json("/api/org/teams")) as { teams: { id: number }[] };
    expect(teams.teams.map((t) => t.id)).toEqual([mine.id]);
    const members = (await api.json("/api/org/members")) as { members: { studentId: string }[] };
    expect(members.members.map((m) => m.studentId)).toEqual([managerId]);
    expect((await api.call(`/api/org/teams/${other.id}/invite`, post({}))).status).toBe(403);
    expect((await api.call(`/api/org/teams/${mine.id}/invite`, post({}))).status).toBe(200);
    expect((await api.call("/api/org/teams", post({ name: "Nuevo" }))).status).toBe(403);
  });

  it("let the admin move people between teams and roles, but not demote themselves", async () => {
    const org = await company();
    const team = await api.orgs.createTeam(org.code, "Ventas");
    await api.institutions.join("agente", org.code, { role: "employee" });
    const adminId = await api.authenticate();
    await api.institutions.join(adminId, org.code, { role: "admin" });

    expect((await api.call("/api/org/members", patch({ studentId: "agente", role: "manager", teamId: team.id }))).status).toBe(200);
    expect(await api.institutions.membership("agente")).toMatchObject({ role: "manager", teamId: team.id });
    expect((await api.call("/api/org/members", patch({ studentId: adminId, role: "employee" }))).status).toBe(409);
    expect((await api.call("/api/org/members", patch({ studentId: "nadie", role: "employee" }))).status).toBe(404);
  });
});

describe("saved scenarios and assignments", () => {
  async function seats() {
    const org = await company();
    const ventas = await api.orgs.createTeam(org.code, "Ventas");
    const reclamos = await api.orgs.createTeam(org.code, "Reclamos");
    return { org, ventas, reclamos };
  }

  it("lets a manager start from a template, and only the admin approve", async () => {
    const { org, ventas } = await seats();
    const managerId = await api.authenticate();
    await api.institutions.join(managerId, org.code, { role: "manager", teamId: ventas.id });

    const templates = (await api.json("/api/org/templates")) as { templates: { id: string }[] };
    expect(templates.templates.map((t) => t.id)).toEqual(["cobranzas", "ventas", "reclamos"]);
    const made = await api.call("/api/org/scenarios/from-template", post({ templateId: "cobranzas", teamId: ventas.id }));
    expect(made.status).toBe(201);
    const { scenarios } = (await made.json()) as { scenarios: { id: number; status: string; checklist: { mustSay: { id: string }[] } }[] };
    expect(scenarios).toHaveLength(3);
    expect(scenarios[0]!.status).toBe("draft");
    expect(scenarios[0]!.checklist.mustSay[0]!.id).toBe("s1");

    const id = scenarios[0]!.id;
    expect((await api.call(`/api/org/scenarios/${id}`, patch({ status: "approved" }))).status).toBe(403);
    // A draft cannot be handed out.
    expect((await api.call("/api/org/assignments", post({ scenarioId: id, teamId: ventas.id }))).status).toBe(409);

    api.forget();
    const adminId = await api.authenticate();
    await api.institutions.join(adminId, org.code, { role: "admin" });
    expect((await api.call(`/api/org/scenarios/${id}`, patch({ status: "approved" }))).status).toBe(200);
  });

  it("keeps a manager to their own team's scenarios", async () => {
    const { org, ventas, reclamos } = await seats();
    const theirs = await api.orgs.createScenario(org.code, "someone", {
      title: "Reclamo de reclamos", language: "es", difficulty: "normal", teamId: reclamos.id, templateId: null, status: "approved",
      scenario: { role: "Cliente", brief: "Un reclamo cualquiera de prueba.", goal: "Registrar el reclamo." },
      checklist: { mustSay: [], mustNotSay: [], tone: [] },
    });
    const managerId = await api.authenticate();
    await api.institutions.join(managerId, org.code, { role: "manager", teamId: ventas.id });

    const listed = (await api.json("/api/org/scenarios")) as { scenarios: { id: number }[] };
    expect(listed.scenarios.map((s) => s.id)).not.toContain(theirs.id);
    expect((await api.call(`/api/org/scenarios/${theirs.id}`, patch({ title: "Ahora es mío" }))).status).toBe(403);
    expect((await api.call("/api/org/assignments", post({ scenarioId: theirs.id, teamId: reclamos.id }))).status).toBe(403);
    expect((await api.call("/api/org/scenarios/from-template", post({ templateId: "ventas", teamId: reclamos.id }))).status).toBe(403);
  });

  it("sends an approved scenario back to draft when a manager edits it, and assigns approved ones", async () => {
    const { org, ventas } = await seats();
    const approved = await api.orgs.createScenario(org.code, "admin", {
      title: "Llamada en frío", language: "es", difficulty: "normal", teamId: ventas.id, templateId: null, status: "approved",
      scenario: { role: "Cliente", brief: "Una llamada en frío de prueba.", goal: "Agendar una llamada." },
      checklist: { mustSay: [], mustNotSay: [], tone: [] },
    });
    const managerId = await api.authenticate();
    await api.institutions.join(managerId, org.code, { role: "manager", teamId: ventas.id });

    const assigned = await api.call("/api/org/assignments", post({ scenarioId: approved.id, teamId: ventas.id, attempts: 3 }));
    expect(assigned.status).toBe(201);
    const listed = (await api.json("/api/org/assignments")) as { assignments: { scenarioId: number }[] };
    expect(listed.assignments.map((a) => a.scenarioId)).toEqual([approved.id]);

    const edited = (await api.json(`/api/org/scenarios/${approved.id}`, patch({ title: "Llamada en frío (v2)" }))) as { scenario: { status: string } };
    expect(edited.scenario.status).toBe("draft");
  });

  it("refuses a scenario with no situation", async () => {
    const { org } = await seats();
    const adminId = await api.authenticate();
    await api.institutions.join(adminId, org.code, { role: "admin" });
    const response = await api.call("/api/org/scenarios", post({ title: "Vacío", scenario: { role: "x" } }));
    expect(response.status).toBe(400);
  });
});

describe("checklist ids", () => {
  it("never reuses an id when a step is removed and another added", async () => {
    const { withIds } = await import("../src/training/org-scenarios.js");
    const result = withIds({ mustSay: [{ id: "s2", text: "segundo" }, { text: "nuevo" }, { id: "s2", text: "copia" }], mustNotSay: [{ text: "x" }], tone: [] });
    const ids = result.mustSay.map((item) => item.id);
    expect(ids[0]).toBe("s2");
    expect(new Set(ids).size).toBe(3);
    expect(result.mustNotSay[0]!.id).toBe("n1");
  });
});
