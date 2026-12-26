import type { DbPool } from '../db/index.js';

/**
 * Each finished conversation's result, so a learner can see whether they are
 * getting better at one scenario over time.
 *
 * One row per feedback: the scenario (a catalogue id, or `custom:` and the
 * title of one the learner described), its score and the feedback itself.
 * Nothing of the conversation's transcript is kept — only what the coach said
 * about it, which is what the learner reads back.
 */

export interface ConversationResult {
  scenarioKey: string;
  title: string;
  domain: 'education' | 'professional';
  /** 0–100, or null when the coach gave none. */
  score: number | null;
  feedback: unknown;
  /** Set when the practice was done for a company: it stays in that space. */
  orgCode?: string | null;
  orgScenarioId?: number | null;
}

export interface ResultPoint {
  score: number | null;
  at: string;
}

export interface ScenarioProgress {
  scenarioKey: string;
  title: string;
  domain: 'education' | 'professional';
  attempts: number;
  last: number | null;
  best: number | null;
  lastAt: string;
}

export interface ConversationResultStore {
  record(owner: string, result: ConversationResult): Promise<void>;
  /** One scenario's attempts, oldest first, at most the last 20. */
  history(owner: string, scenarioKey: string): Promise<ResultPoint[]>;
  /** Every scenario practised, most recent first. */
  progress(owner: string): Promise<ScenarioProgress[]>;
}

/** The key a scenario is tracked under: its id, or a described one's title. */
export function scenarioKeyFor(input: { scenarioId?: string; custom?: { title: string } }): string {
  if (input.scenarioId) return input.scenarioId;
  const title = (input.custom?.title ?? '').toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 90);
  return `custom:${title}`;
}

class PostgresResultStore implements ConversationResultStore {
  constructor(private readonly pool: DbPool) {}
  async record(owner: string, result: ConversationResult) {
    await this.pool.query(
      `INSERT INTO conversation_results (owner_id, scenario_key, title, domain, score, feedback, org_code, org_scenario_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [owner, result.scenarioKey, result.title, result.domain, result.score, JSON.stringify(result.feedback), result.orgCode ?? null, result.orgScenarioId ?? null],
    );
  }
  async history(owner: string, scenarioKey: string) {
    const { rows } = await this.pool.query(
      `SELECT score, created_at FROM (
         SELECT score, created_at FROM conversation_results
          WHERE owner_id = $1 AND scenario_key = $2 AND org_code IS NULL ORDER BY created_at DESC LIMIT 20
       ) recent ORDER BY created_at ASC`,
      [owner, scenarioKey],
    );
    return rows.map((row) => ({ score: row.score === null ? null : Number(row.score), at: new Date(row.created_at as string).toISOString() }));
  }
  async progress(owner: string) {
    const { rows } = await this.pool.query(
      `SELECT scenario_key, max(title) AS title, max(domain) AS domain, count(*)::int AS attempts,
              max(score) AS best, max(created_at) AS last_at,
              (array_agg(score ORDER BY created_at DESC))[1] AS last
         FROM conversation_results WHERE owner_id = $1 AND org_code IS NULL
        GROUP BY scenario_key ORDER BY last_at DESC LIMIT 50`,
      [owner],
    );
    return rows.map((row) => ({
      scenarioKey: String(row.scenario_key),
      title: String(row.title),
      domain: row.domain === 'education' ? ('education' as const) : ('professional' as const),
      attempts: Number(row.attempts),
      last: row.last === null ? null : Number(row.last),
      best: row.best === null ? null : Number(row.best),
      lastAt: new Date(row.last_at as string).toISOString(),
    }));
  }
}

export class MemoryResultStore implements ConversationResultStore {
  readonly rows: (ConversationResult & { owner: string; at: string })[] = [];
  async record(owner: string, result: ConversationResult) {
    this.rows.push({ ...result, owner, at: new Date().toISOString() });
  }
  async history(owner: string, scenarioKey: string) {
    return this.rows
      .filter((row) => row.owner === owner && row.scenarioKey === scenarioKey && !row.orgCode)
      .slice(-20)
      .map((row) => ({ score: row.score, at: row.at }));
  }
  async progress(owner: string) {
    const byKey = new Map<string, ScenarioProgress>();
    for (const row of this.rows.filter((entry) => entry.owner === owner && !entry.orgCode)) {
      const prev = byKey.get(row.scenarioKey);
      const scores = [prev?.best ?? null, row.score].filter((value): value is number => value !== null);
      byKey.set(row.scenarioKey, {
        scenarioKey: row.scenarioKey,
        title: row.title,
        domain: row.domain,
        attempts: (prev?.attempts ?? 0) + 1,
        last: row.score,
        best: scores.length ? Math.max(...scores) : null,
        lastAt: row.at,
      });
    }
    return [...byKey.values()].reverse();
  }
}

export function createConversationResultStore(pool: DbPool | null): ConversationResultStore {
  return pool ? new PostgresResultStore(pool) : new MemoryResultStore();
}
