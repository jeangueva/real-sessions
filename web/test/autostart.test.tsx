import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { TrainingConversations } from "@/platform/TrainingConversations";
import { stubApi } from "./support/render";

describe("one-click start on the conversation screen", () => {
  /** Calls made from here on, so earlier tests' calls do not count. */
  let since = 0;
  beforeEach(() => {
    since = vi.mocked(fetch).mock.calls.length;
  });
  const calls = () => vi.mocked(fetch).mock.calls.slice(since);
  it("starts the chosen scenario's partner on arrival, once", async () => {
    stubApi({
      "/api/training/catalogue": {
        scenarios: [
          { id: "engineering-scope", domain: "professional", title: "Negotiate engineering scope", role: "A product lead", brief: "One sprint.", goal: "Agree exclusions." },
          { id: "founder-no", domain: "professional", title: "Say no to a founder", role: "A founder", brief: "Launch Friday.", goal: "Hold the line." },
        ],
        cultures: [{ id: "latam", label: "Latin America", detail: "" }],
      },
      "/api/training/conversations": { token: "t", messages: [{ role: "assistant", text: "So, Friday?" }], answers: 0, maxAnswers: 8, complete: false },
    });
    render(
      <MemoryRouter initialEntries={[{ pathname: "/app/training/professional", search: "?id=founder-no", state: { autostart: true } }]}>
        <TrainingConversations domain="professional" />
      </MemoryRouter>,
    );
    expect(await screen.findByText("So, Friday?")).toBeInTheDocument();
    const starts = calls().filter(([url]) => String(url) === "/api/training/conversations");
    expect(starts).toHaveLength(1);
    expect(JSON.parse(String((starts[0]![1] as RequestInit).body))).toMatchObject({ scenarioId: "founder-no" });
  });

  it("waits for a click when it was not sent with one", async () => {
    stubApi({
      "/api/training/catalogue": {
        scenarios: [{ id: "founder-no", domain: "professional", title: "Say no to a founder", role: "A founder", brief: "Launch Friday.", goal: "Hold the line." }],
        cultures: [],
      },
    });
    render(
      <MemoryRouter initialEntries={["/app/training/professional?id=founder-no"]}>
        <TrainingConversations domain="professional" />
      </MemoryRouter>,
    );
    await waitFor(() => expect(calls().length).toBeGreaterThan(0));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(calls().some(([url]) => String(url) === "/api/training/conversations")).toBe(false);
  });
});
