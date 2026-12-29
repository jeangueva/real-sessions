import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { post, startHarness, type Harness } from "./support/http.js";
import { evaluateCall, paceOf, scoreOf, verifiedQuote, normalise } from "../src/training/org-evaluation.js";
import { withIds } from "../src/training/org-scenarios.js";
import { createStubProvider } from "./support/http.js";

const CHECKLIST = withIds({
  mustSay: [{ text: "Saluda y dice su nombre" }, { text: "Valida la identidad del titular" }, { text: "Cierra con fecha" }],
  mustNotSay: [{ text: "Amenazar con embargo" }],
  tone: ["Firme y respetuoso"],
});

describe("scoring a call against its checklist", () => {
  it("credits a step only with the employee's own words", async () => {
    const provider = createStubProvider();
    provider.reply(JSON.stringify({
      mustSay: [
        { id: "s1", hit: true, quote: "Buenos días, le habla Lucía", note: "Bien" },
        // Claimed, but the agent never said this.
        { id: "s2", hit: true, quote: "me confirma su DNI por favor", note: null },
        { id: "s3", hit: false, quote: null },
      ],
      mustNotSay: [{ id: "n1", hit: true, quote: "lo vamos a embargar" }],
      tone: [{ criterion: "Firme y respetuoso", note: "Respetuoso" }],
      summary: "Buen saludo.", improvements: ["Valida la identidad."], suggestedReply: "¿Me confirma su DNI?",
    }));
    const result = await evaluateCall({
      language: "es",
      scenario: { title: "t", role: "r", brief: "b", goal: "g" },
      checklist: CHECKLIST,
      messages: [
        { role: "assistant", text: "¿Aló?" },
        { role: "user", text: "Buenos días, le habla Lucía de cobranzas." },
      ],
    }, provider);
    expect(result.mustSay.map((item) => item.hit)).toEqual([true, false, false]);
    expect(result.mustSay[0]!.quote).toBe("Buenos días, le habla Lucía");
    // An accusation without the words is dropped.
    expect(result.mustNotSay[0]!.hit).toBe(false);
    expect(result.score).toBe(33);
    expect(result.ready).toBe(false);
  });

  it("matches quotes without accents, case or punctuation, and ignores tiny ones", () => {
    const said = normalise("¡Buenos días! Le habla LUCÍA, de cobranzas.");
    expect(verifiedQuote("buenos dias le habla lucia", said)).not.toBeNull();
    expect(verifiedQuote("sí", said)).toBeNull();
    expect(verifiedQuote("buenas tardes", said)).toBeNull();
  });

  it("takes 25 points per forbidden phrase and reads the pace", () => {
    const item = (hit: boolean) => ({ id: "x", text: "x", hit, quote: null, note: null });
    expect(scoreOf([item(true), item(true)], [item(true)])).toBe(75);
    expect(scoreOf([], [])).toBe(100);
    expect(paceOf(150, 60)).toEqual({ wordsPerMinute: 150, pace: "good" });
    expect(paceOf(100, 30).pace).toBe("fast");
    expect(paceOf(50, 60).pace).toBe("slow");
    expect(paceOf(100, null)).toEqual({ wordsPerMinute: null, pace: null });
  });
});

describe("a company practice, end to end", () => {
  let api: Harness;
  beforeEach(async () => {
    api = await startHarness();
  });
  afterEach(async () => {
    await api.stop();
  });

  async function arrange(attempts: number | null = null) {
    const org = await api.institutions.create({
      name: "Cobranzas Andinas", kind: "company", ownerId: null, seats: 30, creditsPerStudent: 1, rubric: null,
      expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
    });
    const team = await api.orgs.createTeam(org.code, "Mañana");
    const other = await api.orgs.createTeam(org.code, "Tarde");
    const scenario = await api.orgs.createScenario(org.code, "admin", {
      title: "Promesa de pago", language: "es", difficulty: "easy", teamId: team.id, templateId: null, status: "approved",
      scenario: { role: "Rosa, 32 años", brief: "Debe dos cuotas de S/380.", goal: "Cerrar una promesa de pago.", persona: "customer-f" },
      checklist: CHECKLIST,
    });
    const assignment = await api.orgs.assign(org.code, "admin", { scenarioId: scenario.id, teamId: team.id, dueAt: null, attempts });
    return { org, team, other, scenario, assignment };
  }

  it("lets an employee call, get scored with their words, and shows the manager", async () => {
    const { org, team, assignment } = await arrange();
    const employee = await api.authenticate();
    await api.institutions.join(employee, org.code, { role: "employee", teamId: team.id, displayName: "Ana" });

    const list = (await api.json("/api/org/my/assignments")) as { assignments: { assignmentId: number; scenario: { checks: string[]; persona: string } }[] };
    expect(list.assignments).toHaveLength(1);
    expect(list.assignments[0]!.scenario.checks).toHaveLength(3);
    expect(list.assignments[0]!.scenario.persona).toBe("customer-f");

    api.provider.reply("¿Aló? ¿Quién habla?");
    const started = (await api.json("/api/org/practice/start", post({ assignmentId: assignment.id }))) as { token: string; practiceId: string };
    expect(started.practiceId).toMatch(/^p_/);
    expect(api.provider.prompts.at(-1)).toMatch(/PHONE CALL/);

    api.provider.reply("Ya, pero este mes no me alcanza.");
    const answered = (await api.json("/api/org/practice/answer", post({ token: started.token, answer: "Buenos días, le habla Lucía de cobranzas. ¿Hablo con la señora Rosa?" }))) as { token: string };

    // The company call cannot be scored as a personal rehearsal.
    expect((await api.call("/api/training/conversations/feedback", post({ token: answered.token }))).status).toBe(409);

    api.provider.reply(JSON.stringify({
      mustSay: [{ id: "s1", hit: true, quote: "le habla Lucía de cobranzas" }, { id: "s2", hit: true, quote: "Hablo con la señora Rosa" }, { id: "s3", hit: false, quote: null }],
      mustNotSay: [{ id: "n1", hit: false, quote: null }],
      tone: [], summary: "Buen inicio.", improvements: ["Cierra con fecha."], suggestedReply: "¿Le parece el viernes 15?",
    }));
    const finished = await api.call("/api/org/practice/finish", post({ token: answered.token, spokenSeconds: 6 }));
    expect(finished.status).toBe(201);
    const { practice } = (await finished.json()) as { practice: { id: number; score: number; evaluation: { mustSay: { quote: string | null }[] } } };
    expect(practice.score).toBe(67);
    expect(practice.evaluation.mustSay[0]!.quote).toBe("le habla Lucía de cobranzas");

    // Finishing twice keeps one result.
    expect((await api.call("/api/org/practice/finish", post({ token: answered.token }))).status).toBe(200);
    expect(((await api.json("/api/org/my/practices")) as { practices: unknown[] }).practices).toHaveLength(1);
    // Their result says what to repeat; a first attempt has nothing to compare with.
    const own = (await api.json(`/api/org/practices/${practice.id}`)) as { practice: { progress: unknown; next: unknown } };
    expect(own.practice.progress).toBeNull();
    expect(own.practice.next).toEqual({ assignmentId: assignment.id, title: "Promesa de pago", kind: "repeat", focus: { item: "Cierra con fecha", kind: "missed" } });

    // The employee cannot open the panel.
    expect((await api.call("/api/org/panel")).status).toBe(403);

    api.forget();
    const manager = await api.authenticate();
    await api.institutions.join(manager, org.code, { role: "manager", teamId: team.id });
    const panel = (await api.json("/api/org/panel")) as {
      participation: { employees: number; practised: number; ready: number };
      commonFailures: { item: string; count: number }[];
      cost: { totalUsd: number };
      recent: { id: number }[];
    };
    expect(panel.participation).toMatchObject({ employees: 1, practised: 1, ready: 0 });
    expect(panel.commonFailures.map((f) => f.item)).toEqual(["Cierra con fecha"]);
    expect(panel).toMatchObject({ progress: null, focus: { item: "Cierra con fecha", people: [employee], of: 1 } });
    // Three model calls on the stub, a tenth of a cent each.
    expect(panel.cost.totalUsd).toBeCloseTo(0.003, 4);
    const detail = (await api.json(`/api/org/practices/${practice.id}`)) as { practice: { transcript: unknown[]; costUsd: number } };
    expect(detail.practice.transcript.length).toBeGreaterThan(1);
    expect(detail.practice.costUsd).toBeCloseTo(0.003, 4);
    // What to practise next is for whoever practised, not for their manager.
    expect(detail.practice).toMatchObject({ next: null });
  });

  it("keeps a manager of another team out of the result, and holds the attempt limit", async () => {
    const { org, team, other, assignment } = await arrange(1);
    const employee = await api.authenticate();
    await api.institutions.join(employee, org.code, { role: "employee", teamId: team.id });
    const started = (await api.json("/api/org/practice/start", post({ assignmentId: assignment.id }))) as { token: string };
    const answered = (await api.json("/api/org/practice/answer", post({ token: started.token, answer: "Buenos días, le habla Lucía." }))) as { token: string };
    api.provider.reply(JSON.stringify({ mustSay: [], mustNotSay: [], tone: [], summary: "x", improvements: ["y"], suggestedReply: "z" }));
    const { practice } = (await api.json("/api/org/practice/finish", post({ token: answered.token }))) as { practice: { id: number } };
    expect((await api.call("/api/org/practice/start", post({ assignmentId: assignment.id }))).status).toBe(409);

    api.forget();
    const outsider = await api.authenticate();
    await api.institutions.join(outsider, org.code, { role: "employee", teamId: other.id });
    expect((await api.call(`/api/org/practices/${practice.id}`)).status).toBe(404);
    expect((await api.call("/api/org/practice/start", post({ assignmentId: assignment.id }))).status).toBe(404);

    api.forget();
    const otherManager = await api.authenticate();
    await api.institutions.join(otherManager, org.code, { role: "manager", teamId: other.id });
    expect((await api.call(`/api/org/practices/${practice.id}`)).status).toBe(404);
    const panel = (await api.json("/api/org/panel")) as { participation: { practised: number } };
    expect(panel.participation.practised).toBe(0);
  });
});
