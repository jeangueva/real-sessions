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

/** Average first attempt against average latest one, at calls practised more than once. */
export interface Progress {
  first: number;
  last: number;
  repeated: number;
}

export interface NextPractice {
  assignmentId: number;
  title: string;
  kind: "repeat" | "other";
  focus: { item: string; kind: "missed" | "said" } | null;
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
  /** Since the first attempt at this call; null when this was the first. */
  progress?: Progress | null;
  /** Only for the person who practised, while something is left to practise. */
  next?: NextPractice | null;
}

export interface Panel {
  days: number;
  teams: { id: number; name: string; progress?: Progress | null }[];
  progress?: Progress | null;
  /** What to work on this week, from everyone's latest attempts. */
  focus?: {
    scenarioId: number;
    scenario: string;
    item: string;
    kind: "missed" | "said";
    people: string[];
    of: number;
    example: string | null;
  } | null;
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
    progress?: Progress | null;
  }[];
  commonFailures: { scenarioId: number; scenario: string; item: string; kind: "missed" | "said"; count: number; of: number }[];
  recent: { id: number; ownerId: string; scenario: string | null; score: number; ready: boolean; wordsPerMinute: number | null; createdAt: string; costUsd: number }[];
  cost: { totalUsd: number; perPracticeUsd: number | null };
}

export class OrgApiError extends Error {
  constructor(message: string, readonly status: number, readonly body: Record<string, unknown> = {}) {
    super(message);
  }
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      credentials: "same-origin",
      ...init,
      // A file goes as multipart, with the boundary the browser writes itself.
      headers: typeof init.body === "string" ? { "Content-Type": "application/json", ...(init.headers ?? {}) } : init.headers,
    });
  } catch {
    throw new OrgApiError("No hay conexión. Revisa tu internet e intenta de nuevo.", 0);
  }
  const payload = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) throw new OrgApiError(payload.error ?? `No se pudo completar (${response.status}).`, response.status, payload as Record<string, unknown>);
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

/* ---------- Managing the company: teams, people, scenarios, assignments ---------- */

export interface Team {
  id: number;
  name: string;
  /** Only for whoever manages the team. */
  inviteToken?: string;
}

export interface Member {
  studentId: string;
  role: OrgRole;
  teamId: number | null;
  name: string | null;
  email: string | null;
  joinedAt: string;
}

export interface ChecklistItem {
  id?: string;
  text: string;
  source?: string;
}

export interface Checklist {
  mustSay: ChecklistItem[];
  mustNotSay: ChecklistItem[];
  tone: string[];
}

export interface ScenarioDraft {
  title: string;
  language: string;
  difficulty: "easy" | "normal" | "hard";
  teamId?: number | null;
  templateId?: string | null;
  scenario: { role: string; brief: string; goal: string; persona?: "customer-f" | "customer-m" };
  checklist: Checklist;
}

export interface OrgScenario extends ScenarioDraft {
  id: number;
  teamId: number | null;
  status: "draft" | "approved" | "archived";
  updatedAt: string;
}

export interface Template {
  id: string;
  name: string;
  summary: string;
  scenarios: { key: string; title: string; difficulty: ScenarioDraft["difficulty"] }[];
}

export interface Assignment {
  id: number;
  scenarioId: number;
  teamId: number;
  dueAt: string | null;
  attempts: number | null;
  createdAt: string;
}

const send = (method: string, body?: unknown): RequestInit => ({ method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });

export const fetchTeams = () => call<{ teams: Team[] }>("/api/org/teams");
export const createTeam = (name: string) => call<{ team: Team }>("/api/org/teams", send("POST", { name }));
export const rotateInvite = (teamId: number) => call<{ team: Team }>(`/api/org/teams/${teamId}/invite`, send("POST", {}));
export const fetchMembers = () => call<{ members: Member[] }>("/api/org/members");
export const updateMember = (studentId: string, change: { role?: OrgRole; teamId?: number | null }) =>
  call<{ member: Member }>("/api/org/members", send("PATCH", { studentId, ...change }));
export const removeMember = (studentId: string) => call<{ removed: string }>("/api/org/members", send("DELETE", { studentId }));

export const fetchTemplates = () => call<{ templates: Template[] }>("/api/org/templates");
export const fetchScenarios = () => call<{ scenarios: OrgScenario[] }>("/api/org/scenarios");
export const createScenario = (draft: ScenarioDraft) => call<{ scenario: OrgScenario }>("/api/org/scenarios", send("POST", draft));
export const scenariosFromTemplate = (templateId: string, teamId: number | null) =>
  call<{ scenarios: OrgScenario[] }>("/api/org/scenarios/from-template", send("POST", { templateId, teamId }));
export const draftFromScript = (text: string, language = "es") =>
  call<{ proposals: ScenarioDraft[] }>("/api/org/scenarios/draft", send("POST", { text, language }));
/** A manual or script file read to text, each page marked "[p. N]". */
export async function readManual(file: File): Promise<{ filename: string; pages: number; text: string; truncated: boolean }> {
  const form = new FormData();
  form.append("file", file);
  return call("/api/org/manual", { method: "POST", body: form });
}
export const updateScenario = (id: number, change: Partial<ScenarioDraft> & { status?: OrgScenario["status"] }) =>
  call<{ scenario: OrgScenario }>(`/api/org/scenarios/${id}`, send("PATCH", change));

export const fetchAssignments = () => call<{ assignments: Assignment[] }>("/api/org/assignments");
export const assign = (input: { scenarioId: number; teamId: number; dueAt: string | null; attempts: number | null }) =>
  call<{ assignment: Assignment }>("/api/org/assignments", send("POST", input));
export const unassign = (id: number) => call<{ removed: number }>(`/api/org/assignments/${id}`, send("DELETE"));

/** The link an employee opens to join a team. */
export function inviteLink(token: string, origin = window.location.origin): string {
  return `${origin}/unirse/${token}`;
}

export const ROLE: Record<OrgRole, string> = { admin: "Administrador", manager: "Jefe", employee: "Empleado" };
export const STATUS: Record<OrgScenario["status"], string> = { draft: "Borrador", approved: "Aprobado", archived: "Archivado" };

/* ------------------------------------------------------------------------- */
/* Plan and bills                                                            */
/* ------------------------------------------------------------------------- */

export interface Amount {
  activeEmployees: number;
  subtotalCents: number;
  igvCents: number;
  totalCents: number;
}

export interface Statement extends Amount {
  id: number;
  orgCode: string;
  month: string;
  minutes: number;
  status: "open" | "paid" | "waived";
  dueAt: string;
  paidAt: string | null;
  reference: string | null;
  creditCents: number;
  overdue: boolean;
}

export interface PilotView {
  startsAt: string;
  endsAt: string;
  active: boolean;
  employees: number;
  maxEmployees: number;
  statementId: number;
  credited: boolean;
}

export interface Plan {
  month: string;
  price: { baseCents: number; includedEmployees: number; extraEmployeeCents: number; minutesPerEmployee: number; igvRate: number; dueDay: number };
  people: { ownerId: string; name: string | null; calls: number; minutes: number; near: boolean; over: boolean }[];
  pilot: PilotView | null;
  /** Only for the administrator. */
  estimate?: Amount;
  statements?: Statement[];
  blocked?: boolean;
  payOnline?: boolean;
}

export const fetchPlan = () => call<Plan>("/api/org/plan");
export const payStatement = (id: number) => call<{ url: string }>(`/api/org/statements/${id}/checkout`, post({}));

export interface OpsCompany {
  code: string;
  name: string;
  createdAt: string;
  admins: string[];
  members: number;
  month: { active: number; minutes: number; calls: number; estimate: Amount; costUsd: number };
  statements: Statement[];
  pilot: PilotView | null;
}

export const fetchOpsCompanies = () => call<{ month: string; companies: OpsCompany[] }>("/api/ops/companies");
export const createOpsCompany = (input: { name: string; adminEmail: string; adminName?: string }) =>
  call<{ company: { code: string; name: string; adminEmail: string } }>("/api/ops/companies", post(input));
export const settleOpsStatement = (id: number, status: "paid" | "waived", reference: string) =>
  call<{ statement: Statement }>(`/api/ops/statements/${id}`, post({ status, reference }));

export const startOpsPilot = (code: string) => call<{ pilot: PilotView }>(`/api/ops/companies/${encodeURIComponent(code)}/pilot`, post({}));

/** A bill's name: its month, or the pilot. */
export function statementName(statement: Pick<Statement, "month">): string {
  return statement.month === "piloto" ? "Piloto de 30 días" : monthName(statement.month);
}

/** "S/69.62" from céntimos. */
export function soles(cents: number): string {
  return `S/${(cents / 100).toFixed(2)}`;
}

/** "Diciembre de 2026" from "2026-12". */
export function monthName(month: string): string {
  const [year, index] = month.split("-").map(Number) as [number, number];
  const name = new Date(Date.UTC(year, index - 1, 15)).toLocaleDateString("es-PE", { month: "long", year: "numeric", timeZone: "UTC" });
  return name.charAt(0).toUpperCase() + name.slice(1);
}

export interface CompanySignupForm {
  name: string;
  email: string;
  phone: string;
  company: string;
  line: string;
  size: string;
}

export const requestSignupCode = (form: CompanySignupForm) => call<{ sent: boolean }>("/api/empresas/signup/code", post(form));
export const verifySignupCode = (email: string, code: string) =>
  call<{ company: { code: string; name: string } }>("/api/empresas/signup/verify", post({ email, code }));
export const requestSigninCode = (email: string) => call<{ sent: boolean }>("/api/empresas/signin/code", post({ email }));
export const verifySigninCode = (email: string, code: string) => call<{ company: string }>("/api/empresas/signin/verify", post({ email, code }));
export const requestCompanyAccess = (name: string, email: string) => call<{ sent: boolean }>("/api/empresas/signup/access", post({ name, email }));
