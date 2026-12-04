import { Link, Navigate, Outlet, Route, Routes } from 'react-router';
import { RequireSession } from '../features/auth/components/RequireSession';
import { LoginPage } from '../features/auth/pages/LoginPage';
import { SessionProvider } from '../features/auth/session/SessionProvider';
import { WelcomePage } from '../features/welcome/WelcomePage';
import { RouteFocus } from './router/RouteFocus';
import { NotFoundPage } from './pages/NotFoundPage';

export function App() {
  return (
    <>
      <a
        className="sr-only z-50 rounded bg-surface p-3 text-atento-secondary focus:not-sr-only focus:fixed focus:top-4 focus:left-4"
        href="#main-content"
      >
        Saltar al contenido
      </a>
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <Link
            to="/"
            aria-label="AI Trainer, inicio"
            className="rounded text-lg font-bold tracking-tight"
          >
            AI Trainer
          </Link>
          <span className="text-sm text-text-secondary">Acceso por correo</span>
        </div>
      </header>
      <RouteFocus />
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto max-w-6xl px-6 py-12 lg:py-16"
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
              <Route path="/welcome" element={<WelcomePage />} />
            </Route>
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      <footer className="mx-auto max-w-6xl px-6 pb-8 text-sm text-text-secondary">
        AI Trainer · Interfaz en construcción
      </footer>
    </>
  );
}
