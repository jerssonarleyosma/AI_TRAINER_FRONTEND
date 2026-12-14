import { Link } from 'react-router';
import { StatusNotice } from '../../../shared/ui/StatusNotice';
import { useExams } from '../state/use-exams';
import { ExamError } from './ExamError';

export function ExamDashboardStatus() {
  const { state, controller } = useExams();

  if (state.status === 'active' && state.active) {
    return (
      <div className="mt-5">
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
      </div>
    );
  }

  if (
    state.status === 'unavailable' &&
    state.error &&
    !controller.chatGuard.isAllowed()
  ) {
    return (
      <div className="mt-5 space-y-3">
        <ExamError
          error={state.error}
          onRetry={() => {
            void controller.revalidate();
          }}
        />
        <p className="text-sm text-text-secondary">
          No se ha confirmado el cierre del examen. El chat permanece bloqueado
          hasta poder comprobarlo.
        </p>
      </div>
    );
  }

  return null;
}
