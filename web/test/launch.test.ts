import { describe, expect, it } from "vitest";
import { launchOf, launchTarget } from "@/lib/launch";

describe("one-click launch", () => {
  it("sends each kind of rehearsal to the screen that starts it on its own", () => {
    expect(launchTarget({ kind: "defense" })).toEqual({ to: "/app/tesis/ensayar", state: { autostart: true } });
    expect(launchTarget({ kind: "catalogue", domain: "education", id: "advisor-scope" })).toEqual({
      to: "/app/training/education?id=advisor-scope",
      state: { autostart: true },
    });
    const scenario = { domain: "professional" as const, title: "Raise", role: "A manager", brief: "Two years in the role.", goal: "Agree a date." };
    expect(launchTarget({ kind: "conversation", scenario })).toEqual({
      to: "/app/training/professional",
      state: { custom: scenario, autostart: true },
    });
  });

  it("goes straight to the call for an interview, in the plan's language", () => {
    const target = launchTarget(
      launchOf({ kind: "interview", title: "PM", avatars: [], language: "es", role: "Product Manager", company: "Yape", jobPosting: "ad" }),
    );
    expect(target.to).toBe("/app/session");
    expect(target.state).toMatchObject({ company: "Yape", role: "Product Manager", language: "es", bcp47: "es-PE", mode: "practice", jobPosting: "ad" });
  });
});
