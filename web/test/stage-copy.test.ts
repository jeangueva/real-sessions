import { describe, expect, it } from "vitest";
import { STAGES } from "../../src/stages";
import { stageNames, stageWords } from "@/lib/stage-copy";

/**
 * The picker rewords the server's rounds by id, and past sessions by label.
 * A round added or renamed on the server would silently show recruiter jargon
 * again; this is what notices.
 */
describe("round names", () => {
  const offered = STAGES.filter((stage) => stage.phase !== "thesis");

  it.each(["es", "en", "pt", "fr"])("rewords every round the picker offers, in %s", (locale) => {
    for (const stage of offered) {
      const words = stageWords(locale, stage);
      expect(words.summary, stage.id).not.toBe("");
      // The stored label finds the same name, so history matches the picker.
      expect(stageNames(locale, stage.label), stage.id).toBe(words.label);
    }
  });

  it("gives every round of a language its own name", () => {
    for (const locale of ["es", "en", "pt", "fr"]) {
      const labels = offered.map((stage) => stageWords(locale, stage).label);
      expect(new Set(labels).size).toBe(labels.length);
    }
  });

  it("rewords combined rounds and leaves unknown ones alone", () => {
    expect(stageNames("es", "Behavioral + Salary negotiation")).toBe("Preguntas sobre tu experiencia + Negociar el sueldo");
    expect(stageNames("es", "Sustentación de tesis")).toBe("Sustentación de tesis");
  });
});
