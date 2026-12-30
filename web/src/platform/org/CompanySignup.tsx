import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Action, Notice } from "@/design-system";
import { AuthLayout } from "../AuthLayout";
import {
  fetchOrgSeat,
  OrgApiError,
  requestCompanyAccess,
  requestSignupCode,
  verifySignupCode,
  type CompanySignupForm,
} from "@/lib/org-api";

const LINES = [
  { value: "cobranzas", label: "Cobranzas" },
  { value: "ventas", label: "Ventas" },
  { value: "reclamos", label: "Atención y reclamos" },
  { value: "otra", label: "Otra" },
];
const SIZES = ["1-10", "11-30", "31-100", "100+"];
const FREE = /@(gmail|googlemail|hotmail|outlook|live|msn|yahoo|ymail|icloud|me|aol|proton|protonmail)\./i;

/**
 * A company creating its own space from /empresas: work email, a 6-digit
 * code, no card. The person becomes its administrator and lands where the
 * first scenario is made.
 */
export function CompanySignup() {
  const navigate = useNavigate();
  const [form, setForm] = useState<CompanySignupForm>({ name: "", email: "", phone: "", company: "", line: "", size: "" });
  const [step, setStep] = useState<"details" | "code" | "taken">("details");
  const [taken, setTaken] = useState("");
  const [asked, setAsked] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (key: keyof CompanySignupForm) => (event: { target: { value: string } }) => setForm({ ...form, [key]: event.target.value });
  const free = FREE.test(form.email);

  const run = async (work: () => Promise<void>, fallback: string) => {
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (caught) {
      if (caught instanceof OrgApiError && caught.body["code"] === "domainTaken") {
        setTaken(String(caught.body["company"] ?? "Tu empresa"));
        setStep("taken");
      } else setError(caught instanceof OrgApiError ? caught.message : fallback);
    } finally {
      setBusy(false);
    }
  };

  const send = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => {
      await requestSignupCode(form);
      setStep("code");
    }, "No se pudo enviar el código.");
  };

  const enter = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => {
      await verifySignupCode(form.email, code);
      await fetchOrgSeat(true);
      navigate("/app/empresa/gestion?tab=scenarios", { replace: true });
    }, "No se pudo crear la cuenta.");
  };

  const field = "flex flex-col gap-1 text-sm text-cream-dim";
  return (
    <AuthLayout home="companies" tabs={{ people: "/registro", companies: "/empresas/registro" }}>
        <h1 className="text-2xl font-semibold text-cream-bright">Crea la cuenta de tu empresa</h1>
        <p className="mt-1 text-sm text-cream-dim">Sin tarjeta. En 5 minutos armas el primer escenario con tu guion.</p>

        {step === "details" && (
          <form className="mt-5 flex flex-col gap-3" onSubmit={send}>
            <label className={field}>
              Tu nombre
              <input className="field-control text-cream-bright" value={form.name} onChange={set("name")} autoComplete="name" required minLength={2} maxLength={80} />
            </label>
            <label className={field}>
              Correo de trabajo
              <input className="field-control text-cream-bright" type="email" inputMode="email" value={form.email} onChange={set("email")} autoComplete="email" required />
            </label>
            {free && <p className="text-xs text-step-text">Usa el correo de tu empresa: con Gmail u Hotmail no sabemos a qué empresa perteneces.</p>}
            <label className={field}>
              Teléfono
              <input className="field-control text-cream-bright" type="tel" inputMode="tel" value={form.phone} onChange={set("phone")} autoComplete="tel" required />
            </label>
            <label className={field}>
              Empresa
              <input className="field-control text-cream-bright" value={form.company} onChange={set("company")} autoComplete="organization" required minLength={2} maxLength={120} />
            </label>
            <label className={field}>
              Rubro del equipo
              <select className="field-control text-cream-bright" value={form.line} onChange={set("line")} required>
                <option value="" disabled>Elige uno</option>
                {LINES.map((line) => (
                  <option key={line.value} value={line.value}>{line.label}</option>
                ))}
              </select>
            </label>
            <label className={field}>
              Agentes en el equipo
              <select className="field-control text-cream-bright" value={form.size} onChange={set("size")} required>
                <option value="" disabled>Elige uno</option>
                {SIZES.map((size) => (
                  <option key={size} value={size}>{size}</option>
                ))}
              </select>
            </label>
            <p className="text-xs text-cream-dim">
              Al crearla aceptas los <Link to="/empresas/terminos" target="_blank" className="underline underline-offset-2">términos para empresas</Link>.
            </p>
            <Action type="submit" disabled={busy || free || !form.line || !form.size}>
              {busy ? "Enviando…" : "Enviarme el código"}
            </Action>
          </form>
        )}

        {step === "code" && (
          <form className="mt-5 flex flex-col gap-3" onSubmit={enter}>
            <p className="text-sm text-cream-dim">Te enviamos un código de 6 dígitos a <span className="text-cream-bright">{form.email}</span>. Vence en 10 minutos.</p>
            <input
              className="field-control text-center text-2xl tracking-[0.5em] text-cream-bright"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              inputMode="numeric"
              autoComplete="one-time-code"
              aria-label="Código de 6 dígitos"
              required
            />
            <Action type="submit" disabled={busy || code.length !== 6}>
              {busy ? "Creando…" : "Crear la cuenta"}
            </Action>
            <button type="button" className="focus-ring self-start rounded-full px-2 py-1 text-sm text-cream-dim hover:text-cream-bright" onClick={() => setStep("details")}>
              Cambiar el correo o pedir otro código
            </button>
          </form>
        )}

        {step === "taken" && (
          <div className="mt-5 flex flex-col gap-3">
            <Notice tone="info">{taken} ya tiene su espacio en Mockio. Pídele acceso a su administrador: te manda el link de tu equipo.</Notice>
            {asked ? (
              <p role="status" className="text-sm text-cream-bright">Listo, le avisamos. Te llegará el link a {form.email}.</p>
            ) : (
              <Action disabled={busy} onClick={() => void run(async () => { await requestCompanyAccess(form.name, form.email); setAsked(true); }, "No se pudo pedir acceso.")}>
                Pedir acceso
              </Action>
            )}
          </div>
        )}
        {error && <p role="alert" className="mt-3 text-sm text-step-text">{error}</p>}
        <p className="mt-6 text-sm text-cream-dim">
          ¿Tu empresa ya tiene cuenta?{" "}
          <Link to="/empresas/ingresar" className="focus-ring rounded text-cream-bright underline underline-offset-4">Entra aquí</Link>
        </p>
    </AuthLayout>
  );
}
