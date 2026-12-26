/**
 * What a company pays, and the minutes behind it.
 *
 * The price decided on 26 December 2026: S/59 a month for up to 20 active
 * employees, S/2.50 for each active employee from the 21st, 60 minutes of
 * practice per employee included, prices before IGV. An active employee is
 * one who made at least one call that month; one who did not is not charged,
 * and a month nobody practised costs nothing.
 *
 * The amount changes every month, so it is not a Mercado Pago subscription
 * (a fixed charge) but a bill per calendar month, in Lima time, closed the
 * first time anyone looks after the month ends. It is paid through a
 * Mercado Pago link, marked paid by the operator for a bank transfer, or
 * waived for a pilot. A bill still open after the 10th of the next month
 * stops new calls until it is settled.
 *
 * Minutes are wall-clock time on the call, from start to the last thing the
 * employee sent, one call capped at {@link CALL_CAP_SECONDS} so a call left
 * open does not count as an hour. Going past 60 only warns the manager: no
 * price for extra minutes has been decided, and the voice costs little.
 *
 * Amounts are integers in céntimos, never floats.
 */
import type { DbPool } from "./db/index.js";

export const PRICE = {
  baseCents: 5_900,
  includedEmployees: 20,
  extraEmployeeCents: 250,
  minutesPerEmployee: 60,
  igvRate: 0.18,
  /** Day of the next month by which a bill must be settled. */
  dueDay: 10,
} as const;

/** One call never counts for more than this. */
export const CALL_CAP_SECONDS = 20 * 60;

/** Share of the included minutes at which the manager is warned. */
export const WARN_SHARE = 0.8;

/** Lima is UTC−5 all year: no daylight saving. */
const LIMA_OFFSET_MS = -5 * 60 * 60 * 1000;

/** "2026-12", the Lima calendar month an instant falls in. */
export function monthOf(at: Date): string {
  const lima = new Date(at.getTime() + LIMA_OFFSET_MS);
  return `${lima.getUTCFullYear()}-${String(lima.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** The instant a Lima month starts, and the one the next starts. */
export function monthBounds(month: string): { from: Date; to: Date } {
  const [year, index] = month.split("-").map(Number) as [number, number];
  const from = new Date(Date.UTC(year, index - 1, 1) - LIMA_OFFSET_MS);
  const to = new Date(Date.UTC(year, index, 1) - LIMA_OFFSET_MS);
  return { from, to };
}

export function nextMonth(month: string): string {
  return monthOf(monthBounds(month).to);
}

/** The end of the due day: 23:59:59 in Lima on the 10th of the next month. */
export function dueAtFor(month: string): Date {
  const { to } = monthBounds(month);
  return new Date(to.getTime() + PRICE.dueDay * 24 * 60 * 60 * 1000 - 1000);
}

export interface Amount {
  activeEmployees: number;
  subtotalCents: number;
  igvCents: number;
  totalCents: number;
}

/** The month's charge for this many active employees. */
export function priceFor(activeEmployees: number): Amount {
  const active = Math.max(0, Math.floor(activeEmployees));
  if (active === 0) return { activeEmployees: 0, subtotalCents: 0, igvCents: 0, totalCents: 0 };
  const extra = Math.max(0, active - PRICE.includedEmployees);
  const subtotalCents = PRICE.baseCents + extra * PRICE.extraEmployeeCents;
  const igvCents = Math.round(subtotalCents * PRICE.igvRate);
  return { activeEmployees: active, subtotalCents, igvCents, totalCents: subtotalCents + igvCents };
}

export interface EmployeeMinutes {
  ownerId: string;
  calls: number;
  seconds: number;
}

/** Whole minutes, rounded up: a 10-second call is a minute used. */
export function minutesOf(seconds: number): number {
  return Math.ceil(Math.max(0, seconds) / 60);
}

export type StatementStatus = "open" | "paid" | "waived";

export interface Statement extends Amount {
  id: number;
  orgCode: string;
  month: string;
  minutes: number;
  status: StatementStatus;
  dueAt: string;
  paidAt: string | null;
  /** The Mercado Pago payment id, "transferencia", or why it was waived. */
  reference: string | null;
  createdAt: string;
}

/** Whether an unpaid bill now stops new calls. */
export function overdue(statement: Statement, now: Date): boolean {
  return statement.status === "open" && statement.totalCents > 0 && now.getTime() > Date.parse(statement.dueAt);
}

export interface OrgBillingStore {
  /** A call began. Idempotent on the practice id. */
  callStarted(input: { practiceId: string; orgCode: string; ownerId: string; at?: Date }): Promise<void>;
  /** The employee sent something on a call: its end moves here. */
  callTouched(practiceId: string, at?: Date): Promise<void>;
  /** Each employee's calls and seconds in a month. */
  usage(orgCode: string, month: string): Promise<EmployeeMinutes[]>;
  /** The practice ids of a month's calls, to read what they cost Mockio. */
  callIds(orgCode: string, month: string): Promise<string[]>;
  statements(orgCode: string): Promise<Statement[]>;
  statement(id: number): Promise<Statement | null>;
  /** Writes a closed month's bill; the existing one when it is already there. */
  close(orgCode: string, month: string, usage: EmployeeMinutes[]): Promise<Statement>;
  settle(id: number, status: Exclude<StatementStatus, "open">, reference: string, at?: Date): Promise<Statement | null>;
}

function statementFrom(orgCode: string, month: string, usage: EmployeeMinutes[]) {
  const active = usage.filter((entry) => entry.calls > 0).length;
  const amount = priceFor(active);
  return {
    ...amount,
    orgCode,
    month,
    minutes: usage.reduce((sum, entry) => sum + minutesOf(entry.seconds), 0),
    // Nobody practised: nothing to pay, and nothing to chase.
    status: (amount.totalCents === 0 ? "waived" : "open") as StatementStatus,
    reference: amount.totalCents === 0 ? "sin actividad" : null,
    dueAt: dueAtFor(month).toISOString(),
  };
}

class MemoryOrgBillingStore implements OrgBillingStore {
  private readonly calls = new Map<string, { orgCode: string; ownerId: string; startedAt: number; lastAt: number }>();
  private readonly bills: Statement[] = [];

  async callStarted({ practiceId, orgCode, ownerId, at = new Date() }: { practiceId: string; orgCode: string; ownerId: string; at?: Date }) {
    if (!this.calls.has(practiceId)) this.calls.set(practiceId, { orgCode, ownerId, startedAt: at.getTime(), lastAt: at.getTime() });
  }
  async callTouched(practiceId: string, at = new Date()) {
    const call = this.calls.get(practiceId);
    if (call && at.getTime() > call.lastAt) call.lastAt = at.getTime();
  }
  async usage(orgCode: string, month: string) {
    const { from, to } = monthBounds(month);
    const by = new Map<string, EmployeeMinutes>();
    for (const call of this.calls.values()) {
      if (call.orgCode !== orgCode || call.startedAt < from.getTime() || call.startedAt >= to.getTime()) continue;
      const entry = by.get(call.ownerId) ?? { ownerId: call.ownerId, calls: 0, seconds: 0 };
      entry.calls += 1;
      entry.seconds += Math.min(CALL_CAP_SECONDS, Math.round((call.lastAt - call.startedAt) / 1000));
      by.set(call.ownerId, entry);
    }
    return [...by.values()];
  }
  async callIds(orgCode: string, month: string) {
    const { from, to } = monthBounds(month);
    return [...this.calls.entries()]
      .filter(([, call]) => call.orgCode === orgCode && call.startedAt >= from.getTime() && call.startedAt < to.getTime())
      .map(([id]) => id);
  }
  async statements(orgCode: string) {
    return this.bills.filter((bill) => bill.orgCode === orgCode).sort((a, b) => b.month.localeCompare(a.month));
  }
  async statement(id: number) {
    return this.bills.find((bill) => bill.id === id) ?? null;
  }
  async close(orgCode: string, month: string, usage: EmployeeMinutes[]) {
    const existing = this.bills.find((bill) => bill.orgCode === orgCode && bill.month === month);
    if (existing) return existing;
    const bill: Statement = {
      ...statementFrom(orgCode, month, usage),
      id: this.bills.length + 1,
      paidAt: null,
      createdAt: new Date().toISOString(),
    };
    this.bills.push(bill);
    return bill;
  }
  async settle(id: number, status: Exclude<StatementStatus, "open">, reference: string, at = new Date()) {
    const bill = this.bills.find((entry) => entry.id === id);
    if (!bill) return null;
    if (bill.status === "open") Object.assign(bill, { status, reference, paidAt: at.toISOString() });
    return bill;
  }
}

function rowToStatement(row: Record<string, unknown>): Statement {
  return {
    id: Number(row.id),
    orgCode: String(row.org_code),
    month: String(row.month),
    activeEmployees: Number(row.active_employees),
    minutes: Number(row.minutes),
    subtotalCents: Number(row.subtotal_cents),
    igvCents: Number(row.igv_cents),
    totalCents: Number(row.total_cents),
    status: row.status as StatementStatus,
    dueAt: new Date(row.due_at as string).toISOString(),
    paidAt: row.paid_at ? new Date(row.paid_at as string).toISOString() : null,
    reference: (row.reference as string | null) ?? null,
    createdAt: new Date(row.created_at as string).toISOString(),
  };
}

class PostgresOrgBillingStore implements OrgBillingStore {
  constructor(private readonly pool: DbPool) {}

  async callStarted({ practiceId, orgCode, ownerId, at = new Date() }: { practiceId: string; orgCode: string; ownerId: string; at?: Date }) {
    await this.pool.query(
      `INSERT INTO org_calls (practice_id, org_code, owner_id, started_at, last_at) VALUES ($1, $2, $3, $4, $4)
       ON CONFLICT (practice_id) DO NOTHING`,
      [practiceId, orgCode, ownerId, at.toISOString()],
    );
  }
  async callTouched(practiceId: string, at = new Date()) {
    await this.pool.query(`UPDATE org_calls SET last_at = GREATEST(last_at, $2) WHERE practice_id = $1`, [practiceId, at.toISOString()]);
  }
  async usage(orgCode: string, month: string) {
    const { from, to } = monthBounds(month);
    const { rows } = await this.pool.query(
      `SELECT owner_id, count(*)::int AS calls,
              sum(LEAST($4::int, round(extract(epoch FROM last_at - started_at))::int))::int AS seconds
         FROM org_calls WHERE org_code = $1 AND started_at >= $2 AND started_at < $3
        GROUP BY owner_id`,
      [orgCode, from.toISOString(), to.toISOString(), CALL_CAP_SECONDS],
    );
    return rows.map((row: Record<string, unknown>) => ({ ownerId: String(row.owner_id), calls: Number(row.calls), seconds: Number(row.seconds ?? 0) }));
  }
  async callIds(orgCode: string, month: string) {
    const { from, to } = monthBounds(month);
    const { rows } = await this.pool.query(
      `SELECT practice_id FROM org_calls WHERE org_code = $1 AND started_at >= $2 AND started_at < $3`,
      [orgCode, from.toISOString(), to.toISOString()],
    );
    return rows.map((row: Record<string, unknown>) => String(row.practice_id));
  }
  async statements(orgCode: string) {
    const { rows } = await this.pool.query(`SELECT * FROM org_statements WHERE org_code = $1 ORDER BY month DESC`, [orgCode]);
    return rows.map(rowToStatement);
  }
  async statement(id: number) {
    const { rows } = await this.pool.query(`SELECT * FROM org_statements WHERE id = $1`, [id]);
    return rows[0] ? rowToStatement(rows[0]) : null;
  }
  async close(orgCode: string, month: string, usage: EmployeeMinutes[]) {
    const bill = statementFrom(orgCode, month, usage);
    await this.pool.query(
      `INSERT INTO org_statements (org_code, month, active_employees, minutes, subtotal_cents, igv_cents, total_cents, status, due_at, reference)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) ON CONFLICT (org_code, month) DO NOTHING`,
      [orgCode, month, bill.activeEmployees, bill.minutes, bill.subtotalCents, bill.igvCents, bill.totalCents, bill.status, bill.dueAt, bill.reference],
    );
    const { rows } = await this.pool.query(`SELECT * FROM org_statements WHERE org_code = $1 AND month = $2`, [orgCode, month]);
    return rowToStatement(rows[0]);
  }
  async settle(id: number, status: Exclude<StatementStatus, "open">, reference: string, at = new Date()) {
    // Only an open bill changes: a paid one is not re-waived by a late click.
    await this.pool.query(
      `UPDATE org_statements SET status = $2, reference = $3, paid_at = $4 WHERE id = $1 AND status = 'open'`,
      [id, status, reference, at.toISOString()],
    );
    return this.statement(id);
  }
}

export function createOrgBillingStore(pool: DbPool | null): OrgBillingStore {
  return pool ? new PostgresOrgBillingStore(pool) : new MemoryOrgBillingStore();
}

/**
 * Closes every finished month since the company began that has no bill yet,
 * and returns all its bills, newest first. Months close lazily, the first
 * time anyone looks, so there is no scheduled job to forget.
 */
export async function closeFinishedMonths(store: OrgBillingStore, orgCode: string, since: Date, now = new Date()): Promise<Statement[]> {
  const current = monthOf(now);
  const have = new Set((await store.statements(orgCode)).map((bill) => bill.month));
  for (let month = monthOf(since); month < current; month = nextMonth(month)) {
    if (!have.has(month)) await store.close(orgCode, month, await store.usage(orgCode, month));
  }
  return store.statements(orgCode);
}

/** The month so far: who is active, their minutes, and what it would cost if it closed now. */
export async function monthSoFar(store: OrgBillingStore, orgCode: string, now = new Date()) {
  const month = monthOf(now);
  const usage = await store.usage(orgCode, month);
  const people = usage
    .filter((entry) => entry.calls > 0)
    .map((entry) => {
      const minutes = minutesOf(entry.seconds);
      return {
        ownerId: entry.ownerId,
        calls: entry.calls,
        minutes,
        near: minutes >= PRICE.minutesPerEmployee * WARN_SHARE && minutes < PRICE.minutesPerEmployee,
        over: minutes >= PRICE.minutesPerEmployee,
      };
    })
    .sort((a, b) => b.minutes - a.minutes);
  return { month, people, estimate: priceFor(people.length) };
}
