import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { stubApi } from "./support/render";
import { WorkspaceHome } from "@/platform/WorkspaceHome";
import { indexFor } from "@/platform/useHomeCatalogue";
import { customPath, type SearchItem } from "@/lib/search";

const CATALOGUE = {
  scenarios: [
    { id: "oral-exam-question", domain: "education", title: "Clarify an ambiguous oral exam question", role: "An examiner", brief: "A broad question.", goal: "Answer it." },
    { id: "advisor-scope", domain: "education", title: "Negotiate thesis scope with your advisor", role: "An advisor", brief: "Six weeks left.", goal: "Protect the date." },
    { id: "founder-no", domain: "professional", title: "Say no to a founder", role: "A founder", brief: "Launch on Friday.", goal: "Hold the line." },
    { id: "family-money", domain: "professional", personal: true, title: "A family request for money", role: "A relative", brief: "Recurring help.", goal: "Set a limit." },
  ],
  cultures: [],
  intuition: [{ id: "case-d", kind: "hypotheses", title: "Sign-up friction before checkout", prompt: "Buyers abandon at sign-up.", options: ["a", "b", "c"] }],
};

function stub() {
  stubApi({
    "/api/training/catalogue": CATALOGUE,
    "/api/catalogue": { roles: [{ id: "pm", label: "Product Manager", focus: "discovery" }], companies: [] },
  });
}

function Where() {
  const location = useLocation();
  return <p data-testid="where">{location.pathname + location.search + JSON.stringify(location.state ?? null)}</p>;
}

function renderHome(plan?: unknown, thesis: unknown = null) {
  stubApi({
    "/api/training/catalogue": CATALOGUE,
    "/api/catalogue": { roles: [{ id: "pm", label: "Product Manager", focus: "discovery" }], companies: [] },
    "/api/thesis": { thesis },
    ...(plan ? { "/api/training/plan": { plan } } : {}),
  });
  return render(
    <MemoryRouter initialEntries={["/app/professional"]}>
      <WorkspaceHome space="career" />
      <Routes>
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("workspace home", () => {
  it("is one box to describe a rehearsal, with popular scenarios under it", async () => {
    renderHome();
    expect(screen.getByRole("heading", { name: "What do you want to rehearse?" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "What do you want to rehearse?" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Popular scenarios" })).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: /Say no to a founder/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Thesis defence rehearsal/ })).toBeInTheDocument();
  });

  it("starts a popular scenario with one click", async () => {
    renderHome();
    fireEvent.click(await screen.findByRole("button", { name: /Say no to a founder/ }));
    expect(screen.getByTestId("where")).toHaveTextContent('/app/training/professional?id=founder-no{"autostart":true}');
  });

  it("turns what was typed into one card, and one click starts it", async () => {
    renderHome({ kind: "interview", title: "Product Manager interview at Yape", avatars: ["Interviewer"], language: "es", role: "Product Manager", company: "Yape", jobPosting: "" });
    fireEvent.change(screen.getByRole("textbox", { name: "What do you want to rehearse?" }), { target: { value: "PM interview at Yape" } });
    fireEvent.click(screen.getByRole("button", { name: "Prepare rehearsal" }));
    expect(await screen.findByRole("heading", { name: "Product Manager interview at Yape" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(screen.getByTestId("where")).toHaveTextContent('/app/session');
    expect(screen.getByTestId("where")).toHaveTextContent('"company":"Yape","role":"Product Manager"');
  });

  it("asks for the thesis before a defence it has not read", async () => {
    renderHome({ kind: "defense", title: "Thesis defence rehearsal", avatars: [], language: "es" });
    fireEvent.change(screen.getByRole("textbox", { name: "What do you want to rehearse?" }), { target: { value: "my defence" } });
    fireEvent.click(screen.getByRole("button", { name: "Prepare rehearsal" }));
    await screen.findByRole("heading", { name: "Thesis defence rehearsal", level: 2 });
    expect(screen.getAllByRole("button", { name: "Attach thesis (PDF)" }).length).toBeGreaterThan(1);
    expect(screen.queryByRole("button", { name: "Start" })).not.toBeInTheDocument();
  });
});

describe("workspace search scope", () => {
  const items: SearchItem[] = [
    { id: "a", kind: "scenario", title: "Thesis", subtitle: "", to: "/a", space: "defense" },
    { id: "b", kind: "scenario", title: "Founder", subtitle: "", to: "/b", space: "career" },
    { id: "c", kind: "section", title: "Settings", subtitle: "", to: "/c" },
  ];

  it("keeps each workspace's items and the shared screens", () => {
    expect(indexFor(items, "defense").map((item) => item.id)).toEqual(["a", "c"]);
    expect(indexFor(items, "career").map((item) => item.id)).toEqual(["b", "c"]);
  });

  it("sends a made-to-measure rehearsal to the workspace it was asked from", () => {
    expect(customPath("pedir más tiempo", "defense")).toBe("/app/training/custom?q=pedir%20m%C3%A1s%20tiempo&domain=education");
    expect(customPath("", "career")).toBe("/app/training/custom?domain=professional");
  });
});
