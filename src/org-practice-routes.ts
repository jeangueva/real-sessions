/**
 * Practising for a company, and what managers see of it.
 *
 *   GET  /api/org/my/assignments   the employee's assigned calls, with their progress
 *   POST /api/org/practice/start   { assignmentId }            → first customer line
 *   POST /api/org/practice/answer  { token, answer }
 *   POST /api/org/practice/finish  { token, spokenSeconds? }   → checklist result
 *   GET  /api/org/my/practices     the employee's own results
 *   GET  /api/org/practices/:id    one result, and for its owner what to practise next
 *   GET  /api/org/panel?days=30    participation, who is ready, progress, the week's focus, cost
 *
 * By default the manager reads transcript and score; there is no audio to
 * hear, because none is ever stored.
 */
import { randomBytes } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { z } from "zod";
import type { InstitutionMember } from "./institutions.js";
import { can, visibleTeams, type OrgSeat } from "./org-access.js";
import type { OrgPracticeStore, Practice } from "./org-practice.js";
import { focusOf, nextPractice, progressOf, sinceFirst } from "./org-progress.js";
import type { Assignment, OrgScenario, OrgStore } from "./org.js";
import type { InstitutionStore } from "./institutions.js";
import type { ModelProvider } from "./providers/index.js";
import { RULES } from "./rate-limit.js";
import { answerConversation, callOf, startCall } from "./training/conversation.js";
import { evaluateCall } from "./training/org-evaluation.js";
import { tagUsage, usageStore } from "./usage.js";
import { OrgError, requireCan } from "./org-routes-shared.js";
import { inPilot, PILOT, type OrgBillingStore } from "./org-billing.js";
import { callsAllowed } from "./org-billing-routes.js";

export interface PracticeRouteDeps {
  owner: string;
  seat: OrgSeat;
  institutions: InstitutionStore;
  orgs: OrgStore;
  practices: OrgPracticeStore;
  /** Meters call minutes and holds calls while a bill is past due. */
  billing?: OrgBillingStore;
  provider?: ModelProvider;
  json: (res: ServerResponse, status: number, data: unknown) => void;
  readJson: (req: IncomingMessage) => Promise<Record<string, unknown>>;
  limited: (res: ServerResponse, key: string, rule: (typeof RULES)[keyof typeof RULES]) => Promise<boolean>;
}

const Start = z.object({ assignmentId: z.number().int().positive() });
const Answer = z.object({ token: z.string().min(1).max(62000), answer: z.string().trim().min(1).max(2000) });
const Finish = z.object({ token: z.string().min(1).max(62000), spokenSeconds: z.number().min(0).max(3600).nullable().optional() });

function newPracticeId(): string {
  return `p_${randomBytes(12).toString("base64url")}`;
}

/** What an employee is shown before the call: the situation and what is checked, never the answers. */
function brief(scenario: OrgScenario) {
  return {
    id: scenario.id,
    title: scenario.title,
    difficulty: scenario.difficulty,
    language: scenario.language,
    persona: scenario.scenario.persona ?? "customer-f",
    brief: scenario.scenario.brief,
    goal: scenario.scenario.goal,
    checks: scenario.checklist.mustSay.map((item) => item.text),
  };
}

/** A result as its reader sees it. */
function result(practice: Practice, cost?: number) {
  return {
    id: practice.id,
    scenarioId: practice.scenarioId,
    ownerId: practice.ownerId,
    teamId: practice.teamId,
    score: practice.score,
    ready: practice.ready,
    wordsPerMinute: practice.wordsPerMinute,
    evaluation: practice.evaluation,
    transcript: practice.transcript,
    createdAt: practice.createdAt,
    ...(cost !== undefined ? { costUsd: Number(cost.toFixed(4)) } : {}),
  };
}

async function assignmentFor(deps: PracticeRouteDeps, id: number): Promise<{ assignment: Assignment; scenario: OrgScenario }> {
  const { seat, orgs } = deps;
  const assignment = (await orgs.assignments(seat.org.code)).find((row) => row.id === id);
  // An assignment outside your team reads as missing, not forbidden.
  const yours = assignment && (seat.member.role === "admin" || assignment.teamId === seat.member.teamId);
  if (!assignment || !yours) throw new OrgError(404, "Esa práctica no está asignada a tu equipo.");
  const scenario = await orgs.scenario(seat.org.code, assignment.scenarioId);
  if (!scenario || scenario.status !== "approved") throw new OrgError(409, "Esa práctica se está editando. Vuelve a intentar más tarde.");
  return { assignment, scenario };
}

/** The calls assigned to the caller's team, with their scenarios. */
async function assignedTo(deps: PracticeRouteDeps) {
  const { seat, orgs } = deps;
  if (!seat.member.teamId) return [];
  const rows = [];
  for (const assignment of await orgs.assignments(seat.org.code, seat.member.teamId)) {
    const scenario = await orgs.scenario(seat.org.code, assignment.scenarioId);
    if (scenario) rows.push({ assignment, scenario });
  }
  return rows;
}

export async function practiceRoute(req: IncomingMessage, res: ServerResponse, path: string, deps: PracticeRouteDeps): Promise<boolean> {
  const { json, seat, owner, orgs, practices } = deps;
  const code = seat.org.code;

  if (req.method === "GET" && path === "/api/org/my/assignments") {
    requireCan(seat, "practice");
    const teamId = seat.member.teamId;
    const rows = teamId ? await orgs.assignments(code, teamId) : [];
    const mine = await practices.list(code, { ownerId: owner });
    const items = [];
    for (const assignment of rows) {
      const scenario = await orgs.scenario(code, assignment.scenarioId);
      if (!scenario || scenario.status !== "approved") continue;
      const done = mine.filter((practice) => practice.scenarioId === scenario.id);
      items.push({
        assignmentId: assignment.id,
        dueAt: assignment.dueAt,
        attempts: assignment.attempts,
        used: done.length,
        best: done.length ? Math.max(...done.map((practice) => practice.score)) : null,
        ready: done.some((practice) => practice.ready),
        lastPracticeId: done[0]?.id ?? null,
        scenario: brief(scenario),
      });
    }
    json(res, 200, { assignments: items });
    return true;
  }

  if (req.method === "POST" && path === "/api/org/practice/start") {
    requireCan(seat, "practice");
    if (await deps.limited(res, `org-practice:${owner}`, RULES.startSession)) return true;
    const { assignmentId } = Start.parse(await deps.readJson(req));
    const { assignment, scenario } = await assignmentFor(deps, assignmentId);
    if (assignment.attempts !== null && (await practices.attempts(code, owner, scenario.id)) >= assignment.attempts) {
      throw new OrgError(409, "Ya usaste todos los intentos de esta práctica.");
    }
    if (deps.billing && !(await callsAllowed(deps.billing, seat.org))) {
      throw new OrgError(402, "Tu empresa tiene un pago pendiente. Avísale a tu administrador para seguir practicando.");
    }
    // During the pilot its calls are not billed by the month, and it holds
    // at most so many people: someone new past that is told why.
    const pilot = deps.billing ? inPilot(await deps.billing.pilot(code), new Date()) : false;
    if (pilot && deps.billing) {
      const people = await deps.billing.pilotUsage(code);
      if (!people.some((person) => person.ownerId === owner) && people.length >= PILOT.maxEmployees) {
        throw new OrgError(409, `El piloto de tu empresa ya tiene ${PILOT.maxEmployees} personas practicando. Avísale a tu administrador.`);
      }
    }
    const practiceId = newPracticeId();
    tagUsage({ sessionId: practiceId, feature: "org-practice" });
    const view = await startCall(
      owner,
      {
        title: scenario.title, role: scenario.scenario.role, brief: scenario.scenario.brief, goal: scenario.scenario.goal,
        orgCode: code, scenarioId: scenario.id, assignmentId: assignment.id, practiceId,
      },
      { language: scenario.language as never, difficulty: scenario.difficulty },
      deps.provider,
    );
    await deps.billing?.callStarted({ practiceId, orgCode: code, ownerId: owner, pilot });
    json(res, 201, { ...view, practiceId, scenario: brief(scenario) });
    return true;
  }

  if (req.method === "POST" && path === "/api/org/practice/answer") {
    requireCan(seat, "practice");
    if (await deps.limited(res, `org-answer:${owner}`, RULES.answer)) return true;
    const { token, answer } = Answer.parse(await deps.readJson(req));
    const call = callOf(owner, token);
    if (!call || call.call.orgCode !== code) throw new OrgError(404, "Esta llamada venció. Empieza una nueva.");
    tagUsage({ sessionId: call.call.practiceId, feature: "org-practice" });
    await deps.billing?.callTouched(call.call.practiceId);
    json(res, 200, await answerConversation(owner, token, answer, deps.provider));
    return true;
  }

  if (req.method === "POST" && path === "/api/org/practice/finish") {
    requireCan(seat, "practice");
    if (await deps.limited(res, `org-finish:${owner}`, RULES.evaluation)) return true;
    const { token, spokenSeconds } = Finish.parse(await deps.readJson(req));
    const call = callOf(owner, token);
    if (!call || call.call.orgCode !== code) throw new OrgError(404, "Esta llamada venció. Empieza una nueva.");
    await deps.billing?.callTouched(call.call.practiceId);
    const already = (await practices.list(code, { ownerId: owner, scenarioId: call.call.scenarioId })).find(
      (practice) => practice.practiceId === call.call.practiceId,
    );
    if (already) {
      json(res, 200, { practice: result(already) });
      return true;
    }
    const scenario = await orgs.scenario(code, call.call.scenarioId);
    if (!scenario) throw new OrgError(404, "Ese escenario ya no existe.");
    tagUsage({ sessionId: call.call.practiceId, feature: "org-practice" });
    const evaluation = await evaluateCall(
      { language: call.language, scenario: call.call, checklist: scenario.checklist, messages: call.messages, spokenSeconds },
      deps.provider,
    );
    const practice = await practices.record({
      orgCode: code, teamId: seat.member.teamId, ownerId: owner, scenarioId: scenario.id,
      assignmentId: call.call.assignmentId, practiceId: call.call.practiceId, evaluation, transcript: call.messages,
    });
    json(res, 201, { practice: result(practice) });
    return true;
  }

  if (req.method === "GET" && path === "/api/org/my/practices") {
    requireCan(seat, "practice");
    json(res, 200, { practices: (await practices.list(code, { ownerId: owner, limit: 100 })).map((practice) => result(practice)) });
    return true;
  }

  const one = req.method === "GET" ? /^\/api\/org\/practices\/(\d+)$/.exec(path) : null;
  if (one) {
    const practice = await practices.get(code, Number(one[1]));
    const allowed = practice && (practice.ownerId === owner || can(seat.member, "panel.view", practice.teamId));
    if (!practice || !allowed) throw new OrgError(404, "Ese resultado no existe.");
    const cost = can(seat.member, "panel.view", practice.teamId)
      ? (await usageStore().costs?.([practice.practiceId]))?.get(practice.practiceId) ?? 0
      : undefined;
    const attempts = await practices.list(code, { ownerId: practice.ownerId });
    const progress = sinceFirst(practice, attempts.filter((row) => row.scenarioId === practice.scenarioId));
    // Only the person who practised is told what to practise next.
    const next = practice.ownerId === owner ? nextPractice(practice.scenarioId, attempts, await assignedTo(deps)) : null;
    json(res, 200, { practice: { ...result(practice, cost), progress, next } });
    return true;
  }

  if (req.method === "GET" && path.startsWith("/api/org/panel")) {
    requireCan(seat, "panel.view");
    const days = Math.min(Math.max(Number(new URL(req.url ?? "/", "http://local").searchParams.get("days") ?? 30) || 30, 1), 365);
    const since = new Date(Date.now() - days * 86_400_000).toISOString();
    json(res, 200, await panel(deps, since, days));
    return true;
  }

  return false;
}

/** The manager's view of their teams. */
async function panel(deps: PracticeRouteDeps, since: string, days: number) {
  const { seat, orgs, practices, institutions } = deps;
  const code = seat.org.code;
  const teams = await orgs.teams(code);
  const teamIds = visibleTeams(seat.member, teams.map((team) => team.id));
  const members = (await institutions.members(code)).filter(
    (member: InstitutionMember) => member.role === "employee" && member.teamId !== null && teamIds.includes(member.teamId),
  );
  const rows = await practices.list(code, { teamIds, since, limit: 2000 });
  const assignments = (await orgs.assignments(code)).filter((row) => teamIds.includes(row.teamId));
  const scenarios = new Map<number, OrgScenario>();
  for (const row of assignments) {
    if (!scenarios.has(row.scenarioId)) {
      const scenario = await orgs.scenario(code, row.scenarioId);
      if (scenario) scenarios.set(scenario.id, scenario);
    }
  }

  const people = members.map((member) => {
    const theirs = rows.filter((row) => row.ownerId === member.studentId);
    const assigned = assignments.filter((row) => row.teamId === member.teamId).map((row) => row.scenarioId);
    const readyOn = new Set(theirs.filter((row) => row.ready).map((row) => row.scenarioId));
    return {
      studentId: member.studentId,
      name: member.displayName,
      teamId: member.teamId,
      practices: theirs.length,
      lastAt: theirs[0]?.createdAt ?? null,
      averageScore: theirs.length ? Math.round(theirs.reduce((sum, row) => sum + row.score, 0) / theirs.length) : null,
      assigned: assigned.length,
      readyOn: assigned.filter((id) => readyOn.has(id)).length,
      // Ready to serve: every assigned call passed at least once.
      ready: assigned.length > 0 && assigned.every((id) => readyOn.has(id)),
      progress: progressOf(theirs),
    };
  });

  // Only people still on the team: a manager cannot coach someone who left.
  const current = rows.filter((row) => people.some((person) => person.studentId === row.ownerId));
  const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const titles = new Map([...scenarios.values()].map((scenario) => [scenario.id, scenario.title]));

  // What goes wrong most, across everyone's calls.
  const failures = new Map<string, { scenarioId: number; scenario: string; item: string; kind: "missed" | "said"; count: number; of: number }>();
  for (const row of rows) {
    const title = scenarios.get(row.scenarioId)?.title ?? "";
    for (const item of row.evaluation.mustSay) {
      const key = `${row.scenarioId}:s:${item.id}`;
      const entry = failures.get(key) ?? { scenarioId: row.scenarioId, scenario: title, item: item.text, kind: "missed" as const, count: 0, of: 0 };
      entry.of++;
      if (!item.hit) entry.count++;
      failures.set(key, entry);
    }
    for (const item of row.evaluation.mustNotSay) {
      const key = `${row.scenarioId}:n:${item.id}`;
      const entry = failures.get(key) ?? { scenarioId: row.scenarioId, scenario: title, item: item.text, kind: "said" as const, count: 0, of: 0 };
      entry.of++;
      if (item.hit) entry.count++;
      failures.set(key, entry);
    }
  }
  const common = [...failures.values()].filter((entry) => entry.count > 0).sort((a, b) => b.count / b.of - a.count / a.of || b.count - a.count).slice(0, 10);

  const costs = (await usageStore().costs?.(rows.map((row) => row.practiceId))) ?? new Map<string, number>();
  const total = rows.reduce((sum, row) => sum + (costs.get(row.practiceId) ?? 0), 0);

  return {
    days,
    teams: teams.filter((team) => teamIds.includes(team.id)).map((team) => ({
      id: team.id, name: team.name,
      progress: progressOf(current.filter((row) => row.teamId === team.id)),
    })),
    progress: progressOf(current),
    focus: focusOf(current.filter((row) => row.createdAt >= weekAgo), titles),
    participation: {
      employees: people.length,
      practised: people.filter((person) => person.practices > 0).length,
      practices: rows.length,
      ready: people.filter((person) => person.ready).length,
    },
    people,
    commonFailures: common,
    recent: rows.slice(0, 20).map((row) => ({
      id: row.id, ownerId: row.ownerId, scenarioId: row.scenarioId, scenario: scenarios.get(row.scenarioId)?.title ?? null,
      score: row.score, ready: row.ready, wordsPerMinute: row.wordsPerMinute, createdAt: row.createdAt,
      costUsd: Number((costs.get(row.practiceId) ?? 0).toFixed(4)),
    })),
    cost: {
      totalUsd: Number(total.toFixed(4)),
      perPracticeUsd: rows.length ? Number((total / rows.length).toFixed(4)) : null,
    },
  };
}
