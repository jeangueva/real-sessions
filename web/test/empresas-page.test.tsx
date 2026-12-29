import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { EmpresasPage } from "@/components/empresas/EmpresasPage";
import { EmpresasDemo } from "@/components/empresas/EmpresasDemo";

function at(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/empresas" element={<EmpresasPage />} />
        <Route path="/empresas/demo" element={<EmpresasDemo />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("/empresas", () => {
  it("states the decided price and sends the form as a company lead", async () => {
    const fetch = vi.fn(async () => new Response(JSON.stringify({ ok: true }), { status: 201, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetch);
    at("/empresas");
    const price = document.getElementById("precio")!;
    expect(within(price).getByText(/S\/59/)).toBeInTheDocument();
    expect(within(price).getByText("S/2.50 + IGV por cada agente activo desde el 21")).toBeInTheDocument();
    expect(within(price).getByText("60 minutos de práctica por agente al mes")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Tu nombre"), { target: { value: "Carla Ruiz" } });
    fireEvent.change(screen.getByLabelText("Correo de trabajo"), { target: { value: "carla@cobranzas.pe" } });
    fireEvent.change(screen.getByLabelText("Empresa"), { target: { value: "Cobranzas Andinas" } });
    fireEvent.change(screen.getByLabelText("Línea principal"), { target: { value: "reclamos" } });
    fireEvent.change(screen.getByLabelText("Cuántos agentes"), { target: { value: "40" } });
    fireEvent.click(screen.getAllByRole("button", { name: /Pedir un piloto/ }).at(-1)!);

    expect(await screen.findByRole("status")).toHaveTextContent("Te escribimos en un día hábil");
    const [url, init] = fetch.mock.calls.at(-1)! as unknown as [string, RequestInit];
    expect(url).toContain("/api/b2b/lead");
    expect(JSON.parse(init.body as string)).toMatchObject({ kind: "company", line: "reclamos", institution: "Cobranzas Andinas", students: 40 });
    vi.unstubAllGlobals();
  });
});

describe("/empresas/demo", () => {
  it("shows a full panel without calling the API, and opens a result from it", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    at("/empresas/demo");
    expect(screen.getByText("Puntaje promedio").nextSibling).toHaveTextContent(/\d+/);
    expect(screen.getAllByText("María Fernández").length).toBeGreaterThan(0);
    expect(screen.getByText(/^Falta: Repite el monto y la fecha del compromiso/)).toBeInTheDocument();
    expect(screen.getByText("+21 puntos")).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole("link", { name: /Ana Quispe/ })[0]!);
    await waitFor(() => expect(screen.getByText("Volver al panel")).toBeInTheDocument());
    expect(screen.getAllByText(/le habla Ana Quispe de Cobranzas del Sur/).length).toBeGreaterThan(0);
    expect(fetch).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});

describe("the company legal pages", () => {
  it("say the price as decided, that no audio is kept, and that they are unfinished while placeholders remain", async () => {
    const { CompanyTerms, EmployeePrivacy } = await import("@/legal/LegalPage");
    const { unmount } = render(<MemoryRouter><CompanyTerms /></MemoryRouter>);
    expect(screen.getByRole("alert")).toHaveTextContent("no está terminado");
    expect(screen.getByText(/S\/59 al mes más IGV por hasta 20 empleados activos/)).toBeInTheDocument();
    unmount();
    render(<MemoryRouter><EmployeePrivacy /></MemoryRouter>);
    expect(screen.getByText(/No se guarda el audio de tu voz/)).toBeInTheDocument();
    expect(screen.getByText(/Proveedores fuera del Perú/)).toBeInTheDocument();
  });
});
