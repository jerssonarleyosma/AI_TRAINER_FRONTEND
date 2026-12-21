import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router';
import { RequireSession } from '../features/auth/components/RequireSession';
import { LoginPage } from '../features/auth/pages/LoginPage';
import { SessionProvider } from '../features/auth/session/SessionProvider';
import { WelcomePage } from '../features/welcome/WelcomePage';
import { TrainingMaterialsPage } from '../features/training/pages/TrainingMaterialsPage';
import { ConfigureMaterialsPage } from '../features/training/pages/ConfigureMaterialsPage';
import { TrainingModulesPage } from '../features/training/pages/TrainingModulesPage';
import { RouteFocus } from './router/RouteFocus';
import { NotFoundPage } from './pages/NotFoundPage';
import { ExamProvider } from '../features/exams/state/ExamProvider';
import { ExamHistoryPage } from '../features/exams/pages/ExamHistoryPage';
import { ExamAttemptPage } from '../features/exams/pages/ExamAttemptPage';
import { ExamCertificatePage } from '../features/exams/pages/ExamCertificatePage';
import { ExamReviewQueue } from '../features/exams/pages/ExamReviewQueue';
import { CampaignsPage } from '../features/cohorts/pages/CampaignsPage';
import { CohortManagerPage } from '../features/cohorts/pages/CohortManagerPage';
import { TrainingCalendarPage } from '../features/cohorts/pages/TrainingCalendarPage';
import { AppFooter } from './layout/AppFooter';
import { AppShell } from './layout/AppShell';
import { ThemeProvider } from './theme/ThemeProvider';

const breadcrumbLabels: Record<string, string> = {
  '/campaigns': 'Campañas',
  '/cohorts': 'Grupos de formación',
  '/training/calendar': 'Calendario de Capacitación',
  '/training/materials': 'Gestión de Material Formativo',
  '/training/configure': 'Configurar material',
  '/training/modules': 'Módulos de formación',
  '/training/exams': 'Historial de exámenes',
  '/training/exams/reviews': 'Calificaciones pendientes',
};

function getBreadcrumbLabel(pathname: string): string | undefined {
  if (/^\/training\/exams\/attempts\/[^/]+\/certificate$/.test(pathname)) {
    return 'Certificado de aprobación';
  }
  if (/^\/training\/exams\/attempts\/[^/]+$/.test(pathname)) {
    return 'Detalle de evaluación';
  }
  return breadcrumbLabels[pathname];
}

export function App() {
  const { pathname } = useLocation();
  const isLoginRoute = pathname === '/login';
  const breadcrumbLabel = getBreadcrumbLabel(pathname);
  const isTrainingRoute = breadcrumbLabel !== undefined;

  const isShellRoute =
    pathname === '/welcome' || isTrainingRoute;

  return (
    <ThemeProvider>
      <div
        className={
          isShellRoute
            ? 'training-route-layout flex min-h-screen flex-1 flex-col'
            : 'flex min-h-screen flex-1 flex-col'
        }
      >
        <a
          className="sr-only z-50 rounded bg-surface p-3 text-atento-secondary focus:not-sr-only focus:fixed focus:top-4 focus:left-4"
          href="#main-content"
        >
          Saltar al contenido
        </a>
        <RouteFocus />
        <main
          id="main-content"
          tabIndex={-1}
          className={
            isLoginRoute
              ? 'app-grid-bg flex min-h-0 w-full max-w-none flex-1 flex-col p-0 focus:outline-none'
              : isShellRoute
                ? 'training-route-main app-grid-bg mx-auto flex min-h-0 w-full max-w-none flex-1 flex-col p-3'
                : 'app-grid-bg mx-auto flex min-h-0 w-full max-w-none flex-1 flex-col p-3'
          }
        >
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
                  <Route element={<AppShell routeLabel={breadcrumbLabel} />}>
                    <Route path="/welcome" element={<WelcomePage />} />
                    <Route path="/campaigns" element={<CampaignsPage />} />
                    <Route path="/cohorts" element={<CohortManagerPage />} />
                    <Route
                      path="/training/calendar"
                      element={<TrainingCalendarPage />}
                    />
                    <Route
                      path="/training/materials"
                      element={<TrainingMaterialsPage />}
                    />
                    <Route
                      path="/training/configure"
                      element={<ConfigureMaterialsPage />}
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
            </Route>
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </main>
        <AppFooter />
      </div>
    </ThemeProvider>
  );
}
