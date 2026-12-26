/**
 * A company's workspace in Mockio for companies: its teams, the scenarios its
 * managers approve, and the practices assigned from them.
 *
 * The company itself is an institution of kind "company" (src/institutions.ts),
 * whose members carry a role and a team. Everything here is keyed by that
 * institution's code, so a company never reads another's rows.
 */
import { randomBytes } from "node:crypto";
import type { DbPool } from "./db/index.js";

export interface Team {
  id: number;
  orgCode: string;
  name: string;
  /** The secret in the team's invitation link. */
  inviteToken: string;
  createdAt: string;
}

export type ScenarioStatus = "draft" | "approved" | "archived";
export type ScenarioDifficulty = "easy" | "normal" | "hard";

/** Who the employee talks to, and what the call is for. */
export interface ScenarioBody {
  /** The simulated customer: name, character, main objection. */
  role: string;
  /** The situation the employee walks into. */
  brief: string;
  /** What the employee must achieve. */
  goal: string;
  /** The customer's voice: "customer-f" or "customer-m". */
  persona?: "customer-f" | "customer-m";
}

/** What the employee is scored against. */
export interface Checklist {
  /** Steps of the script that must be said, in order where order matters. */
  mustSay: ChecklistItem[];
  /** What must never be said: false promises, threats. */
  mustNotSay: ChecklistItem[];
  /** How it should sound. */
  tone: string[];
}

export interface ChecklistItem {
  id: string;
  text: string;
  /** Where in the manual it came from, e.g. "p. 12". */
  source?: string;
}

export interface OrgScenario {
  id: number;
  orgCode: string;
  teamId: number | null;
  title: string;
  language: string;
  difficulty: ScenarioDifficulty;
  status: ScenarioStatus;
  templateId: string | null;
  scenario: ScenarioBody;
  checklist: Checklist;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type ScenarioInput = Pick<OrgScenario, "title" | "language" | "difficulty" | "scenario" | "checklist"> &
  Partial<Pick<OrgScenario, "teamId" | "templateId" | "status">>;

export interface Assignment {
  id: number;
  orgCode: string;
  scenarioId: number;
  teamId: number;
  dueAt: string | null;
  /** How many tries are allowed; null for no limit. */
  attempts: number | null;
  createdBy: string;
  createdAt: string;
}

export const EMPTY_CHECKLIST: Checklist = { mustSay: [], mustNotSay: [], tone: [] };

export interface OrgStore {
  createTeam(orgCode: string, name: string): Promise<Team>;
  teams(orgCode: string): Promise<Team[]>;
  team(orgCode: string, id: number): Promise<Team | null>;
  teamByInvite(token: string): Promise<Team | null>;
  /** A new invitation secret for a team, when the old one leaked. */
  rotateInvite(orgCode: string, id: number): Promise<Team | null>;

  createScenario(orgCode: string, createdBy: string, input: ScenarioInput): Promise<OrgScenario>;
  updateScenario(orgCode: string, id: number, changes: Partial<ScenarioInput>): Promise<OrgScenario | null>;
  scenario(orgCode: string, id: number): Promise<OrgScenario | null>;
  scenarios(orgCode: string): Promise<OrgScenario[]>;

  assign(orgCode: string, createdBy: string, input: Pick<Assignment, "scenarioId" | "teamId" | "dueAt" | "attempts">): Promise<Assignment>;
  assignments(orgCode: string, teamId?: number): Promise<Assignment[]>;
  unassign(orgCode: string, id: number): Promise<void>;
}

export function newInviteToken(): string {
  return randomBytes(12).toString("base64url");
}

function iso(value: unknown): string {
  return new Date(value as string).toISOString();
}

function toTeam(row: Record<string, unknown>): Team {
  return { id: Number(row.id), orgCode: String(row.org_code), name: String(row.name), inviteToken: String(row.invite_token), createdAt: iso(row.created_at) };
}

function toScenario(row: Record<string, unknown>): OrgScenario {
  return {
    id: Number(row.id),
    orgCode: String(row.org_code),
    teamId: row.team_id === null || row.team_id === undefined ? null : Number(row.team_id),
    title: String(row.title),
    language: String(row.language),
    difficulty: (["easy", "normal", "hard"].includes(row.difficulty as string) ? row.difficulty : "normal") as ScenarioDifficulty,
    status: (["draft", "approved", "archived"].includes(row.status as string) ? row.status : "draft") as ScenarioStatus,
    templateId: (row.template_id as string | null) ?? null,
    scenario: row.scenario as ScenarioBody,
    checklist: { ...EMPTY_CHECKLIST, ...(row.checklist as Partial<Checklist> | null) },
    createdBy: String(row.created_by),
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
  };
}

function toAssignment(row: Record<string, unknown>): Assignment {
  return {
    id: Number(row.id),
    orgCode: String(row.org_code),
    scenarioId: Number(row.scenario_id),
    teamId: Number(row.team_id),
    dueAt: row.due_at ? iso(row.due_at) : null,
    attempts: row.attempts === null || row.attempts === undefined ? null : Number(row.attempts),
    createdBy: String(row.created_by),
    createdAt: iso(row.created_at),
  };
}

class PostgresOrgStore implements OrgStore {
  constructor(private readonly pool: DbPool) {}

  async createTeam(orgCode: string, name: string) {
    const { rows } = await this.pool.query(
      `INSERT INTO org_teams (org_code, name, invite_token) VALUES ($1, $2, $3) RETURNING *`,
      [orgCode, name, newInviteToken()],
    );
    return toTeam(rows[0]);
  }
  async teams(orgCode: string) {
    const { rows } = await this.pool.query(`SELECT * FROM org_teams WHERE org_code = $1 ORDER BY created_at LIMIT 200`, [orgCode]);
    return rows.map(toTeam);
  }
  async team(orgCode: string, id: number) {
    const { rows } = await this.pool.query(`SELECT * FROM org_teams WHERE org_code = $1 AND id = $2`, [orgCode, id]);
    return rows[0] ? toTeam(rows[0]) : null;
  }
  async teamByInvite(token: string) {
    const { rows } = await this.pool.query(`SELECT * FROM org_teams WHERE invite_token = $1`, [token]);
    return rows[0] ? toTeam(rows[0]) : null;
  }
  async rotateInvite(orgCode: string, id: number) {
    const { rows } = await this.pool.query(
      `UPDATE org_teams SET invite_token = $3 WHERE org_code = $1 AND id = $2 RETURNING *`,
      [orgCode, id, newInviteToken()],
    );
    return rows[0] ? toTeam(rows[0]) : null;
  }

  async createScenario(orgCode: string, createdBy: string, input: ScenarioInput) {
    const { rows } = await this.pool.query(
      `INSERT INTO org_scenarios (org_code, team_id, title, language, difficulty, status, template_id, scenario, checklist, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *`,
      [orgCode, input.teamId ?? null, input.title, input.language, input.difficulty, input.status ?? "draft", input.templateId ?? null,
        JSON.stringify(input.scenario), JSON.stringify(input.checklist), createdBy],
    );
    return toScenario(rows[0]);
  }
  async updateScenario(orgCode: string, id: number, changes: Partial<ScenarioInput>) {
    const current = await this.scenario(orgCode, id);
    if (!current) return null;
    const next = { ...current, ...changes };
    const { rows } = await this.pool.query(
      `UPDATE org_scenarios SET team_id = $3, title = $4, language = $5, difficulty = $6, status = $7, template_id = $8,
         scenario = $9, checklist = $10, updated_at = now() WHERE org_code = $1 AND id = $2 RETURNING *`,
      [orgCode, id, next.teamId, next.title, next.language, next.difficulty, next.status, next.templateId,
        JSON.stringify(next.scenario), JSON.stringify(next.checklist)],
    );
    return rows[0] ? toScenario(rows[0]) : null;
  }
  async scenario(orgCode: string, id: number) {
    const { rows } = await this.pool.query(`SELECT * FROM org_scenarios WHERE org_code = $1 AND id = $2`, [orgCode, id]);
    return rows[0] ? toScenario(rows[0]) : null;
  }
  async scenarios(orgCode: string) {
    const { rows } = await this.pool.query(
      `SELECT * FROM org_scenarios WHERE org_code = $1 AND status <> 'archived' ORDER BY updated_at DESC LIMIT 500`,
      [orgCode],
    );
    return rows.map(toScenario);
  }

  async assign(orgCode: string, createdBy: string, input: Pick<Assignment, "scenarioId" | "teamId" | "dueAt" | "attempts">) {
    const { rows } = await this.pool.query(
      `INSERT INTO org_assignments (org_code, scenario_id, team_id, due_at, attempts, created_by)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [orgCode, input.scenarioId, input.teamId, input.dueAt, input.attempts, createdBy],
    );
    return toAssignment(rows[0]);
  }
  async assignments(orgCode: string, teamId?: number) {
    const { rows } = await this.pool.query(
      `SELECT * FROM org_assignments WHERE org_code = $1 AND ($2::bigint IS NULL OR team_id = $2) ORDER BY created_at DESC LIMIT 500`,
      [orgCode, teamId ?? null],
    );
    return rows.map(toAssignment);
  }
  async unassign(orgCode: string, id: number) {
    await this.pool.query(`DELETE FROM org_assignments WHERE org_code = $1 AND id = $2`, [orgCode, id]);
  }
}

export class MemoryOrgStore implements OrgStore {
  private next = 1;
  readonly teamRows: Team[] = [];
  readonly scenarioRows: OrgScenario[] = [];
  readonly assignmentRows: Assignment[] = [];

  async createTeam(orgCode: string, name: string) {
    const team = { id: this.next++, orgCode, name, inviteToken: newInviteToken(), createdAt: new Date().toISOString() };
    this.teamRows.push(team);
    return team;
  }
  async teams(orgCode: string) {
    return this.teamRows.filter((team) => team.orgCode === orgCode);
  }
  async team(orgCode: string, id: number) {
    return this.teamRows.find((team) => team.orgCode === orgCode && team.id === id) ?? null;
  }
  async teamByInvite(token: string) {
    return this.teamRows.find((team) => team.inviteToken === token) ?? null;
  }
  async rotateInvite(orgCode: string, id: number) {
    const team = await this.team(orgCode, id);
    if (!team) return null;
    team.inviteToken = newInviteToken();
    return team;
  }

  async createScenario(orgCode: string, createdBy: string, input: ScenarioInput) {
    const now = new Date().toISOString();
    const row: OrgScenario = {
      id: this.next++,
      orgCode,
      teamId: input.teamId ?? null,
      title: input.title,
      language: input.language,
      difficulty: input.difficulty,
      status: input.status ?? "draft",
      templateId: input.templateId ?? null,
      scenario: input.scenario,
      checklist: input.checklist,
      createdBy,
      createdAt: now,
      updatedAt: now,
    };
    this.scenarioRows.push(row);
    return row;
  }
  async updateScenario(orgCode: string, id: number, changes: Partial<ScenarioInput>) {
    const index = this.scenarioRows.findIndex((row) => row.orgCode === orgCode && row.id === id);
    if (index < 0) return null;
    const next = { ...this.scenarioRows[index]!, ...changes, updatedAt: new Date().toISOString() };
    this.scenarioRows[index] = next;
    return next;
  }
  async scenario(orgCode: string, id: number) {
    return this.scenarioRows.find((row) => row.orgCode === orgCode && row.id === id) ?? null;
  }
  async scenarios(orgCode: string) {
    return this.scenarioRows.filter((row) => row.orgCode === orgCode && row.status !== "archived").reverse();
  }

  async assign(orgCode: string, createdBy: string, input: Pick<Assignment, "scenarioId" | "teamId" | "dueAt" | "attempts">) {
    const row = { id: this.next++, orgCode, createdBy, createdAt: new Date().toISOString(), ...input };
    this.assignmentRows.push(row);
    return row;
  }
  async assignments(orgCode: string, teamId?: number) {
    return this.assignmentRows.filter((row) => row.orgCode === orgCode && (teamId === undefined || row.teamId === teamId)).reverse();
  }
  async unassign(orgCode: string, id: number) {
    const index = this.assignmentRows.findIndex((row) => row.orgCode === orgCode && row.id === id);
    if (index >= 0) this.assignmentRows.splice(index, 1);
  }
}

export function createOrgStore(pool: DbPool | null): OrgStore {
  return pool ? new PostgresOrgStore(pool) : new MemoryOrgStore();
}
