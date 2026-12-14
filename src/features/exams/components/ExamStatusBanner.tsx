import { Link } from 'react-router';
import { StatusNotice } from '../../../shared/ui/StatusNotice';
import { useExams } from '../state/use-exams';
import { ExamError } from './ExamError';
import { useSession } from '../../auth/session/use-session';

export function ExamStatusBanner() {
  const { state, controller } = useExams();
  const { state: session } = useSession();
  return (
    <aside
      aria-label="Estado global de evaluaciones"
      className="mb-6 space-y-3"
    >
      <Link
        to="/training/exams"
        className="inline-flex min-h-11 items-center rounded-lg font-semibold text-atento-secondary underline underline-offset-4"
      >
        Historial de exámenes
      </Link>
      {session.status === 'authenticated' &&
        session.user.roles.some(
          (role) => role === 'formador' || role === 'admin',
        ) && (
          <Link
            to="/training/exams/reviews"
            className="ml-4 inline-flex min-h-11 items-center rounded-lg font-semibold text-atento-secondary underline underline-offset-4"
          >
            Calificaciones pendientes
          </Link>
        )}
      {state.status === 'checking' && (
        <p role="status" className="text-sm text-text-secondary">
          Comprobando si tienes un examen en curso…
        </p>
      )}
      {state.status === 'active' && state.active && (
        <StatusNotice title="Chat bloqueado durante el examen">
          <p>
            Examen en curso: {state.active.title}. El bloqueo se mantiene al
            cambiar de curso.
          </p>
          <Link
            to={`/training/exams/attempts/${state.active.id}`}
            className="mt-2 inline-flex min-h-11 items-center rounded-lg font-semibold underline"
          >
            Abrir intento en curso
          </Link>
        </StatusNotice>
      )}
      {state.status === 'unavailable' &&
        state.error &&
        !controller.chatGuard.isAllowed() && (
          <>
            <ExamError
              error={state.error}
              onRetry={() => {
                void controller.revalidate();
              }}
            />
            <p className="text-sm text-text-secondary">
              No se ha confirmado el cierre del examen. El chat permanece
              bloqueado hasta poder comprobarlo.
            </p>
          </>
        )}
    </aside>
  );
}
