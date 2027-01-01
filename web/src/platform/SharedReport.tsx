import { HOMES } from "@/lib/homes";
import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Action, MonoLabel, FadeRise, Meter, Panel, PopIn, ScoreRing } from "@/design-system";
import { useT } from "@/hooks/useLocale";
import { track } from "@/lib/analytics";
import type { Evaluation } from "@/lib/evaluation";
import type { SessionMetrics } from "@/lib/api";
import { useThesisT } from "@/lib/thesis-copy";
import { ActaCard } from "./ActaCard";

/**
 * A report somebody else shared, read by somebody who may never have been
 * here.
 *
 * Outside the app shell, which is the point: the shell redirects anyone
 * without a session to sign in, and the reader of this page has no session and
 * no reason to want one yet. They were sent a link by a friend preparing for
 * an interview.
 *
 * So the page has two audiences and they want opposite things. The person who
 * shared it wants their result shown properly — the score, the language notes,
 * what to fix. The person reading it has never heard of this product and will
 * decide in about four seconds whether it is worth their attention. The report
 * comes first and the invitation goes at the bottom, in that order, because a
 * page that sells before it shows is a page the first audience stops sharing.
 *
 * What arrives is only what `publicReport` in the server puts in the response:
 * no transcript, no owner, no session id. This file cannot show more than that
 * even by accident, which is deliberate — the alternative was handing a public
 * page the same session object the owner's own screen gets.
 */

/** Exactly the server's public shape. Narrower than a session, on purpose. */
interface SharedReport {
  company: string;
  role: string;
  stage: string;
  completedAt: string | null;
  score: number | null;
  evaluation: Evaluation | null;
  metrics: SessionMetrics | null;
}

export function SharedReport() {
  const t = useT();
  const { token = "" } = useParams();
  const [report, setReport] = useState<SharedReport | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "missing">("loading");

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const response = await fetch(`/api/shared/${encodeURIComponent(token)}`);
        if (!response.ok) throw new Error("not available");
        const body = (await response.json()) as { report: SharedReport };
        if (!live) return;
        setReport(body.report);
        setState("ready");
        // The one event worth counting here. A shared link is the only way
        // somebody arrives at this product without being sent by us, so
        // knowing whether these are read at all decides whether the feature
        // earns the screen it takes.
        track("shared report viewed");
      } catch {
        if (live) setState("missing");
      }
    })();
    return () => {
      live = false;
    };
  }, [token]);

  if (state === "loading") {
    return <main className="min-h-dvh bg-surface-base" aria-busy="true" />;
  }

  if (state === "missing" || !report?.evaluation) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-surface-base px-6">
        <Panel variant="raised" className="flex w-full max-w-md flex-col gap-5 p-8">
          <h1 className="text-title font-semibold text-cream-bright">
            {t("shared.goneTitle")}
          </h1>
          {/* Not "wrong link". It may have been taken down on purpose, and
              the reader cannot tell the difference — nor should they. */}
          <p className="text-sm leading-relaxed text-cream-dim">{t("shared.goneBody")}</p>
          <Link to={HOMES.people}>
            <Action>{t("shared.cta")}</Action>
          </Link>
        </Panel>
      </main>
    );
  }

  const { evaluation } = report;
  if (evaluation.acta) return <SharedDefense report={report} acta={evaluation.acta} />;
  const when = report.completedAt
    ? new Date(report.completedAt).toLocaleDateString(undefined, {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : "";

  return (
    <main className="min-h-dvh bg-surface-base px-4 py-10 sm:px-6">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
        <FadeRise>
          <div className="flex flex-col gap-2">
            <h1 className="text-balance text-headline font-semibold text-cream-bright">
              {t("shared.title", { role: report.role, company: report.company })}
            </h1>
            <p className="text-sm text-cream-dim">
              {[report.stage, when].filter(Boolean).join(" · ")}
            </p>
          </div>
        </FadeRise>

        <div className="grid gap-4 lg:grid-cols-3">
          <FadeRise delay={0.05} className="lg:col-span-1">
            <Panel variant="raised" className="flex h-full flex-col gap-6 p-6">
              <MonoLabel>{t("feedback.overall")}</MonoLabel>
              {/* The same ring and the same Mocki the candidate saw: a
                  shared report is the product's shop window, so it looks
                  like the moment it records rather than a spreadsheet. */}
              <div className="flex items-center gap-4">
                <ScoreRing value={evaluation.overall_score_percentage} size={132}>
                  <span className="block text-4xl font-bold leading-none tabular-nums text-cream-bright">
                    {evaluation.overall_score_percentage}
                    <span className="text-lg font-semibold text-cream-faint">%</span>
                  </span>
                </ScoreRing>
                <PopIn delay={0.5}>
                  <img
                    src={`/avatars/level-${evaluation.overall_score_percentage >= 80 ? 6 : evaluation.overall_score_percentage >= 50 ? 5 : 4}.png`}
                    alt=""
                    width={64}
                    height={64}
                    className="h-16 w-16 drop-shadow-[0_6px_10px_rgb(0_0_0/0.12)]"
                  />
                </PopIn>
              </div>
              <div className="flex flex-col gap-4">
                <Meter
                  label={t("feedback.vocabulary")}
                  value={evaluation.vocabulary_feedback.score_out_of_10}
                  max={10}
                  suffix="/10"
                />
                <Meter
                  label={t("feedback.structure")}
                  value={evaluation.structure_feedback.score_out_of_10}
                  max={10}
                  suffix="/10"
                />
              </div>
            </Panel>
          </FadeRise>

          <FadeRise delay={0.1} className="lg:col-span-2">
            <Panel className="flex h-full flex-col gap-6 p-6">
              <div>
                <MonoLabel>{t("feedback.worked")}</MonoLabel>
                <ul className="mt-3 flex flex-col gap-3">
                  {evaluation.strengths.map((item) => (
                    <li key={item} className="text-sm leading-relaxed text-cream-bright">
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="border-t border-line pt-6">
                <MonoLabel>{t("feedback.toFix")}</MonoLabel>
                <ul className="mt-3 flex flex-col gap-3">
                  {evaluation.areas_for_improvement.map((item) => (
                    <li key={item} className="text-sm leading-relaxed text-cream-dim">
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </Panel>
          </FadeRise>

          <FadeRise delay={0.15} className="lg:col-span-2">
            <Panel className="flex h-full flex-col gap-5 p-6">
              <MonoLabel>{t("feedback.language")}</MonoLabel>
              <div>
                <p className="text-xs text-cream-faint">{t("feedback.usedWell")}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {evaluation.vocabulary_feedback.good_usage.map((word) => (
                    <span
                      key={word}
                      className="rounded-full bg-surface-lift px-3 py-1 text-xs font-medium text-cream-bright"
                    >
                      {word}
                    </span>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-xs text-cream-faint">{t("feedback.corrections")}</p>
                <ul className="mt-2 flex flex-col gap-2">
                  {evaluation.vocabulary_feedback.missed_opportunities_or_errors.map(
                    (item) => (
                      <li key={item} className="text-sm text-cream-dim">
                        {item}
                      </li>
                    ),
                  )}
                </ul>
              </div>
            </Panel>
          </FadeRise>

          <FadeRise delay={0.2} className="lg:col-span-1">
            <Panel className="flex h-full flex-col gap-4 p-6">
              <MonoLabel>{t("feedback.structure")}</MonoLabel>
              <p className="text-sm leading-relaxed text-cream-dim">
                {evaluation.structure_feedback.feedback_text}
              </p>
            </Panel>
          </FadeRise>
        </div>

        {/* The invitation, last. A reader who scrolled this far has read
            somebody's whole interview report and knows what the product does
            better than any headline could tell them. */}
        <FadeRise delay={0.25}>
          <Panel variant="raised" className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-1">
              <p className="text-sm text-cream-bright">{t("shared.ctaTitle")}</p>
              <p className="text-xs text-cream-faint">{t("shared.ctaBody")}</p>
            </div>
            <Link to={HOMES.people} className="shrink-0">
              <Action>{t("shared.cta")}</Action>
            </Link>
          </Panel>
        </FadeRise>
      </div>
    </main>
  );
}

/**
 * A thesis defence, shared — usually by the student who ran a group's
 * rehearsal, to a classmate who was in the call.
 *
 * The jury's record is the report, so it is what this page shows. Opened
 * from a member's own link (`?integrante=`), it starts with that member's
 * grade and what the jury said about them, and their row in the record is
 * marked: the first thing they look for is their own part.
 */
function SharedDefense({
  report,
  acta,
}: {
  report: SharedReport;
  acta: NonNullable<Evaluation["acta"]>;
}) {
  const tt = useThesisT();
  const [params] = useSearchParams();
  const asked = params.get("integrante") ?? "";
  const member = acta.members?.find((entry) => entry.name === asked) ?? null;
  const grade = (value: number) => new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(value);

  return (
    <main className="min-h-dvh bg-surface-base px-4 py-10 sm:px-6">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
        <FadeRise>
          <div className="flex flex-col gap-2">
            <h1 className="text-balance text-headline font-semibold text-cream-bright">
              {tt("sharedDefenseTitle", { university: report.company })}
            </h1>
          </div>
        </FadeRise>

        {member && (
          <FadeRise delay={0.05}>
            <Panel variant="raised" className="flex gap-4 p-6 sm:p-8">
              <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-accent text-2xl font-bold tabular-nums text-accent-ink">
                {grade(member.grade)}
              </span>
              <div className="min-w-0">
                <h2 className="text-lg font-semibold text-cream-bright">{tt("sharedYourPart", { name: member.name })}</h2>
                <p className="mt-1 text-base leading-relaxed text-cream">{member.feedback}</p>
              </div>
            </Panel>
          </FadeRise>
        )}

        <FadeRise delay={0.1}>
          <ActaCard acta={acta} publicView {...(member ? { highlight: member.name } : {})} />
        </FadeRise>

        <FadeRise delay={0.15}>
          <Panel variant="raised" className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-1">
              <p className="text-sm text-cream-bright">{tt("sharedCtaTitle")}</p>
              <p className="text-xs text-cream-faint">{tt("sharedCtaBody")}</p>
            </div>
            <Link to={HOMES.people} className="shrink-0">
              <Action>{tt("sharedCta")}</Action>
            </Link>
          </Panel>
        </FadeRise>
      </div>
    </main>
  );
}
