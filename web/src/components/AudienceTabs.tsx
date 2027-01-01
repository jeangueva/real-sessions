import { HOMES } from "@/lib/homes";
import { Link } from "react-router-dom";
import { useLocale } from "@/hooks/useLocale";

/**
 * Mockio's two front doors: companies training their agents, and people
 * rehearsing for themselves. Each has its own page, sign-up and platform, so the
 * same two tabs sit above both pages and on every way in.
 */

export type Audience = "people" | "companies";

const COPY: Record<string, { label: string; people: string; companies: string }> = {
  es: { label: "Elige tu Mockio", people: "Personas", companies: "Empresas" },
  en: { label: "Choose your Mockio", people: "Personal", companies: "Companies" },
  pt: { label: "Escolha seu Mockio", people: "Pessoas", companies: "Empresas" },
  fr: { label: "Choisissez votre Mockio", people: "Particuliers", companies: "Entreprises" },
  it: { label: "Scegli il tuo Mockio", people: "Persone", companies: "Aziende" },
  de: { label: "Wähle dein Mockio", people: "Privat", companies: "Unternehmen" },
};

export function AudienceTabs({
  current,
  to = HOMES,
  media = false,
  className = "",
}: {
  current: Audience;
  /** Where each tab leads: the homes, or the matching way in. */
  to?: Record<Audience, string>;
  /** Over the hero's footage, where the ink is always white. */
  media?: boolean;
  className?: string;
}) {
  const { locale } = useLocale();
  const copy = COPY[locale] ?? COPY.en!;
  const ink = media
    ? { on: "border-white text-white", off: "text-white/75 hover:text-white" }
    : { on: "border-accent text-cream-bright", off: "text-cream-dim hover:text-cream-bright" };
  return (
    <nav aria-label={copy.label} className={`flex gap-6 ${className}`}>
      {(["companies", "people"] as const).map((audience) => (
        <Link
          key={audience}
          to={to[audience]}
          aria-current={audience === current ? "page" : undefined}
          className={`focus-ring inline-flex h-11 items-center border-b-2 text-sm transition-colors ${
            audience === current ? `font-semibold ${ink.on}` : `border-transparent font-medium ${ink.off}`
          }`}
        >
          {copy[audience]}
        </Link>
      ))}
    </nav>
  );
}
