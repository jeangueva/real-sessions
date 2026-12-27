-- Real Sessions durable schema.
--
-- Redis keeps what is in flight: the live interview and the rate-limit
-- counters. Everything here is what a candidate expects to still be true
-- tomorrow — the transcript with its timings, the metrics derived from it,
-- and the progress those metrics add up to.
--
-- Applied idempotently at boot by `migrate()` in db/index.ts. Every statement
-- is IF NOT EXISTS so a restart is a no-op, and columns are added rather than
-- tables recreated so no deploy ever drops a transcript.

CREATE TABLE IF NOT EXISTS sectors (
  id          TEXT PRIMARY KEY,
  label       TEXT NOT NULL,
  -- Domain vocabulary and the metrics this sector actually interrogates.
  -- Injected into the interviewer prompt, which is why it lives in the
  -- database rather than in a frontend constant.
  focus       TEXT NOT NULL,
  metrics     TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS companies (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL UNIQUE,
  sector_id   TEXT NOT NULL REFERENCES sectors(id),
  culture     TEXT NOT NULL,
  -- Shown in the picker: what this interviewer is like to sit across from.
  description TEXT NOT NULL,
  tint        TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS companies_sector_idx ON companies (sector_id);

-- One row per interview that reached evaluation. `owner_id` is the identity
-- from the cookie — a guest id or an account id — never a foreign key, so a
-- guest's work exists before an account does and survives the transfer onto
-- one.
CREATE TABLE IF NOT EXISTS sessions (
  id            UUID PRIMARY KEY,
  owner_id      TEXT NOT NULL,
  company       TEXT NOT NULL,
  sector_id     TEXT REFERENCES sectors(id),
  role          TEXT NOT NULL,
  stage         TEXT NOT NULL,
  -- "practice" shows live coaching, "real" withholds it. Kept per session
  -- because only "real" sessions are an honest progress signal.
  mode          TEXT NOT NULL DEFAULT 'practice',
  -- Interviewer archetype (see personas.ts). Nullable: rows written before
  -- personas existed have none, and the reader falls back to the company's.
  persona_id    TEXT,
  started_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at  TIMESTAMPTZ,
  score         INTEGER,
  evaluation    JSONB
);

ALTER TABLE sessions ADD COLUMN IF NOT EXISTS persona_id TEXT;
-- The English level the interview ran at. Needed on the row rather than only
-- in the live session, because the nudge to move up reads a candidate's recent
-- history — and a level with no record of what it produced cannot be graduated
-- from. Null on every row written before this existed, which reads as "unknown"
-- and is skipped rather than counted.
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS level TEXT;

CREATE INDEX IF NOT EXISTS sessions_owner_idx ON sessions (owner_id, started_at DESC);

-- The capability to read one report, and nothing else.
--
-- Null by default, because a report is private until its owner decides
-- otherwise, and a column that defaulted to a token would quietly make every
-- interview ever recorded readable by anyone who guessed a URL.
--
-- Nullable rather than a separate table so revoking is one UPDATE: a link that
-- cannot be withdrawn is a link nobody should be comfortable creating, and a
-- row in a `shares` table would have to be found and deleted, which is the
-- same thing with more places to get it wrong.
--
-- A unique index rather than a UNIQUE column constraint, because
-- `ADD COLUMN IF NOT EXISTS` cannot carry a constraint idempotently. Postgres
-- allows many nulls under a unique index, which is exactly what is wanted:
-- one holder per token, any number of unshared sessions.
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS share_token TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS sessions_share_token_idx ON sessions (share_token);

/*
 * One real job somebody is going after.
 *
 * The parent of sessions, not a sibling: a candidate practises three times
 * for the same posting and wants to know whether they got better at THAT
 * one. A column on `sessions` could not express that — it would repeat the
 * posting on every row and have no place to hold a status that belongs to the
 * application rather than to any one rehearsal.
 *
 * It is also where the pasted posting finally lives. Until now it was read
 * into the prompt and thrown away, so the second rehearsal for the same job
 * meant pasting it again.
 *
 * `status` is a closed set rather than free text. A free-text status column is
 * a column that holds 'applied', 'Applied', 'aplicado' and 'waiting??' within
 * a fortnight, and nothing can be counted from it afterwards.
 *
 * Deliberately thin. This is not a CRM: no notes, no reminder dates, no
 * contacts, no salary field. The value is practice attached to a real posting,
 * and every field added here is a field that makes this compete with the
 * spreadsheet the candidate already keeps — a competition it would lose.
 */
CREATE TABLE IF NOT EXISTS applications (
  id          UUID PRIMARY KEY,
  owner_id    TEXT NOT NULL,
  company     TEXT NOT NULL,
  role        TEXT NOT NULL,
  -- The advertisement, as pasted. Nullable: somebody tracking a job they
  -- heard about from a friend has no posting to paste.
  posting     TEXT,
  status      TEXT NOT NULL DEFAULT 'interested'
              CHECK (status IN ('interested', 'applied', 'interviewing', 'offer', 'rejected')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS applications_owner_idx ON applications (owner_id, created_at DESC);

-- ON DELETE SET NULL, never CASCADE. Dropping an application you are no
-- longer chasing must not delete the interviews you practised for it: the
-- posting was theirs, the practice is yours, and the progress chart is built
-- from it.
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS application_id UUID
  REFERENCES applications(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS sessions_application_idx ON sessions (application_id);

-- The raw material. Timings are what separate this from a chat log: they are
-- the only source for words-per-minute, pause length, and how long someone
-- took to start talking.
CREATE TABLE IF NOT EXISTS turns (
  session_id  UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  idx         INTEGER NOT NULL,
  speaker     TEXT NOT NULL CHECK (speaker IN ('interviewer', 'candidate')),
  text        TEXT NOT NULL,
  -- Milliseconds from the start of the session. Null when the turn was typed:
  -- a typed answer has no speech timing, and inventing one would corrupt every
  -- metric derived from it.
  t_start_ms  INTEGER,
  t_end_ms    INTEGER,
  PRIMARY KEY (session_id, idx)
);

-- One row per session. Derived entirely from `turns` by pure functions in
-- metrics.ts — recomputable, never authoritative.
--
-- Split deliberately into two groups. The text columns can be derived from any
-- transcript; the timing columns need real speech and are null for a typed
-- session. Nothing here is estimated from the other half — a words-per-minute
-- inferred from an assumed speaking rate would look like a measurement and
-- silently poison every trend built on it.
CREATE TABLE IF NOT EXISTS metrics (
  session_id        UUID PRIMARY KEY REFERENCES sessions(id) ON DELETE CASCADE,

  -- From the text alone.
  words             INTEGER NOT NULL,
  filler_per_100    REAL,
  -- Moving-average type-token ratio. Plain TTR falls as a transcript grows,
  -- so it cannot compare a long session against a short one.
  vocabulary_range  REAL,
  -- Candidate words over all words. How much of the interview you filled.
  word_share        REAL,

  -- From turn timings, null unless the answers were spoken.
  speaking_ms       INTEGER,
  wpm               REAL,
  -- Gap between the interviewer finishing and the candidate starting: thinking
  -- time, not a pause inside a sentence. Turn timings cannot see inside a turn.
  avg_response_ms   REAL,
  long_pauses       INTEGER,
  time_to_first_ms  REAL,

  from_speech       BOOLEAN NOT NULL DEFAULT FALSE
);

-- Append-only. Level and total are derived by folding this, never stored as a
-- counter: a mutable total silently goes wrong the first time the scoring
-- rules change, and cannot be recomputed.
CREATE TABLE IF NOT EXISTS xp_events (
  id          BIGSERIAL PRIMARY KEY,
  owner_id    TEXT NOT NULL,
  kind        TEXT NOT NULL,
  amount      INTEGER NOT NULL,
  session_id  UUID REFERENCES sessions(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS xp_owner_idx ON xp_events (owner_id, created_at DESC);

-- The unique constraint is the whole anti-duplicate mechanism: awarding a
-- badge is an idempotent insert, so a retried evaluation cannot grant it twice.
CREATE TABLE IF NOT EXISTS badges (
  owner_id    TEXT NOT NULL,
  badge_id    TEXT NOT NULL,
  session_id  UUID REFERENCES sessions(id) ON DELETE SET NULL,
  earned_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (owner_id, badge_id)
);

-- What the candidate has told us about themselves: an uploaded CV or
-- portfolio, plus the links they consider part of their work.
--
-- One row per identity, not per session — you write your CV once and it
-- informs every interview after it. `brief` is a model-written summary of the
-- raw text; the interviewer prompt gets the brief rather than a whole CV,
-- because a full document would dominate the context window and push the
-- persona and sector instructions out of the model's attention.
CREATE TABLE IF NOT EXISTS profiles (
  owner_id    TEXT PRIMARY KEY,
  -- Extracted text of the most recent upload. Kept so the brief can be
  -- regenerated when the prompt changes, without asking for the file again.
  source_text TEXT,
  source_name TEXT,
  brief       TEXT,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Links are separate rows because there are several of them and their kind
-- matters: a GitHub URL tells the interviewer something different from a
-- Figma one.
CREATE TABLE IF NOT EXISTS profile_links (
  owner_id   TEXT NOT NULL,
  url        TEXT NOT NULL,
  kind       TEXT NOT NULL,
  label      TEXT,
  PRIMARY KEY (owner_id, url)
);

-- Plan grants.
--
-- One row per grant, not one column on an account. A person can be granted
-- premium more than once and for different reasons — an early-access cohort,
-- a paid subscription, a manual comp — and the effective plan is the best
-- unexpired grant. Storing a single mutable `plan` column loses why someone
-- has access and makes an expiry impossible to reason about after the fact.
CREATE TABLE IF NOT EXISTS entitlements (
  id          BIGSERIAL PRIMARY KEY,
  owner_id    TEXT NOT NULL,
  plan        TEXT NOT NULL CHECK (plan IN ('free', 'premium')),
  -- 'early-access', 'subscription', 'manual'. Kept for support and for
  -- knowing which cohort to talk to when a grant lapses.
  source      TEXT NOT NULL,
  granted_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- Null means it does not expire.
  expires_at  TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS entitlements_owner_idx ON entitlements (owner_id, expires_at);

-- Early-adopter sign-ups from the landing page.
--
-- Keyed by email because it is captured before anyone has an account — the
-- grant is redeemed later, when someone signs up with the same address.
CREATE TABLE IF NOT EXISTS early_access (
  email        TEXT PRIMARY KEY,
  role         TEXT,
  company      TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  granted_until TIMESTAMPTZ NOT NULL,
  -- Set when an account with this address claimed the grant, so a shared
  -- address cannot be redeemed repeatedly.
  redeemed_at  TIMESTAMPTZ
);

-- Questions people report having actually been asked.
--
-- Deliberately not linked to a person. `contributor_hash` is a salted hash of
-- the identity, kept only so one contributor cannot flood a company with
-- submissions and so duplicates can be collapsed — it cannot be reversed into
-- who wrote what, which is what makes the promise of anonymity real rather
-- than a UI label.
CREATE TABLE IF NOT EXISTS question_reports (
  id               BIGSERIAL PRIMARY KEY,
  company_id       TEXT NOT NULL REFERENCES companies(id),
  stage            TEXT,
  role             TEXT,
  question         TEXT NOT NULL,
  contributor_hash TEXT NOT NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- 'pending' until a human confirms it. The intended reviewers are working
  -- recruiters and hiring managers; until that exists, nothing here reaches
  -- an interview prompt.
  status           TEXT NOT NULL DEFAULT 'pending'
                   CHECK (status IN ('pending', 'verified', 'rejected')),
  verified_by      TEXT,
  verified_at      TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS question_reports_company_idx
  ON question_reports (company_id, status);

-- One contributor, one report of the same question for the same company.
CREATE UNIQUE INDEX IF NOT EXISTS question_reports_dedupe_idx
  ON question_reports (company_id, contributor_hash, md5(question));

-- Subscriptions, one row per payer.
--
-- Separate from `entitlements` on purpose: an entitlement is "this identity has
-- premium until then", a subscription is "this identity has a billing
-- relationship in this state". A cancelled subscription still has a grant
-- running to the end of the period it paid for, and collapsing the two would
-- either cut someone off early or leave them premium forever.
--
-- `external_id` is the provider's own id. It is unique because a webhook
-- arrives carrying only that, and two rows sharing one would make the owner
-- ambiguous.
CREATE TABLE IF NOT EXISTS subscriptions (
  owner_id    TEXT PRIMARY KEY,
  provider    TEXT NOT NULL DEFAULT 'mercadopago',
  external_id TEXT NOT NULL UNIQUE,
  status      TEXT NOT NULL,
  -- End of the period already paid for. Null while the first payment is still
  -- pending; access is granted from the status, never from this.
  period_end  TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS subscriptions_external_idx ON subscriptions (external_id);

/*
 * When each scheduled job last ran.
 *
 * Also the lock. Claiming a job is a conditional UPDATE that only succeeds if
 * the stored timestamp is older than the cadence, so two instances racing at
 * the same second produce exactly one winner and one no-op. Without that, a
 * second web instance would mean every recipient gets every lifecycle mail
 * twice — and the service is one instance today, which is precisely when that
 * bug gets written and not noticed.
 */
CREATE TABLE IF NOT EXISTS job_runs (
  job TEXT PRIMARY KEY,
  last_run_at TIMESTAMPTZ
);

/*
 * Addresses that have opted out of lifecycle mail.
 *
 * Keyed by address rather than by account, deliberately. Unsubscribing is a
 * statement about an inbox, and it has to outlive the account: someone who
 * deletes their account and signs up again has not re-consented, and an
 * address that never had an account at all can still be on the early-access
 * list. Transactional mail — a receipt, a failed charge, a password change —
 * ignores this table, because those are not things one opts out of.
 */
CREATE TABLE IF NOT EXISTS email_optouts (
  email TEXT PRIMARY KEY,
  opted_out_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

/*
 * When an address was last sent each kind of lifecycle mail.
 *
 * Stops a nudge from repeating every day for as long as someone stays away.
 * The job picks who is due; this is what makes "due" mean "and has not already
 * heard from us about this recently".
 */
CREATE TABLE IF NOT EXISTS lifecycle_sends (
  email TEXT NOT NULL,
  kind TEXT NOT NULL,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (email, kind)
);

/*
 * Promotion codes, and who has used them.
 *
 * Two tables rather than one, because they answer different questions and
 * only one of them is a race. `promo_codes` holds the offer and its running
 * count; `promo_redemptions` holds the fact that a particular person used it.
 *
 * The composite primary key on the second is what stops one person redeeming
 * twice — not a check in the application, which two simultaneous requests
 * both pass before either writes.
 *
 * `redeemed` lives on the code rather than being counted from the redemption
 * rows on every attempt. A count is the honest shape and the wrong one here:
 * claiming the hundredth seat has to be a single conditional UPDATE, and you
 * cannot condition on an aggregate without locking the table.
 */
CREATE TABLE IF NOT EXISTS promo_codes (
  -- Stored upper-cased; the route normalises before it ever reaches here, so
  -- "early100" and "Early100" are the same code and not two misses.
  code         TEXT PRIMARY KEY,
  -- How long the grant lasts. Days rather than an end date, because the clock
  -- starts when somebody redeems, not when the code was created.
  grant_days   INTEGER NOT NULL CHECK (grant_days > 0),
  -- How many people may use it. The whole point of EARLY100.
  cap          INTEGER NOT NULL CHECK (cap > 0),
  redeemed     INTEGER NOT NULL DEFAULT 0,
  -- When the code itself stops working, regardless of seats left. Null means
  -- it runs until the seats are gone.
  expires_at   TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS promo_redemptions (
  code        TEXT NOT NULL REFERENCES promo_codes(code) ON DELETE CASCADE,
  owner_id    TEXT NOT NULL,
  redeemed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (code, owner_id)
);

CREATE INDEX IF NOT EXISTS promo_redemptions_owner_idx ON promo_redemptions (owner_id);

-- Every change made from the internal admin (admin/actions.ts): who, what, to
-- whom, with which values. Append-only by convention; the admin never edits
-- or deletes a row here.
CREATE TABLE IF NOT EXISTS admin_audit (
  id      BIGSERIAL PRIMARY KEY,
  at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  actor   TEXT NOT NULL,
  action  TEXT NOT NULL,
  target  TEXT NOT NULL,
  detail  JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS admin_audit_at_idx ON admin_audit (at DESC);

-- A thesis for the defence simulator, one per person.
--
-- `pages` is the text page by page, so a juror can say where a question comes
-- from. `analysis` is the diagnosis written at upload. Unpublished work: it is
-- read for this person's practice only, never for training, and the row is the
-- whole of it — deleting it deletes everything.
CREATE TABLE IF NOT EXISTS theses (
  owner_id    TEXT PRIMARY KEY,
  file_name   TEXT NOT NULL,
  page_count  INTEGER NOT NULL,
  approximate BOOLEAN NOT NULL DEFAULT false,
  pages       JSONB NOT NULL,
  analysis    JSONB NOT NULL,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Pack Sustentación purchases. One row per approved payment; the payment id
-- is unique so a webhook and the payer's return cannot grant it twice.
CREATE TABLE IF NOT EXISTS defense_packs (
  id          BIGSERIAL PRIMARY KEY,
  owner_id    TEXT NOT NULL,
  payment_id  TEXT NOT NULL UNIQUE,
  credits     INTEGER NOT NULL,
  granted_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at  TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS defense_packs_owner_idx ON defense_packs (owner_id, expires_at);

-- The slide review, kept with the thesis it was checked against. Cleared when
-- a new version of the thesis is uploaded, since it no longer applies.
ALTER TABLE theses ADD COLUMN IF NOT EXISTS slides JSONB;

-- The defence date, for the countdown mails, and which of them have gone out
-- for that date. Changing the date starts the countdown again.
ALTER TABLE theses ADD COLUMN IF NOT EXISTS defense_date DATE;
ALTER TABLE theses ADD COLUMN IF NOT EXISTS countdown_sent INTEGER[] NOT NULL DEFAULT '{}';

-- Which offer a purchase was: the pack, the intensive pass, or the group pass.
ALTER TABLE defense_packs ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'sustentacion';

-- Questions real juries asked, given anonymously after a defence. Pending
-- until a reviewer verifies them; only verified ones reach a panel.
CREATE TABLE IF NOT EXISTS defense_questions (
  id               BIGSERIAL PRIMARY KEY,
  university_key   TEXT NOT NULL,
  university       TEXT NOT NULL,
  country          TEXT,
  field            TEXT,
  question         TEXT NOT NULL,
  contributor_hash TEXT NOT NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  status           TEXT NOT NULL DEFAULT 'pending'
                   CHECK (status IN ('pending', 'verified', 'rejected')),
  verified_by      TEXT,
  verified_at      TIMESTAMPTZ,
  UNIQUE (university_key, question)
);
CREATE INDEX IF NOT EXISTS defense_questions_key_idx ON defense_questions (university_key, status);

-- Thesis advisors and the students linked to them. A link records who
-- brought the student (for the commission) and, separately, whether the
-- student shares their progress with that advisor.
CREATE TABLE IF NOT EXISTS advisors (
  owner_id   TEXT PRIMARY KEY,
  code       TEXT NOT NULL UNIQUE,
  name       TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS advisor_links (
  student_id   TEXT PRIMARY KEY,
  advisor_code TEXT NOT NULL,
  share        BOOLEAN NOT NULL DEFAULT false,
  linked_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS advisor_links_code_idx ON advisor_links (advisor_code);
-- One row per payment that earns a commission; paid_at is set when it is paid out.
CREATE TABLE IF NOT EXISTS advisor_commissions (
  payment_id   TEXT PRIMARY KEY,
  advisor_code TEXT NOT NULL,
  student_id   TEXT NOT NULL,
  amount       NUMERIC(10, 2) NOT NULL,
  currency     TEXT NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  paid_at      TIMESTAMPTZ
);

-- The defence sheet and review cards, written from the thesis on request and
-- kept with the version they were written from (cleared on a new upload).
ALTER TABLE theses ADD COLUMN IF NOT EXISTS study JSONB;
-- The model defence to listen to (src/demo-defense.ts); cleared with a new version.
ALTER TABLE theses ADD COLUMN IF NOT EXISTS demo JSONB;

-- Schools and faculties that buy rehearsals for a cohort, set up by hand from
-- the admin, and the students who joined with their code.
CREATE TABLE IF NOT EXISTS institutions (
  code                TEXT PRIMARY KEY,
  name                TEXT NOT NULL,
  owner_id            TEXT,
  seats               INTEGER NOT NULL,
  credits_per_student INTEGER NOT NULL,
  rubric              TEXT,
  expires_at          TIMESTAMPTZ NOT NULL,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS institution_members (
  student_id TEXT PRIMARY KEY,
  code       TEXT NOT NULL,
  joined_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS institution_members_code_idx ON institution_members (code, joined_at);

-- Camera presence for a session: the reading of a few still frames. The
-- frames themselves are never stored.
CREATE TABLE IF NOT EXISTS session_presence (
  session_id TEXT PRIMARY KEY,
  owner_id   TEXT NOT NULL,
  presence   JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- What the paid defence keeps beside the thesis: the real jury the student
-- named, the reviewers' observations read against the pages, the request for
-- a session with a real teacher, and the token of the link that lets someone
-- else pay. All of it goes with the row when the thesis is deleted.
ALTER TABLE theses ADD COLUMN IF NOT EXISTS jury JSONB;
ALTER TABLE theses ADD COLUMN IF NOT EXISTS observations JSONB;
ALTER TABLE theses ADD COLUMN IF NOT EXISTS mentor JSONB;
ALTER TABLE theses ADD COLUMN IF NOT EXISTS gift_token TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS theses_gift_token_idx ON theses (gift_token);

-- LTI 1.3: a university's own platform (Moodle, Canvas, Blackboard,
-- Brightspace), registered by hand from the admin. Its students launch Mockio
-- from their course and join the institution's cohort.
CREATE TABLE IF NOT EXISTS lti_platforms (
  id               SERIAL PRIMARY KEY,
  issuer           TEXT NOT NULL,
  client_id        TEXT NOT NULL,
  deployment_ids   TEXT[] NOT NULL DEFAULT '{}',
  auth_login_url   TEXT NOT NULL,
  auth_token_url   TEXT NOT NULL,
  jwks_url         TEXT NOT NULL,
  institution_code TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (issuer, client_id)
);
-- Who a platform's user is here, and where their grade goes.
CREATE TABLE IF NOT EXISTS lti_users (
  platform_id INTEGER NOT NULL,
  sub         TEXT NOT NULL,
  account_id  TEXT NOT NULL,
  lineitem    TEXT,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (platform_id, sub)
);
CREATE INDEX IF NOT EXISTS lti_users_account_idx ON lti_users (account_id, updated_at);

-- Universities and institutes asking to talk: the B2B form.
CREATE TABLE IF NOT EXISTS b2b_leads (
  id          BIGSERIAL PRIMARY KEY,
  name        TEXT NOT NULL,
  email       TEXT NOT NULL,
  institution TEXT NOT NULL,
  role        TEXT,
  country     TEXT,
  students    INTEGER,
  platform    TEXT,
  message     TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- How an affiliate wants to be paid: Yape, Plin, a bank transfer or PayPal.
ALTER TABLE advisors ADD COLUMN IF NOT EXISTS payout JSONB;

-- A commission on a sale that was refunded: voided from the admin, kept for
-- the record, and left out of every balance.
ALTER TABLE advisor_commissions ADD COLUMN IF NOT EXISTS voided_at TIMESTAMPTZ;
ALTER TABLE advisor_commissions ADD COLUMN IF NOT EXISTS void_reason TEXT;

-- The career the student picked over the one read off the cover: a career or
-- family id from src/careers-pe.ts, which seats the discipline's jury. Null
-- follows the cover.
ALTER TABLE theses ADD COLUMN IF NOT EXISTS career_override TEXT;

-- What the AI costs, one row per model call or voice use (see src/usage.ts).
-- cost_usd is the vendor's own figure for model calls on OpenRouter, null when
-- no price was reported, and an estimate from configured rates for voice
-- (estimated = true). Attributed to the account, the feature and, for a
-- rehearsal, its session, so a rehearsal's whole cost is one sum.
CREATE TABLE IF NOT EXISTS ai_usage (
  id                BIGSERIAL PRIMARY KEY,
  at                TIMESTAMPTZ NOT NULL DEFAULT now(),
  kind              TEXT NOT NULL,
  feature           TEXT NOT NULL,
  owner_id          TEXT,
  session_id        TEXT,
  model             TEXT,
  input_tokens      INTEGER NOT NULL DEFAULT 0,
  output_tokens     INTEGER NOT NULL DEFAULT 0,
  cache_read_tokens INTEGER NOT NULL DEFAULT 0,
  units             INTEGER NOT NULL DEFAULT 0,
  cost_usd          NUMERIC(12, 6),
  estimated         BOOLEAN NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS ai_usage_at_idx ON ai_usage (at);
CREATE INDEX IF NOT EXISTS ai_usage_session_idx ON ai_usage (session_id) WHERE session_id IS NOT NULL;

-- Each finished conversation's coaching result (see src/training/results.ts),
-- so a learner sees whether they improve at one scenario over time. Only the
-- feedback is kept, never the transcript.
CREATE TABLE IF NOT EXISTS conversation_results (
  id           BIGSERIAL PRIMARY KEY,
  owner_id     TEXT NOT NULL,
  scenario_key TEXT NOT NULL,
  title        TEXT NOT NULL,
  domain       TEXT NOT NULL,
  score        INTEGER,
  feedback     JSONB NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS conversation_results_owner_idx ON conversation_results (owner_id, scenario_key, created_at);

-- Mockio for companies (phase 0). A company is an institution of kind
-- 'company': the same code, seats and expiry, with roles and teams on its
-- members, its own approved scenarios and the practices assigned from them.
ALTER TABLE institutions ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'school';
ALTER TABLE institutions ADD COLUMN IF NOT EXISTS domain TEXT;
-- 'student' for a school's cohort; 'admin', 'manager' or 'employee' in a company.
ALTER TABLE institution_members ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'student';
ALTER TABLE institution_members ADD COLUMN IF NOT EXISTS team_id BIGINT;
ALTER TABLE institution_members ADD COLUMN IF NOT EXISTS display_name TEXT;
ALTER TABLE institution_members ADD COLUMN IF NOT EXISTS email TEXT;

CREATE TABLE IF NOT EXISTS org_teams (
  id           BIGSERIAL PRIMARY KEY,
  org_code     TEXT NOT NULL,
  name         TEXT NOT NULL,
  -- The team's invitation link; rotated when it leaks.
  invite_token TEXT UNIQUE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS org_teams_org_idx ON org_teams (org_code, created_at);

-- A company's scenario: the simulated customer, the goal, and the checklist
-- it is scored against. Only an approved one reaches employees.
CREATE TABLE IF NOT EXISTS org_scenarios (
  id          BIGSERIAL PRIMARY KEY,
  org_code    TEXT NOT NULL,
  team_id     BIGINT,
  title       TEXT NOT NULL,
  language    TEXT NOT NULL DEFAULT 'es',
  difficulty  TEXT NOT NULL DEFAULT 'normal',
  status      TEXT NOT NULL DEFAULT 'draft',
  template_id TEXT,
  scenario    JSONB NOT NULL,
  checklist   JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by  TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS org_scenarios_org_idx ON org_scenarios (org_code, updated_at);

-- A practice assigned to a team: which scenario, by when, how many tries.
CREATE TABLE IF NOT EXISTS org_assignments (
  id          BIGSERIAL PRIMARY KEY,
  org_code    TEXT NOT NULL,
  scenario_id BIGINT NOT NULL,
  team_id     BIGINT NOT NULL,
  due_at      TIMESTAMPTZ,
  attempts    INTEGER,
  created_by  TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS org_assignments_team_idx ON org_assignments (org_code, team_id, created_at);

-- A practice done for work stays in the company's space, apart from the
-- person's own history.
ALTER TABLE conversation_results ADD COLUMN IF NOT EXISTS org_code TEXT;
ALTER TABLE conversation_results ADD COLUMN IF NOT EXISTS org_scenario_id BIGINT;
CREATE INDEX IF NOT EXISTS conversation_results_org_idx ON conversation_results (org_code, created_at) WHERE org_code IS NOT NULL;

-- A company practice: one finished call by an employee on an assigned
-- scenario, with its checklist result and the transcript the manager reads.
-- No audio is ever stored. practice_id joins ai_usage.session_id for cost.
CREATE TABLE IF NOT EXISTS org_practices (
  id               BIGSERIAL PRIMARY KEY,
  org_code         TEXT NOT NULL,
  team_id          BIGINT,
  owner_id         TEXT NOT NULL,
  scenario_id      BIGINT NOT NULL,
  assignment_id    BIGINT,
  practice_id      TEXT NOT NULL UNIQUE,
  score            INTEGER NOT NULL,
  ready            BOOLEAN NOT NULL,
  words_per_minute INTEGER,
  evaluation       JSONB NOT NULL,
  transcript       JSONB NOT NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS org_practices_org_idx ON org_practices (org_code, created_at DESC);
CREATE INDEX IF NOT EXISTS org_practices_owner_idx ON org_practices (owner_id, scenario_id);

-- The /empresas form writes companies to the same table as schools.
ALTER TABLE b2b_leads ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'school';
ALTER TABLE b2b_leads ADD COLUMN IF NOT EXISTS line TEXT;

-- What a company pays (see src/org-billing.ts). A call's minutes run from
-- its start to the last thing the employee sent; a month's bill is written
-- the first time anyone looks after the month ends, in Lima time.
CREATE TABLE IF NOT EXISTS org_calls (
  practice_id TEXT PRIMARY KEY,
  org_code    TEXT NOT NULL,
  owner_id    TEXT NOT NULL,
  started_at  TIMESTAMPTZ NOT NULL,
  last_at     TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS org_calls_org_idx ON org_calls (org_code, started_at);
CREATE TABLE IF NOT EXISTS org_statements (
  id               BIGSERIAL PRIMARY KEY,
  org_code         TEXT NOT NULL,
  month            TEXT NOT NULL,
  active_employees INTEGER NOT NULL,
  minutes          INTEGER NOT NULL,
  subtotal_cents   INTEGER NOT NULL,
  igv_cents        INTEGER NOT NULL,
  total_cents      INTEGER NOT NULL,
  -- 'open', 'paid' or 'waived'.
  status           TEXT NOT NULL,
  due_at           TIMESTAMPTZ NOT NULL,
  paid_at          TIMESTAMPTZ,
  reference        TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (org_code, month)
);

-- The January pilot: one per company, its bill filed under month 'piloto'.
-- Calls during it are marked so the monthly bill leaves them out.
ALTER TABLE org_calls ADD COLUMN IF NOT EXISTS pilot BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE org_statements ADD COLUMN IF NOT EXISTS credit_cents INTEGER NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS org_pilots (
  org_code              TEXT PRIMARY KEY,
  starts_at             TIMESTAMPTZ NOT NULL,
  ends_at               TIMESTAMPTZ NOT NULL,
  statement_id          BIGINT NOT NULL,
  credited_statement_id BIGINT
);
