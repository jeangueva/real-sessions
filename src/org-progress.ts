/**
 * What a company learns from repeated practice: how much people improved,
 * what to work on this week, and what each employee should practise next.
 *
 * Attempts are only compared within one scenario and one checklist. A first
 * try at a hard call against a last try at an easy one, or against a script
 * that changed in between, would say something nobody can defend.
 */
import type { OrgScenario, Assignment } from "./org.js";
import type { Practice } from "./org-practice.js";
import type { ItemResult } from "./training/org-evaluation.js";

export interface Progress {
  /** Average score of the first attempts. */
  first: number;
  /** Average score of the latest attempts at the same calls. */
  last: number;
  /** How many person-and-scenario pairs were practised more than once. */
  repeated: number;
}

export interface Focus {
  scenarioId: number;
  scenario: string;
  item: string;
  kind: "missed" | "said";
  /** Who still gets it wrong in their latest attempt. */
  people: string[];
  /** How many people practised that call this week. */
  of: number;
  /** A teammate's own words doing it right, when someone did. */
  example: string | null;
}

export interface NextPractice {
  assignmentId: number;
  title: string;
  /** The same call again, or another one still pending. */
  kind: "repeat" | "other";
  /** What to get right this time, taken from the last attempt. */
  focus: { item: string; kind: "missed" | "said" } | null;
}

const checklistOf = (row: Practice) =>
  JSON.stringify([row.evaluation.mustSay.map((item) => item.text), row.evaluation.mustNotSay.map((item) => item.text)]);

/** Newest first, whatever order the rows came in. */
const newestFirst = (rows: Practice[]) => [...rows].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id);

function group(rows: Practice[], key: (row: Practice) => string): Practice[][] {
  const groups = new Map<string, Practice[]>();
  for (const row of newestFirst(rows)) groups.set(key(row), [...(groups.get(key(row)) ?? []), row]);
  return [...groups.values()];
}

/** First against latest attempt, over every call someone repeated; null when nobody repeated one. */
export function progressOf(rows: Practice[]): Progress | null {
  const pairs = group(rows, (row) => `${row.ownerId}:${row.scenarioId}`)
    .map((attempts) => attempts.filter((row) => checklistOf(row) === checklistOf(attempts[0]!)))
    .filter((attempts) => attempts.length > 1)
    .map((attempts) => ({ first: attempts.at(-1)!.score, last: attempts[0]!.score }));
  if (pairs.length === 0) return null;
  const mean = (values: number[]) => Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
  return { first: mean(pairs.map((pair) => pair.first)), last: mean(pairs.map((pair) => pair.last)), repeated: pairs.length };
}

/** Forbidden phrases come first: one of those costs more than a missed step. */
function mistakes(row: Practice): { item: ItemResult; kind: "missed" | "said" }[] {
  return [
    ...row.evaluation.mustNotSay.filter((item) => item.hit).map((item) => ({ item, kind: "said" as const })),
    ...row.evaluation.mustSay.filter((item) => !item.hit).map((item) => ({ item, kind: "missed" as const })),
  ];
}

/** The one thing most people still get wrong, judged by each person's latest attempt. */
export function focusOf(rows: Practice[], titles: Map<number, string>): Focus | null {
  const latest = group(rows, (row) => `${row.ownerId}:${row.scenarioId}`).map((attempts) => attempts[0]!);
  const found = new Map<string, Focus>();
  for (const row of latest) {
    const scenario = titles.get(row.scenarioId);
    if (!scenario) continue;
    for (const { item, kind } of mistakes(row)) {
      const key = `${row.scenarioId}:${kind}:${item.text}`;
      const entry = found.get(key) ?? {
        scenarioId: row.scenarioId, scenario, item: item.text, kind, people: [],
        of: latest.filter((other) => other.scenarioId === row.scenarioId).length, example: null,
      };
      entry.people.push(row.ownerId);
      found.set(key, entry);
    }
  }
  const [top] = [...found.values()].sort(
    (a, b) => b.people.length - a.people.length || Number(b.kind === "said") - Number(a.kind === "said") || b.people.length / b.of - a.people.length / a.of,
  );
  if (!top) return null;
  if (top.kind === "missed") {
    for (const row of newestFirst(rows)) {
      const done = row.scenarioId === top.scenarioId ? row.evaluation.mustSay.find((item) => item.text === top.item && item.hit && item.quote) : undefined;
      if (done) return { ...top, example: done.quote };
    }
  }
  return top;
}

/**
 * What someone should practise after a result: the same call until it is
 * ready, then the pending one that is due first. Null when nothing is left
 * that they can still open.
 */
export function nextPractice(
  scenarioId: number,
  mine: Practice[],
  assigned: { assignment: Assignment; scenario: OrgScenario }[],
): NextPractice | null {
  const open = assigned.filter(({ assignment, scenario }) => {
    const tries = mine.filter((row) => row.scenarioId === scenario.id);
    return scenario.status === "approved" && !tries.some((row) => row.ready) && (assignment.attempts === null || tries.length < assignment.attempts);
  });
  const due = (row: { assignment: Assignment }) => (row.assignment.dueAt ? Date.parse(row.assignment.dueAt) : Infinity);
  const pick =
    open.find(({ scenario }) => scenario.id === scenarioId) ??
    // Two calls with no date are equal, and Infinity minus itself is not zero.
    [...open].sort((a, b) => (due(a) === due(b) ? 0 : due(a) - due(b)))[0];
  if (!pick) return null;
  const last = newestFirst(mine.filter((row) => row.scenarioId === pick.scenario.id))[0];
  const wrong = last ? mistakes(last)[0] : undefined;
  return {
    assignmentId: pick.assignment.id,
    title: pick.scenario.title,
    kind: pick.scenario.id === scenarioId ? "repeat" : "other",
    focus: wrong ? { item: wrong.item.text, kind: wrong.kind } : null,
  };
}

/** This attempt against the person's first at the same call; null on a first attempt. */
export function sinceFirst(practice: Practice, attempts: Practice[]): Progress | null {
  return progressOf(attempts.filter((row) => row.createdAt < practice.createdAt || (row.createdAt === practice.createdAt && row.id <= practice.id)));
}
