import { useEffect, useState } from 'react';
import { Button } from '../../../shared/ui/Button';
import { StatusNotice } from '../../../shared/ui/StatusNotice';
import type { ApiError } from '../../../shared/api/errors';
import { useSession } from '../../auth/session/use-session';
import { examErrorMessage } from '../exam-errors';

export function ExamError({
  error,
  onRetry,
}: {
  error: ApiError;
  onRetry: () => void;
}) {
  const { actions } = useSession();
  const [waiting, setWaiting] = useState(() => (error.retryAfterMs ?? 0) > 0);
  const [deadline] = useState(() => Date.now() + (error.retryAfterMs ?? 0));
  useEffect(() => {
    if (!waiting) return;
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      const remaining = deadline - Date.now();
      if (remaining <= 0) setWaiting(false);
      else timer = setTimeout(schedule, Math.min(remaining, 2_147_483_647));
    };
    timer = setTimeout(
      schedule,
      Math.min(Math.max(0, deadline - Date.now()), 2_147_483_647),
    );
    return () => clearTimeout(timer);
  }, [deadline, waiting]);
  return (
    <div className="space-y-3">
      <StatusNotice title="Evaluaciones no disponibles" tone="error">
        {examErrorMessage(error)}
        <span className="ml-1.5 font-mono text-[11px] opacity-75">
          ({error.kind}
          {error.status ? ` ${error.status}` : ''}
          {error.code ? ` · ${error.code}` : ''})
        </span>
        {error.retryAfterMs !== null && (
          <p className="mt-2">
            Espera indicada: {Math.ceil(error.retryAfterMs / 1000)} segundos.
          </p>
        )}
      </StatusNotice>
      <Button
        disabled={waiting}
        onClick={
          error.status === 401
            ? () => {
              void actions.check();
            }
            : onRetry
        }
      >
        {error.status === 401 ? 'Comprobar sesión' : 'Actualizar exámenes'}
      </Button>
      {waiting && (
        <p role="status" className="text-sm">
          Esperando Retry-After; no se reintentará automáticamente.
        </p>
      )}
    </div>
  );
}
