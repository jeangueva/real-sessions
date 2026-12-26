/**
 * Mockio for companies: the client side of /api/org/*.
 *
 * Kept apart from api.ts so the company screens can be read on their own.
 * Copy is Spanish only for now: the pilots are with Lima call centres.
 */
export type OrgRole = "admin" | "manager" | "employee";

export interface OrgSeat {
  org: { code: string; name: string; expiresAt: string } | null;
  member?: { role: OrgRole; teamId: number | null; team: { id: number; name: string } | null };
}

export interface InvitePage {
  company: string;
  team: string;
  notice: string;
  full: boolean;
}

export interface ScenarioBrief {
  id: number;
  title: string;
  difficulty: "easy" | "normal" | "hard";
  language: string;
  persona: "customer-f" | "customer-m";
  brief: string;
  goal: string;
  checks: string[];
}

export interface AssignedPractice {
  assignmentId: number;
  dueAt: string | null;
  attempts: number | null;
  used: number;
  best: number | null;
  ready: boolean;
  lastPracticeId: number | null;
  scenario: ScenarioBrief;
}

export interface CallTurn {
  role: "user" | "assistant";
  text: string;
}

export interface CallState {
  token: string;
  messages: CallTurn[];
  answers: number;
  maxAnswers: number;
  complete: boolean;
}

export interface ItemResult {
  id: string;
  text: string;
  hit: boolean;
  quote: string | null;
  note: string | null;
}

export interface PracticeResult {
  id: number;
  scenarioId: number;
  ownerId: string;
  score: number;
  ready: boolean;
  wordsPerMinute: number | null;
  evaluation: {
    score: number;
    ready: boolean;
    mustSay: ItemResult[];
    mustNotSay: ItemResult[];
    tone: { criterion: string; note: string }[];
    summary: string;
    improvements: string[];
    suggestedReply: string;
    wordsPerMinute: number | null;
    pace: "slow" | "good" | "fast" | null;
  };
  transcript: CallTurn[];
  createdAt: string;
  costUsd?: number;
}

export interface Panel {
  days: number;
  teams: { id: number; name: string }[];
  participation: { employees: number; practised: number; practices: number; ready: number };
  people: {
    studentId: string;
    name: string | null;
    teamId: number | null;
    practices: number;
    lastAt: string | null;
    averageScore: number | null;
    assigned: number;
    readyOn: number;
    ready: boolean;
  }[];
  commonFailures: { scenarioId: number; scenario: string; item: string; kind: "missed" | "said"; count: number; of: number }[];
  recent: { id: number; ownerId: string; scenario: string | null; score: number; ready: boolean; wordsPerMinute: number | null; createdAt: string; costUsd: number }[];
  cost: { totalUsd: number; perPracticeUsd: number | null };
}

export class OrgApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      credentials: "same-origin",
      ...init,
      headers: init.body ? { "Content-Type": "application/json", ...(init.headers ?? {}) } : init.headers,
    });
  } catch {
    throw new OrgApiError("No hay conexión. Revisa tu internet e intenta de nuevo.", 0);
  }
  const payload = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) throw new OrgApiError(payload.error ?? `No se pudo completar (${response.status}).`, response.status);
  return payload;
}

const post = (body: unknown): RequestInit => ({ method: "POST", body: JSON.stringify(body) });

let seat: Promise<OrgSeat> | null = null;

/** Whether the person has a company seat. Asked once per page load. */
export function fetchOrgSeat(fresh = false): Promise<OrgSeat> {
  if (!seat || fresh) seat = call<OrgSeat>("/api/org/me").catch(() => ({ org: null }));
  return seat;
}

export const fetchInvite = (token: string) => call<InvitePage>(`/api/org/invite/${encodeURIComponent(token)}`);
export const requestCode = (token: string, email: string, name: string) =>
  call<{ sent: boolean }>(`/api/org/invite/${encodeURIComponent(token)}/code`, post({ email, name }));
export const verifyCode = (token: string, email: string, code: string) =>
  call<{ joined: boolean; company: string; team: string }>(`/api/org/invite/${encodeURIComponent(token)}/verify`, post({ email, code, accepted: true }));

export const fetchMyAssignments = () => call<{ assignments: AssignedPractice[] }>("/api/org/my/assignments");
export const fetchMyPractices = () => call<{ practices: PracticeResult[] }>("/api/org/my/practices");
export const startPractice = (assignmentId: number) =>
  call<CallState & { practiceId: string; scenario: ScenarioBrief }>("/api/org/practice/start", post({ assignmentId }));
export const answerPractice = (token: string, answer: string) => call<CallState>("/api/org/practice/answer", post({ token, answer }));
export const finishPractice = (token: string, spokenSeconds: number | null) =>
  call<{ practice: PracticeResult }>("/api/org/practice/finish", post({ token, spokenSeconds }));
export const fetchPractice = (id: number) => call<{ practice: PracticeResult }>(`/api/org/practices/${id}`);
export const fetchPanel = (days = 30) => call<Panel>(`/api/org/panel?days=${days}`);

/** "Ana Quispe" for a person, or a short stand-in when they gave no name. */
export function personName(name: string | null, id: string): string {
  return name?.trim() || `Persona ${id.slice(-4)}`;
}

export const DIFFICULTY: Record<ScenarioBrief["difficulty"], string> = { easy: "Fácil", normal: "Normal", hard: "Difícil" };
