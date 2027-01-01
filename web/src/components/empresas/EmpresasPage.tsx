import { useEffect, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { HeroVideo, Wordmark } from "@/design-system";
import { AudienceTabs } from "../AudienceTabs";
import { scrollToSection } from "@/lib/scroll-to-section";
import { Customers } from "./Customers";
import { GuidedDemo } from "./GuidedDemo";
import { Pilot } from "./Pilot";
import { Steps } from "./Steps";

/**
 * Mockio for companies: the page a Lima call centre lands on.
 *
 * The same house as the people's home (its footage, black ground, Mocki and
 * amber), with the customers an agent will face as its first screen. Spanish
 * only, like the company screens, because the pilots are in Lima.
 */

const HERO_VIDEO = import.meta.env.VITE_HERO_VIDEO ?? "/hero-2.mp4";
const STILL = "/hero-2.jpg";

const NAV = [
  ["Prueba una llamada", "#demo"],
  ["Cómo funciona", "#como"],
  ["Precio", "#precio"],
] as const;

const PROMISES = [
  { title: "Sin audio guardado.", body: "El jefe ve la transcripción y el puntaje. Nadie escucha una grabación, porque no existe.", ground: "bg-[#8DBBF3]" },
  { title: "Sin datos de tus clientes.", body: "Los clientes de la práctica son simulados. No necesitas subir ningún caso real.", ground: "bg-[#F4A98C]" },
  { title: "Sin sorpresas.", body: "Cada agente sabe, antes de empezar, qué ve su jefe.", ground: "bg-[#8FD0A2]" },
];

const jump = (href: string) => (event: { preventDefault(): void }) => {
  if (scrollToSection(href)) event.preventDefault();
};

export function EmpresasPage() {
  useEffect(() => {
    document.title = "Mockio para call centers";
    const meta = "Para equipos de cobranzas, ventas y reclamos: tus agentes practican por voz con clientes simulados y tú ves quién cumple el guion y qué le falta.";
    document.querySelector('meta[name="description"]')?.setAttribute("content", meta);
    document.querySelector('meta[property="og:title"]')?.setAttribute("content", document.title);
    document.querySelector('meta[property="og:description"]')?.setAttribute("content", meta);
  }, []);

  return (
    <main lang="es" className="overflow-x-clip bg-black text-white">
      <div className="on-media relative isolate flex min-h-[100svh] flex-col overflow-hidden">
        <HeroVideo bare focus="object-[50%_20%] md:object-[65%_15%]" src={HERO_VIDEO} poster={STILL} />
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-black/60" />
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-black" />

        <div className="relative z-10 border-b border-white/15 pt-[env(safe-area-inset-top,0px)]">
          <AudienceTabs current="companies" media className="mx-auto max-w-6xl px-4 sm:px-6" />
        </div>
        <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 pt-4 sm:px-6">
          <Wordmark className="text-xl font-semibold text-white" />
          <nav aria-label="Secciones" className="hidden gap-1 md:flex">
            {NAV.map(([label, href]) => (
              <a key={href} href={href} onClick={jump(href)} className="focus-ring rounded-full px-3 py-1.5 text-sm text-white/80 transition-colors hover:text-white">
                {label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-1">
            <Link to="/empresas/ingresar" className="focus-ring whitespace-nowrap rounded-full px-2.5 py-1.5 text-sm text-white/80 transition-colors hover:text-white">
              Iniciar sesión
            </Link>
            {/* Below 360px the two do not fit beside the name; the hero has it. */}
            <Link to="/empresas/registro" className="focus-ring hidden whitespace-nowrap rounded-full bg-white px-3.5 py-1.5 text-sm font-medium text-black transition-opacity hover:opacity-85 min-[360px]:inline-flex">
              Crear cuenta
            </Link>
          </div>
        </header>

        <section className="relative z-10 mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-4 py-10 text-center sm:px-6">
          <h1 className="text-balance text-4xl font-semibold tracking-[-0.03em] sm:text-6xl sm:leading-[1.02]">Entrena a tu call center sin practicar con clientes reales</h1>
          <p className="mt-4 max-w-xl text-balance text-base text-white/75 sm:text-lg">
            Para equipos de cobranzas, ventas y reclamos. Tus agentes practican por voz con clientes simulados y tú ves quién cumple el guion y qué le falta.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-x-5 gap-y-3">
            <Link
              to="/empresas/registro"
              className="focus-ring inline-flex min-h-12 items-center rounded-full bg-accent px-6 text-base font-semibold text-accent-ink transition-transform duration-150 ease-press active:scale-[0.97]"
            >
              Crear la cuenta sin tarjeta
            </Link>
            <a href="#contacto" onClick={jump("#contacto")} className="focus-ring inline-flex min-h-12 items-center rounded-full px-2 text-base font-medium text-white underline decoration-white/40 underline-offset-4 hover:decoration-white">
              Pedir un piloto
            </a>
          </div>
        </section>

        <div className="relative z-10 pb-8">
          <Customers />
        </div>
      </div>

      <section id="demo" aria-labelledby="demo-heading" className="mx-auto w-full max-w-5xl scroll-mt-4 px-4 py-16 sm:px-6 sm:py-24">
        <div className="mx-auto max-w-xl text-center">
          <h2 id="demo-heading" className="text-balance text-3xl font-semibold leading-tight tracking-[-0.03em] sm:text-4xl">Contéstale tú a Rosa</h2>
          <p className="mt-3 text-base text-white/75">Elige qué responde el agente y mira cómo cambian su nota y su consejo.</p>
        </div>
        {/* The page's one patch of daylight, as on the people's home. */}
        <div className="-mx-4 mt-10 bg-gradient-to-b from-[#CFE3FB] via-[#F7F1E6] to-[#FBDD97] px-3 py-8 sm:mx-0 sm:rounded-[28px] sm:px-8 sm:py-14">
          <div className="mx-auto max-w-2xl">
            <GuidedDemo />
          </div>
        </div>
        <p className="mt-4 text-center text-sm text-white/65">Ejemplo con personas y datos inventados.</p>
      </section>

      <div className="on-media">
        <Steps />

        <section aria-labelledby="promises-heading" className="py-16 sm:py-24">
          <h2 id="promises-heading" className="mx-auto w-full max-w-5xl px-4 text-3xl font-semibold leading-tight tracking-[-0.03em] sm:px-6 sm:text-4xl">
            <span className="text-white/55">Reglas claras</span> para tu equipo.
          </h2>
          <ul className="mt-10 grid gap-1.5 md:grid-cols-3">
            {PROMISES.map(({ title, body, ground }) => (
              <li key={title} className={`flex min-h-52 flex-col justify-between gap-10 p-6 text-accent-ink md:min-h-80 lg:p-8 ${ground}`}>
                <h3 className="text-balance text-2xl font-semibold tracking-[-0.02em] lg:text-3xl">{title}</h3>
                <p className="max-w-xs text-base leading-snug">{body}</p>
              </li>
            ))}
          </ul>
        </section>

        <Pricing />
        <Pilot />
        <Footer />
      </div>
    </main>
  );
}

const button = "focus-ring mt-auto inline-flex min-h-11 w-fit items-center gap-2 rounded-full bg-black px-5 text-sm font-semibold text-white transition-transform duration-150 ease-press active:scale-[0.97]";

function Pricing() {
  return (
    <section id="precio" aria-labelledby="precio-heading" className="mx-auto w-full max-w-5xl scroll-mt-4 px-4 py-16 sm:px-6 sm:py-24">
      <div className="relative isolate -mx-4 grid gap-8 overflow-hidden bg-[#1C1C1E] px-4 py-10 sm:mx-0 sm:rounded-[28px] sm:p-8 lg:grid-cols-[0.8fr_2fr] lg:gap-6 lg:py-14">
        <div aria-hidden className="absolute inset-y-0 right-0 -z-10 w-full lg:w-1/2">
          <img src={STILL} alt="" loading="lazy" className="h-full w-full object-cover object-[60%_30%] opacity-70" />
          <div className="absolute inset-0 bg-[#1C1C1E]/75 lg:bg-transparent" />
        </div>
        <div className="flex flex-col justify-between gap-6">
          <h2 id="precio-heading" className="text-balance text-3xl font-semibold leading-tight tracking-[-0.03em]">Pagas por quien practica.</h2>
          <p className="text-base font-medium leading-snug">
            Sin costo de activación. <span className="block text-white/65">El agente que no practicó ese mes no se cobra.</span>
          </p>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <Plan
            className="bg-white"
            name="Plan equipo"
            price="S/59"
            per="al mes + IGV"
            points={["Hasta 20 agentes activos", "S/2.50 + IGV por cada agente activo desde el 21", "60 minutos de práctica por agente al mes", "Plantillas, escenarios desde tu guion y panel del jefe"]}
          >
            <Link to="/empresas/registro" className={button}>
              Crear la cuenta <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </Plan>
          <Plan
            className="bg-accent"
            name="Piloto"
            price="S/199"
            per="una vez + IGV"
            points={["Hasta 30 agentes durante 30 días", "Tu primer escenario listo con tu guion", "Si sigues, se descuenta de tu primera cuenta mensual"]}
          >
            <a href="#contacto" onClick={jump("#contacto")} className={button}>
              Pedir un piloto <ArrowRight className="h-4 w-4" aria-hidden />
            </a>
          </Plan>
        </div>
      </div>
    </section>
  );
}

function Plan({ name, price, per, points, className, children }: { name: string; price: string; per: string; points: string[]; className: string; children: ReactNode }) {
  return (
    <article className={`flex flex-col rounded-[20px] p-6 text-accent-ink ${className}`}>
      <h3 className="text-base font-semibold">{name}</h3>
      <p className="mt-2 flex flex-wrap items-baseline gap-x-2">
        <span className="text-5xl font-semibold tracking-[-0.04em]">{price}</span>
        <span className="text-sm">{per}</span>
      </p>
      <ul className="mb-8 mt-6 divide-y divide-accent-ink/20 border-y border-accent-ink/20 text-sm font-medium">
        {points.map((point) => (
          <li key={point} className="py-3">{point}</li>
        ))}
      </ul>
      {children}
    </article>
  );
}

const FOOTER = [
  { title: "Mockio para empresas", links: [["Ver el panel del jefe", "/empresas/demo"], ["Crear la cuenta", "/empresas/registro"], ["Entrar a tu empresa", "/empresas/ingresar"]] },
  { title: "Legal", links: [["Términos para empresas", "/empresas/terminos"], ["Privacidad para empleados", "/empresas/privacidad"]] },
] as const;

/** Few links, set large enough to be the footer rather than its small print. */
function Footer() {
  return (
    <footer className="mx-auto w-full max-w-6xl px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] pt-16 sm:px-6">
      <div className="flex flex-col gap-12 md:flex-row md:gap-20">
        {FOOTER.map(({ title, links }) => (
          <nav key={title} aria-label={title}>
            <p className="flex items-center gap-2 text-sm text-white/65">
              <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-accent" />
              {title}
            </p>
            <ul className="mt-3">
              {links.map(([label, to]) => (
                <li key={to}>
                  <Link to={to} className="focus-ring inline-block rounded py-1 text-xl font-medium tracking-[-0.01em] transition-colors hover:text-accent-text">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
        <Wordmark className="text-3xl font-semibold text-white md:ml-auto md:self-start" />
      </div>
      <div className="mt-14 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-white/15 pt-5 text-sm text-white/65">
        <a href="mailto:hello@getmockio.com" className="focus-ring rounded py-1 hover:text-white">hello@getmockio.com</a>
        <p>© {new Date().getFullYear()} Mockio</p>
      </div>
    </footer>
  );
}
