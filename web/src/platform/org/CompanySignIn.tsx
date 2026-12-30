import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Action } from "@/design-system";
import { AuthLayout } from "../AuthLayout";
import { fetchOrgSeat, OrgApiError, requestSigninCode, verifySigninCode } from "@/lib/org-api";

/**
 * The company door for somebody who already has a seat: work email, a 6-digit
 * code, no password. Whoever leads a team lands on its panel; an agent, on
 * their practices.
 */
export function CompanySignIn() {
  const navigate = useNavigate();
  const { state } = useLocation() as { state: { from?: string } | null };
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (event: FormEvent, work: () => Promise<void>, fallback: string) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (caught) {
      setError(caught instanceof OrgApiError ? caught.message : fallback);
    } finally {
      setBusy(false);
    }
  };

  const send = (event: FormEvent) =>
    void run(event, async () => {
      await requestSigninCode(email);
      setCode("");
      setStep("code");
    }, "No se pudo enviar el código.");

  const enter = (event: FormEvent) =>
    void run(event, async () => {
      await verifySigninCode(email, code);
      const seat = await fetchOrgSeat(true);
      const home = seat.member && seat.member.role !== "employee" ? "/app/empresa/panel" : "/app/empresa";
      // The bare home is where the shell sends anyone; a deeper page was asked for.
      navigate(state?.from && state.from !== "/app/empresa" ? state.from : home, { replace: true });
    }, "No se pudo entrar.");

  return (
    <AuthLayout home="companies" tabs={{ people: "/signin", companies: "/empresas/ingresar" }}>
      <h1 className="text-title font-semibold text-cream-bright">Entra a tu empresa</h1>
      {step === "email" ? (
        <form className="mt-6 flex flex-col gap-4" onSubmit={send}>
          <p className="text-sm text-cream-dim">Te enviamos un código a tu correo. No necesitas contraseña.</p>
          <label className="flex flex-col gap-1 text-sm text-cream-dim">
            Correo de trabajo
            <input className="field-control text-cream-bright" type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
          </label>
          <Action type="submit" disabled={busy} className="w-full py-3">
            {busy ? "Enviando…" : "Enviarme el código"}
          </Action>
        </form>
      ) : (
        <form className="mt-6 flex flex-col gap-4" onSubmit={enter}>
          <p role="status" className="text-sm text-cream-dim">
            Si <span className="text-cream-bright">{email}</span> pertenece a una empresa en Mockio, le llegará un código de 6 dígitos. Vence en 10 minutos.
          </p>
          <input
            className="field-control text-center text-2xl tracking-[0.5em] text-cream-bright"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            inputMode="numeric"
            autoComplete="one-time-code"
            aria-label="Código de 6 dígitos"
            autoFocus
            required
          />
          <Action type="submit" disabled={busy || code.length !== 6} className="w-full py-3">
            {busy ? "Entrando…" : "Entrar"}
          </Action>
          <button type="button" className="focus-ring self-start rounded-full py-1 text-sm text-cream-dim hover:text-cream-bright" onClick={() => setStep("email")}>
            Cambiar el correo o pedir otro código
          </button>
        </form>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-step-text">{error}</p>}
      <p className="mt-6 text-sm text-cream-dim">
        ¿Tu empresa aún no usa Mockio?{" "}
        <Link to="/empresas/registro" className="focus-ring rounded text-cream-bright underline underline-offset-4">Crea su cuenta</Link>
      </p>
      <p className="mt-2 text-sm text-cream-dim">¿Eres agente y es tu primera vez? Usa el link que te mandó tu jefe.</p>
    </AuthLayout>
  );
}
