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
import { can, type OrgAction, type OrgSeat } from "./org-access.js";
import { RULES } from "./rate-limit.js";

export interface OrgRouteDeps {
  owner: string;
  institutions: InstitutionStore;
  orgs: OrgStore;
  json: (res: ServerResponse, status: number, data: unknown) => void;
  readJson: (req: IncomingMessage) => Promise<Record<string, unknown>>;
  limited: (res: ServerResponse, key: string, rule: (typeof RULES)[keyof typeof RULES]) => Promise<boolean>;
}

export class OrgError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

/** The caller's seat in a company that is still in date, or null. */
export async function seatOf(owner: string, institutions: InstitutionStore): Promise<OrgSeat | null> {
  const member = await institutions.membership(owner);
  if (!member || member.role === "student") return null;
  const org = await institutions.byCode(member.code);
  if (!org || org.kind !== "company") return null;
  return { org, member };
}

export function requireCan(seat: OrgSeat, action: OrgAction, teamId?: number | null): void {
  if (!can(seat.member, action, teamId)) throw new OrgError(403, "Tu rol no permite hacer esto.");
}

const TeamName = z.object({ name: z.string().trim().min(2).max(80) });
const MemberChange = z.object({
  studentId: z.string().min(1).max(200),
  role: z.enum(["admin", "manager", "employee"]).optional(),
  teamId: z.number().int().positive().nullable().optional(),
});
const MemberRemoval = z.object({ studentId: z.string().min(1).max(200) });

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

    throw new OrgError(404, "Ruta de empresa no encontrada.");
  } catch (error) {
    if (error instanceof OrgError) return json(res, error.status, { error: error.message });
    if (error instanceof z.ZodError) return json(res, 400, { error: "Revisa los datos enviados." });
    throw error;
  }
}
