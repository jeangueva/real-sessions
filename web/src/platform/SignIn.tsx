import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AuthLayout } from "./AuthLayout";
import { GoogleButton } from "./GoogleButton";
import { pendingThesisName } from "@/lib/pending-thesis";
import { Action, Field, Notice } from "@/design-system";
import { ApiError, signIn, signUp } from "@/lib/api";
import { track } from "@/lib/analytics";
import { privacyFor, termsFor, legalLocale } from "@/legal/content";
import { useLocale, useT } from "@/hooks/useLocale";

/**
 * Sign in or create an account. One screen with a mode switch rather than two
 * routes: the fields are identical and people routinely arrive at the wrong one.
 */
/** Kept here rather than in every locale file: it is one sentence on one screen. */
const PENDING_NOTE: Record<string, string> = {
  es: "Tu tesis «{name}» está lista. Crea tu cuenta y la leemos al entrar.",
  pt: "Seu trabalho «{name}» está pronto. Crie sua conta e o lemos ao entrar.",
  en: "Your thesis “{name}” is ready. Create your account and we read it as you come in.",
};

const PENDING_TITLE: Record<string, string> = {
  es: "Crea tu cuenta para ver tu diagnóstico.",
  pt: "Crie sua conta para ver seu diagnóstico.",
  en: "Create your account to see your diagnosis.",
};

export function SignIn({ start = "in" }: { start?: "in" | "up" }) {
  const t = useT();
  const { locale } = useLocale();
  const navigate = useNavigate();
  const { state } = useLocation() as { state: { from?: string } | null };
  // A thesis picked on the public page: this visitor is almost certainly
  // new, so the form opens on sign-up and says what happens next.
  const [pending] = useState(() => pendingThesisName());
  const [mode, setMode] = useState<"in" | "up">(() => (pending ? "up" : start));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await (mode === "in" ? signIn : signUp)(email, password);
      if (mode !== "in") track("account created");
      navigate(state?.from ?? "/app", { replace: true });
    } catch (caught) {
      setError(
        caught instanceof ApiError ? caught.message : t("auth.wentWrong"),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout tabs={mode === "in" ? { people: "/signin", companies: "/empresas/ingresar" } : { people: "/registro", companies: "/empresas/registro" }}>
    <h1 className="text-title font-semibold text-cream-bright">
      {mode === "in"
        ? t("auth.signInTitle")
        : pending
          ? (PENDING_TITLE[locale] ?? PENDING_TITLE.en)
          : t("auth.signUpTitle")}
    </h1>
    {pending && (
      <p className="mt-3 rounded-2xl bg-accent-soft px-4 py-3 text-sm text-accent-text">
        {(PENDING_NOTE[locale] ?? PENDING_NOTE.en)!.replace("{name}", pending)}
      </p>
    )}

    {/* Above the form, because somebody who has a Google account and uses it
        here never has to read the form at all — and because the fastest way
        in belongs where the eye lands first. It draws nothing when the
        deployment has no Client ID, so this leaves no empty gap. */}
    <div className="mt-8 flex flex-col gap-4">
      <GoogleButton
        onSignedIn={() => navigate(state?.from ?? "/app", { replace: true })}
        onError={() => setError(t("auth.googleFailed"))}
      />
    </div>

    <form onSubmit={submit} className="mt-6 flex flex-col gap-5">
      <Field label={t("auth.email")} htmlFor="email">
        <input
          id="email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="field-control text-sm text-cream-bright placeholder:text-cream-faint"
          placeholder="you@example.com"
        />
      </Field>

      <Field
        label={t("auth.password")}
        htmlFor="password"
        hint={mode === "up" ? t("auth.passwordHint") : undefined}
      >
        <input
          id="password"
          type="password"
          required
          /* Tells password managers whether to offer a saved password or
             generate a new one. */
          autoComplete={mode === "in" ? "current-password" : "new-password"}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="field-control text-sm text-cream-bright"
        />
      </Field>

      {error && (
        <Notice tone="error">{error}</Notice>
      )}

      <Action type="submit" disabled={busy} className="w-full py-3">
        {busy ? "…" : mode === "in" ? t("auth.signIn") : t("auth.create")}
      </Action>
    </form>

    {mode === "up" && (
      <p className="mt-5 text-xs leading-relaxed text-cream-faint">
        {t("auth.acceptPre")}{" "}
        <Link
          to="/terms"
          className="focus-ring rounded underline underline-offset-4 hover:text-cream-bright"
        >
          {termsFor(legalLocale(locale)).title}
        </Link>{" "}
        {t("auth.acceptAnd")}{" "}
        <Link
          to="/privacy"
          className="focus-ring rounded underline underline-offset-4 hover:text-cream-bright"
        >
          {privacyFor(legalLocale(locale)).title}
        </Link>
        .
      </p>
    )}

    {mode === "in" && (
      <Link
        to="/reset"
        className="focus-ring mt-6 block rounded text-xs text-cream-dim underline underline-offset-4 transition-colors hover:text-cream-bright"
      >
        {t("auth.forgot")}
      </Link>
    )}

    <button
      onClick={() => {
        setMode((current) => (current === "in" ? "up" : "in"));
        setError(null);
      }}
      className="focus-ring mt-3 rounded text-xs text-cream-dim underline underline-offset-4 transition-colors hover:text-cream-bright"
    >
      {mode === "in"
        ? t("auth.toSignUp")
        : t("auth.toSignIn")}
    </button>

    </AuthLayout>
  );
}
