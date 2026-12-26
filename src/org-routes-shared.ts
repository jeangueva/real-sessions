import type { InstitutionStore } from "./institutions.js";
import { can, type OrgAction, type OrgSeat } from "./org-access.js";

export class OrgError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

/** The caller's seat in a company, or null. */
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
