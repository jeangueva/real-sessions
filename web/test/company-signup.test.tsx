import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

type Reply = { status: number; body: unknown };
function stub(routes: Record<string, () => Reply>) {
  vi.mocked(fetch).mockImplementation(async (input: RequestInfo | URL) => {
    const path = new URL(String(input), "http://local").pathname;
    const reply = routes[path]?.() ?? { status: 200, body: {} };
    return new Response(JSON.stringify(reply.body), { status: reply.status, headers: { "Content-Type": "application/json" } });
  });
}

async function open() {
  const { CompanySignup } = await import("@/platform/org/CompanySignup");
  render(
    <MemoryRouter initialEntries={["/empresas/registro"]}>
      <Routes>
        <Route path="/empresas/registro" element={<CompanySignup />} />
        <Route path="/app/empresa/gestion" element={<p>Gestión</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

function fill(email: string) {
  fireEvent.change(screen.getByLabelText("Tu nombre"), { target: { value: "Rosa Díaz" } });
  fireEvent.change(screen.getByLabelText("Correo de trabajo"), { target: { value: email } });
  fireEvent.change(screen.getByLabelText("Teléfono"), { target: { value: "987654321" } });
  fireEvent.change(screen.getByLabelText("Empresa"), { target: { value: "Cobranzas Andinas" } });
  fireEvent.change(screen.getByLabelText("Rubro del equipo"), { target: { value: "cobranzas" } });
  fireEvent.change(screen.getByLabelText("Agentes en el equipo"), { target: { value: "11-30" } });
}

beforeEach(() => vi.resetModules());

describe("a company's own signup", () => {
  it("refuses a Gmail address before sending anything", async () => {
    stub({});
    await open();
    fill("rosa@gmail.com");
    expect(screen.getByText(/Usa el correo de tu empresa/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Enviarme el código" })).toBeDisabled();
  });

  it("creates the account with the code and opens the scenarios", async () => {
    stub({
      "/api/empresas/signup/code": () => ({ status: 202, body: { sent: true } }),
      "/api/empresas/signup/verify": () => ({ status: 201, body: { company: { code: "X", name: "Cobranzas Andinas" } } }),
      "/api/org/me": () => ({ status: 200, body: { org: { code: "X" }, member: { role: "admin" } } }),
    });
    await open();
    fill("rosa@andinas.pe");
    fireEvent.click(screen.getByRole("button", { name: "Enviarme el código" }));
    fireEvent.change(await screen.findByLabelText("Código de 6 dígitos"), { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Crear la cuenta" }));
    expect(await screen.findByText("Gestión")).toBeInTheDocument();
  });

  it("offers a second person from the same domain to ask for access", async () => {
    stub({
      "/api/empresas/signup/code": () => ({ status: 409, body: { error: "Ya existe.", code: "domainTaken", company: "Cobranzas Andinas" } }),
      "/api/empresas/signup/access": () => ({ status: 202, body: { sent: true } }),
    });
    await open();
    fill("luis@andinas.pe");
    fireEvent.click(screen.getByRole("button", { name: "Enviarme el código" }));
    expect(await screen.findByText(/Cobranzas Andinas ya tiene su espacio/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Pedir acceso" }));
    expect(await screen.findByText(/Listo, le avisamos/)).toBeInTheDocument();
  });
});
