import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check, Headphones, MessageSquareWarning, PhoneCall, PhoneOutgoing, X } from "lucide-react";
import { Action, ContentColumn, FadeRise, Lede, ScreenFrame, SectionTitle } from "@/design-system";
import { GuidedDemo } from "./GuidedDemo";
import { LandingNav } from "../LandingNav";
import { SiteFooter } from "../SiteFooter";
import { scrollToSection } from "@/lib/scroll-to-section";
import { ApiError, sendB2bLead } from "@/lib/api";

/**
 * Mockio for companies: the page a Lima call centre lands on.
 *
 * Spanish only, like the company screens, because the pilots are in Lima.
 * One promise up top (practise the hard call before a real customer), one
 * proof (the result quotes the agent's own words), the price as decided, and
 * a form that writes a lead and mails the team.
 */

const LINES = [
  {
    icon: PhoneCall,
    name: "Cobranzas",
    body: "El cliente que niega la deuda, el que promete pagar “la próxima semana” y el que amenaza con Indecopi. Tu agente valida, escucha y cierra un compromiso con fecha, sin amenazas.",
  },
  {
    icon: PhoneOutgoing,
    name: "Ventas por teléfono",
    body: "La llamada en frío, la objeción de precio y el “lo voy a pensar”. Sin inventar descuentos ni hablar mal de la competencia.",
  },
  {
    icon: MessageSquareWarning,
    name: "Reclamos",
    body: "El cobro que el cliente no reconoce y el que exige un supervisor a la tercera llamada. Con código de reclamo y plazo real.",
  },
];

const STEPS = [
  ["Pega tu guion", "O parte de una plantilla. Mockio arma los escenarios y la lista de control: qué debe decir el agente, qué no debe decir nunca y el tono."],
  ["Comparte un link", "Tus agentes entran con su correo y un código de 6 dígitos, sin contraseña. Antes de empezar, se les avisa que su jefe verá sus prácticas."],
  ["Practican desde el celular", "Llamadas de 3 a 6 minutos con un cliente simulado por voz, que interrumpe, se molesta y cambia de tema."],
  ["Ves quién está listo", "Quién practicó, quién ya cumple el guion completo y qué paso falla más en tu equipo."],
];

export function EmpresasPage() {
  useEffect(() => {
    const previous = document.title;
    document.title = "Mockio para call centers";
    return () => {
      document.title = previous;
    };
  }, []);

  const jump = (href: string) => (event: { preventDefault(): void }) => {
    if (scrollToSection(href)) event.preventDefault();
  };

  return (
    <main className="bg-surface-base">
      <LandingNav
        links={[
          { label: "Cómo funciona", href: "#como" },
          { label: "Precio", href: "#precio" },
          { label: "Demo", href: "#demo" },
        ]}
        companies
        signIn={{ label: "Iniciar sesión", to: "/empresas/ingresar" }}
        cta={{ label: "Crear cuenta", to: "/empresas/registro" }}
      />

      <section>
        <ContentColumn className="grid items-center gap-12 py-16 md:py-24 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <FadeRise>
            <p className="text-sm font-semibold uppercase tracking-wide text-accent-text">Para call centers</p>
            <h1 className="mt-3 text-balance text-headline font-semibold text-cream-bright">
              Tus agentes practican la llamada difícil antes de tenerla con un cliente real.
            </h1>
            <Lede className="mt-6 max-w-2xl">
              Un cliente simulado por voz, desde el celular. Cada práctica se califica contra tu propio guion, con la frase exacta que dijo el agente.
            </Lede>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
              <Link to="/empresas/registro" className="focus-ring rounded-full">
                <Action withArrow tabIndex={-1} className="px-6 py-3 text-base">
                  Crear la cuenta sin tarjeta
                </Action>
              </Link>
              <a href="#contacto" onClick={jump("#contacto")} className="focus-ring inline-flex items-center rounded-full text-base font-semibold text-cream-bright underline underline-offset-4">
                Pedir un piloto
              </a>
              <a href="#demo" onClick={jump("#demo")} className="focus-ring group inline-flex items-center gap-1 rounded-full text-base font-semibold text-accent-text">
                Probar una llamada
                <ArrowRight aria-hidden className="h-4 w-4 transition-transform duration-200 ease-press group-hover:translate-x-0.5" />
              </a>
            </div>
          </FadeRise>
          <FadeRise delay={0.08}>
            <ProofCard />
          </FadeRise>
        </ContentColumn>
      </section>

      <section className="border-y border-[color:var(--line)]">
        <ContentColumn className="grid gap-8 py-14 md:grid-cols-3">
          {LINES.map(({ icon: Icon, name, body }) => (
            <FadeRise key={name}>
              <Icon aria-hidden className="h-6 w-6 text-accent-text" />
              <h2 className="mt-3 text-xl font-semibold text-cream-bright">{name}</h2>
              <p className="mt-2 text-pretty text-base text-cream-dim">{body}</p>
            </FadeRise>
          ))}
        </ContentColumn>
      </section>

      <section id="demo" className="scroll-mt-16 border-b border-[color:var(--line)] bg-surface-deep py-20 md:py-24">
        <ContentColumn className="grid gap-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-20">
          <FadeRise>
            <SectionTitle>Prueba una llamada</SectionTitle>
            <Lede className="mt-5 max-w-md">Elige qué responde el agente y mira cómo cambia su nota, su consejo y lo que practica después.</Lede>
            <p className="mt-4 text-sm text-cream-dim">Ejemplo con personas y datos inventados.</p>
          </FadeRise>
          <FadeRise delay={0.08}>
            <GuidedDemo />
          </FadeRise>
        </ContentColumn>
      </section>

      <section id="como" className="scroll-mt-16 py-20 md:py-24">
        <ContentColumn>
          <SectionTitle>Cómo funciona</SectionTitle>
          <ol className="mt-10 grid gap-8 md:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(([title, body], index) => (
              <FadeRise key={title} delay={index * 0.04}>
                <li>
                  <span className="text-sm font-semibold tabular-nums text-accent-text">{index + 1}</span>
                  <h3 className="mt-1 text-lg font-semibold text-cream-bright">{title}</h3>
                  <p className="mt-2 text-pretty text-base text-cream-dim">{body}</p>
                </li>
              </FadeRise>
            ))}
          </ol>
        </ContentColumn>
      </section>

      <section className="bg-cream-bright text-surface-base">
        <ContentColumn className="grid gap-10 py-20 md:grid-cols-2 md:py-24">
          <FadeRise>
            <h2 className="text-balance text-[clamp(2rem,4.5vw,3.5rem)] font-semibold leading-[1.04] tracking-[-0.04em]">
              No guardamos el audio de tus llamadas.
            </h2>
          </FadeRise>
          <FadeRise delay={0.08}>
            <ul className="divide-y divide-surface-base/15 border-y border-surface-base/15">
              {[
                "El jefe ve la transcripción y el puntaje. Nadie escucha una grabación, porque no existe.",
                "Los clientes de la práctica son simulados: no necesitas datos de tus clientes reales.",
                "Cada agente sabe, antes de empezar, qué ve su jefe.",
              ].map((item) => (
                <li key={item} className="flex items-start gap-4 py-5 text-lg font-semibold tracking-[-0.01em]">
                  <Check aria-hidden className="mt-1 h-5 w-5 shrink-0" strokeWidth={2.5} />
                  {item}
                </li>
              ))}
            </ul>
          </FadeRise>
        </ContentColumn>
      </section>

      <section id="precio" className="scroll-mt-16 py-20 md:py-24">
        <ContentColumn className="grid gap-12 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-20">
          <FadeRise>
            <SectionTitle>Un precio, sin activación</SectionTitle>
            <Lede className="mt-5 max-w-md">Solo pagas por los agentes que practicaron ese mes. El que no practicó, no se cobra.</Lede>
          </FadeRise>
          <FadeRise delay={0.08}>
            <div className="rounded-3xl bg-surface-card p-6 shadow-[inset_0_0_0_1px_var(--line)] sm:p-8">
              <p className="text-sm font-semibold text-cream-dim">Plan equipo</p>
              <p className="mt-2 text-5xl font-semibold tracking-[-0.03em] text-cream-bright">
                S/59 <span className="text-lg font-medium text-cream-dim">al mes + IGV</span>
              </p>
              <ul className="mt-6 flex flex-col gap-3 text-base text-cream-bright">
                {[
                  "Hasta 20 agentes activos",
                  "S/2.50 + IGV por cada agente activo desde el 21",
                  "60 minutos de práctica por agente al mes",
                  "Plantillas de cobranzas, ventas y reclamos, y escenarios desde tu guion",
                  "Panel del jefe completo",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-3">
                    <Check aria-hidden className="mt-1 h-4 w-4 shrink-0 text-accent-text" strokeWidth={2.5} />
                    {item}
                  </li>
                ))}
              </ul>
              <a href="#contacto" onClick={jump("#contacto")} className="mt-8 inline-block">
                <Action withArrow className="px-6 py-3 text-base">
                  Pedir un piloto
                </Action>
              </a>
            </div>
          </FadeRise>
        </ContentColumn>
      </section>

      <section id="contacto" className="scroll-mt-16 bg-surface-deep py-20 md:py-28">
        <ContentColumn className="grid gap-12 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-20">
          <FadeRise>
            <SectionTitle>Pide un piloto</SectionTitle>
            <Lede className="mt-5 max-w-md">Te escribimos en un día hábil para una llamada de 30 minutos. Dejamos tu primer escenario listo con tu guion.</Lede>
          </FadeRise>
          <FadeRise delay={0.08}>
            <LeadForm />
          </FadeRise>
        </ContentColumn>
      </section>

      <SiteFooter />
    </main>
  );
}

/** The one thing to believe: the result quotes what the agent actually said. */
function ProofCard() {
  return (
    <ScreenFrame className="p-5 sm:p-6">
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-2 text-sm font-semibold text-cream-bright">
          <Headphones aria-hidden className="h-4 w-4 text-accent-text" />
          Promesa de pago · Ana Q.
        </p>
        <p className="text-3xl font-semibold tabular-nums text-cream-bright">67</p>
      </div>
      <ul className="mt-4 flex flex-col gap-3 text-sm">
        <li className="flex gap-3">
          <Check aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-grow-text" />
          <div>
            <p className="text-cream-bright">Valida la identidad del titular</p>
            <p className="mt-0.5 text-cream-dim">Dijo: “me da los últimos cuatro dígitos de su DNI”</p>
          </div>
        </li>
        <li className="flex gap-3">
          <Check aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-grow-text" />
          <div>
            <p className="text-cream-bright">Informa el monto y los días de atraso</p>
            <p className="mt-0.5 text-cream-dim">Dijo: “760 soles en total, con 38 días de atraso”</p>
          </div>
        </li>
        <li className="flex gap-3">
          <X aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-step-text" />
          <p className="text-cream-bright">Repite el compromiso y pide confirmación</p>
        </li>
      </ul>
      <p className="mt-4 rounded-xl bg-surface-lift px-3 py-2 text-xs text-cream-dim">162 palabras por minuto: buen ritmo para una llamada.</p>
    </ScreenFrame>
  );
}

function LeadForm() {
  const [values, setValues] = useState({ name: "", role: "", email: "", institution: "", country: "Perú", students: "", line: "cobranzas", message: "" });
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);
  const field = "field-control text-base text-cream-bright placeholder:text-cream-faint";
  const label = "flex min-w-0 flex-col gap-1.5 text-sm font-semibold text-cream-dim";
  const set = (key: keyof typeof values) => (event: { target: { value: string } }) => setValues((current) => ({ ...current, [key]: event.target.value }));

  if (state === "sent") {
    return (
      <p role="status" className="flex items-center gap-3 rounded-2xl bg-grow-soft px-5 py-4 text-base font-semibold text-grow-text">
        <Check aria-hidden className="h-5 w-5" strokeWidth={2.5} />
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
        <select value={values.line} onChange={set("line")} className={field}>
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
        <textarea value={values.message} onChange={set("message")} rows={3} maxLength={2000} className={`${field} resize-y`} />
      </label>
      {error && (
        <p role="alert" className="rounded-xl bg-step-soft px-3 py-2 text-sm text-step-text sm:col-span-2">
          {error}
        </p>
      )}
      <div className="sm:col-span-2">
        <Action type="submit" withArrow disabled={state === "sending"} className="px-6 py-3 text-base">
          Pedir un piloto
        </Action>
        <p className="mt-3 text-xs text-cream-dim">
          Lee los <Link to="/empresas/terminos" className="underline underline-offset-2">términos para empresas</Link> y el{" "}
          <Link to="/empresas/privacidad" className="underline underline-offset-2">aviso de privacidad para empleados</Link>.
        </p>
      </div>
    </form>
  );
}
