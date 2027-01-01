import { lazy, Suspense, useEffect } from "react";
import { isThesisSection, thesisPath } from "@/lib/spaces";
import { MotionConfig } from "framer-motion";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { EmpresasPage } from "@/components/empresas/EmpresasPage";
import { HOMES } from "@/lib/homes";
import { WorkspaceHome } from "@/platform/WorkspaceHome";
import { CompanyTerms, EmployeePrivacy, Privacy, Terms } from "@/legal/LegalPage";
import { SignIn } from "@/platform/SignIn";
import { ResetPassword } from "@/platform/ResetPassword";
import { Unsubscribe } from "@/platform/Unsubscribe";
import { ConfirmEmail } from "@/platform/ConfirmEmail";
import { LocaleProvider } from "@/hooks/useLocale";
import { pageView, startAnalytics } from "@/lib/analytics";
import { DevDataToggle } from "@/platform/DevDataToggle";

/**
 * The signed-in half, fetched when someone goes there.
 *
 * A visitor who reads the landing page and leaves — most of them — was
 * downloading the interview screen, the charts, the settings and the review
 * queue along with it. None of that can be reached without an account, so
 * none of it belongs in the first request.
 *
 * The landing page, the legal pages and the sign-in screen stay eager: they
 * are the first thing a stranger sees, and a spinner in front of them would
 * trade a smaller download for a slower page.
 */
const CompanySignIn = lazy(() => import("@/platform/org/CompanySignIn").then((m) => ({ default: m.CompanySignIn })));
const CompanySignup = lazy(() => import("@/platform/org/CompanySignup").then((m) => ({ default: m.CompanySignup })));
const JoinCompany = lazy(() => import("@/platform/org/JoinCompany").then((m) => ({ default: m.JoinCompany })));
const OrgHome = lazy(() => import("@/platform/org/OrgHome").then((m) => ({ default: m.OrgHome })));
const OrgCall = lazy(() => import("@/platform/org/OrgCall").then((m) => ({ default: m.OrgCall })));
const OrgResult = lazy(() => import("@/platform/org/OrgResult").then((m) => ({ default: m.OrgResult })));
const OrgPlan = lazy(() => import("@/platform/org/OrgPlan").then((m) => ({ default: m.OrgPlan })));
const OpsCompanies = lazy(() => import("@/platform/org/OpsCompanies").then((m) => ({ default: m.OpsCompanies })));
const OrgPanel = lazy(() => import("@/platform/org/OrgPanel").then((m) => ({ default: m.OrgPanel })));
const OrgManage = lazy(() => import("@/platform/org/OrgManage").then((m) => ({ default: m.OrgManage })));
const ScenarioEditor = lazy(() => import("@/platform/org/ScenarioEditor").then((m) => ({ default: m.ScenarioEditor })));
const AppShell = lazy(() => import("@/platform/AppShell").then((m) => ({ default: m.AppShell })));
const SessionSetup = lazy(() => import("@/platform/SessionSetup").then((m) => ({ default: m.SessionSetup })));
const LiveInterview = lazy(() => import("@/platform/LiveInterview").then((m) => ({ default: m.LiveInterview })));
const FeedbackReport = lazy(() => import("@/platform/FeedbackReport").then((m) => ({ default: m.FeedbackReport })));
const Progress = lazy(() => import("@/platform/Progress").then((m) => ({ default: m.Progress })));
const Profile = lazy(() => import("@/platform/Profile").then((m) => ({ default: m.Profile })));
const Review = lazy(() => import("@/platform/Review").then((m) => ({ default: m.Review })));
const Settings = lazy(() => import("@/platform/Settings").then((m) => ({ default: m.Settings })));
const ShareCard = lazy(() => import("@/platform/ShareCard").then((m) => ({ default: m.ShareCard })));
const Applications = lazy(() => import("@/platform/Applications").then((m) => ({ default: m.Applications })));
const Advisor = lazy(() => import("@/platform/Advisor").then((m) => ({ default: m.Advisor })));
const Warmup = lazy(() => import("@/platform/Warmup").then((m) => ({ default: m.Warmup })));
/** /app/thesis → the thesis's own address, carrying the query and the tab named in the hash. */
function ThesisMoved() {
  const { search, hash } = useLocation();
  const section = hash.slice(1);
  return <Navigate to={`${thesisPath(isThesisSection(section) ? section : "ensayar")}${search}`} replace />;
}

const Thesis = lazy(() => import("@/platform/Thesis").then((m) => ({ default: m.Thesis })));
const TrainingConversations = lazy(() => import("@/platform/TrainingConversations").then((m) => ({ default: m.TrainingConversations })));
const CustomScenario = lazy(() => import("@/platform/CustomScenario").then((m) => ({ default: m.CustomScenario })));
const IntuitionTrainer = lazy(() => import("@/platform/IntuitionTrainer").then((m) => ({ default: m.IntuitionTrainer })));
const InterviewDetail = lazy(() => import("@/platform/InterviewDetail").then((m) => ({ default: m.InterviewDetail })));
/**
 * Lazy although it is public, which is the opposite of the rule above.
 *
 * A shared report is a page a stranger lands on directly from a link, so it is
 * never the second request — nothing is saved by having it in the first
 * bundle, and everyone who only reads the landing page would carry it.
 */
const SharedReport = lazy(() => import("@/platform/SharedReport").then((m) => ({ default: m.SharedReport })));
/**
 * The front page. Advisors have already handed out `/?asesor=CODE`, which was
 * the people's home when it was sent, so that link still leads there.
 */
function Home() {
  const { search } = useLocation();
  return new URLSearchParams(search).has("asesor") ? <Navigate to={`${HOMES.people}${search}`} replace /> : <EmpresasPage />;
}

/** `/empresas` was the company home's own address, and is in links already sent. */
function EmpresasMoved() {
  const { search, hash } = useLocation();
  return <Navigate to={`${HOMES.companies}${search}${hash}`} replace />;
}

/** The two pages for the people around the student: affiliates and schools. */
const AffiliatesPage = lazy(() => import("@/components/AffiliatesPage").then((m) => ({ default: m.AffiliatesPage })));
const PublicLanding = lazy(() => import("@/components/PublicLanding").then((m) => ({ default: m.PublicLanding })));
const EmpresasDemo = lazy(() => import("@/components/empresas/EmpresasDemo").then((m) => ({ default: m.EmpresasDemo })));
const InstitutionsPage = lazy(() => import("@/components/InstitutionsPage").then((m) => ({ default: m.InstitutionsPage })));
/** Public and reached from a link a student sent, like a shared report. */
const GiftPage = lazy(() => import("@/platform/GiftPage").then((m) => ({ default: m.GiftPage })));
const JoinCall = lazy(() => import("@/platform/JoinCall").then((m) => ({ default: m.JoinCall })));

/**
 * One page view per route change.
 *
 * Inside the router because that is the only place that knows a route actually
 * changed: PostHog's own listener fires on the history events this app uses
 * for its own state too — the settings tabs and the `#plan` anchor among
 * them — and would count those as visits.
 */
function RouteViews() {
  const { pathname } = useLocation();
  useEffect(() => {
    startAnalytics();
    pageView(pathname);
  }, [pathname]);
  return null;
}

export function App() {
  return (
    /**
     * `reducedMotion="user"` makes Framer Motion respect the OS setting the
     * way the CSS in index.css already did. Without it that rule covered only
     * CSS animations, so every JS-driven entrance still moved — and since
     * those entrances are what make content visible, a reader who asked for
     * less motion could be left looking at an empty panel.
     */
    <MotionConfig reducedMotion="user">
    <LocaleProvider>
    <BrowserRouter>
      <RouteViews />
      {/* Worst-case data for break-ui — a dev build only. */}
      {import.meta.env.DEV && <DevDataToggle />}
      <Routes>
        {/* Companies first; the people's home is the other tab. */}
        <Route path="/" element={<Home />} />
        <Route path="/personas" element={<Suspense fallback={null}><PublicLanding /></Suspense>} />
        <Route path="/entrevistas" element={<Suspense fallback={null}><PublicLanding /></Suspense>} />
        <Route path="/afiliados" element={<Suspense fallback={null}><AffiliatesPage /></Suspense>} />
        <Route path="/empresas" element={<EmpresasMoved />} />
        <Route path="/empresas/terminos" element={<CompanyTerms />} />
        <Route path="/empresas/privacidad" element={<EmployeePrivacy />} />
        <Route path="/empresas/demo" element={<Suspense fallback={null}><EmpresasDemo /></Suspense>} />
        <Route path="/instituciones" element={<Suspense fallback={null}><InstitutionsPage /></Suspense>} />
        <Route path="/signin" element={<SignIn key="in" />} />
        <Route path="/registro" element={<SignIn key="up" start="up" />} />
        {/* One route for both halves: request a link, or use one. */}
        <Route path="/reset" element={<ResetPassword />} />
        <Route path="/unsubscribe" element={<Unsubscribe />} />
        {/* Public, and outside the shell below: the reader was sent this link
            and has no account. `/r/` rather than `/report/` because the link
            gets pasted into chat windows that break long URLs. */}
        <Route
          path="/r/:token"
          element={
            <Suspense fallback={null}>
              <SharedReport />
            </Suspense>
          }
        />
        {/* Someone else pays for a student's plan: no account involved. */}
        <Route
          path="/regalo/:token"
          element={
            <Suspense fallback={null}>
              <GiftPage />
            </Suspense>
          }
        />
        {/* A classmate joining a group defence from the host's link: no account. */}
        <Route
          path="/llamada/:roomId"
          element={
            <Suspense fallback={null}>
              <JoinCall />
            </Suspense>
          }
        />
        <Route path="/verify" element={<ConfirmEmail />} />
        <Route path="/empresas/ingresar" element={<Suspense fallback={null}><CompanySignIn /></Suspense>} />
        <Route path="/empresas/registro" element={<Suspense fallback={null}><CompanySignup /></Suspense>} />
        <Route path="/unirse/:token" element={<Suspense fallback={null}><JoinCompany /></Suspense>} />
        {/* Outside the shell: reachable without an account, and linked from
            the footer, the sign-up screen and the payment provider. */}
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/terms" element={<Terms />} />
        {/* Everything signed-in lives under the shell, so a new screen is one
            route plus one component — no layout wiring. */}
        <Route
          path="/app"
          element={
            /* No fallback markup: the shell resolves in a few milliseconds
               from cache, and a spinner that flashes for one frame reads as
               a glitch rather than as loading. */
            <Suspense fallback={null}>
              <AppShell />
            </Suspense>
          }
        >
          {/* Sustentación is the product: the app opens on the thesis. Interview
              practice lives one tab over, as what comes after the defence. */}
          {/* One entry point. The old per-workspace homes, which people may
              have bookmarked, land on it. */}
          <Route index element={<WorkspaceHome space="career" />} />
          <Route path="education" element={<Navigate to="/app" replace />} />
          <Route path="professional" element={<Navigate to="/app" replace />} />
          <Route path="empresa" element={<Suspense fallback={null}><OrgHome /></Suspense>} />
          <Route path="empresa/llamada/:assignmentId" element={<Suspense fallback={null}><OrgCall /></Suspense>} />
          <Route path="empresa/resultado/:id" element={<Suspense fallback={null}><OrgResult /></Suspense>} />
          <Route path="empresa/panel" element={<Suspense fallback={null}><OrgPanel /></Suspense>} />
          <Route path="empresa/plan" element={<Suspense fallback={null}><OrgPlan /></Suspense>} />
          <Route path="ops" element={<Suspense fallback={null}><OpsCompanies /></Suspense>} />
          <Route path="empresa/gestion" element={<Suspense fallback={null}><OrgManage /></Suspense>} />
          <Route path="empresa/escenarios/:id" element={<Suspense fallback={null}><ScenarioEditor /></Suspense>} />
          <Route path="training/custom" element={<Suspense fallback={null}><CustomScenario /></Suspense>} />
          <Route path="training/education" element={<Suspense fallback={null}><TrainingConversations domain="education" /></Suspense>} />
          <Route path="training/professional" element={<Suspense fallback={null}><TrainingConversations domain="professional" /></Suspense>} />
          <Route path="intuition" element={<Suspense fallback={null}><IntuitionTrainer /></Suspense>} />
          {/* The thesis workspace's sections, one address each. */}
          <Route path="tesis/:section" element={<Suspense fallback={null}><Thesis /></Suspense>} />
          <Route path="practice" element={<Suspense fallback={null}><SessionSetup /></Suspense>} />
          <Route path="session" element={<Suspense fallback={null}><LiveInterview /></Suspense>} />
          <Route path="feedback" element={<Suspense fallback={null}><FeedbackReport /></Suspense>} />
          {/* History is the bottom half of the path now. Kept as a route so
              old links and bookmarks still land somewhere true. */}
          <Route path="history" element={<Navigate to="/app/progress#sessions" replace />} />
          <Route path="progress" element={<Suspense fallback={null}><Progress /></Suspense>} />
          <Route path="profile" element={<Suspense fallback={null}><Profile /></Suspense>} />
          <Route path="review" element={<Suspense fallback={null}><Review /></Suspense>} />
          <Route path="settings" element={<Suspense fallback={null}><Settings /></Suspense>} />
          <Route path="share" element={<Suspense fallback={null}><ShareCard /></Suspense>} />
          <Route path="applications" element={<Suspense fallback={null}><Applications /></Suspense>} />
          {/* The old address, kept for links already sent in emails and payment returns. */}
          <Route path="thesis" element={<ThesisMoved />} />
          <Route path="thesis/warmup" element={<Suspense fallback={null}><Warmup /></Suspense>} />
          <Route path="advisor" element={<Suspense fallback={null}><Advisor /></Suspense>} />
          <Route path="interviews/:id" element={<Suspense fallback={null}><InterviewDetail /></Suspense>} />
        </Route>
      </Routes>
    </BrowserRouter>
    </LocaleProvider>
    </MotionConfig>
  );
}
