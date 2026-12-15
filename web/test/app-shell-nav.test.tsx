import { afterEach, describe, expect, it } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AppShell } from "@/platform/AppShell";
import { SPACE_KEY } from "@/lib/spaces";
import { stubApi } from "./support/render";

afterEach(() => localStorage.removeItem(SPACE_KEY));

function renderShell(path: string) {
  stubApi({
    "/api/auth/me": { kind: "user", email: "ana@example.com", emailVerified: true },
    "/api/plan": { plan: "free", capabilities: {}, reviewer: false },
    "/api/preferences": { preferences: { candidateName: "Ana" } },
  });
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/app" element={<AppShell />}>
          <Route path="*" element={<p>screen</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

describe("app navigation", () => {
  it("has three places, and the thesis's screens as tabs once inside it", async () => {
    renderShell("/app/tesis/diagnostico");
    const bar = (await screen.findAllByRole("navigation", { name: "Sections" }))[0]!;
    expect(within(bar).getAllByRole("link").map((link) => link.textContent)).toEqual(["Home", "My thesis", "My sessions"]);
    expect(within(bar).getByRole("link", { name: "My thesis" })).toHaveAttribute("aria-current", "page");

    const tabs = screen.getByRole("navigation", { name: "My thesis" });
    expect(within(tabs).getAllByRole("link")).toHaveLength(6);
    expect(within(tabs).getByRole("link", { name: /Diagnosis/ })).toHaveAttribute("aria-current", "page");
  });

  it("is the same for everyone: no workspace switch and no second search", async () => {
    renderShell("/app");
    const bar = (await screen.findAllByRole("navigation", { name: "Sections" }))[0]!;
    expect(within(bar).getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
    expect(screen.queryByRole("link", { name: "Professional" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Search" })).not.toBeInTheDocument();
  });

  it("counts a report as part of My sessions", async () => {
    renderShell("/app/feedback");
    const bar = (await screen.findAllByRole("navigation", { name: "Sections" }))[0]!;
    expect(within(bar).getByRole("link", { name: "My sessions" })).toHaveAttribute("aria-current", "page");
    expect(screen.queryByRole("navigation", { name: "My thesis" })).not.toBeInTheDocument();
  });

  it("keeps applications, context and settings one tap away in the account menu", async () => {
    renderShell("/app");
    fireEvent.click(await screen.findByRole("button", { name: "Settings" }));
    for (const name of ["Applications", "Your context", "Settings"]) {
      expect(screen.getByRole("link", { name })).toBeInTheDocument();
    }
  });
});
