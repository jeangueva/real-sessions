import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { stubApi } from "./support/render";

/** Personas and Empresas: two homes, two doors, two platforms. */

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>;
}

const USER = { kind: "user", email: "rosa@andinas.pe", emailVerified: true };
const seat = (role: string) => ({ org: { code: "X", name: "Cobranzas Andinas", expiresAt: "2099-01-01" }, member: { role, teamId: 1, team: { id: 1, name: "Mi equipo" } } });

async function shell(path: string, me: unknown, org: unknown) {
  stubApi({
    "/api/auth/me": me,
    "/api/plan": { plan: "free", capabilities: {}, reviewer: false },
    "/api/preferences": { preferences: { candidateName: "Rosa" } },
    "/api/org/me": org,
  });
  const { AppShell } = await import("@/platform/AppShell");
  render(
    <MemoryRouter initialEntries={[path]}>
      <Where />
      <Routes>
        <Route path="/app" element={<AppShell />}>
          <Route index element={<p>screen</p>} />
          <Route path="*" element={<p>screen</p>} />
        </Route>
        <Route path="*" element={<p>door</p>} />
      </Routes>
    </MemoryRouter>,
  );
}
const sections = async () => {
  const bar = (await screen.findAllByRole("navigation", { name: "Sections" }))[0]!;
  return within(bar).getAllByRole("link").map((link) => link.textContent);
};

beforeEach(() => vi.resetModules());

describe("the two homes", () => {
  it("each point at the other, and at their own doors", async () => {
    const { PublicLanding } = await import("@/components/PublicLanding");
    const { EmpresasPage } = await import("@/components/empresas/EmpresasPage");
    const people = render(<MemoryRouter><PublicLanding /></MemoryRouter>);
    let tabs = within(screen.getByRole("navigation", { name: "Choose your Mockio" }));
    expect(tabs.getByRole("link", { name: "Personal" })).toHaveAttribute("aria-current", "page");
    expect(tabs.getByRole("link", { name: "Companies" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/signin");
    expect(screen.getByRole("link", { name: "Create account" })).toHaveAttribute("href", "/registro");
    people.unmount();

    render(<MemoryRouter><EmpresasPage /></MemoryRouter>);
    tabs = within(screen.getByRole("navigation", { name: "Choose your Mockio" }));
    expect(tabs.getByRole("link", { name: "Companies" })).toHaveAttribute("aria-current", "page");
    expect(tabs.getByRole("link", { name: "Personal" })).toHaveAttribute("href", "/personas");
    expect(tabs.getAllByRole("link").map((tab) => tab.textContent)).toEqual(["Companies", "Personal"]);
    expect(screen.getByRole("link", { name: "Iniciar sesión" })).toHaveAttribute("href", "/empresas/ingresar");
    expect(screen.getByRole("link", { name: "Crear cuenta" })).toHaveAttribute("href", "/empresas/registro");
  });
});

describe("the addresses", () => {
  const visit = async (path: string) => {
    stubApi({});
    window.history.replaceState(null, "", path);
    const { App } = await import("@/App");
    return render(<App />);
  };

  it("open on companies, and give people their own page", async () => {
    const home = await visit("/");
    expect(await screen.findByRole("heading", { level: 1, name: "Entrena a tu call center sin practicar con clientes reales" })).toBeInTheDocument();
    home.unmount();
    await visit("/personas");
    expect(await screen.findByRole("link", { name: "Create account" }, { timeout: 15000 })).toHaveAttribute("href", "/registro");
  });

  it("keep the links already sent working", async () => {
    const old = await visit("/empresas#precio");
    await waitFor(() => expect(window.location.pathname + window.location.hash).toBe("/#precio"));
    old.unmount();
    await visit("/?asesor=ABC");
    await waitFor(() => expect(window.location.pathname + window.location.search).toBe("/personas?asesor=ABC"));
  });
});

describe("the two platforms", () => {
  it("sends a signed-out visitor to the door of the platform they asked for", async () => {
    await shell("/app/empresa/panel", { kind: null, email: null }, { org: null });
    expect(await screen.findByText("door")).toBeInTheDocument();
    expect(screen.getByTestId("where")).toHaveTextContent("/empresas/ingresar");
  });

  it("keeps the personal door for the personal platform", async () => {
    await shell("/app/progress", { kind: null, email: null }, { org: null });
    expect(await screen.findByText("door")).toBeInTheDocument();
    expect(screen.getByTestId("where")).toHaveTextContent("/signin");
  });

  it("gives whoever leads a team the company's sections, and nothing personal", async () => {
    await shell("/app/empresa/panel", USER, seat("admin"));
    await screen.findByText("Cobranzas Andinas");
    expect(await sections()).toEqual(["Panel", "Gestión", "Plan", "Mis prácticas"]);
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    expect(screen.getByRole("link", { name: "Ir a mi Mockio personal" })).toHaveAttribute("href", "/app");
    expect(screen.queryByRole("link", { name: "Applications" })).not.toBeInTheDocument();
  });

  it("gives an agent only their practices", async () => {
    await shell("/app/empresa", USER, seat("employee"));
    await screen.findByText("Cobranzas Andinas");
    expect(await sections()).toEqual(["Mis prácticas"]);
  });

  it("keeps the company out of the personal bar, one tap away in the menu", async () => {
    await shell("/app", USER, seat("employee"));
    expect(await sections()).toEqual(["Home", "My thesis", "My sessions"]);
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    expect(await screen.findByRole("link", { name: "Go to Cobranzas Andinas" })).toHaveAttribute("href", "/app/empresa");
  });
});

describe("the company door", () => {
  async function enter(role: string, state?: { from: string }) {
    stubApi({
      "/api/empresas/signin/code": { sent: true },
      "/api/empresas/signin/verify": { company: "Cobranzas Andinas" },
      "/api/org/me": seat(role),
    });
    const { CompanySignIn } = await import("@/platform/org/CompanySignIn");
    render(
      <MemoryRouter initialEntries={[{ pathname: "/empresas/ingresar", state }]}>
        <Where />
        <Routes>
          <Route path="/empresas/ingresar" element={<CompanySignIn />} />
          <Route path="*" element={<p>inside</p>} />
        </Routes>
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByLabelText("Correo de trabajo"), { target: { value: "rosa@andinas.pe" } });
    fireEvent.click(screen.getByRole("button", { name: "Enviarme el código" }));
    fireEvent.change(await screen.findByLabelText("Código de 6 dígitos"), { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));
    await screen.findByText("inside");
    return screen.getByTestId("where").textContent;
  }

  it("opens on the panel for who leads, and on the practices for an agent", async () => {
    expect(await enter("manager")).toBe("/app/empresa/panel");
  });
  it("opens on the practices for an agent", async () => {
    expect(await enter("employee")).toBe("/app/empresa");
  });
  it("returns to the page that asked for it", async () => {
    expect(await enter("admin", { from: "/app/empresa/plan" })).toBe("/app/empresa/plan");
  });
});
