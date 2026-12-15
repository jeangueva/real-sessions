import type { NavigateFunction } from "react-router-dom";
import { resumeAudio } from "@/lib/audio-level";
import { primeVoiceUnlock } from "@/lib/voice";
import { thesisPath } from "@/lib/spaces";

/**
 * One click, one rehearsal.
 *
 * A `Launch` is everything a rehearsal needs to start without another
 * question: the plan the server made from what was typed, or a card from the
 * popular row. `launch` turns it into the navigation that starts it, and the
 * screen it lands on starts on its own (`autostart`): the interview goes
 * straight to the call, a conversation starts its partner, a thesis defence
 * starts its jury as soon as the panel is loaded.
 *
 * It must be called from the click itself: the browser only lets audio and
 * speech start inside a user gesture, so they are unlocked here, before any
 * navigation or network wait.
 */

export type Language = "en" | "es" | "fr" | "pt";

export interface ConversationScenario {
  domain: "education" | "professional";
  title: string;
  role: string;
  brief: string;
  goal: string;
}

/**
 * What "Adjust" can change, all optional: the screen's own defaults stand for
 * anything left alone, so the one-click path never has to pass any of it.
 */
export interface LaunchSettings {
  language?: Language;
  difficulty?: "easy" | "normal" | "hard";
  /** The model tier for a conversation; "free" only when the server offers it. */
  tier?: "standard" | "free";
}

/** A thesis jury's own words for the same three levels. */
const DEFENSE_DIFFICULTY = { easy: "calentamiento", normal: "estandar", hard: "exigente" } as const;

export type Launch =
  | { kind: "defense" }
  | { kind: "interview"; role: string; company: string; jobPosting: string; language: Language }
  | { kind: "conversation"; scenario: ConversationScenario }
  | { kind: "catalogue"; domain: "education" | "professional"; id: string }
  | { kind: "case"; id: string };

/** The plan as the server returns it from POST /api/training/plan. */
export type Plan =
  | { kind: "defense"; title: string; avatars: string[]; language?: Language }
  | { kind: "interview"; title: string; avatars: string[]; language: Language; role: string; company: string; jobPosting: string }
  | { kind: "conversation"; title: string; avatars: string[]; language: Language; scenario: ConversationScenario };

export function launchOf(plan: Plan): Launch {
  if (plan.kind === "defense") return { kind: "defense" };
  if (plan.kind === "interview") {
    return { kind: "interview", role: plan.role, company: plan.company, jobPosting: plan.jobPosting, language: plan.language };
  }
  return { kind: "conversation", scenario: plan.scenario };
}

const BCP47: Record<Language, string> = { es: "es-PE", en: "en-US", pt: "pt-BR", fr: "fr-FR" };

/** Where a launch goes and what it carries, separate from the side effects. */
export function launchTarget(launch: Launch, settings: LaunchSettings = {}): { to: string; state?: Record<string, unknown> } {
  // Only what was chosen travels; an absent key keeps the screen's default.
  const chosen = {
    ...(settings.language ? { language: settings.language } : {}),
    ...(settings.difficulty ? { difficulty: settings.difficulty } : {}),
    ...(settings.tier ? { tier: settings.tier } : {}),
  };
  switch (launch.kind) {
    case "defense":
      return {
        to: thesisPath("ensayar"),
        state: {
          autostart: true,
          ...(settings.language ? { language: settings.language } : {}),
          ...(settings.difficulty ? { difficulty: DEFENSE_DIFFICULTY[settings.difficulty] } : {}),
        },
      };
    case "interview": {
      const language = settings.language ?? launch.language;
      return {
        to: "/app/session",
        state: {
          company: launch.company,
          role: launch.role,
          stage: "Behavioral",
          stages: [],
          language,
          bcp47: BCP47[language],
          mode: "practice",
          jobPosting: launch.jobPosting,
          // The interview's own hard mode: it interrupts and pushes back.
          ...(settings.difficulty === "hard" ? { pressure: true } : {}),
        },
      };
    }
    case "conversation":
      return { to: `/app/training/${launch.scenario.domain}`, state: { custom: launch.scenario, autostart: true, ...chosen } };
    case "catalogue":
      return { to: `/app/training/${launch.domain}?id=${encodeURIComponent(launch.id)}`, state: { autostart: true, ...chosen } };
    case "case":
      return { to: `/app/intuition?id=${encodeURIComponent(launch.id)}` };
  }
}

export function launch(navigate: NavigateFunction, target: Launch, settings: LaunchSettings = {}): void {
  resumeAudio();
  primeVoiceUnlock();
  const { to, state } = launchTarget(target, settings);
  navigate(to, state ? { state } : undefined);
}
