import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { TrainingConversations } from "@/platform/TrainingConversations";
import { ConversationProgress } from "@/platform/ConversationProgress";
import { WorkspaceHome } from "@/platform/WorkspaceHome";
import { launchTarget } from "@/lib/launch";
import { stubApi } from "./support/render";

const CATALOGUE = {
  scenarios: [{ id: "founder-no", domain: "professional", title: "Say no to a founder", role: "A founder", brief: "Launch Friday.", goal: "Hold the line." }],
  cultures: [{ id: "latam", label: "Latin America", detail: "" }],
  intuition: [],
  tiers: ["standard", "free"],
};

function Where() {
  const location = useLocation();
  return <p data-testid="where">{location.pathname + location.search + JSON.stringify(location.state ?? null)}</p>;
}

describe("feedback, hints and progress in a conversation", () => {
  it("gives a hint on demand, then a score with the last attempt's next to it", async () => {
    stubApi({
      "/api/training/catalogue": CATALOGUE,
      "/api/training/conversations/hint": { hint: "Ask what breaks if payments fail." },
      "/api/training/conversations/answer": { token: "t2", messages: [{ role: "assistant", text: "Friday?" }, { role: "user", text: "No." }, { role: "assistant", text: "Why?" }], answers: 1, maxAnswers: 8, complete: false },
      "/api/training/conversations/feedback": {
        feedback: { score: 78, summary: "Clear limit.", strengths: ["Named the risk."], improvements: ["Offer a date."], suggestedReply: "Pilot first.", nextPractice: "Hold it twice." },
        history: [{ score: 55 }, { score: 78 }],
      },
      "/api/training/conversations": { token: "t", messages: [{ role: "assistant", text: "Friday?" }], answers: 0, maxAnswers: 8, complete: false },
    });
    render(
      <MemoryRouter initialEntries={[{ pathname: "/app/training/professional", search: "?id=founder-no", state: { autostart: true } }]}>
        <TrainingConversations domain="professional" />
      </MemoryRouter>,
    );
    await screen.findByText("Friday?");
    fireEvent.click(screen.getByRole("button", { name: /Give me a hint/ }));
    expect(await screen.findByText("Ask what breaks if payments fail.")).toBeInTheDocument();

    fireEvent.change(screen.getByRole("textbox"), { target: { value: "No." } });
    fireEvent.click(screen.getByRole("button", { name: /Send/ }));
    await screen.findByText("Why?");
    // The hint was for the reply already sent.
    expect(screen.queryByText("Ask what breaks if payments fail.")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Get coaching feedback/ }));
    expect(await screen.findByText("78")).toBeInTheDocument();
    expect(screen.getByText(/Last time 55 → now 78/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Rehearse again/ })).toBeInTheDocument();
  });
});

describe("adjusting before one click", () => {
  it("carries the chosen difficulty and model to the conversation", async () => {
    stubApi({
      "/api/training/catalogue": CATALOGUE,
      "/api/catalogue": { roles: [], companies: [] },
      "/api/thesis": { thesis: null },
      "/api/training/plan": {
        plan: { kind: "conversation", title: "Ask for a raise", avatars: ["Your manager"], language: "en", scenario: { domain: "professional", title: "Ask for a raise", role: "A manager", brief: "Two years in.", goal: "Agree a date." } },
      },
    });
    render(
      <MemoryRouter initialEntries={["/app/professional"]}>
        <WorkspaceHome space="career" />
        <Routes>
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByRole("textbox", { name: "What do you want to rehearse?" }), { target: { value: "ask for a raise" } });
    fireEvent.click(screen.getByRole("button", { name: "Prepare rehearsal" }));
    await screen.findByRole("heading", { name: "Ask for a raise" });
    // Folded until asked for.
    expect(screen.queryByRole("button", { name: "Hard" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Adjust" }));
    fireEvent.click(screen.getByRole("button", { name: "Hard" }));
    fireEvent.click(await screen.findByRole("button", { name: "Free (slower)" }));
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(screen.getByTestId("where")).toHaveTextContent('"difficulty":"hard","tier":"free"');
  });

  it("maps difficulty onto each rehearsal's own levels", () => {
    expect(launchTarget({ kind: "defense" }, { difficulty: "hard" }).state).toMatchObject({ difficulty: "exigente" });
    expect(launchTarget({ kind: "interview", role: "PM", company: "", jobPosting: "", language: "es" }, { difficulty: "hard", language: "en" }).state).toMatchObject({ pressure: true, language: "en", bcp47: "en-US" });
    expect(launchTarget({ kind: "defense" }).state).toEqual({ autostart: true });
  });
});

describe("conversation progress", () => {
  it("lists each scenario with its last and best score, and repeats one in one click", async () => {
    stubApi({
      "/api/training/progress": {
        scenarios: [
          { scenarioKey: "founder-no", title: "Say no to a founder", domain: "professional", attempts: 3, last: 78, best: 81 },
          { scenarioKey: "custom:pedir un aumento", title: "Pedir un aumento", domain: "professional", attempts: 1, last: 60, best: 60 },
        ],
      },
    });
    render(
      <MemoryRouter initialEntries={["/app/progress"]}>
        <ConversationProgress />
        <Routes>
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByText("Say no to a founder")).toBeInTheDocument();
    expect(screen.getByText("3 attempts")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /Repeat/ })).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: /Repeat/ }));
    expect(screen.getByTestId("where")).toHaveTextContent('/app/training/professional?id=founder-no{"autostart":true}');
  });

  it("shows nothing before the first result", async () => {
    stubApi({ "/api/training/progress": { scenarios: [] } });
    const { container } = render(
      <MemoryRouter>
        <ConversationProgress />
      </MemoryRouter>,
    );
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(container).toBeEmptyDOMElement();
  });
});
