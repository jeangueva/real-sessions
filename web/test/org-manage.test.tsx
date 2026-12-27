import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
/** Answers by exact path, so /api/org/me never answers for /api/org/members. */
function stubApi(routes: Record<string, unknown>): void {
  vi.mocked(fetch).mockImplementation(async (input: RequestInfo | URL) => {
    const path = new URL(String(typeof input === "string" ? input : (input as Request).url), "http://local").pathname;
    if (!(path in routes)) throw new Error(`unstubbed fetch: ${path}`);
    return new Response(JSON.stringify(routes[path]), { status: 200, headers: { "Content-Type": "application/json" } });
  });
}

const SCENARIO = {
  id: 5, teamId: 1, title: "Promesa de pago", language: "es", difficulty: "easy", status: "draft", updatedAt: "2027-01-01",
  scenario: { role: "Rosa, 32 años", brief: "Debe dos cuotas de S/380.", goal: "Cerrar una promesa de pago.", persona: "customer-f" },
  checklist: { mustSay: [{ id: "s1", text: "Saluda", source: "Saludo" }], mustNotSay: [], tone: [] },
};

function seat(role: "admin" | "manager") {
  return { org: { code: "X", name: "Cobranzas Andinas", expiresAt: "2099-01-01" }, member: { role, teamId: 1, team: { id: 1, name: "Mañana" } } };
}

async function open(path: string, role: "admin" | "manager", extra: Record<string, unknown> = {}) {
  vi.resetModules();
  stubApi({
    "/api/org/me": seat(role),
    "/api/org/teams": { teams: [{ id: 1, name: "Mañana", inviteToken: "tok123456" }] },
    "/api/org/members": { members: [{ studentId: "u1", role: "employee", teamId: 1, name: "Ana Quispe", email: "ana@example.com", joinedAt: "2027-01-01" }] },
    "/api/org/templates": { templates: [{ id: "cobranzas", name: "Cobranzas", summary: "Recuperar deuda.", scenarios: [{ key: "a", title: "Promesa de pago", difficulty: "easy" }] }] },
    "/api/org/scenarios": { scenarios: [SCENARIO, { ...SCENARIO, id: 6, title: "Aprobado", status: "approved" }] },
    "/api/org/assignments": { assignments: [] },
    "/api/voice/config": { live: false, speech: false },
    ...extra,
  });
  const { OrgManage } = await import("@/platform/org/OrgManage");
  const { ScenarioEditor } = await import("@/platform/org/ScenarioEditor");
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/app/empresa/gestion" element={<OrgManage />} />
        <Route path="/app/empresa/escenarios/:id" element={<ScenarioEditor />} />
      </Routes>
    </MemoryRouter>,
  );
}

const bodyOf = (fragment: string, method: string) => {
  const call = vi.mocked(fetch).mock.calls.find(([url, init]) => String(url).includes(fragment) && (init as RequestInit | undefined)?.method === method);
  return call ? JSON.parse(String((call[1] as RequestInit).body)) : undefined;
};

beforeEach(() => {
  vi.stubGlobal("confirm", () => true);
});

describe("managing the company", () => {
  it("shows the team's invitation link and lets the admin change roles", async () => {
    await open("/app/empresa/gestion", "admin");
    expect(await screen.findByText(/\/unirse\/tok123456$/)).toBeInTheDocument();
    const role = await screen.findByLabelText("Rol de Ana Quispe");
    fireEvent.change(role, { target: { value: "manager" } });
    await vi.waitFor(() => expect(bodyOf("/api/org/members", "PATCH")).toEqual({ studentId: "u1", role: "manager" }));
  });

  it("shows a manager the people without the controls to change them", async () => {
    await open("/app/empresa/gestion", "manager");
    expect(await screen.findByText("Ana Quispe")).toBeInTheDocument();
    expect(screen.queryByLabelText("Rol de Ana Quispe")).toBeNull();
    expect(screen.queryByLabelText("Nombre del nuevo equipo")).toBeNull();
  });

  it("starts scenarios from a template for the manager's own team", async () => {
    await open("/app/empresa/gestion?tab=scenarios", "manager", { "/api/org/scenarios/from-template": { scenarios: [] } });
    fireEvent.click(await screen.findByRole("button", { name: /Desde una plantilla/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Usar 1 escenarios" }));
    await vi.waitFor(() => expect(bodyOf("/from-template", "POST")).toEqual({ templateId: "cobranzas", teamId: 1 }));
  });

  it("reads an uploaded manual into the script box, sent as a file", async () => {
    await open("/app/empresa/gestion?tab=scenarios", "manager", {
      "/api/org/manual": { filename: "manual.pdf", pages: 12, text: "[p. 1]\nSaludo y validación de DNI.", truncated: false },
    });
    fireEvent.click(await screen.findByRole("button", { name: /Desde tu guion/ }));
    const file = new File(["%PDF"], "manual.pdf", { type: "application/pdf" });
    fireEvent.change(screen.getByLabelText(/sube el manual en PDF o Word/), { target: { files: [file] } });
    expect(await screen.findByRole("status")).toHaveTextContent("manual.pdf: 12 páginas");
    expect(screen.getByLabelText(/Pega el guion/)).toHaveValue("[p. 1]\nSaludo y validación de DNI.");
    const sent = vi.mocked(fetch).mock.calls.find(([url]) => String(url).includes("/api/org/manual"))!;
    const init = sent[1] as RequestInit;
    expect(init.body).toBeInstanceOf(FormData);
    // The browser writes the multipart boundary; a JSON header would break it.
    expect(init.headers).toBeUndefined();
  });

  it("offers only approved scenarios to assign", async () => {
    await open("/app/empresa/gestion?tab=assignments", "manager", { "/api/org/assignments": { assignments: [] } });
    const team = await screen.findByLabelText("Equipo");
    await vi.waitFor(() => expect(team).toHaveValue("1"));
    const picker = screen.getByLabelText("Escenario aprobado");
    await vi.waitFor(() => expect(within(picker).getAllByRole("option").map((option) => option.textContent)).toContain("Aprobado"));
    expect(within(picker).getAllByRole("option").map((option) => option.textContent)).not.toContain("Promesa de pago");
  });
});

describe("editing a scenario", () => {
  it("lets the admin add a step and approve", async () => {
    await open("/app/empresa/escenarios/5", "admin", { "/api/org/scenarios/5": { scenario: { ...SCENARIO, status: "approved" } } });
    expect(await screen.findByDisplayValue("Saluda")).toBeInTheDocument();
    expect(screen.getByText("Del guion: Saludo")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Agregar" })[0]!);
    fireEvent.change(screen.getByLabelText("Debe decir o hacer 2"), { target: { value: "Cierra con fecha" } });
    // An empty row in another list is left out, not refused.
    fireEvent.click(screen.getAllByRole("button", { name: "Agregar" })[1]!);
    fireEvent.click(screen.getByRole("button", { name: "Guardar y aprobar" }));
    await vi.waitFor(() => {
      const sent = bodyOf("/api/org/scenarios/5", "PATCH");
      expect(sent.status).toBe("approved");
      expect(sent.checklist.mustSay.map((item: { text: string }) => item.text)).toEqual(["Saluda", "Cierra con fecha"]);
      expect(sent.checklist.mustNotSay).toEqual([]);
    });
    expect(await screen.findByText("Guardado.")).toBeInTheDocument();
  });

  it("gives a manager no approve button", async () => {
    await open("/app/empresa/escenarios/5", "manager");
    expect(await screen.findByDisplayValue("Saluda")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Guardar y aprobar" })).toBeNull();
  });
});
