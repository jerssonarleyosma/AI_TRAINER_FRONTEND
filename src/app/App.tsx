import {
  Link,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
} from 'react-router';
import { ChevronRight, House } from 'lucide-react';
import { RequireSession } from '../features/auth/components/RequireSession';
import { LoginPage } from '../features/auth/pages/LoginPage';
import { SessionProvider } from '../features/auth/session/SessionProvider';
import { WelcomePage } from '../features/welcome/WelcomePage';
import { TrainingMaterialsPage } from '../features/training/pages/TrainingMaterialsPage';
import { TrainingModulesPage } from '../features/training/pages/TrainingModulesPage';
import { Bot, UsersRound } from 'lucide-react';
import { RouteFocus } from './router/RouteFocus';
import { NotFoundPage } from './pages/NotFoundPage';
import { ExamProvider } from '../features/exams/state/ExamProvider';
import { ExamHistoryPage } from '../features/exams/pages/ExamHistoryPage';
import { ExamAttemptPage } from '../features/exams/pages/ExamAttemptPage';
import { ExamCertificatePage } from '../features/exams/pages/ExamCertificatePage';
import { ExamReviewQueue } from '../features/exams/pages/ExamReviewQueue';

export function App() {
  const { pathname } = useLocation();
  const isLoginRoute = pathname === '/login';
  const breadcrumbLabels: Record<string, string> = {
    '/training/materials': 'Gestión de Material Formativo',
    '/training/modules': 'Mis Módulos de Formación',
    '/training/exams': 'Historial de exámenes',
    '/training/exams/reviews': 'Calificaciones pendientes',
  };
  const isCertificateRoute =
    /^\/training\/exams\/attempts\/[^/]+\/certificate$/.test(pathname);
  const breadcrumbLabel = isCertificateRoute
    ? 'Certificado de aprobación'
    : breadcrumbLabels[pathname];
  const isTrainingRoute = breadcrumbLabel !== undefined;

  return (
    <div
      className={
        isTrainingRoute
          ? 'training-route-layout flex min-h-screen flex-col'
          : 'flex min-h-screen flex-col'
      }
    >
      <a
        className="sr-only z-50 rounded bg-surface p-3 text-atento-secondary focus:not-sr-only focus:fixed focus:top-4 focus:left-4"
        href="#main-content"
      >
        Saltar al contenido
      </a>
      <header className="relative z-10 shrink-0 border-b-2 border-atento-primary bg-white shadow-[0px_3px_0px_#0F172A]">
        <div className="mx-auto flex min-h-18 w-[80%] max-w-none flex-wrap items-center justify-between gap-3 px-1 py-3">
          <Link
            to="/"
            aria-label="AI Trainer, inicio"
            className="group inline-flex items-center gap-3 rounded-xl"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-lg border-2 border-atento-primary bg-[#F26430] text-white shadow-[3px_3px_0px_#0F172A] transition-transform duration-150 group-hover:-translate-y-0.5">
              <Bot className="h-5 w-5" aria-hidden />
            </span>
            <span className="flex flex-col">
              <span className="text-lg font-black leading-tight tracking-[-0.03em] text-atento-primary">
                AI Trainer
              </span>
              <span className="font-mono text-[9px] font-bold uppercase tracking-[0.12em] text-atento-secondary">
                Entrenamiento inteligente
              </span>
            </span>
          </Link>
          <span className="inline-flex items-center gap-2 rounded-full border-2 border-atento-primary bg-atento-accent px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-atento-secondary shadow-[2px_2px_0px_#0F172A] sm:px-4 sm:text-xs">
            <span className="h-2.5 w-2.5 rounded-full border border-atento-primary bg-[#F26430]" />
            Plataforma en proceso de desarrollo
          </span>
        </div>
      </header>
      <RouteFocus />
      <main
        id="main-content"
        tabIndex={-1}
        className={
          isLoginRoute
            ? 'flex w-full max-w-none flex-1 flex-col bg-[#F4F7FB] bg-[linear-gradient(to_right,#DCE5F2_1px,transparent_1px),linear-gradient(to_bottom,#DCE5F2_1px,transparent_1px)] bg-size-[28px_28px] p-0 focus:outline-none'
            : isTrainingRoute
              ? 'training-route-main mx-auto flex w-full px-[4%] max-w-none flex-1 flex-col bg-[#F4F7FB] bg-[linear-gradient(to_right,#DCE5F2_1px,transparent_1px),linear-gradient(to_bottom,#DCE5F2_1px,transparent_1px)] bg-size-[28px_28px] py-8 xl:py-10'
              : 'mx-auto flex w-full max-w-none flex-1 flex-col bg-[#F4F7FB] bg-[linear-gradient(to_right,#DCE5F2_1px,transparent_1px),linear-gradient(to_bottom,#DCE5F2_1px,transparent_1px)] bg-size-[28px_28px] px-[4%] py-8 lg:py-10'
        }
      >
        {breadcrumbLabel && (
          <nav
            aria-label="Miga de pan"
            className="mb-3 flex shrink-0 items-center gap-2 font-mono text-xs font-bold uppercase tracking-[0.08em]"
          >
            <Link
              to="/welcome"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border-2 border-atento-primary bg-white px-2.5 text-atento-secondary shadow-[2px_2px_0px_#0F172A] transition hover:-translate-y-0.5 hover:bg-[#DBEAFE]"
            >
              <House className="h-3.5 w-3.5" aria-hidden />
              Panel
            </Link>
            <ChevronRight className="h-4 w-4 text-text-secondary" aria-hidden />
            <span
              aria-current="page"
              className="truncate rounded-lg border-2 border-atento-primary bg-[#DBEAFE] px-2.5 py-1.5 text-atento-primary shadow-[2px_2px_0px_#0F172A]"
            >
              {breadcrumbLabel}
            </span>
          </nav>
        )}
        <Routes>
          <Route
            element={
              <SessionProvider>
                <Outlet />
              </SessionProvider>
            }
          >
            <Route path="/" element={<Navigate to="/welcome" replace />} />
            <Route path="/login" element={<LoginPage />} />
            <Route element={<RequireSession />}>
              <Route
                element={
                  <ExamProvider>
                    <Outlet />
                  </ExamProvider>
                }
              >
                <Route path="/welcome" element={<WelcomePage />} />
                <Route
                  path="/training/materials"
                  element={<TrainingMaterialsPage />}
                />
                <Route
                  path="/training/modules"
                  element={<TrainingModulesPage />}
                />
                <Route path="/training/exams" element={<ExamHistoryPage />} />
                <Route
                  path="/training/exams/reviews"
                  element={<ExamReviewQueue />}
                />
                <Route
                  path="/training/exams/attempts/:attemptId"
                  element={<ExamAttemptPage />}
                />
                <Route
                  path="/training/exams/attempts/:attemptId/certificate"
                  element={<ExamCertificatePage />}
                />
              </Route>
            </Route>
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      <footer className="shrink-0 border-t-2 border-atento-primary bg-atento-secondary text-white">
        <div className="mx-auto flex w-[90%] max-w-none flex-col gap-6 px-1 py-6 md:flex-row md:items-center md:justify-between md:gap-8">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border-2 border-atento-primary bg-[#F26430] text-white shadow-[3px_3px_0px_#0F172A]">
              <UsersRound className="h-5 w-5" aria-hidden />
            </span>
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#BFDBFE]">
                Equipo detrás de AI Trainer
              </p>
              <p className="mt-1 text-lg font-black tracking-[-0.02em] sm:text-xl">
                E-learning <span className="text-[#FDBA9A]">Solutions</span>
              </p>
              <p className="mt-1 text-xs text-atento-accent">
                AI Trainer · Plataforma de entrenamiento
              </p>
            </div>
          </div>

          <div>
            <p className="mb-2 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#BFDBFE]">
              Equipo de trabajo
            </p>
            <ul
              className="flex flex-wrap gap-2"
              aria-label="Integrantes del equipo"
            >
              {['Jersson Osma', 'Federico Aldana', 'Juan Avendaño'].map(
                (name) => (
                  <li
                    key={name}
                    className="rounded-full border-2 border-atento-primary bg-white px-3 py-1.5 text-sm font-bold text-atento-primary shadow-[2px_2px_0px_#0F172A] transition-transform duration-150 hover:-translate-y-0.5"
                  >
                    {name}
                  </li>
                ),
              )}
            </ul>
          </div>
        </div>
      </footer>
    </div>
  );
}
