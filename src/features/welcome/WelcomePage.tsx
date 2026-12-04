import { useEffect } from 'react';
import { Button } from '../../shared/ui/Button';
import { StatusNotice } from '../../shared/ui/StatusNotice';
import { useSession } from '../auth/session/use-session';

export function WelcomePage() {
  const { state, actions } = useSession();
  useEffect(() => {
    document.getElementById('main-content')?.focus();
  }, []);
  if (state.status !== 'authenticated') return null;
  return (
    <section
      aria-labelledby="welcome-title"
      className="mx-auto max-w-lg rounded-xl border border-border bg-surface p-6 shadow-sm"
    >
      <h1 id="welcome-title" className="text-[2rem] leading-tight font-bold">
        Bienvenido a AI Trainer
      </h1>
      <p className="mt-6 text-text-secondary">Has iniciado sesión como:</p>
      <p className="mt-2 font-medium">{state.user.email}</p>
      {state.csrfError && (
        <div className="mt-6">
          <StatusNotice title="Protección pendiente de preparar">
            Tu identidad está verificada. La protección CSRF se volverá a
            preparar antes de la próxima operación.
          </StatusNotice>
        </div>
      )}
      <div className="mt-8">
        <Button
          onClick={() => {
            void actions.logout();
          }}
        >
          Cerrar sesión
        </Button>
      </div>
    </section>
  );
}
