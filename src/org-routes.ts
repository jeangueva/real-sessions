/**
 * The company workspace's API: /api/org/*.
 *
 * Called after the server's identity gate. A request from someone who is not
 * a member of a company is a 404 for everything but /api/org/me, so the line
 * does not exist for a person using Mockio on their own.
 */
import type { IncomingMessage, ServerResponse } from "node:http";
import { z } from "zod";
import type { InstitutionStore } from "./institutions.js";
import type { OrgStore } from "./org.js";
import { can } from "./org-access.js";
import { OrgError, requireCan, seatOf } from "./org-routes-shared.js";
import { practiceRoute } from "./org-practice-routes.js";
import type { OrgPracticeStore } from "./org-practice.js";
import type { OrgBillingStore } from "./org-billing.js";
import { planRoute, type StatementCheckout } from "./org-billing-routes.js";

export { OrgError, seatOf };
import { RULES } from "./rate-limit.js";
import type { ModelProvider } from "./providers/index.js";
import { TrainingError } from "./training/errors.js";
import { draftOrgScenarios, publicTemplates, readScenarioInput, ScenarioChangeSchema, templateScenarios, withIds } from "./training/org-scenarios.js";

export interface OrgRouteDeps {
  owner: string;
  institutions: InstitutionStore;
  orgs: OrgStore;
  json: (res: ServerResponse, status: number, data: unknown) => void;
  readJson: (req: IncomingMessage) => Promise<Record<string, unknown>>;
  limited: (res: ServerResponse, key: string, rule: (typeof RULES)[keyof typeof RULES]) => Promise<boolean>;
  provider?: ModelProvider;
  practices: OrgPracticeStore;
  billing?: OrgBillingStore;
  checkout?: StatementCheckout;
  /** The caller's own address, for a payment's receipt. */
  payerEmail?: string | null;
}

const TeamName = z.object({ name: z.string().trim().min(2).max(80) });
const MemberChange = z.object({
  studentId: z.string().min(1).max(200),
  role: z.enum(["admin", "manager", "employee"]).optional(),
  teamId: z.number().int().positive().nullable().optional(),
});
const MemberRemoval = z.object({ studentId: z.string().min(1).max(200) });
const FromTemplate = z.object({ templateId: z.string().min(1).max(40), teamId: z.number().int().positive().nullable().default(null) });
const AssignmentInput = z.object({
  scenarioId: z.number().int().positive(),
  teamId: z.number().int().positive(),
  dueAt: z.string().datetime().nullable().default(null),
  attempts: z.number().int().min(1).max(50).nullable().default(null),
});

async function requireTeam(orgs: OrgStore, code: string, teamId: number | null | undefined): Promise<void> {
  if (teamId && !(await orgs.team(code, teamId))) throw new OrgError(404, "Ese equipo no existe.");
}

function idIn(path: string, pattern: RegExp): number | null {
  const match = pattern.exec(path);
  return match ? Number(match[1]) : null;
}

export async function orgRoute(req: IncomingMessage, res: ServerResponse, path: string, deps: OrgRouteDeps): Promise<void> {
  const { json, owner, institutions, orgs } = deps;
  res.setHeader("Cache-Control", "no-store");
  try {
    const seat = await seatOf(owner, institutions);

    if (req.method === "GET" && path === "/api/org/me") {
      if (!seat) return json(res, 200, { org: null });
      const team = seat.member.teamId ? await orgs.team(seat.org.code, seat.member.teamId) : null;
      return json(res, 200, {
        org: { code: seat.org.code, name: seat.org.name, expiresAt: seat.org.expiresAt },
        member: { role: seat.member.role, teamId: seat.member.teamId, team: team ? { id: team.id, name: team.name } : null },
      });
    }
    if (!seat) throw new OrgError(404, "No perteneces a una empresa en Mockio.");
    if (req.method !== "GET" && (await deps.limited(res, `org:${owner}`, RULES.answer))) return;
    const code = seat.org.code;

    if (req.method === "GET" && path === "/api/org/teams") {
      requireCan(seat, "teams.view");
      const teams = (await orgs.teams(code)).filter((team) => can(seat.member, "teams.view", team.id));
      // Only whoever manages the team sees the invitation secret.
      return json(res, 200, {
        teams: teams.map((team) => ({ id: team.id, name: team.name, inviteToken: can(seat.member, "assignments.manage", team.id) ? team.inviteToken : undefined })),
      });
    }
    if (req.method === "POST" && path === "/api/org/teams") {
      requireCan(seat, "teams.manage");
      const { name } = TeamName.parse(await deps.readJson(req));
      const team = await orgs.createTeam(code, name);
      return json(res, 201, { team: { id: team.id, name: team.name, inviteToken: team.inviteToken } });
    }
    const rotate = req.method === "POST" ? idIn(path, /^\/api\/org\/teams\/(\d+)\/invite$/) : null;
    if (rotate !== null) {
      requireCan(seat, "assignments.manage", rotate);
      const team = await orgs.rotateInvite(code, rotate);
      if (!team) throw new OrgError(404, "Ese equipo no existe.");
      return json(res, 200, { team: { id: team.id, name: team.name, inviteToken: team.inviteToken } });
    }

    if (req.method === "GET" && path === "/api/org/members") {
      requireCan(seat, "teams.view");
      const members = (await institutions.members(code)).filter(
        (member) => seat.member.role === "admin" || (member.teamId !== null && member.teamId === seat.member.teamId),
      );
      return json(res, 200, {
        members: members.map((member) => ({
          studentId: member.studentId,
          role: member.role,
          teamId: member.teamId,
          name: member.displayName,
          email: member.email,
          joinedAt: member.joinedAt,
        })),
      });
    }
    if (req.method === "PATCH" && path === "/api/org/members") {
      requireCan(seat, "members.manage");
      const change = MemberChange.parse(await deps.readJson(req));
      const target = await institutions.membership(change.studentId);
      if (!target || target.code !== code) throw new OrgError(404, "Esa persona no está en tu empresa.");
      if (change.teamId && !(await orgs.team(code, change.teamId))) throw new OrgError(404, "Ese equipo no existe.");
      if (change.studentId === owner && change.role && change.role !== "admin") {
        throw new OrgError(409, "No puedes quitarte el rol de administrador a ti mismo.");
      }
      const updated = await institutions.updateMember(change.studentId, { role: change.role, teamId: change.teamId });
      return json(res, 200, { member: { studentId: updated?.studentId, role: updated?.role, teamId: updated?.teamId } });
    }
    if (req.method === "DELETE" && path === "/api/org/members") {
      requireCan(seat, "members.manage");
      const { studentId } = MemberRemoval.parse(await deps.readJson(req));
      if (studentId === owner) throw new OrgError(409, "No puedes quitarte a ti mismo de la empresa.");
      const target = await institutions.membership(studentId);
      if (!target || target.code !== code) throw new OrgError(404, "Esa persona no está en tu empresa.");
      // Their work practices stay with the company; only the seat goes.
      await institutions.leave(studentId);
      return json(res, 200, { removed: studentId });
    }

    if (await practiceRoute(req, res, path, { ...deps, seat, practices: deps.practices })) return;
    if (
      deps.billing &&
      (await planRoute(req, res, path, {
        seat, institutions, billing: deps.billing, checkout: deps.checkout, payerEmail: deps.payerEmail ?? null, json,
      }))
    ) return;

    if (req.method === "GET" && path === "/api/org/templates") {
      requireCan(seat, "scenarios.edit");
      return json(res, 200, { templates: publicTemplates() });
    }

    if (req.method === "GET" && path === "/api/org/scenarios") {
      requireCan(seat, "scenarios.edit");
      // A manager sees their team's scenarios and the company-wide approved ones.
      const scenarios = (await orgs.scenarios(code)).filter(
        (scenario) => can(seat.member, "scenarios.edit", scenario.teamId) || (scenario.teamId === null && scenario.status === "approved"),
      );
      return json(res, 200, { scenarios });
    }
    if (req.method === "POST" && path === "/api/org/scenarios") {
      const input = readScenarioInput(await deps.readJson(req));
      requireCan(seat, "scenarios.edit", input.teamId ?? null);
      await requireTeam(orgs, code, input.teamId);
      // New scenarios start as drafts whoever writes them: approval is its own step.
      const scenario = await orgs.createScenario(code, owner, { ...input, status: "draft" });
      return json(res, 201, { scenario });
    }
    if (req.method === "POST" && path === "/api/org/scenarios/from-template") {
      const { templateId, teamId } = FromTemplate.parse(await deps.readJson(req));
      requireCan(seat, "scenarios.edit", teamId);
      await requireTeam(orgs, code, teamId);
      const created = [];
      for (const input of templateScenarios(templateId, teamId)) created.push(await orgs.createScenario(code, owner, input));
      return json(res, 201, { scenarios: created });
    }
    if (req.method === "POST" && path === "/api/org/scenarios/draft") {
      requireCan(seat, "scenarios.edit");
      if (await deps.limited(res, `org-draft:${owner}`, RULES.evaluation)) return;
      return json(res, 200, { proposals: await draftOrgScenarios(await deps.readJson(req), deps.provider) });
    }
    const scenarioId = req.method === "PATCH" ? idIn(path, /^\/api\/org\/scenarios\/(\d+)$/) : null;
    if (scenarioId !== null) {
      const current = await orgs.scenario(code, scenarioId);
      if (!current) throw new OrgError(404, "Ese escenario no existe.");
      requireCan(seat, "scenarios.edit", current.teamId);
      const change = ScenarioChangeSchema.parse(await deps.readJson(req));
      if (change.teamId !== undefined) {
        requireCan(seat, "scenarios.edit", change.teamId ?? null);
        await requireTeam(orgs, code, change.teamId);
      }
      // Approving is the administrator's; editing an approved scenario sends
      // it back to draft, so what employees practise is always what was approved.
      const edited = Object.keys(change).some((key) => key !== "status");
      if (change.status === "approved") requireCan(seat, "scenarios.approve", current.teamId);
      const status = change.status ?? (edited && current.status === "approved" && !can(seat.member, "scenarios.approve") ? "draft" : undefined);
      const scenario = await orgs.updateScenario(code, scenarioId, {
        ...change,
        ...(change.checklist ? { checklist: withIds(change.checklist) } : {}),
        ...(status ? { status } : {}),
      } as never);
      return json(res, 200, { scenario });
    }

    if (req.method === "GET" && path === "/api/org/assignments") {
      requireCan(seat, "assignments.manage");
      const assignments = (await orgs.assignments(code)).filter((row) => can(seat.member, "assignments.manage", row.teamId));
      return json(res, 200, { assignments });
    }
    if (req.method === "POST" && path === "/api/org/assignments") {
      const input = AssignmentInput.parse(await deps.readJson(req));
      requireCan(seat, "assignments.manage", input.teamId);
      await requireTeam(orgs, code, input.teamId);
      const scenario = await orgs.scenario(code, input.scenarioId);
      if (!scenario) throw new OrgError(404, "Ese escenario no existe.");
      if (scenario.status !== "approved") throw new OrgError(409, "Solo se asigna un escenario aprobado.");
      if (scenario.teamId !== null && scenario.teamId !== input.teamId) throw new OrgError(409, "Ese escenario es de otro equipo.");
      return json(res, 201, { assignment: await orgs.assign(code, owner, input) });
    }
    const unassign = req.method === "DELETE" ? idIn(path, /^\/api\/org\/assignments\/(\d+)$/) : null;
    if (unassign !== null) {
      const row = (await orgs.assignments(code)).find((entry) => entry.id === unassign);
      if (!row) throw new OrgError(404, "Esa asignación no existe.");
      requireCan(seat, "assignments.manage", row.teamId);
      await orgs.unassign(code, unassign);
      return json(res, 200, { removed: unassign });
    }

    throw new OrgError(404, "Ruta de empresa no encontrada.");
  } catch (error) {
    if (error instanceof OrgError || error instanceof TrainingError) return json(res, error.status, { error: error.message });
    if (error instanceof z.ZodError) return json(res, 400, { error: "Revisa los datos enviados." });
    throw error;
  }
}
