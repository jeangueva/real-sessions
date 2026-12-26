/**
 * Finished company practices: what the employee's own result screen and the
 * manager's panel read. Every query is scoped by the company's code.
 */
import type { DbPool } from "./db/index.js";
import type { CallEvaluation } from "./training/org-evaluation.js";

export interface PracticeInput {
  orgCode: string;
  teamId: number | null;
  ownerId: string;
  scenarioId: number;
  assignmentId: number | null;
  practiceId: string;
  evaluation: CallEvaluation;
  transcript: { role: "user" | "assistant"; text: string }[];
}

export interface Practice extends PracticeInput {
  id: number;
  score: number;
  ready: boolean;
  wordsPerMinute: number | null;
  createdAt: string;
}

export interface PracticeFilter {
  teamIds?: number[];
  ownerId?: string;
  scenarioId?: number;
  since?: string;
  limit?: number;
}

export interface OrgPracticeStore {
  record(input: PracticeInput): Promise<Practice>;
  list(orgCode: string, filter?: PracticeFilter): Promise<Practice[]>;
  get(orgCode: string, id: number): Promise<Practice | null>;
  /** How many times someone has done a scenario, for an assignment's limit. */
  attempts(orgCode: string, ownerId: string, scenarioId: number): Promise<number>;
}

function toPractice(row: Record<string, unknown>): Practice {
  return {
    id: Number(row.id),
    orgCode: String(row.org_code),
    teamId: row.team_id === null ? null : Number(row.team_id),
    ownerId: String(row.owner_id),
    scenarioId: Number(row.scenario_id),
    assignmentId: row.assignment_id === null ? null : Number(row.assignment_id),
    practiceId: String(row.practice_id),
    score: Number(row.score),
    ready: Boolean(row.ready),
    wordsPerMinute: row.words_per_minute === null ? null : Number(row.words_per_minute),
    evaluation: row.evaluation as CallEvaluation,
    transcript: row.transcript as Practice["transcript"],
    createdAt: new Date(row.created_at as string).toISOString(),
  };
}

class PostgresOrgPracticeStore implements OrgPracticeStore {
  constructor(private readonly pool: DbPool) {}
  async record(input: PracticeInput) {
    const { rows } = await this.pool.query(
      `INSERT INTO org_practices (org_code, team_id, owner_id, scenario_id, assignment_id, practice_id, score, ready, words_per_minute, evaluation, transcript)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING *`,
      [
        input.orgCode, input.teamId, input.ownerId, input.scenarioId, input.assignmentId, input.practiceId,
        input.evaluation.score, input.evaluation.ready, input.evaluation.wordsPerMinute,
        JSON.stringify(input.evaluation), JSON.stringify(input.transcript),
      ],
    );
    return toPractice(rows[0]);
  }
  async list(orgCode: string, filter: PracticeFilter = {}) {
    const { rows } = await this.pool.query(
      `SELECT * FROM org_practices
        WHERE org_code = $1
          AND ($2::bigint[] IS NULL OR team_id = ANY($2))
          AND ($3::text IS NULL OR owner_id = $3)
          AND ($4::bigint IS NULL OR scenario_id = $4)
          AND ($5::timestamptz IS NULL OR created_at >= $5)
        ORDER BY created_at DESC LIMIT $6`,
      [orgCode, filter.teamIds ?? null, filter.ownerId ?? null, filter.scenarioId ?? null, filter.since ?? null, Math.min(filter.limit ?? 500, 2000)],
    );
    return rows.map(toPractice);
  }
  async get(orgCode: string, id: number) {
    const { rows } = await this.pool.query(`SELECT * FROM org_practices WHERE org_code = $1 AND id = $2`, [orgCode, id]);
    return rows[0] ? toPractice(rows[0]) : null;
  }
  async attempts(orgCode: string, ownerId: string, scenarioId: number) {
    const { rows } = await this.pool.query(
      `SELECT count(*)::int AS n FROM org_practices WHERE org_code = $1 AND owner_id = $2 AND scenario_id = $3`,
      [orgCode, ownerId, scenarioId],
    );
    return Number(rows[0]?.n ?? 0);
  }
}

export class MemoryOrgPracticeStore implements OrgPracticeStore {
  private readonly rows: Practice[] = [];
  private next = 1;
  async record(input: PracticeInput) {
    const practice: Practice = {
      ...input,
      id: this.next++,
      score: input.evaluation.score,
      ready: input.evaluation.ready,
      wordsPerMinute: input.evaluation.wordsPerMinute,
      createdAt: new Date().toISOString(),
    };
    this.rows.push(practice);
    return { ...practice };
  }
  async list(orgCode: string, filter: PracticeFilter = {}) {
    return this.rows
      .filter(
        (row) =>
          row.orgCode === orgCode &&
          (!filter.teamIds || (row.teamId !== null && filter.teamIds.includes(row.teamId))) &&
          (!filter.ownerId || row.ownerId === filter.ownerId) &&
          (!filter.scenarioId || row.scenarioId === filter.scenarioId) &&
          (!filter.since || row.createdAt >= filter.since),
      )
      .reverse()
      .slice(0, filter.limit ?? 500)
      .map((row) => ({ ...row }));
  }
  async get(orgCode: string, id: number) {
    const row = this.rows.find((entry) => entry.orgCode === orgCode && entry.id === id);
    return row ? { ...row } : null;
  }
  async attempts(orgCode: string, ownerId: string, scenarioId: number) {
    return this.rows.filter((row) => row.orgCode === orgCode && row.ownerId === ownerId && row.scenarioId === scenarioId).length;
  }
}

export function createOrgPracticeStore(pool: DbPool | null): OrgPracticeStore {
  return pool ? new PostgresOrgPracticeStore(pool) : new MemoryOrgPracticeStore();
}
