import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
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

function renderHome(plan?: unknown, thesis: unknown = null, preferences: unknown = { onboarded: true }) {
  stubApi({
    "/api/preferences": { preferences },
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
    expect((await screen.findAllByRole("button", { name: /Say no to a founder/ })).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("button", { name: /Thesis defence rehearsal/ }).length).toBeGreaterThan(0);
  });

  it("groups the catalogue into rows by kind", async () => {
    renderHome();
    expect(await screen.findByRole("heading", { name: "Academic scenarios" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Work scenarios" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Personal and family" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "For you" })).not.toBeInTheDocument();
  });

  it("adds rows for the learner's role, degree and favourites", async () => {
    renderHome(undefined, null, { onboarded: true, defaultRole: "Data analyst", career: "Economics", favourites: ["personal:money"], practiceLanguage: "de" });
    expect(await screen.findByRole("heading", { name: "Interviews for Data analyst" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "For Economics students" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "For you" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^Data analyst/ }));
    expect(screen.getByTestId("where")).toHaveTextContent('"role":"Data analyst"');
    expect(screen.getByTestId("where")).toHaveTextContent('"language":"de"');
  });

  it("asks the sign-up questions once, and every one can be skipped", async () => {
    renderHome(undefined, null, { onboarded: false });
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Skip all/ }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    const put = vi.mocked(fetch).mock.calls.findLast(([, init]) => (init as RequestInit | undefined)?.method === "PUT");
    expect(JSON.parse(String((put?.[1] as RequestInit).body))).toEqual({ onboarded: true });
  });

  it("saves what was answered in the sign-up questions", async () => {
    renderHome(undefined, null, { onboarded: false });
    const dialog = within(await screen.findByRole("dialog"));
    fireEvent.click(dialog.getByRole("button", { name: "Next" }));
    fireEvent.click(dialog.getByRole("button", { name: "Deutsch" }));
    fireEvent.click(dialog.getByRole("button", { name: "Next" }));
    fireEvent.click(dialog.getByRole("button", { name: /^Academic/ }));
    fireEvent.click(dialog.getByRole("button", { name: "Done" }));
    const put = vi.mocked(fetch).mock.calls.findLast(([, init]) => (init as RequestInit | undefined)?.method === "PUT");
    expect(JSON.parse(String((put?.[1] as RequestInit).body))).toEqual({ practiceLanguage: "de", favourites: ["academic"], onboarded: true });
  });

  it("starts a popular scenario with one click", async () => {
    renderHome();
    fireEvent.click((await screen.findAllByRole("button", { name: /Say no to a founder/ }))[0]!);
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

  it("prepares an interview from a job ad's link", async () => {
    renderHome({ kind: "interview", title: "Designer at Acme", avatars: ["Interviewer"], language: "en", role: "Designer", company: "Acme", jobPosting: "We are hiring." });
    fireEvent.click(screen.getByRole("button", { name: "Job ad URL" }));
    expect(screen.getByRole("button", { name: "Prepare rehearsal" })).toBeDisabled();
    fireEvent.change(screen.getByRole("textbox", { name: "Job ad URL" }), { target: { value: "jobs.acme.com/1" } });
    fireEvent.click(screen.getByRole("button", { name: "Prepare rehearsal" }));
    await screen.findByRole("heading", { name: "Designer at Acme" });
    const sent = vi.mocked(fetch).mock.calls.findLast(([url]) => String(url).endsWith("/api/training/plan"));
    expect(JSON.parse(String((sent?.[1] as RequestInit).body))).toEqual({ url: "jobs.acme.com/1", language: "en" });
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(screen.getByTestId("where")).toHaveTextContent('"jobPosting":"We are hiring."');
  });

  it("reads a lone link typed in the box as a job ad, and gives the box back", async () => {
    renderHome({ kind: "interview", title: "Designer at Acme", avatars: [], language: "en", role: "Designer", company: "Acme", jobPosting: "x" });
    const box = () => screen.getByRole("textbox", { name: "What do you want to rehearse?" });
    fireEvent.change(box(), { target: { value: "https://jobs.acme.com/1" } });
    fireEvent.click(screen.getByRole("button", { name: "Job ad URL" }));
    expect(screen.getByRole("textbox", { name: "Job ad URL" })).toHaveValue("https://jobs.acme.com/1");
    fireEvent.click(screen.getByRole("button", { name: "Remove link" }));
    expect(box()).toHaveValue("https://jobs.acme.com/1");
    fireEvent.click(screen.getByRole("button", { name: "Prepare rehearsal" }));
    await screen.findByRole("heading", { name: "Designer at Acme" });
    const sent = vi.mocked(fetch).mock.calls.findLast(([url]) => String(url).endsWith("/api/training/plan"));
    expect(JSON.parse(String((sent?.[1] as RequestInit).body))).toHaveProperty("url", "https://jobs.acme.com/1");
  });

  it("asks for the thesis before a defence it has not read", async () => {
    renderHome({ kind: "defense", title: "Thesis defence rehearsal", avatars: [], language: "es" });
    fireEvent.change(screen.getByRole("textbox", { name: "What do you want to rehearse?" }), { target: { value: "my defence" } });
    fireEvent.click(screen.getByRole("button", { name: "Prepare rehearsal" }));
    await screen.findByRole("heading", { name: "Thesis defence rehearsal", level: 2 });
    expect(screen.getAllByRole("button", { name: "Attach thesis" }).length).toBeGreaterThan(1);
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
