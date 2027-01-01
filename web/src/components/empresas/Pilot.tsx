import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check } from "lucide-react";
import { Action } from "@/design-system";
import { ApiError, sendB2bLead } from "@/lib/api";

/** Where the flock stands around the question, from `md` up. */
const FLOCK = [
  ["/avatars/level-1.png", "left-[4%] top-0 h-20 w-20 bg-[#F9C9B4]"],
  ["/avatars/level-5.png", "left-0 top-32 h-16 w-16 bg-[#BFD9F8]"],
  ["/avatars/level-2.png", "left-[13%] top-52 h-14 w-14 bg-[#FBDD97]"],
  ["/avatars/level-6.png", "right-[4%] top-2 h-20 w-20 bg-[#BFE5CA]"],
  ["/avatars/level-3.png", "right-0 top-36 h-16 w-16 bg-[#FBDD97]"],
  ["/avatars/level-4.png", "right-[13%] top-52 h-14 w-14 bg-[#FADDEC]"],
] as const;

/** The last thing on the page: one question, and the form that answers it. */
export function Pilot() {
  return (
    <section id="contacto" aria-labelledby="contacto-heading" className="mx-auto w-full max-w-5xl scroll-mt-4 px-4 py-16 sm:px-6 sm:py-24">
      <div className="relative flex flex-col items-center text-center md:min-h-[17rem] md:justify-center">
        {FLOCK.map(([src, place]) => (
          <img key={src} src={src} alt="" loading="lazy" className={`absolute hidden rounded-full object-contain p-1 md:block ${place}`} />
        ))}
        <div aria-hidden className="mb-6 flex -space-x-3 md:hidden">
          {FLOCK.slice(0, 4).map(([src, place]) => (
            <img key={src} src={src} alt="" loading="lazy" className={`h-14 w-14 rounded-full object-contain p-1 ring-4 ring-black ${place.split(" ").at(-1)}`} />
          ))}
        </div>
        <h2 id="contacto-heading" className="max-w-xl text-balance text-4xl font-semibold leading-[1.05] tracking-[-0.03em] sm:text-5xl">
          ¿Lo probamos con tu guion?
        </h2>
        <p className="mt-4 max-w-md text-balance text-base text-white/75">Te escribimos en un día hábil para una llamada de 30 minutos y dejamos listo tu primer escenario.</p>
      </div>
      <div className="mx-auto mt-10 max-w-3xl rounded-[28px] bg-[#1C1C1E] p-5 sm:p-8">
        <LeadForm />
      </div>
    </section>
  );
}

function LeadForm() {
  const [values, setValues] = useState({ name: "", role: "", email: "", institution: "", country: "Perú", students: "", line: "cobranzas", message: "" });
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);
  const field =
    "w-full rounded-xl bg-white/10 px-4 py-3 text-base text-white outline-none ring-1 ring-white/20 transition-shadow placeholder:text-white/60 focus:ring-2 focus:ring-white/70";
  const label = "flex min-w-0 flex-col gap-1.5 text-sm font-medium text-white/80";
  const set = (key: keyof typeof values) => (event: { target: { value: string } }) => setValues((current) => ({ ...current, [key]: event.target.value }));

  if (state === "sent") {
    return (
      <p role="status" className="flex items-center justify-center gap-3 py-6 text-lg font-semibold">
        <Check aria-hidden className="h-5 w-5 text-accent-text" strokeWidth={2.5} />
        Listo. Te escribimos en un día hábil.
      </p>
    );
  }

  return (
    <form
      className="grid gap-4 sm:grid-cols-2"
      onSubmit={(event) => {
        event.preventDefault();
        setState("sending");
        setError(null);
        sendB2bLead({ ...values, kind: "company" })
          .then(() => setState("sent"))
          .catch((caught) => {
            setError(caught instanceof ApiError && caught.status === 400 ? caught.message : "No se pudo enviar. Escríbenos a hello@getmockio.com.");
            setState("idle");
          });
      }}
    >
      <label className={label}>
        Tu nombre
        <input required value={values.name} onChange={set("name")} maxLength={120} autoComplete="name" className={field} />
      </label>
      <label className={label}>
        Tu cargo
        <input value={values.role} onChange={set("role")} maxLength={120} autoComplete="organization-title" placeholder="Jefa de operaciones" className={field} />
      </label>
      <label className={label}>
        Correo de trabajo
        <input required type="email" value={values.email} onChange={set("email")} maxLength={200} autoComplete="email" className={field} />
      </label>
      <label className={label}>
        Empresa
        <input required value={values.institution} onChange={set("institution")} maxLength={160} autoComplete="organization" className={field} />
      </label>
      <label className={label}>
        Línea principal
        <select value={values.line} onChange={set("line")} className={`${field} [&>option]:text-black`}>
          <option value="cobranzas">Cobranzas</option>
          <option value="ventas">Ventas por teléfono</option>
          <option value="reclamos">Reclamos</option>
          <option value="otra">Otra</option>
        </select>
      </label>
      <label className={label}>
        Cuántos agentes
        <input type="number" min={1} inputMode="numeric" value={values.students} onChange={set("students")} className={field} />
      </label>
      <label className={`${label} sm:col-span-2`}>
        Algo más (opcional)
        <textarea value={values.message} onChange={set("message")} rows={2} maxLength={2000} className={`${field} resize-y`} />
      </label>
      {error && (
        <p role="alert" className="text-sm text-[#FFB4A0] sm:col-span-2">
          {error}
        </p>
      )}
      <div className="flex flex-col gap-4 sm:col-span-2 sm:flex-row sm:items-center">
        <Action type="submit" disabled={state === "sending"} className="shrink-0 px-6 py-3 text-base">
          Pedir un piloto
          <ArrowRight className="h-4 w-4" aria-hidden />
        </Action>
        <p className="text-xs text-white/65">
          Lee los <Link to="/empresas/terminos" className="underline underline-offset-2">términos para empresas</Link> y el{" "}
          <Link to="/empresas/privacidad" className="underline underline-offset-2">aviso de privacidad para empleados</Link>.
        </p>
      </div>
    </form>
  );
}
