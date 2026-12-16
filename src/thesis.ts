/**
 * A thesis, read page by page, and the diagnosis a jury would arrive with.
 *
 * Everything the defence simulator does hangs off this: the jurors ask about
 * what is on a given page, and a question that cannot say where it came from
 * is the one thing a general chatbot already does. So the text is kept per
 * page, the analysis cites pages, and the jurors are handed both.
 *
 * One thesis per person. People defend one thesis at a time, and "which of
 * my theses?" is a question nobody preparing for a defence has ever asked.
 *
 * The file is confidential and unpublished. It is never used for anything
 * but this person's practice, and deleting it deletes every page.
 */
import { z } from "zod";
import mammoth from "mammoth";
import type { DbPool } from "./db/index.js";
import { resolveProvider } from "./providers/index.js";
import type { ModelProvider } from "./providers/index.js";
import { ExtractionError, normalize, type UploadKind } from "./extract.js";
import { THESIS_ANALYSIS_TEMPLATE } from "./prompts/thesis.js";
import { ocrImage, ocrPdf } from "./ocr.js";
import type { StoredSlides } from "./slides.js";
import type { StoredDemo } from "./demo-defense.js";
import type { Study } from "./study.js";
import type { MentorRequest, RealJuror, StoredObservations } from "./defense-extras.js";
import { newGiftToken } from "./defense-extras.js";

/** Theses are long and often full of figures; a CV-sized cap refuses most. */
export const MAX_THESIS_BYTES = 30 * 1024 * 1024;
/** The longest thesis read. Past this it is a book, and the rest is annexes. */
export const MAX_PAGES = 300;
/** A Word file has no pages; it is cut into chunks of about one printed page. */
const CHARS_PER_PSEUDO_PAGE = 2_800;
/** Below this the file was a scan: there is nothing to question anyone about. */
const MIN_USEFUL_CHARS = 3_000;
/**
 * What the analysis model is shown. About 100k tokens — a 150-page thesis
 * whole, and a 300-page one with every page trimmed rather than the back half
 * dropped, because conclusions are where juries attack.
 */
const MAX_ANALYSIS_CHARS = 400_000;

/** Long-context and careful: this runs once per upload, not per turn. */
export const THESIS_MODEL =
  process.env.REALSESSIONS_THESIS_MODEL ?? process.env.REALSESSIONS_MODEL ?? "anthropic/claude-sonnet-5";
const THESIS_FALLBACKS = (process.env.REALSESSIONS_THESIS_FALLBACKS ?? "google/gemini-3.5-flash-lite")
  .split(",")
  .map((entry) => entry.trim())
  .filter(Boolean);

/* ------------------------------------------------------------------------- */
/* Reading the file                                                          */
/* ------------------------------------------------------------------------- */

export interface ThesisPages {
  pages: string[];
  /** True for Word files, whose page numbers are an estimate. */
  approximate: boolean;
}

export async function extractPages(
  buffer: Buffer,
  kind: UploadKind,
  /** A slide deck says far less than a thesis, and that is not a scan. */
  minChars = MIN_USEFUL_CHARS,
  /**
   * Read a scan with a vision model when the PDF carries no text. Off for
   * slides, where an image-only deck is better told to export again.
   */
  ocr: { provider?: ModelProvider } | null = null,
): Promise<ThesisPages> {
  let pages: string[];
  let approximate = false;

  if (kind === "pdf") {
    const { PDFParse } = await import("pdf-parse");
    const parser = new PDFParse({ data: new Uint8Array(buffer) });
    try {
      const result = await parser.getText();
      pages = result.pages
        .sort((a, b) => a.num - b.num)
        .map((page) => normalize(page.text));
    } catch (error) {
      throw new ExtractionError(
        `No pudimos leer ese PDF: ${error instanceof Error ? error.message : "error desconocido"}`,
      );
    } finally {
      await parser.destroy().catch(() => undefined);
    }
  } else {
    let text: string;
    if (kind === "docx") {
      try {
        text = (await mammoth.extractRawText({ buffer })).value;
      } catch (error) {
        throw new ExtractionError(
          `No pudimos leer ese .docx: ${error instanceof Error ? error.message : "error desconocido"}`,
        );
      }
    } else {
      text = buffer.toString("utf8");
    }
    pages = paginate(normalize(text));
    approximate = true;
  }

  pages = pages.slice(0, MAX_PAGES);
  let total = pages.reduce((sum, page) => sum + page.length, 0);
  // A PDF with pages but no text is a scan: read the images instead.
  if (kind === "pdf" && total < minChars && ocr) {
    pages = await ocrPdf(buffer, ocr);
    total = pages.reduce((sum, page) => sum + page.length, 0);
  }
  if (total < minChars) {
    throw new ExtractionError(
      "Casi no encontramos texto en ese archivo, ni leyéndolo como imagen. " +
        "Prueba con un PDF exportado desde Word o Google Docs.",
    );
  }
  return { pages, approximate };
}

/** A photographed page: one image, read as one page. */
export async function extractPhoto(buffer: Buffer, mime: string, options: { provider?: ModelProvider } = {}): Promise<ThesisPages> {
  const text = await ocrImage(buffer, mime, options);
  if (text.trim().length < 200) {
    throw new ExtractionError("No pudimos leer el texto de esa foto. Tómala de frente, con buena luz y sin sombras.");
  }
  return { pages: [text], approximate: true };
}

/** Cuts running text into page-sized pieces, at paragraph breaks where it can. */
export function paginate(text: string): string[] {
  const pages: string[] = [];
  let current = "";
  for (const paragraph of text.split("\n")) {
    if (current.length + paragraph.length > CHARS_PER_PSEUDO_PAGE && current !== "") {
      pages.push(current.trim());
      current = "";
    }
    current += paragraph + "\n";
  }
  if (current.trim() !== "") pages.push(current.trim());
  return pages;
}

/**
 * The thesis as the model reads it: every page labelled with its number.
 *
 * Over budget, each page is trimmed to the same share rather than the end
 * being cut — the results and conclusions are at the back, and they are what
 * a jury reads most closely.
 */
export function labelledText(pages: readonly string[], budget = MAX_ANALYSIS_CHARS): string {
  const total = pages.reduce((sum, page) => sum + page.length, 0);
  const share = total > budget ? Math.floor(budget / pages.length) : Infinity;
  return pages
    .map((page, index) => `[p. ${index + 1}]\n${page.length > share ? page.slice(0, share) + " […]" : page}`)
    .join("\n\n");
}

/* ------------------------------------------------------------------------- */
/* The diagnosis                                                             */
/* ------------------------------------------------------------------------- */

const Cited = z.object({
  text: z.string(),
  page: z.number().int().nullable(),
});

export const ThesisAnalysisSchema = z.object({
  title: z.string(),
  degree: z.enum(["pregrado", "maestria", "doctorado", "no-claro"]),
  field: z.string(),
  /**
   * The school, program or career as the cover prints it ("Escuela
   * Profesional de Ingeniería Civil"); null when the cover does not say. Read
   * by careers-pe.ts to seat the discipline's jury.
   */
  career: z.string().nullable().default(null),
  language: z.enum(["es", "pt", "en", "fr"]),
  summary: z.string(),
  ficha: z.object({
    problem: Cited,
    general_objective: Cited,
    specific_objectives: z.array(Cited),
    hypotheses: z.array(Cited),
    variables: z.array(Cited),
    design: Cited,
    population_sample: Cited,
    instruments: Cited,
    main_results: z.array(Cited),
    conclusions: z.array(Cited),
  }),
  consistency: z.array(
    z.object({
      objective: z.string(),
      hypothesis: z.string().nullable(),
      result: z.string().nullable(),
      conclusion: z.string().nullable(),
      status: z.enum(["coherente", "debil", "incoherente"]),
      note: z.string(),
    }),
  ),
  risks: z.array(
    z.object({
      area: z.enum([
        "problema",
        "objetivos",
        "hipotesis",
        "marco-teorico",
        "metodologia",
        "muestra",
        "instrumentos",
        "estadistica",
        "resultados",
        "conclusiones",
        "forma",
      ]),
      severity: z.enum(["alta", "media", "baja"]),
      issue: z.string(),
      page: z.number().int().nullable(),
      likely_question: z.string(),
    }),
  ),
  chapters: z.array(z.object({ name: z.string(), page: z.number().int().nullable() })),
});

/** Optional on the type: analyses stored before it existed have no career. */
export type ThesisAnalysis = Omit<z.infer<typeof ThesisAnalysisSchema>, "career"> & { career?: string | null };

export class ThesisAnalysisError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ThesisAnalysisError";
  }
}

export async function analyzeThesis(
  thesis: ThesisPages,
  options: { provider?: ModelProvider; model?: string } = {},
): Promise<ThesisAnalysis> {
  const model = options.model ?? THESIS_MODEL;
  const provider = options.provider ?? resolveProvider(model);
  const note = thesis.approximate
    ? "\n\n(Este documento venía de Word: los números de página son aproximados.)"
    : "";
  const response = await provider.json({
    model,
    system: THESIS_ANALYSIS_TEMPLATE,
    prompt: labelledText(thesis.pages) + note,
    maxTokens: 6_000,
    schema: ThesisAnalysisSchema,
    ...(THESIS_FALLBACKS.length > 0 ? { fallbacks: THESIS_FALLBACKS } : {}),
  });
  if (response.refused || !response.value) {
    throw new ThesisAnalysisError(
      "No pudimos analizar la tesis. Inténtalo de nuevo en un momento.",
    );
  }
  return clampPages(response.value, thesis.pages.length);
}

/** A page the thesis does not have is a citation nobody can check: dropped. */
function clampPages(analysis: ThesisAnalysis, pageCount: number): ThesisAnalysis {
  const fix = (page: number | null) => (page !== null && page >= 1 && page <= pageCount ? page : null);
  const cite = (entry: { text: string; page: number | null }) => ({ ...entry, page: fix(entry.page) });
  const f = analysis.ficha;
  return {
    ...analysis,
    ficha: {
      problem: cite(f.problem),
      general_objective: cite(f.general_objective),
      specific_objectives: f.specific_objectives.map(cite),
      hypotheses: f.hypotheses.map(cite),
      variables: f.variables.map(cite),
      design: cite(f.design),
      population_sample: cite(f.population_sample),
      instruments: cite(f.instruments),
      main_results: f.main_results.map(cite),
      conclusions: f.conclusions.map(cite),
    },
    risks: analysis.risks.map((risk) => ({ ...risk, page: fix(risk.page) })),
    chapters: analysis.chapters.map((chapter) => ({ ...chapter, page: fix(chapter.page) })),
  };
}

/* ------------------------------------------------------------------------- */
/* Storage                                                                   */
/* ------------------------------------------------------------------------- */

export interface StoredThesis {
  fileName: string;
  pageCount: number;
  approximate: boolean;
  analysis: ThesisAnalysis;
  uploadedAt: string;
  /** The slide review, when the deck has been uploaded for this version. */
  slides?: StoredSlides | null;
  /** When they defend, as YYYY-MM-DD, if they told us. */
  defenseDate?: string | null;
  /** The defence sheet and review cards, once written. */
  study?: Study | null;
  /** The model defence to listen to, once written. */
  demo?: StoredDemo | null;
  /** The people who will really sit on the panel, as the student named them. */
  jury?: RealJuror[] | null;
  /** The jury's written observations, read against the thesis, with progress. */
  observations?: StoredObservations | null;
  /** The session with a real teacher, once requested. */
  mentor?: MentorRequest | null;
  /**
   * The career or family the student picked over the one read off the cover
   * (an id from careers-pe.ts); null or absent to follow the cover.
   */
  careerOverride?: string | null;
}

/** A thesis whose defence is close enough for the countdown mails. */
export interface CountdownCandidate {
  ownerId: string;
  defenseDate: string;
  language: string;
  risks: string[];
  sent: number[];
}

export interface ThesisStore {
  /** The thesis without its pages: what every screen needs. */
  get(ownerId: string): Promise<StoredThesis | null>;
  /** The pages, for the jurors. */
  pages(ownerId: string): Promise<string[] | null>;
  put(ownerId: string, fileName: string, thesis: ThesisPages, analysis: ThesisAnalysis): Promise<void>;
  /** Removes the file's text and its analysis, all at once. */
  delete(ownerId: string): Promise<void>;
  /** Sets or clears the slide review. */
  putSlides(ownerId: string, slides: StoredSlides | null): Promise<void>;
  putStudy(ownerId: string, study: Study): Promise<void>;
  putDemo(ownerId: string, demo: StoredDemo): Promise<void>;
  /** Sets or clears the defence date; a new date restarts the countdown. */
  setDefenseDate(ownerId: string, date: string | null): Promise<void>;
  /** Theses defended between the two dates, inclusive. */
  countdownCandidates(from: string, to: string): Promise<CountdownCandidate[]>;
  markCountdown(ownerId: string, day: number): Promise<void>;
  transfer(fromOwnerId: string, toOwnerId: string): Promise<void>;
  putJury(ownerId: string, jury: RealJuror[]): Promise<void>;
  putObservations(ownerId: string, observations: StoredObservations | null): Promise<void>;
  putMentor(ownerId: string, mentor: MentorRequest): Promise<void>;
  /** Sets or clears the student's choice of career. */
  putCareerOverride(ownerId: string, career: string | null): Promise<void>;
  /** The gift link's token, made on first ask; null without a thesis. */
  giftToken(ownerId: string): Promise<string | null>;
  ownerByGift(token: string): Promise<string | null>;
}

class PostgresThesisStore implements ThesisStore {
  constructor(private readonly pool: DbPool) {}

  async get(ownerId: string): Promise<StoredThesis | null> {
    const { rows } = await this.pool.query(
      `SELECT file_name, page_count, approximate, analysis, uploaded_at, slides, study, demo, jury, observations, mentor, career_override,
              to_char(defense_date, 'YYYY-MM-DD') AS defense_date
         FROM theses WHERE owner_id = $1`,
      [ownerId],
    );
    const row = rows[0];
    if (!row) return null;
    return {
      fileName: row.file_name as string,
      pageCount: Number(row.page_count),
      approximate: Boolean(row.approximate),
      analysis: row.analysis as ThesisAnalysis,
      uploadedAt: new Date(row.uploaded_at).toISOString(),
      slides: (row.slides as StoredSlides | null) ?? null,
      defenseDate: (row.defense_date as string | null) ?? null,
      study: (row.study as Study | null) ?? null,
      demo: (row.demo as StoredDemo | null) ?? null,
      jury: (row.jury as RealJuror[] | null) ?? null,
      observations: (row.observations as StoredObservations | null) ?? null,
      mentor: (row.mentor as MentorRequest | null) ?? null,
      careerOverride: (row.career_override as string | null) ?? null,
    };
  }

  async pages(ownerId: string): Promise<string[] | null> {
    const { rows } = await this.pool.query(`SELECT pages FROM theses WHERE owner_id = $1`, [ownerId]);
    return (rows[0]?.pages as string[] | undefined) ?? null;
  }

  async put(ownerId: string, fileName: string, thesis: ThesisPages, analysis: ThesisAnalysis) {
    await this.pool.query(
      `INSERT INTO theses (owner_id, file_name, page_count, approximate, pages, analysis, uploaded_at)
       VALUES ($1, $2, $3, $4, $5, $6, now())
       ON CONFLICT (owner_id) DO UPDATE SET file_name = EXCLUDED.file_name,
         page_count = EXCLUDED.page_count, approximate = EXCLUDED.approximate,
         pages = EXCLUDED.pages, analysis = EXCLUDED.analysis, uploaded_at = now(), slides = NULL, study = NULL, demo = NULL`,
      [ownerId, fileName, thesis.pages.length, thesis.approximate, JSON.stringify(thesis.pages), JSON.stringify(analysis)],
    );
  }

  async delete(ownerId: string) {
    await this.pool.query(`DELETE FROM theses WHERE owner_id = $1`, [ownerId]);
  }

  async putSlides(ownerId: string, slides: StoredSlides | null) {
    await this.pool.query(`UPDATE theses SET slides = $2 WHERE owner_id = $1`, [
      ownerId,
      slides ? JSON.stringify(slides) : null,
    ]);
  }

  async putStudy(ownerId: string, study: Study) {
    await this.pool.query(`UPDATE theses SET study = $2 WHERE owner_id = $1`, [ownerId, JSON.stringify(study)]);
  }

  async putDemo(ownerId: string, demo: StoredDemo) {
    await this.pool.query(`UPDATE theses SET demo = $2 WHERE owner_id = $1`, [ownerId, JSON.stringify(demo)]);
  }

  async setDefenseDate(ownerId: string, date: string | null) {
    await this.pool.query(
      `UPDATE theses SET defense_date = $2, countdown_sent = '{}' WHERE owner_id = $1`,
      [ownerId, date],
    );
  }

  async countdownCandidates(from: string, to: string) {
    const { rows } = await this.pool.query(
      `SELECT owner_id, to_char(defense_date, 'YYYY-MM-DD') AS defense_date, analysis, countdown_sent
         FROM theses WHERE defense_date BETWEEN $1 AND $2 LIMIT 1000`,
      [from, to],
    );
    return rows.map((row) => candidate(row.owner_id as string, row.defense_date as string, row.analysis as ThesisAnalysis, (row.countdown_sent as number[]) ?? []));
  }

  async markCountdown(ownerId: string, day: number) {
    await this.pool.query(
      `UPDATE theses SET countdown_sent = array_append(countdown_sent, $2) WHERE owner_id = $1`,
      [ownerId, day],
    );
  }

  async transfer(fromOwnerId: string, toOwnerId: string) {
    // The account keeps its own thesis if it already has one; the guest's goes.
    await this.pool.query(
      `UPDATE theses SET owner_id = $2 WHERE owner_id = $1
         AND NOT EXISTS (SELECT 1 FROM theses WHERE owner_id = $2)`,
      [fromOwnerId, toOwnerId],
    );
    await this.pool.query(`DELETE FROM theses WHERE owner_id = $1`, [fromOwnerId]);
  }

  async putJury(ownerId: string, jury: RealJuror[]) {
    await this.pool.query(`UPDATE theses SET jury = $2 WHERE owner_id = $1`, [ownerId, JSON.stringify(jury)]);
  }

  async putObservations(ownerId: string, observations: StoredObservations | null) {
    await this.pool.query(`UPDATE theses SET observations = $2 WHERE owner_id = $1`, [
      ownerId,
      observations ? JSON.stringify(observations) : null,
    ]);
  }

  async putMentor(ownerId: string, mentor: MentorRequest) {
    await this.pool.query(`UPDATE theses SET mentor = $2 WHERE owner_id = $1`, [ownerId, JSON.stringify(mentor)]);
  }

  async putCareerOverride(ownerId: string, career: string | null) {
    await this.pool.query(`UPDATE theses SET career_override = $2 WHERE owner_id = $1`, [ownerId, career]);
  }

  async giftToken(ownerId: string) {
    // Set once and kept: a link already sent to a parent keeps working.
    const { rows } = await this.pool.query(
      `UPDATE theses SET gift_token = COALESCE(gift_token, $2) WHERE owner_id = $1 RETURNING gift_token`,
      [ownerId, newGiftToken()],
    );
    return (rows[0]?.gift_token as string | undefined) ?? null;
  }

  async ownerByGift(token: string) {
    const { rows } = await this.pool.query(`SELECT owner_id FROM theses WHERE gift_token = $1`, [token]);
    return (rows[0]?.owner_id as string | undefined) ?? null;
  }
}

class MemoryThesisStore implements ThesisStore {
  private readonly rows = new Map<string, StoredThesis & { pages: string[] }>();

  async get(ownerId: string) {
    const row = this.rows.get(ownerId);
    if (!row) return null;
    const { pages: _pages, ...rest } = row;
    return rest;
  }

  async pages(ownerId: string) {
    return this.rows.get(ownerId)?.pages ?? null;
  }

  private readonly gifts = new Map<string, string>();

  async put(ownerId: string, fileName: string, thesis: ThesisPages, analysis: ThesisAnalysis) {
    // A new version keeps what belongs to the student rather than the file:
    // the jury, the observations, the request, the gift link.
    const kept = this.rows.get(ownerId);
    this.rows.set(ownerId, {
      jury: kept?.jury ?? null,
      observations: kept?.observations ?? null,
      mentor: kept?.mentor ?? null,
      careerOverride: kept?.careerOverride ?? null,
      fileName,
      pageCount: thesis.pages.length,
      approximate: thesis.approximate,
      analysis,
      pages: thesis.pages,
      uploadedAt: new Date().toISOString(),
    });
  }

  async delete(ownerId: string) {
    this.rows.delete(ownerId);
    for (const [token, owner] of this.gifts) if (owner === ownerId) this.gifts.delete(token);
  }

  async putJury(ownerId: string, jury: RealJuror[]) {
    const row = this.rows.get(ownerId);
    if (row) row.jury = jury;
  }

  async putObservations(ownerId: string, observations: StoredObservations | null) {
    const row = this.rows.get(ownerId);
    if (row) row.observations = observations;
  }

  async putMentor(ownerId: string, mentor: MentorRequest) {
    const row = this.rows.get(ownerId);
    if (row) row.mentor = mentor;
  }

  async putCareerOverride(ownerId: string, career: string | null) {
    const row = this.rows.get(ownerId);
    if (row) row.careerOverride = career;
  }

  async giftToken(ownerId: string) {
    if (!this.rows.has(ownerId)) return null;
    for (const [token, owner] of this.gifts) if (owner === ownerId) return token;
    const token = newGiftToken();
    this.gifts.set(token, ownerId);
    return token;
  }

  async ownerByGift(token: string) {
    const owner = this.gifts.get(token) ?? null;
    return owner && this.rows.has(owner) ? owner : null;
  }

  async putSlides(ownerId: string, slides: StoredSlides | null) {
    const row = this.rows.get(ownerId);
    if (row) row.slides = slides;
  }

  private readonly sent = new Map<string, number[]>();

  async putStudy(ownerId: string, study: Study) {
    const row = this.rows.get(ownerId);
    if (row) row.study = study;
  }

  async putDemo(ownerId: string, demo: StoredDemo) {
    const row = this.rows.get(ownerId);
    if (row) row.demo = demo;
  }

  async setDefenseDate(ownerId: string, date: string | null) {
    const row = this.rows.get(ownerId);
    if (row) row.defenseDate = date;
    this.sent.delete(ownerId);
  }

  async countdownCandidates(from: string, to: string) {
    return [...this.rows.entries()]
      .filter(([, row]) => row.defenseDate && row.defenseDate >= from && row.defenseDate <= to)
      .map(([ownerId, row]) => candidate(ownerId, row.defenseDate!, row.analysis, this.sent.get(ownerId) ?? []));
  }

  async markCountdown(ownerId: string, day: number) {
    this.sent.set(ownerId, [...(this.sent.get(ownerId) ?? []), day]);
  }

  async transfer(fromOwnerId: string, toOwnerId: string) {
    const row = this.rows.get(fromOwnerId);
    if (row && !this.rows.has(toOwnerId)) this.rows.set(toOwnerId, row);
    this.rows.delete(fromOwnerId);
  }
}

/** The three questions a jury would ask first, for the countdown mails. */
function candidate(ownerId: string, defenseDate: string, analysis: ThesisAnalysis, sent: number[]): CountdownCandidate {
  const order = { alta: 0, media: 1, baja: 2 };
  return {
    ownerId,
    defenseDate,
    language: analysis.language,
    risks: [...analysis.risks].sort((a, b) => order[a.severity] - order[b.severity]).slice(0, 3).map((risk) => risk.likely_question),
    sent,
  };
}

export function createThesisStore(pool: DbPool | null): ThesisStore {
  return pool ? new PostgresThesisStore(pool) : new MemoryThesisStore();
}

/* ------------------------------------------------------------------------- */
/* What the jury reads                                                       */
/* ------------------------------------------------------------------------- */

/** Pages quoted to the jurors, and how much of each. */
const DOSSIER_PAGES = 12;
const DOSSIER_PAGE_CHARS = 1_800;

/**
 * The jurors' notes: the diagnosis, then the pages it points at.
 *
 * Not the whole thesis. The interviewer model answers in under a second or
 * the call feels broken, and a 100k-token prompt on every turn would end that.
 * The pages a jury would actually open — the ones the risks and the key
 * results sit on — are enough to quote from, and the citations stay real.
 */
export function renderDossier(thesis: StoredThesis, pages: readonly string[]): string {
  const a = thesis.analysis;
  const at = (page: number | null) => (page ? ` (p. ${page})` : "");
  const cited = (entry: { text: string; page: number | null }) => `${entry.text}${at(entry.page)}`;
  const list = (label: string, entries: { text: string; page: number | null }[]) =>
    entries.length > 0 ? [`${label}:`, ...entries.map((entry) => `- ${cited(entry)}`)] : [];
  const f = a.ficha;

  const lines = [
    `Title: ${a.title}`,
    `Degree: ${a.degree}. Field: ${a.field}.${a.career ? ` Career on the cover: ${a.career}.` : ""} ${thesis.pageCount} pages${thesis.approximate ? " (page numbers approximate)" : ""}.`,
    `Summary: ${a.summary}`,
    "",
    `Problem: ${cited(f.problem)}`,
    `General objective: ${cited(f.general_objective)}`,
    ...list("Specific objectives", f.specific_objectives),
    ...list("Hypotheses", f.hypotheses),
    ...list("Variables", f.variables),
    `Design: ${cited(f.design)}`,
    `Population and sample: ${cited(f.population_sample)}`,
    `Instruments: ${cited(f.instruments)}`,
    ...list("Main results", f.main_results),
    ...list("Conclusions", f.conclusions),
    "",
    "RISKS — where to press, most serious first:",
    ...a.risks.map(
      (risk) => `- [${risk.severity}] ${risk.area}${at(risk.page)}: ${risk.issue} A juror might ask: "${risk.likely_question}"`,
    ),
  ];
  // The deck, when it was reviewed: the jury can point at a slide by number,
  // as a real one does with the projection behind the student.
  const deck = thesis.slides?.review;
  if (deck && deck.slides.length > 0) {
    lines.push(
      "",
      "THE STUDENT'S SLIDES — they present with these on screen; refer to one by number when it helps (\"en su lámina 7…\"):",
      ...deck.slides.slice(0, 40).map((slide) => `- ${slide.n}. ${slide.title}`),
      ...deck.inconsistencies.slice(0, 6).map(
        (entry) => `- Slide ${entry.slide} disagrees with the thesis${at(entry.thesis_page)}: ${entry.issue}`,
      ),
    );
  }
  const gaps = a.consistency.filter((row) => row.status !== "coherente");
  if (gaps.length > 0) {
    lines.push("", "CONSISTENCY GAPS:", ...gaps.map((row) => `- ${row.objective}: ${row.note}`));
  }

  // The pages the diagnosis points at, risks first.
  const wanted: number[] = [];
  const add = (page: number | null) => {
    if (page && !wanted.includes(page) && page <= pages.length) wanted.push(page);
  };
  a.risks.forEach((risk) => add(risk.page));
  [f.population_sample, f.instruments, f.design, ...f.main_results, ...f.conclusions].forEach((entry) => add(entry.page));
  const excerpts = wanted.slice(0, DOSSIER_PAGES).sort((x, y) => x - y);
  if (excerpts.length > 0) {
    lines.push("", "PAGES YOU CAN QUOTE FROM:");
    for (const page of excerpts) {
      const text = pages[page - 1] ?? "";
      lines.push(`[p. ${page}] ${text.length > DOSSIER_PAGE_CHARS ? text.slice(0, DOSSIER_PAGE_CHARS) + " […]" : text}`);
    }
  }
  return lines.join("\n");
}
