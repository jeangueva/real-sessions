import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Eye } from "lucide-react";
import { Action, Notice, Panel } from "@/design-system";
import { AuthLayout } from "../AuthLayout";
import { fetchInvite, fetchOrgSeat, OrgApiError, requestCode, verifyCode, type InvitePage } from "@/lib/org-api";

/**
 * An employee's way in, from the link their manager shared.
 *
 * Three steps on one screen: read who invited you and what your manager will
 * see, give your name and email, type the 6-digit code. No password.
 */
export function JoinCompany() {
  const { token = "" } = useParams();
  const navigate = useNavigate();
  const [invite, setInvite] = useState<InvitePage | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [step, setStep] = useState<"details" | "code">("details");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchInvite(token)
      .then(setInvite)
      .catch((caught) => setFailure(caught instanceof OrgApiError ? caught.message : "Este link no funciona."));
  }, [token]);

  const send = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await requestCode(token, email, name);
      setStep("code");
    } catch (caught) {
      setError(caught instanceof OrgApiError ? caught.message : "No se pudo enviar el código.");
    } finally {
      setBusy(false);
    }
  };

  const enter = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await verifyCode(token, email, code);
      await fetchOrgSeat(true);
      navigate("/app/empresa", { replace: true });
    } catch (caught) {
      setError(caught instanceof OrgApiError ? caught.message : "No se pudo entrar.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout home="companies">
      <Panel className="w-full max-w-md p-6 sm:p-8">
        {failure ? (
          <Notice tone="error">{failure}</Notice>
        ) : !invite ? (
          <p className="text-sm text-cream-dim">Cargando la invitación…</p>
        ) : (
          <>
            <p className="text-xs font-semibold uppercase tracking-wide text-accent-text">Invitación</p>
            <h1 className="mt-1 text-2xl font-semibold text-cream-bright">{invite.company}</h1>
            <p className="mt-1 text-sm text-cream-dim">Equipo {invite.team}. Vas a practicar llamadas con un cliente simulado.</p>

            <div className="mt-5 flex gap-3 rounded-xl bg-surface-lift p-4" role="note">
              <Eye aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-accent-text" />
              <p className="text-sm text-cream-bright">{invite.notice}</p>
            </div>

            {step === "details" ? (
              <form className="mt-5 flex flex-col gap-3" onSubmit={(event) => void send(event)}>
                <label className="flex flex-col gap-1 text-sm text-cream-dim">
                  Tu nombre
                  <input className="field-control text-cream-bright" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required minLength={2} maxLength={80} />
                </label>
                <label className="flex flex-col gap-1 text-sm text-cream-dim">
                  Tu correo
                  <input className="field-control text-cream-bright" type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
                </label>
                <label className="flex items-start gap-2 text-sm text-cream-bright">
                  <input type="checkbox" className="mt-1" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
                  Entiendo que mi jefe verá mis prácticas en este equipo.
                </label>
                <p className="text-xs text-cream-dim">
                  Qué datos se guardan, quién los ve y tus derechos:{" "}
                  <Link to="/empresas/privacidad" target="_blank" className="font-semibold text-accent-text underline underline-offset-2">
                    aviso de privacidad
                  </Link>
                  .
                </p>
                {invite.full && <Notice tone="error">Tu empresa ya usó todos sus cupos. Avísale a tu jefe.</Notice>}
                <Action type="submit" disabled={busy || !accepted || invite.full || name.trim().length < 2 || !email.includes("@")}>
                  {busy ? "Enviando…" : "Enviarme el código"}
                </Action>
              </form>
            ) : (
              <form className="mt-5 flex flex-col gap-3" onSubmit={(event) => void enter(event)}>
                <p className="text-sm text-cream-dim">Te enviamos un código de 6 dígitos a <span className="text-cream-bright">{email}</span>. Vence en 10 minutos.</p>
                <label className="flex flex-col gap-1 text-sm text-cream-dim">
                  Código
                  <input
                    className="field-control text-center text-2xl tracking-[0.5em] text-cream-bright"
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    aria-label="Código de 6 dígitos"
                    required
                  />
                </label>
                <Action type="submit" disabled={busy || code.length !== 6}>
                  {busy ? "Entrando…" : "Entrar"}
                </Action>
                <button type="button" className="focus-ring self-start rounded-full px-2 py-1 text-sm text-cream-dim hover:text-cream-bright" onClick={() => setStep("details")}>
                  Cambiar el correo o pedir otro código
                </button>
              </form>
            )}
            {error && <p role="alert" className="mt-3 text-sm text-step-text">{error}</p>}
          </>
        )}
      </Panel>
    </AuthLayout>
  );
}
