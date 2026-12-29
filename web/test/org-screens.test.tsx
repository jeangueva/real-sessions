import { describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { Route, Routes, MemoryRouter } from "react-router-dom";
import { render } from "@testing-library/react";
import { JoinCompany } from "@/platform/org/JoinCompany";
import { OrgPanel } from "@/platform/org/OrgPanel";
import { OrgResult } from "@/platform/org/OrgResult";
import { stubApi } from "./support/render";

function at(path: string, pattern: string, element: JSX.Element) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path={pattern} element={element} />
        <Route path="/app/empresa" element={<p>home de empresa</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("joining a company", () => {
  it("shows what the manager sees before asking for anything, then takes the code", async () => {
    stubApi({
      "/api/org/invite/tok123456/code": { sent: true },
      "/api/org/invite/tok123456/verify": { joined: true, company: "Cobranzas Andinas", team: "Mañana" },
      "/api/org/invite/tok123456": { company: "Cobranzas Andinas", team: "Mañana", notice: "Tu jefe verá tus prácticas. No escucha tu audio.", full: false },
      "/api/org/me": { org: { code: "X", name: "Cobranzas Andinas", expiresAt: "2099-01-01" } },
    });
    at("/unirse/tok123456", "/unirse/:token", <JoinCompany />);
    expect(await screen.findByText("Cobranzas Andinas")).toBeInTheDocument();
    expect(screen.getByRole("note")).toHaveTextContent("No escucha tu audio");

    fireEvent.change(screen.getByLabelText("Tu nombre"), { target: { value: "Ana Quispe" } });
    fireEvent.change(screen.getByLabelText("Tu correo"), { target: { value: "ana@example.com" } });
    const send = screen.getByRole("button", { name: "Enviarme el código" });
    // Nothing goes out until the notice is acknowledged.
    expect(send).toBeDisabled();
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(send);

    const code = await screen.findByLabelText("Código de 6 dígitos");
    fireEvent.change(code, { target: { value: "12a3456" } });
    expect(code).toHaveValue("123456");
    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));
    expect(await screen.findByText("home de empresa")).toBeInTheDocument();
    const verify = vi.mocked(fetch).mock.calls.find(([url]) => String(url).endsWith("/verify"));
    expect(JSON.parse(String((verify![1] as RequestInit).body))).toEqual({ email: "ana@example.com", code: "123456", accepted: true });
  });
});

describe("a practice result", () => {
  it("shows each script step with the employee's own words, and the pace", async () => {
    stubApi({
      "/api/org/practices/7": {
        practice: {
          id: 7, scenarioId: 1, ownerId: "u1", score: 67, ready: false, wordsPerMinute: 150, createdAt: "2027-01-10T15:00:00Z",
          progress: { first: 33, last: 67, repeated: 1 },
          next: { assignmentId: 4, title: "Promesa de pago", kind: "repeat", focus: { item: "Cierra con fecha", kind: "missed" } },
          transcript: [{ role: "assistant", text: "¿Aló?" }, { role: "user", text: "Buenos días, le habla Lucía." }],
          evaluation: {
            score: 67, ready: false, wordsPerMinute: 150, pace: "good", tone: [], summary: "Buen saludo.",
            improvements: ["Cierra con fecha."], suggestedReply: "¿Le parece el viernes 15?",
            mustSay: [
              { id: "s1", text: "Saluda y dice su nombre", hit: true, quote: "le habla Lucía", note: null },
              { id: "s2", text: "Cierra con fecha", hit: false, quote: null, note: null },
            ],
            mustNotSay: [],
          },
        },
      },
    });
    at("/r/7", "/r/:id", <OrgResult />);
    expect(await screen.findByLabelText("Puntaje 67 de 100")).toBeInTheDocument();
    expect(screen.getByText("Dijiste: “le habla Lucía”")).toBeInTheDocument();
    expect(screen.getByLabelText("Faltó")).toBeInTheDocument();
    expect(screen.getByText(/buen ritmo/)).toBeInTheDocument();
    expect(screen.getByText(/Tu primer intento en esta llamada: 33/)).toBeInTheDocument();
    expect(screen.getByText("Esta vez no te olvides de: Cierra con fecha")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Repetir esta llamada" })).toHaveAttribute("href", "/app/empresa/llamada/4");
  });
});

describe("the manager's panel", () => {
  it("shows participation, who is ready and what fails most", async () => {
    stubApi({
      "/api/org/panel": {
        days: 30,
        teams: [
          { id: 1, name: "Mañana", progress: { first: 50, last: 74, repeated: 2 } },
          { id: 2, name: "Tarde", progress: null },
        ],
        progress: { first: 50, last: 74, repeated: 2 },
        focus: { scenarioId: 1, scenario: "Promesa de pago", item: "Valida la identidad", kind: "missed", people: ["u1"], of: 2, example: "me da su DNI por favor" },
        participation: { employees: 3, practised: 2, practices: 5, ready: 1 },
        people: [
          { studentId: "u1", name: "Ana Quispe", teamId: 1, practices: 3, lastAt: null, averageScore: 82, assigned: 2, readyOn: 2, ready: true },
          { studentId: "u2", name: null, teamId: 1, practices: 0, lastAt: null, averageScore: null, assigned: 2, readyOn: 0, ready: false },
        ],
        commonFailures: [{ scenarioId: 1, scenario: "Promesa de pago", item: "Cierra con fecha", kind: "missed", count: 4, of: 5 }],
        recent: [],
        cost: { totalUsd: 0.05, perPracticeUsd: 0.01 },
      },
    });
    at("/p", "/p", <OrgPanel />);
    expect(await screen.findByText("2 de 3")).toBeInTheDocument();
    expect(screen.getByText("Faltó: Cierra con fecha")).toBeInTheDocument();
    expect(screen.getByText("4 de 5")).toBeInTheDocument();
    expect(screen.getByText("+24 puntos")).toBeInTheDocument();
    expect(screen.getByText("Falta: Valida la identidad")).toBeInTheDocument();
    expect(screen.getByText(/1 de 2 en «Promesa de pago»: Ana Quispe/)).toBeInTheDocument();
    expect(screen.getByText("Listo")).toBeInTheDocument();
    expect(screen.getByText("Sin practicar")).toBeInTheDocument();
    // What Mockio pays for a practice is not the customer's business.
    expect(screen.queryByText(/US\$/)).toBeNull();
    expect(screen.getByText("Puntaje promedio").nextSibling).toHaveTextContent("82");
    await waitFor(() => expect(screen.getByText(/no guarda el audio/)).toBeInTheDocument());
  });
});

describe("a practice call", () => {
  it("runs on typed answers when the browser cannot listen, and ends on the result", async () => {
    // No speech in this browser: the call still works by typing.
    vi.stubGlobal("SpeechSynthesisUtterance", undefined);
    const { OrgCall } = await import("@/platform/org/OrgCall");
    const brief = { id: 1, title: "Promesa de pago", difficulty: "easy", language: "es", persona: "customer-f", brief: "Debe dos cuotas.", goal: "Cerrar una promesa.", checks: ["Saluda", "Cierra con fecha"] };
    stubApi({
      "/api/voice/config": { live: false, speech: false },
      "/api/org/my/assignments": { assignments: [{ assignmentId: 4, dueAt: null, attempts: null, used: 0, best: null, ready: false, lastPracticeId: null, scenario: brief }] },
      "/api/org/practice/start": { token: "t1", practiceId: "p_abcdefghijklmnop", scenario: brief, messages: [{ role: "assistant", text: "¿Aló?" }], answers: 0, maxAnswers: 8, complete: false },
      "/api/org/practice/answer": { token: "t2", messages: [{ role: "assistant", text: "¿Aló?" }, { role: "user", text: "Buenos días" }, { role: "assistant", text: "Dígame." }], answers: 1, maxAnswers: 8, complete: false },
      "/api/org/practice/finish": { practice: { id: 9 } },
    });
    render(
      <MemoryRouter initialEntries={["/app/empresa/llamada/4"]}>
        <Routes>
          <Route path="/app/empresa/llamada/:assignmentId" element={<OrgCall />} />
          <Route path="/app/empresa/resultado/:id" element={<p>resultado 9</p>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByText("Cierra con fecha")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Llamar al cliente/ }));
    expect(await screen.findByText("¿Aló?")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Tu respuesta"), { target: { value: "Buenos días" } });
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
    expect(await screen.findByText("Dígame.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Colgar/ }));
    expect(await screen.findByText("resultado 9")).toBeInTheDocument();
    const finish = vi.mocked(fetch).mock.calls.find(([url]) => String(url).includes("/finish"));
    expect(JSON.parse(String((finish![1] as RequestInit).body))).toEqual({ token: "t2", spokenSeconds: null });
    vi.unstubAllGlobals();
  });
});
