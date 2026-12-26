import { describe, expect, it } from "vitest";
import { createOrgStore, EMPTY_CHECKLIST } from "../src/org.js";
import { MemoryResultStore } from "../src/training/results.js";

describe("a company's teams, scenarios and assignments", () => {
  it("keeps each company's rows to itself", async () => {
    const store = createOrgStore(null);
    const team = await store.createTeam("ACME01", "Cobranzas mañana");
    await store.createTeam("OTRA02", "Ventas");
    expect((await store.teams("ACME01")).map((t) => t.name)).toEqual(["Cobranzas mañana"]);
    expect(await store.team("OTRA02", team.id)).toBeNull();
    expect((await store.teamByInvite(team.inviteToken))?.id).toBe(team.id);

    const old = team.inviteToken;
    await store.rotateInvite("ACME01", team.id);
    expect(await store.teamByInvite(old)).toBeNull();

    const scenario = await store.createScenario("ACME01", "jefa", {
      title: "Cliente que niega la deuda",
      language: "es",
      difficulty: "normal",
      scenario: { role: "Carlos, molesto", brief: "Dice que ya pagó.", goal: "Validar y acordar un pago." },
      checklist: { ...EMPTY_CHECKLIST, mustSay: [{ id: "saludo", text: "Saluda y se identifica" }] },
    });
    expect(scenario.status).toBe("draft");
    expect(await store.scenario("OTRA02", scenario.id)).toBeNull();
    await store.updateScenario("ACME01", scenario.id, { status: "approved" });
    expect((await store.scenario("ACME01", scenario.id))?.status).toBe("approved");

    const assignment = await store.assign("ACME01", "jefa", { scenarioId: scenario.id, teamId: team.id, dueAt: null, attempts: 3 });
    expect(await store.assignments("ACME01", team.id)).toHaveLength(1);
    expect(await store.assignments("OTRA02")).toHaveLength(0);
    await store.unassign("ACME01", assignment.id);
    expect(await store.assignments("ACME01")).toHaveLength(0);
  });

  it("keeps a work practice out of the person's own history", async () => {
    const results = new MemoryResultStore();
    await results.record("ana", { scenarioKey: "founder-no", title: "Decir que no", domain: "professional", score: 70, feedback: {} });
    await results.record("ana", { scenarioKey: "org:5", title: "Cobranza", domain: "professional", score: 80, feedback: {}, orgCode: "ACME01", orgScenarioId: 5 });
    expect((await results.progress("ana")).map((row) => row.scenarioKey)).toEqual(["founder-no"]);
  });
});
