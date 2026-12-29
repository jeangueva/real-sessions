import { describe, expect, it } from "vitest";
import { focusOf, nextPractice, progressOf, sinceFirst } from "../src/org-progress.js";
import type { Practice } from "../src/org-practice.js";

const STEPS = ["Saluda", "Cierra con fecha"];
let id = 0;

/** One attempt; `day` orders them, `missed` and `said` are the mistakes. */
function attempt(ownerId: string, scenarioId: number, day: number, score: number, over: { missed?: string[]; said?: boolean; steps?: string[]; ready?: boolean } = {}): Practice {
  const missed = over.missed ?? [];
  return {
    id: ++id, orgCode: "X", teamId: 1, ownerId, scenarioId, assignmentId: null, practiceId: `p${id}`, score, ready: over.ready ?? false,
    wordsPerMinute: null, transcript: [], createdAt: `2026-12-${String(day).padStart(2, "0")}T10:00:00.000Z`,
    evaluation: {
      score, ready: over.ready ?? false, tone: [], summary: "", improvements: [], suggestedReply: "", wordsPerMinute: null, pace: null,
      mustSay: (over.steps ?? STEPS).map((text, i) => ({ id: `s${i}`, text, hit: !missed.includes(text), quote: missed.includes(text) ? null : `${ownerId} dijo ${text}`, note: null })),
      mustNotSay: [{ id: "n1", text: "Amenazar", hit: over.said ?? false, quote: null, note: null }],
    },
  };
}

const assigned = (assignmentId: number, scenarioId: number, over: { dueAt?: string; attempts?: number; status?: string } = {}) =>
  ({
    assignment: { id: assignmentId, scenarioId, teamId: 1, dueAt: over.dueAt ?? null, attempts: over.attempts ?? null },
    scenario: { id: scenarioId, title: `Llamada ${scenarioId}`, status: over.status ?? "approved" },
  }) as never;

describe("before and after", () => {
  it("compares first and latest attempts at the same call only", () => {
    const rows = [attempt("ana", 1, 1, 40), attempt("ana", 1, 3, 60), attempt("ana", 1, 5, 80), attempt("luis", 1, 2, 60), attempt("luis", 1, 4, 70), attempt("luis", 2, 5, 10)];
    // The middle attempt and the call done once do not count, in any order.
    expect(progressOf(rows)).toEqual({ first: 50, last: 75, repeated: 2 });
    expect(progressOf([...rows].reverse())).toEqual({ first: 50, last: 75, repeated: 2 });
    expect(progressOf([attempt("ana", 1, 1, 40), attempt("ana", 2, 2, 90)])).toBeNull();
  });

  it("reports a drop as a drop, and does not compare across a changed script", () => {
    expect(progressOf([attempt("ana", 1, 1, 80), attempt("ana", 1, 2, 50)])).toMatchObject({ first: 80, last: 50 });
    expect(progressOf([attempt("ana", 1, 1, 20, { steps: ["Otro paso"] }), attempt("ana", 1, 2, 50)])).toBeNull();
  });

  it("measures an old result up to itself, not up to later ones", () => {
    const [first, second, third] = [attempt("ana", 1, 1, 40), attempt("ana", 1, 2, 60), attempt("ana", 1, 3, 90)];
    expect(sinceFirst(first, [first, second, third])).toBeNull();
    expect(sinceFirst(second, [first, second, third])).toMatchObject({ first: 40, last: 60 });
  });
});

describe("the week's focus", () => {
  const titles = new Map([[1, "Promesa de pago"]]);

  it("counts who still gets it wrong, and quotes someone who got it right", () => {
    const focus = focusOf([
      attempt("ana", 1, 1, 50, { missed: ["Cierra con fecha"] }),
      attempt("luis", 1, 2, 50, { missed: ["Cierra con fecha"] }),
      // Rocío missed it first and fixed it: she is not on the list.
      attempt("rocio", 1, 1, 50, { missed: ["Cierra con fecha"] }),
      attempt("rocio", 1, 3, 100),
    ], titles);
    expect(focus).toMatchObject({ item: "Cierra con fecha", kind: "missed", of: 3, example: "rocio dijo Cierra con fecha" });
    expect(focus!.people.sort()).toEqual(["ana", "luis"]);
  });

  it("puts a forbidden phrase ahead of a missed step, and says nothing when all is well", () => {
    expect(focusOf([attempt("ana", 1, 1, 25, { missed: ["Saluda"], said: true })], titles)).toMatchObject({ item: "Amenazar", kind: "said", example: null });
    expect(focusOf([attempt("ana", 1, 1, 100)], titles)).toBeNull();
    expect(focusOf([], titles)).toBeNull();
  });
});

describe("the next practice", () => {
  it("repeats the call until it is ready, naming what went wrong", () => {
    const mine = [attempt("ana", 1, 1, 50, { missed: ["Cierra con fecha"] })];
    expect(nextPractice(1, mine, [assigned(9, 2, { dueAt: "2026-12-30" }), assigned(8, 1)])).toEqual({
      assignmentId: 8, title: "Llamada 1", kind: "repeat", focus: { item: "Cierra con fecha", kind: "missed" },
    });
  });

  it("moves to the pending call due first once this one is ready or out of attempts", () => {
    const pending = [assigned(7, 2), assigned(6, 3, { dueAt: "2026-12-30" }), assigned(5, 4, { status: "draft", dueAt: "2026-12-29" })];
    expect(nextPractice(1, [attempt("ana", 1, 1, 100, { ready: true })], [assigned(8, 1), ...pending])).toMatchObject({ assignmentId: 6, kind: "other", focus: null });
    expect(nextPractice(1, [attempt("ana", 1, 1, 50)], [assigned(8, 1, { attempts: 1 }), ...pending])).toMatchObject({ assignmentId: 6 });
  });

  it("offers nothing when everything is ready", () => {
    expect(nextPractice(1, [attempt("ana", 1, 1, 100, { ready: true })], [assigned(8, 1)])).toBeNull();
  });
});
