import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { OrgPlan } from "@/platform/org/OrgPlan";
import { OpsCompanies } from "@/platform/org/OpsCompanies";

type Handler = (init?: RequestInit) => { status?: number; body: unknown };

/** Exact paths, with what each call sent recorded. */
function stub(routes: Record<string, Handler>) {
  const sent: { path: string; body: unknown }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const path = new URL(String(input), "http://x").pathname;
      const route = routes[path];
      if (!route) throw new Error(`unstubbed fetch: ${path}`);
      sent.push({ path, body: init?.body ? JSON.parse(String(init.body)) : null });
      const { status = 200, body } = route(init);
      return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
    }),
  );
  return sent;
}

const PRICE = { baseCents: 5900, includedEmployees: 20, extraEmployeeCents: 250, minutesPerEmployee: 60, igvRate: 0.18, dueDay: 10 };
const OVERDUE = {
  id: 7, orgCode: "ACME", month: "2026-11", activeEmployees: 9, minutes: 210, subtotalCents: 5900, igvCents: 1062, totalCents: 6962,
  status: "open", dueAt: "2026-12-11T04:59:59.000Z", paidAt: null, reference: null, creditCents: 0, overdue: true,
};

afterEach(() => vi.unstubAllGlobals());

describe("the company plan", () => {
  it("shows the administrator the month, who is near their minutes, and an overdue bill to pay", async () => {
    const assign = vi.fn();
    vi.stubGlobal("location", { ...window.location, assign });
    const sent = stub({
      "/api/org/plan": () => ({
        body: {
          month: "2026-12", price: PRICE, blocked: true, payOnline: true,
          estimate: { activeEmployees: 2, subtotalCents: 5900, igvCents: 1062, totalCents: 6962 },
          people: [
            { ownerId: "a", name: "Ana Quispe", calls: 9, minutes: 52, near: true, over: false },
            { ownerId: "b", name: "Luis Ramírez", calls: 2, minutes: 8, near: false, over: false },
          ],
          statements: [OVERDUE],
          pilot: null,
        },
      }),
      "/api/org/statements/7/checkout": () => ({ status: 201, body: { url: "https://mp.example/pay" } }),
    });
    render(<MemoryRouter><OrgPlan /></MemoryRouter>);
    expect(await screen.findByText("S/69.62")).toBeInTheDocument();
    expect(screen.getAllByRole("alert")[0]).toHaveTextContent("no pueden empezar llamadas nuevas");
    expect(screen.getByText("52 de 60 min")).toBeInTheDocument();
    expect(screen.getByText(/1 agente está cerca/)).toBeInTheDocument();
    expect(screen.getByText("Vencida")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Pagar" }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith("https://mp.example/pay"));
    expect(sent.at(-1)!.path).toBe("/api/org/statements/7/checkout");
  });

  it("shows a manager only the minutes, never what the company pays", async () => {
    stub({
      "/api/org/plan": () => ({ body: { month: "2026-12", price: PRICE, people: [{ ownerId: "a", name: "Ana", calls: 1, minutes: 4, near: false, over: false }] } }),
    });
    render(<MemoryRouter><OrgPlan /></MemoryRouter>);
    expect(await screen.findByText("4 de 60 min")).toBeInTheDocument();
    expect(screen.queryByText(/S\//)).toBeNull();
    expect(screen.queryByText("Cuentas")).toBeNull();
  });
});

describe("the operator's companies", () => {
  it("creates a company and settles a bill by hand", async () => {
    vi.stubGlobal("prompt", () => "BCP 0042");
    let statements = [OVERDUE];
    const company = () => ({
      code: "ACME", name: "Cobranzas Andinas", createdAt: "2026-11-01T00:00:00Z", admins: ["jefa@acme.pe"], members: 12,
      month: { active: 9, minutes: 300, calls: 41, estimate: { activeEmployees: 9, subtotalCents: 5900, igvCents: 1062, totalCents: 6962 }, costUsd: 0.25 },
      statements,
      pilot,
    });
    let pilot: unknown = null;
    const sent = stub({
      "/api/ops/companies": (init) =>
        init?.method === "POST"
          ? { status: 201, body: { company: { code: "NEW", name: "Ventas Lima", adminEmail: "carla@ventas.pe" } } }
          : { body: { month: "2026-12", companies: [company()] } },
      "/api/ops/companies/ACME/pilot": () => {
        pilot = { startsAt: "2027-01-10T15:00:00Z", endsAt: "2027-02-09T15:00:00Z", active: true, employees: 0, maxEmployees: 30, statementId: 9, credited: false };
        return { status: 201, body: { pilot } };
      },
      "/api/ops/statements/7": () => {
        statements = [{ ...OVERDUE, status: "paid", reference: "BCP 0042", overdue: false }];
        return { body: { statement: statements[0] } };
      },
    });
    render(<MemoryRouter><OpsCompanies /></MemoryRouter>);
    expect(await screen.findByText("Cobranzas Andinas")).toBeInTheDocument();
    expect(screen.getByText("US$ 0.25")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Marcar pagada" }));
    expect(await screen.findByText(/Pagada · BCP 0042/)).toBeInTheDocument();
    expect(sent.find((entry) => entry.path === "/api/ops/statements/7")!.body).toEqual({ status: "paid", reference: "BCP 0042" });

    vi.stubGlobal("confirm", () => true);
    fireEvent.click(screen.getByRole("button", { name: "Activar piloto" }));
    expect(await screen.findByText(/Piloto activo/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Activar piloto" })).toBeNull();

    fireEvent.change(screen.getByLabelText("Empresa"), { target: { value: "Ventas Lima" } });
    fireEvent.change(screen.getByLabelText("Correo del administrador"), { target: { value: "carla@ventas.pe" } });
    fireEvent.click(screen.getByRole("button", { name: "Crear empresa" }));
    expect(await screen.findByRole("status")).toHaveTextContent("carla@ventas.pe");
  });

  it("says the page is not theirs to anyone the server does not know as the operator", async () => {
    stub({ "/api/ops/companies": () => ({ status: 404, body: { error: "Not found." } }) });
    render(<MemoryRouter><OpsCompanies /></MemoryRouter>);
    expect(await screen.findByRole("alert")).toHaveTextContent("solo para el operador");
  });
});
