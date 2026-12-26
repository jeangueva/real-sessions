/**
 * Schools and faculties that buy rehearsals for a cohort.
 *
 * Sold by quote, set up by hand in the admin: a code, how many students, how
 * many full defences each, until when, and the school's own rubric. A student
 * joins with the code — which shares their progress with the school, said
 * plainly before they join — and rehearses on the school's account.
 */
import type { DbPool } from "./db/index.js";
import { newAdvisorCode } from "./advisors.js";

/** A school buys rehearsals for a cohort; a company trains its staff. */
export type InstitutionKind = "school" | "company";

/** 'student' in a school; the three company roles otherwise. */
export type MemberRole = "student" | "admin" | "manager" | "employee";

export const MEMBER_ROLES: readonly MemberRole[] = ["student", "admin", "manager", "employee"];

export interface Institution {
  code: string;
  name: string;
  kind: InstitutionKind;
  /** A company's email domain, e.g. "cobranzasperu.com". */
  domain: string | null;
  ownerId: string | null;
  seats: number;
  creditsPerStudent: number;
  rubric: string | null;
  expiresAt: string;
  createdAt: string;
}

export interface InstitutionMember {
  studentId: string;
  code: string;
  joinedAt: string;
  role: MemberRole;
  teamId: number | null;
  displayName: string | null;
  email: string | null;
}

export interface JoinOptions {
  role?: MemberRole;
  teamId?: number | null;
  displayName?: string | null;
  email?: string | null;
}

type CreateInput = Omit<Institution, "code" | "createdAt" | "kind" | "domain"> & Partial<Pick<Institution, "kind" | "domain">>;

export interface InstitutionStore {
  byCode(code: string): Promise<Institution | null>;
  ownedBy(ownerId: string): Promise<Institution | null>;
  create(input: CreateInput): Promise<Institution>;
  /** Every company, newest first: the operator's list. */
  companies(): Promise<Institution[]>;
  join(studentId: string, code: string, options?: JoinOptions): Promise<InstitutionMember>;
  /** Changes a member's role or team in place; null when they are not a member. */
  updateMember(studentId: string, changes: Pick<JoinOptions, "role" | "teamId">): Promise<InstitutionMember | null>;
  leave(studentId: string): Promise<void>;
  membership(studentId: string): Promise<InstitutionMember | null>;
  members(code: string): Promise<InstitutionMember[]>;
  eraseOwner(ownerId: string): Promise<void>;
}

function toInstitution(row: Record<string, unknown>): Institution {
  return {
    code: row.code as string,
    name: row.name as string,
    kind: row.kind === "company" ? "company" : "school",
    domain: (row.domain as string | null) ?? null,
    ownerId: (row.owner_id as string | null) ?? null,
    seats: Number(row.seats),
    creditsPerStudent: Number(row.credits_per_student),
    rubric: (row.rubric as string | null) ?? null,
    expiresAt: new Date(row.expires_at as string).toISOString(),
    createdAt: new Date(row.created_at as string).toISOString(),
  };
}

function readRole(value: unknown): MemberRole {
  return MEMBER_ROLES.includes(value as MemberRole) ? (value as MemberRole) : "student";
}

function toMember(row: Record<string, unknown>): InstitutionMember {
  return {
    studentId: row.student_id as string,
    code: row.code as string,
    joinedAt: new Date(row.joined_at as string).toISOString(),
    role: readRole(row.role),
    teamId: row.team_id === null || row.team_id === undefined ? null : Number(row.team_id),
    displayName: (row.display_name as string | null) ?? null,
    email: (row.email as string | null) ?? null,
  };
}

class PostgresInstitutionStore implements InstitutionStore {
  constructor(private readonly pool: DbPool) {}
  async byCode(code: string) {
    const { rows } = await this.pool.query(`SELECT * FROM institutions WHERE code = $1`, [code]);
    return rows[0] ? toInstitution(rows[0]) : null;
  }
  async ownedBy(ownerId: string) {
    const { rows } = await this.pool.query(
      `SELECT * FROM institutions WHERE owner_id = $1 ORDER BY expires_at DESC LIMIT 1`,
      [ownerId],
    );
    return rows[0] ? toInstitution(rows[0]) : null;
  }
  async create(input: CreateInput) {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const { rows } = await this.pool.query(
        `INSERT INTO institutions (code, name, owner_id, seats, credits_per_student, rubric, expires_at, kind, domain)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT DO NOTHING RETURNING *`,
        [newAdvisorCode(), input.name, input.ownerId, input.seats, input.creditsPerStudent, input.rubric, input.expiresAt, input.kind ?? "school", input.domain ?? null],
      );
      if (rows[0]) return toInstitution(rows[0]);
    }
    throw new Error("Could not create an institution code.");
  }
  async companies() {
    const { rows } = await this.pool.query(`SELECT * FROM institutions WHERE kind = 'company' ORDER BY created_at DESC`);
    return rows.map(toInstitution);
  }
  async join(studentId: string, code: string, options: JoinOptions = {}) {
    const { rows } = await this.pool.query(
      `INSERT INTO institution_members (student_id, code, role, team_id, display_name, email) VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (student_id) DO UPDATE SET code = EXCLUDED.code, joined_at = now(), role = EXCLUDED.role,
         team_id = EXCLUDED.team_id, display_name = EXCLUDED.display_name, email = EXCLUDED.email RETURNING *`,
      [studentId, code, options.role ?? "student", options.teamId ?? null, options.displayName ?? null, options.email ?? null],
    );
    return toMember(rows[0]);
  }
  async updateMember(studentId: string, changes: Pick<JoinOptions, "role" | "teamId">) {
    const { rows } = await this.pool.query(
      `UPDATE institution_members SET role = COALESCE($2, role),
         team_id = CASE WHEN $3::boolean THEN $4::bigint ELSE team_id END
       WHERE student_id = $1 RETURNING *`,
      [studentId, changes.role ?? null, changes.teamId !== undefined, changes.teamId ?? null],
    );
    return rows[0] ? toMember(rows[0]) : null;
  }
  async leave(studentId: string) {
    await this.pool.query(`DELETE FROM institution_members WHERE student_id = $1`, [studentId]);
  }
  async membership(studentId: string) {
    const { rows } = await this.pool.query(`SELECT * FROM institution_members WHERE student_id = $1`, [studentId]);
    return rows[0] ? toMember(rows[0]) : null;
  }
  async members(code: string) {
    const { rows } = await this.pool.query(
      `SELECT * FROM institution_members WHERE code = $1 ORDER BY joined_at LIMIT 2000`,
      [code],
    );
    return rows.map(toMember);
  }
  async eraseOwner(ownerId: string) {
    await this.pool.query(`DELETE FROM institution_members WHERE student_id = $1`, [ownerId]);
  }
}

class MemoryInstitutionStore implements InstitutionStore {
  private readonly rows = new Map<string, Institution>();
  private readonly joined = new Map<string, InstitutionMember>();
  async byCode(code: string) {
    return this.rows.get(code) ?? null;
  }
  async ownedBy(ownerId: string) {
    return [...this.rows.values()].find((row) => row.ownerId === ownerId) ?? null;
  }
  async create(input: CreateInput) {
    const row: Institution = { ...input, kind: input.kind ?? "school", domain: input.domain ?? null, code: newAdvisorCode(), createdAt: new Date().toISOString() };
    this.rows.set(row.code, row);
    return row;
  }
  async companies() {
    return [...this.rows.values()].filter((row) => row.kind === "company").reverse();
  }
  async join(studentId: string, code: string, options: JoinOptions = {}) {
    const member: InstitutionMember = {
      studentId,
      code,
      joinedAt: new Date().toISOString(),
      role: options.role ?? "student",
      teamId: options.teamId ?? null,
      displayName: options.displayName ?? null,
      email: options.email ?? null,
    };
    this.joined.set(studentId, member);
    return member;
  }
  async updateMember(studentId: string, changes: Pick<JoinOptions, "role" | "teamId">) {
    const current = this.joined.get(studentId);
    if (!current) return null;
    const next = { ...current, role: changes.role ?? current.role, teamId: changes.teamId !== undefined ? changes.teamId : current.teamId };
    this.joined.set(studentId, next);
    return next;
  }
  async leave(studentId: string) {
    this.joined.delete(studentId);
  }
  async membership(studentId: string) {
    return this.joined.get(studentId) ?? null;
  }
  async members(code: string) {
    return [...this.joined.values()].filter((member) => member.code === code);
  }
  async eraseOwner(ownerId: string) {
    this.joined.delete(ownerId);
  }
}

export function createInstitutionStore(pool: DbPool | null): InstitutionStore {
  return pool ? new PostgresInstitutionStore(pool) : new MemoryInstitutionStore();
}

/** Whether a student's place in a cohort is live: in date and within the seats. */
export function seatHeld(institution: Institution, members: readonly InstitutionMember[], studentId: string, now = new Date()): boolean {
  if (Date.parse(institution.expiresAt) <= now.getTime()) return false;
  const index = members.findIndex((member) => member.studentId === studentId);
  return index >= 0 && index < institution.seats;
}
