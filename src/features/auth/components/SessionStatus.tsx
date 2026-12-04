import { useEffect, useRef } from 'react';
import { Button } from '../../../shared/ui/Button';
import { StatusNotice } from '../../../shared/ui/StatusNotice';
import { useSession } from '../session/use-session';

export function SessionStatus() {
  const { state, actions } = useSession();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (state.status === 'unavailable') heading.current?.focus();
  }, [state.status]);
  if (state.status === 'checking') {
    const messages = {
      check: 'Comprobando sesión…',
      login: 'Verificando el acceso…',
      logout: 'Cerrando sesión…',
    };
    return (
      <section aria-labelledby="session-title" className="mx-auto max-w-lg">
        <h1 id="session-title" className="text-[2rem] leading-tight font-bold">
          {messages[state.operation]}
        </h1>
        <div className="mt-6">
          <StatusNotice title="Solicitud en curso">
            Espera mientras el backend verifica la operación.
          </StatusNotice>
        </div>
      </section>
    );
  }
  if (state.status !== 'unavailable') return null;
  return (
    <section aria-labelledby="session-title" className="mx-auto max-w-lg">
      <h1
        ref={heading}
        tabIndex={-1}
        id="session-title"
        className="text-[2rem] leading-tight font-bold"
      >
        Servicio no disponible
      </h1>
      <div className="mt-6">
        <StatusNotice title="No se puede verificar la sesión" tone="error">
          <p>{state.error.message}</p>
          {state.operation === 'logout' && (
            <p className="mt-2">
              No hemos confirmado el cierre de sesión. La cookie podría seguir
              activa; no se volverá a enviar el cierre automáticamente.
            </p>
          )}
          {state.operation === 'login' && state.resultUncertain && (
            <p className="mt-2">
              El acceso puede haberse completado. Comprueba la sesión antes de
              volver a enviar tus credenciales.
            </p>
          )}
          {state.error.retryAfterMs !== null && (
            <p className="mt-2">
              El servidor indica esperar al menos{' '}
              {Math.ceil(state.error.retryAfterMs / 1000)} segundos antes de
              intentarlo de nuevo.
            </p>
          )}
        </StatusNotice>
      </div>
      <div className="mt-6">
        <Button
          onClick={() => {
            void actions.check();
          }}
        >
          Comprobar sesión
        </Button>
      </div>
    </section>
  );
}
