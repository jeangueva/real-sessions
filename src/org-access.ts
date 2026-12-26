/**
 * Who may do what in a company's workspace.
 *
 *   Administrator: plan and payment, people, teams, approving scenarios, the
 *                  whole panel. Nothing is hidden from them.
 *   Manager:       their own team's scenarios, assignments and panel.
 *   Employee:      their own practices, score and history; nobody else's.
 *
 * Every company route asks `can` before it reads or writes, with the team the
 * row belongs to, so a manager never reaches another team by changing an id.
 */
import type { Institution, InstitutionMember } from "./institutions.js";

export type OrgAction =
  | "billing"
  | "members.manage"
  | "teams.manage"
  | "teams.view"
  | "scenarios.edit"
  | "scenarios.approve"
  | "assignments.manage"
  | "panel.view"
  | "practice";

export interface OrgSeat {
  org: Institution;
  member: InstitutionMember;
}

const MANAGER: ReadonlySet<OrgAction> = new Set(["teams.view", "scenarios.edit", "assignments.manage", "panel.view", "practice"]);

/**
 * Whether a member may act. `teamId` is the team the target belongs to:
 * undefined when the action is not about one team, null for a row that is
 * company-wide (only an administrator touches those).
 */
export function can(member: Pick<InstitutionMember, "role" | "teamId">, action: OrgAction, teamId?: number | null): boolean {
  if (member.role === "admin") return true;
  if (member.role === "manager") {
    if (!MANAGER.has(action)) return false;
    if (teamId === undefined) return true;
    return teamId !== null && member.teamId !== null && teamId === member.teamId;
  }
  if (member.role === "employee") return action === "practice";
  return false;
}

/** The teams a member's panel and lists cover: every team for an admin, else their own. */
export function visibleTeams(member: Pick<InstitutionMember, "role" | "teamId">, all: number[]): number[] {
  if (member.role === "admin") return all;
  if (member.role === "manager" && member.teamId !== null) return all.filter((id) => id === member.teamId);
  return [];
}
