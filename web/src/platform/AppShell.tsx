import { HOMES } from "@/lib/homes";
import { fetchOrgSeat, type OrgSeat } from "@/lib/org-api";
import { useEffect, useId, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { ScreenBoundary } from "./ScreenBoundary";
import { PracticeLanguageMenu } from "./PracticeLanguageMenu";
import {
  Home,
  BarChart3,
  Building2,
  PhoneCall,
  ReceiptText,
  Settings2,
  BookOpenCheck,
  Briefcase,
  ClipboardCheck,
  FileSearch,
  FileUser,
  GraduationCap,
  LogIn,
  Mic,
  Play,
  Presentation,
  Route,
  Settings,
  ShieldCheck,
  Sparkles,
  ChevronDown,
} from "lucide-react";
import type { ReactNode } from "react";
import { fetchPlan, fetchPreferences, fetchSession, linkAdvisor, signOut } from "@/lib/api";
import type { Session } from "@/lib/api";
import { useLocale, useT } from "@/hooks/useLocale";
import { useThesisT } from "@/lib/thesis-copy";
import { Mark, Wordmark } from "@/design-system";
import ShinyText from "@/components/bits/ShinyText";
import { useTokenColor } from "@/hooks/useTokenColor";
import {
  rememberSpace,
  spaceOf,
  storedSpace,
  thesisPath,
  type Space,
} from "@/lib/spaces";

/**
 * The signed-in shell, for two platforms that share an account.
 *
 * `/app` is the person's own rehearsals; `/app/empresa` is their company's
 * training. Each has its own sections, its own door when signed out and its
 * own way out; someone with a seat crosses over from the account menu.
 *
 * One bar across the top, a streaming app's way, and the whole width below it
 * for the content. From `md` the open workspace's three to five sections are
 * words in the bar; below `md` they are a bar along the bottom. A section that
 * groups several screens (the thesis, the interview side) shows them as tabs
 * under the bar once inside. The search (also Ctrl+K), the workspace switch
 * and the account menu sit on the right at every width.
 */

type Icon = typeof Play;

interface Entry {
  to: string;
  label: string;
  short: string;
  icon: Icon;
  end: boolean;
  /** For the tour, which points at entries by name. */
  tour: string;
  /**
   * The screens under this entry. A group is one word in the bar; its screens
   * are the tabs under the bar when one of them is open.
   */
  children?: Entry[];
  /** Other paths that count as inside this entry, such as a live interview. */
  also?: string[];
}

const GROUP_COPY = {
  es: { thesis: "Mi tesis", sessions: "Mis sesiones", company: "Ir a" },
  en: { thesis: "My thesis", sessions: "My sessions", company: "Go to" },
  pt: { thesis: "Meu trabalho", sessions: "Minhas sessões", company: "Ir para" },
  fr: { thesis: "Mon mémoire", sessions: "Mes séances", company: "Aller à" },
};

/**
 * Each workspace's sections, in the order they are worked through.
 *
 * Few words in the bar, on purpose: a student days from their defence should
 * not read eight links to find one. Everything about the thesis is one entry,
 * "My thesis", and everything about getting hired is one, "Interviews"; their
 * screens are tabs once inside.
 */
function useSpaceEntries(_space: Space): Entry[] {
  const tt = useThesisT();
  const t = useT();
  const { locale } = useLocale();
  const g = GROUP_COPY[locale as keyof typeof GROUP_COPY] ?? GROUP_COPY.en;
  // Three places, whatever is being rehearsed: the box that starts anything,
  // the thesis (the one thing that has tools of its own), and what you have
  // done. Everything else starts from the box.
  return [
    { to: "/app", label: t("nav.home"), short: t("nav.home"), icon: Home, end: true, tour: "home" },
    {
      to: thesisPath("ensayar"), label: g.thesis, short: g.thesis, icon: Mic, end: true, tour: "thesis",
      children: [
        { to: thesisPath("ensayar"), label: tt("tabRehearse"), short: tt("shortRehearse"), icon: Mic, end: true, tour: "ensayar" },
        { to: thesisPath("diagnostico"), label: tt("tabDiagnosis"), short: tt("shortDiagnosis"), icon: FileSearch, end: false, tour: "diagnostico" },
        { to: thesisPath("repaso"), label: tt("tabStudy"), short: tt("shortStudy"), icon: BookOpenCheck, end: false, tour: "repaso" },
        { to: thesisPath("diapositivas"), label: tt("tabSlides"), short: tt("shortSlides"), icon: Presentation, end: false, tour: "diapositivas" },
        { to: thesisPath("observaciones"), label: tt("tabObservations"), short: tt("shortObservations"), icon: ClipboardCheck, end: false, tour: "observaciones" },
        { to: thesisPath("mas"), label: tt("railMore"), short: tt("shortMore"), icon: Sparkles, end: false, tour: "mas" },
      ],
      also: ["/app/thesis"],
    },
    {
      to: "/app/progress", label: g.sessions, short: g.sessions, icon: Route, end: false, tour: "progress",
      also: ["/app/feedback", "/app/interviews", "/app/history", "/app/share"],
    },
  ];
}

const COMPANY_HOME = "/app/empresa";

/** Whether a path is the company's platform rather than the person's own. */
function inCompany(pathname: string): boolean {
  return pathname === COMPANY_HOME || pathname.startsWith(`${COMPANY_HOME}/`);
}

/**
 * The company platform's sections. Spanish only, like its screens. An agent
 * has their practices; whoever leads a team opens on its panel.
 */
function companyEntries(seat: OrgSeat | null): Entry[] {
  if (!seat?.org || !seat.member) return [];
  const leads = seat.member.role !== "employee";
  const at = (page: string) => `${COMPANY_HOME}/${page}`;
  const practices: Entry = {
    to: COMPANY_HOME, label: "Mis prácticas", short: "Prácticas", icon: PhoneCall, end: true, tour: "practicas",
    also: leads ? [at("llamada")] : [at("llamada"), at("resultado")],
  };
  if (!leads) return [practices];
  return [
    { to: at("panel"), label: "Panel", short: "Panel", icon: BarChart3, end: false, tour: "panel", also: [at("resultado")] },
    { to: at("gestion"), label: "Gestión", short: "Gestión", icon: Settings2, end: false, tour: "gestion", also: [at("escenarios")] },
    { to: at("plan"), label: "Plan", short: "Plan", icon: ReceiptText, end: false, tour: "plan" },
    practices,
  ];
}

/** Whether a path is this entry's screen, or one of its group's. */
function entryActive(entry: Entry, pathname: string): boolean {
  const path = pathname.replace(/\/+$/, "") || "/";
  const own = (to: string, end: boolean) => (end ? path === to : path === to || path.startsWith(`${to}/`));
  if (entry.children) {
    return (
      entry.children.some((child) => own(child.to, child.end)) ||
      (entry.also ?? []).some((prefix) => own(prefix, false))
    );
  }
  return own(entry.to, entry.end) || (entry.also ?? []).some((prefix) => own(prefix, false));
}

/**
 * The open workspace. A path that belongs to one decides it; the screens both
 * share — settings, the review queue — stay under the one that was open.
 */
function useSpace(): Space {
  const { pathname, state } = useLocation();
  // The call screen is shared: a thesis defence runs on it too, and then it
  // is Sustentación's, not Profesional's.
  const defenseCall = Boolean((state as { defense?: unknown } | null)?.defense);
  const owned = defenseCall ? "defense" : spaceOf(pathname);
  const [last, setLast] = useState<Space>(() => owned ?? storedSpace());
  useEffect(() => {
    if (owned && owned !== last) setLast(owned);
    if (owned) rememberSpace(owned);
  }, [owned, last]);
  useEffect(() => {
    const onSpace = (event: Event) => {
      const next = (event as CustomEvent<Space>).detail;
      if (next === "defense" || next === "career") setLast(next);
    };
    window.addEventListener("mockio:space", onSpace);
    return () => window.removeEventListener("mockio:space", onSpace);
  }, []);
  return owned ?? last;
}

export function AppShell() {
  const t = useT();
  const tt = useThesisT();
  const { locale } = useLocale();
  const companyWord = (GROUP_COPY[locale as keyof typeof GROUP_COPY] ?? GROUP_COPY.en).company;
  // A student who arrived through an advisor's link is linked on their first
  // visit inside the app — linked only: sharing progress is theirs to choose.
  useEffect(() => {
    let code: string | null = null;
    try {
      code = localStorage.getItem("mockio.advisorRef");
    } catch {
      return;
    }
    if (!code) return;
    linkAdvisor(code, false)
      .catch(() => undefined)
      .finally(() => {
        try {
          localStorage.removeItem("mockio.advisorRef");
        } catch {
          // Nothing to clean up in private mode.
        }
      });
  }, []);
  const [session, setSession] = useState<Session | null>(null);
  const navigate = useNavigate();
  const location = useLocation();
  /** The live call: immersive on a phone, with its own controls at the bottom. */
  // A call holds the whole screen: no bar to tap by accident mid-sentence.
  const inCall = /^\/app\/(session|empresa\/llamada\/\d+)$/.test(location.pathname.replace(/\/+$/, ""));
  const space = useSpace();
  const company = inCompany(location.pathname);
  const personal = useSpaceEntries(space);
  // Asked only once signed in: the answer is kept for the page's life, and a
  // signed-out "no company" would hide the seat of who signs in next.
  const [seat, setSeat] = useState<OrgSeat | null>(null);
  const signedIn = session?.kind === "user";
  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    void fetchOrgSeat().then((found) => live && setSeat(found));
    return () => {
      live = false;
    };
  }, [signedIn]);
  const entries = company ? companyEntries(seat) : personal;
  /**
   * Whether to show the review entry point. The server decides — this only
   * hides a link, and the route itself is 404 for anyone not on the allowlist.
   */
  const [reviewer, setReviewer] = useState(false);
  const [isPremium, setIsPremium] = useState(false);
  /** The name from Settings → Account, shown instead of the email. */
  const [name, setName] = useState("");

  useEffect(() => {
    fetchPreferences()
      .then((result) => setName(result.preferences.candidateName.trim()))
      .catch(() => undefined);
    const onName = (event: Event) =>
      setName(String((event as CustomEvent<string>).detail ?? "").trim());
    window.addEventListener("mockio:name", onName);
    return () => window.removeEventListener("mockio:name", onName);
  }, []);

  useEffect(() => {
    fetchPlan()
      .then((result) => {
        setIsPremium(result.plan === "premium");
        setReviewer(result.reviewer);
      })
      .catch(() => setReviewer(false));
  }, []);


  useEffect(() => {
    // The gate. Every screen below this needs an account — there is no
    // anonymous identity to fall back to — so no session means the sign-in
    // page, carrying where they were headed so they land there afterwards.
    //
    // A network failure is treated the same as no session. The alternative is
    // rendering a shell whose every panel then fails its own request, which
    // reads as a broken product rather than as one asking you to sign in.
    const door = inCompany(location.pathname) ? "/empresas/ingresar" : "/signin";
    fetchSession()
      .then((result) => {
        setSession(result);
        if (result.kind !== "user") {
          navigate(door, {
            replace: true,
            state: { from: location.pathname + location.hash },
          });
        }
      })
      .catch(() => {
        setSession({ kind: null, email: null });
        navigate(door, {
          replace: true,
          state: { from: location.pathname + location.hash },
        });
      });
  }, [navigate, location.pathname, location.hash]);

  // Nothing is drawn until it is known who is looking: a flash of the shell
  // before the redirect reads as being thrown out of a page you were allowed
  // to see.
  if (session === null || session.kind !== "user") return null;

  const who = name || session.email || "";
  // What is yours rather than a place to rehearse: kept one tap away in the
  // account menu, so the bar holds only the three places.
  const account = company
    ? [{ to: "/app", label: "Ir a mi Mockio personal", icon: Home }]
    : [
    ...(seat?.org ? [{ to: COMPANY_HOME, label: `${companyWord} ${seat.org.name}`, icon: Building2 }] : []),
    { to: "/app/applications", label: t("nav.applications"), icon: Briefcase },
    { to: "/app/profile", label: t("nav.context"), icon: FileUser },
    { to: "/app/advisor", label: tt("railForAdvisors"), icon: GraduationCap },
    { to: "/app/settings", label: t("nav.settings"), icon: Settings },
    ...(reviewer ? [{ to: "/app/review", label: t("nav.review"), icon: ShieldCheck }] : []),
  ];

  return (
    <div className="flex min-h-dvh flex-col bg-surface-deep">
      <TopBar
        company={company ? (seat?.org?.name ?? "Empresas") : null}
        entries={entries}
        account={account}
        isPremium={isPremium && !company}
        who={who}
        email={session.email}
      />

      {/* `pb-20 md:pb-0` reserves the height of the mobile bar, which is
          fixed and would otherwise sit on top of the last element. */}
      <div className={`flex min-w-0 flex-1 flex-col md:pb-0 ${inCall ? "" : "pb-[calc(5rem+env(safe-area-inset-bottom,0px))]"}`}>
        {/* No transition between screens: switching sections happens dozens
            of times a session, and an exit that never finishes (a tab in
            the background, a quick second click) once left the content
            area empty. */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Outside the boundary: a screen that fails keeps its tabs, so
              the way to its siblings is still there. */}
          {!inCall && <SubNav entries={entries} />}
          <ScreenBoundary
            resetKey={location.pathname}
            title={t("screen.failedTitle")}
            body={t("screen.failedBody")}
            action={t("screen.reload")}
          >
            <Outlet />
          </ScreenBoundary>
        </div>
      </div>

      {/* Not during a call: on a phone the call's own controls are the bar
          along the bottom, and the sections' tabs sat on top of them and over
          the defence clock. Leaving goes through the call's red button. */}
      {!inCall && entries.length > 0 && <MobileNav entries={entries} space={space} />}
    </div>
  );
}

interface AccountLink {
  to: string;
  label: string;
  icon: Icon;
}

/**
 * The bar across the top, Netflix's way: the mark, the open workspace's
 * sections as plain words, and on the right the search, the workspace switch
 * and the person. The current section is bright and bold, the rest dim, and
 * nothing else marks them — the content under the bar should hold the eye.
 */
function TopBar({
  company,
  entries,
  account,
  isPremium,
  who,
  email,
}: {
  /** The company's name on its platform; null on the person's own. */
  company: string | null;
  entries: Entry[];
  account: AccountLink[];
  isPremium: boolean;
  who: string;
  email: string | null;
}) {
  const t = useT();
  const initial = (who.trim()[0] ?? "·").toUpperCase();
  return (
    <header className="nav-lifted sticky top-0 z-40 pt-[env(safe-area-inset-top)]">
      <div className="flex h-16 items-center gap-3 px-3 sm:px-5 lg:gap-6 lg:px-10">
        <Link to={company ? (entries[0]?.to ?? COMPANY_HOME) : "/app"} className="focus-ring flex shrink-0 items-center gap-2.5 rounded-[0.6rem]" aria-label="Mockio">
          <Mark size={30} className="rounded-[0.55rem] shadow-card" />
          <Wordmark mark={false} className="hidden text-lg font-semibold text-cream-bright xl:inline-flex" />
        </Link>
        {company && <span className="min-w-0 max-w-[12rem] truncate text-sm font-semibold text-cream-bright md:max-w-[16rem]">{company}</span>}

        {/* md and up: the sections as words. Few enough to fit. */}
        <nav aria-label={t("nav.sections")} className="hidden min-w-0 items-center gap-1 md:flex">
          {entries.map((entry) => (
            <TopLink key={entry.to} entry={entry} />
          ))}
        </nav>

        <div className="ml-auto flex min-w-0 shrink items-center gap-2 sm:gap-3">
          {isPremium && (
            <span className="hidden rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent-text xl:inline-flex">
              <PremiumShine />
            </span>
          )}

          {/* The company's calls are in Spanish. */}
          {!company && <PracticeLanguageMenu />}

          <Menu
            label={t("nav.settings")}
            align="right"
            header={who || email || undefined}
            trigger={
              <span
                title={email ?? undefined}
                className="relative grid h-9 w-9 place-items-center rounded-full bg-surface-card text-sm font-semibold text-cream-bright shadow-card"
              >
                {initial}
                {isPremium && (
                  <span aria-hidden className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-surface-deep bg-accent" />
                )}
              </span>
            }
            items={[
              ...account.map(({ to, label, icon }) => ({ to, label, icon })),
              {
                label: t("nav.signOut"),
                icon: LogIn,
                onSelect: () => {
                  void signOut().then(() => window.location.assign(company ? HOMES.companies : HOMES.people));
                },
              },
            ]}
          />
        </div>
      </div>
    </header>
  );
}

/** One section in the top bar: bright and bold when open, dim otherwise. */
function TopLink({ entry }: { entry: Entry }) {
  const { pathname } = useLocation();
  const active = entryActive(entry, pathname);
  return (
    <Link
      to={entry.to}
      data-tour={entry.tour}
      aria-current={active ? "page" : undefined}
      className={`focus-ring whitespace-nowrap rounded-full px-3 py-2 text-sm transition-colors duration-150 ${
        active
          ? "bg-surface-card font-semibold text-cream-bright shadow-card"
          : "font-medium text-cream-dim hover:text-cream-bright"
      }`}
    >
      {entry.label}
    </Link>
  );
}

/**
 * The open group's screens, as tabs under the bar: the thesis's six, or the
 * interview side's three. Shown only inside a group, so the bar stays short
 * and nobody meets these until they need them. Scrolls sideways on a phone.
 */
function SubNav({ entries }: { entries: Entry[] }) {
  const { pathname } = useLocation();
  const group = entries.find((entry) => entry.children && entryActive(entry, pathname));
  if (!group?.children) return null;
  return (
    <nav aria-label={group.label} className="mx-auto w-full max-w-[110rem] px-4 pt-4 sm:px-6 lg:px-10">
      <ul className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {group.children.map((child) => {
          const Icon = child.icon;
          return (
            <li key={child.to} className="shrink-0">
              <NavLink
                to={child.to}
                end={child.end}
                data-tour={child.tour}
                className={({ isActive }) =>
                  `focus-ring inline-flex min-h-10 items-center gap-2 whitespace-nowrap rounded-full px-4 text-sm font-medium shadow-card transition-colors ${
                    isActive ? "bg-cream-bright text-surface-base" : "bg-surface-card text-cream-dim hover:text-cream-bright"
                  }`
                }
              >
                <Icon className="h-4 w-4" aria-hidden />
                {child.label}
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

interface MenuItem {
  label: string;
  icon: Icon;
  to?: string;
  end?: boolean;
  tour?: string;
  onSelect?: () => void;
}

/**
 * A small disclosure menu: a button, and under it a list of links.
 *
 * Closes on a choice, on Escape (returning focus to the button) and on a click
 * anywhere else. The items are ordinary links, so the browser's own keyboard
 * handling — Tab, Enter, opening in a new tab — keeps working.
 */
function Menu({
  label,
  items,
  trigger,
  header,
  align = "left",
}: {
  label: string;
  items: MenuItem[];
  trigger?: ReactNode;
  header?: string;
  align?: "left" | "right";
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  const location = useLocation();

  useEffect(() => setOpen(false), [location.pathname]);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const row =
    "focus-ring flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm text-cream-dim transition-colors hover:bg-surface-lift hover:text-cream-bright";

  return (
    <div ref={box} className="relative shrink-0">
      <button
        ref={button}
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={id}
        aria-label={trigger ? label : undefined}
        onClick={() => setOpen((value) => !value)}
        className={`focus-ring flex items-center gap-1 rounded-full ${trigger ? "" : "px-3 py-2 text-sm font-medium text-cream-dim hover:text-cream-bright"}`}
      >
        {trigger ?? label}
        <ChevronDown className={`h-4 w-4 text-cream-dim transition-transform duration-150 ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <div
          id={id}
          className={`absolute top-full z-50 mt-2 w-64 rounded-2xl bg-surface-card p-2 shadow-float ring-1 ring-[color:var(--line)] ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          {header && (
            <p className="truncate border-b border-line px-3 pb-2 pt-1 text-xs font-medium text-cream-faint">{header}</p>
          )}
          <ul className="mt-1 flex flex-col gap-0.5">
            {items.map(({ label: itemLabel, icon: ItemIcon, to, end, tour, onSelect }) => (
              <li key={to ?? itemLabel}>
                {to ? (
                  <NavLink
                    to={to}
                    end={end}
                    data-tour={tour}
                    onClick={() => setOpen(false)}
                    className={({ isActive }) => `${row} ${isActive ? "bg-surface-lift font-semibold text-cream-bright" : ""}`}
                  >
                    <ItemIcon className="h-4 w-4 shrink-0" aria-hidden />
                    {itemLabel}
                  </NavLink>
                ) : (
                  <button
                    type="button"
                    className={row}
                    onClick={() => {
                      setOpen(false);
                      onSelect?.();
                    }}
                  >
                    <ItemIcon className="h-4 w-4 shrink-0" aria-hidden />
                    {itemLabel}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/**
 * Bottom bar, below `md` only: the open workspace's sections.
 *
 * The same sections as the top bar: three in Education, five in Professional.
 * The account is the avatar in the top bar.
 */
function MobileNav({ entries, space }: { entries: Entry[]; space: Space }) {
  const t = useT();
  const { pathname } = useLocation();
  const tab = (active: boolean) =>
    `focus-ring flex h-16 flex-col items-center justify-center gap-1 px-0.5 text-xs font-medium transition-[color,transform] duration-150 ease-press active:scale-[0.94] ${
      active ? "text-accent-text" : "text-cream-faint"
    }`;
  return (
    <nav
      aria-label={t("nav.sections")}
      /* Apple's tab bar material: translucent, with the page scrolling under
         it, and the safe-area inset so the labels clear the home indicator. */
      className="nav-lifted fixed inset-x-0 bottom-0 z-30 !border-b-0 border-t border-line pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul key={space} className="mx-auto flex max-w-md items-stretch justify-around">
        {entries.map((entry) => {
          const EntryIcon = entry.icon;
          const active = entryActive(entry, pathname);
          return (
            <li key={entry.to} className="min-w-0 flex-1">
              <Link
                to={entry.to}
                data-tour={entry.tour}
                aria-current={active ? "page" : undefined}
                className={tab(active)}
              >
                <EntryIcon className="h-5 w-5" aria-hidden />
                <span className="max-w-full truncate">{entry.short}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/**
 * The one container every app screen sits in.
 *
 * Width and gutters live here rather than in each screen. They used to be
 * hand-tuned per file — `max-w-2xl` here, `max-w-4xl` there — which pinned
 * every screen to the left edge and left half of a desktop window empty. A
 * ceiling still exists, because a table of text at 2000px is unreadable, but
 * it is one number in one place.
 */
export function PageBody({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    /* One element, not two. The gutters, the ceiling and whatever layout the
       screen asks for all have to land on the element that actually holds the
       children: with the className on an outer wrapper, a screen asking for
       `lg:grid-cols-2` laid out the wrapper's single child — so the columns
       were the wrapper's, the content stacked inside the first one, and every
       screen that asked for a grid sat squashed against the left edge with
       half the window empty. */
    <div
      className={`mx-auto w-full max-w-[110rem] px-4 py-8 sm:px-6 lg:px-10 lg:py-10 ${className}`}
    >
      {children}
    </div>
  );
}

/** Standard page header inside the shell. Every app screen uses it. */
export function PageHeader({
  title,
  meta,
  actions,
  compact = false,
  dense = false,
}: {
  title: string;
  meta?: string;
  actions?: ReactNode;
  /**
   * A screen whose content is the point, like a call: on a phone the large
   * title took a third of the screen above the video. Small there, large
   * from `sm` up as everywhere else.
   */
  compact?: boolean;
  /** Compact workspace header at every viewport, without reducing body text. */
  dense?: boolean;
}) {
  return (
    /* Apple's large title: no rule under it — the size and the space after
       it already end the header, and a line would only box it in. */
    <header className={`px-4 pb-2 sm:px-6 lg:px-10 ${dense ? "pt-4" : `lg:pt-10 ${compact ? "pt-4 sm:pt-8" : "pt-8"}`}`}>
      {/* Same container as PageBody, so the title lines up with the content
          under it at every width. */}
      <div className="mx-auto flex w-full max-w-[110rem] flex-wrap items-end justify-between gap-x-4 gap-y-3">
        {/* The title's own measure is capped even though the container is not.
            A heading that can run the full width of a desktop window stops
            being a heading and becomes a line of text: the eye has no second
            line to return to, and a long one arrives as a single unreadable
            band across the screen. */}
        <div className="min-w-0 max-w-[52rem]">
          <h1
            className={`text-balance font-light leading-[1.05] tracking-[-0.045em] text-cream-bright ${
              dense ? "text-xl sm:text-2xl" : compact ? "line-clamp-2 text-xl sm:text-[2.5rem]" : "text-[2rem] sm:text-[2.5rem]"
            }`}
          >
            {title}
          </h1>
          {meta && <p className="mt-1.5 max-w-[46rem] text-pretty text-sm leading-relaxed text-cream-dim">{meta}</p>}
        </div>
        {actions}
      </div>
    </header>
  );
}

/** "Premium" with a slow light across it. */
function PremiumShine() {
  const ink = useTokenColor("accent-text");
  const light = useTokenColor("cream-bright");
  return <ShinyText text="Premium" color={ink} shineColor={light} speed={2.4} delay={4} />;
}
