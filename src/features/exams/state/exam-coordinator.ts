import { ApiError } from '../../../shared/api/errors';
import type { ExamAttempt } from '../api/contracts';
import { createExamsApi, type ExamsApi } from '../api/exams-api';

export type ExamState = {
  status: 'checking' | 'active' | 'clear' | 'unavailable';
  active: ExamAttempt | null;
  error: ApiError | null;
};

export function createExamCoordinator(
  userId: string,
  api: Pick<ExamsApi, 'listAttempts' | 'getAttempt'> = createExamsApi(),
  notify: () => void = () => {},
) {
  let onNotify = notify;
  let state: ExamState = { status: 'checking', active: null, error: null };
  const listeners = new Set<() => void>();
  let generation = 0;
  let retryAt = 0;
  // El estudio no depende de que el módulo de exámenes esté habilitado.
  // Una vez confirmado o iniciado un intento, el bloqueo se conserva hasta
  // que el servidor confirme su cierre o la ausencia de un intento propio.
  let blocked = false;
  let blockedBeforeStart = false;
  let flight:
    { controller: AbortController; promise: Promise<void> } | undefined;

  function publish(next: ExamState) {
    if (next.status === 'active') blocked = true;
    if (next.status === 'clear') blocked = false;
    state = next;
    listeners.forEach((listener) => listener());
  }
  function cancel() {
    generation += 1;
    flight?.controller.abort();
    flight = undefined;
  }
  function revalidate(): Promise<void> {
    if (flight) return flight.promise;
    if (Date.now() < retryAt) return Promise.resolve();
    const run = generation;
    const controller = new AbortController();
    publish({ status: 'checking', active: state.active, error: null });
    const promise = (async () => {
      try {
        let before: number | undefined;
        while (true) {
          const rows = await api.listAttempts(before, controller.signal);
          if (controller.signal.aborted || run !== generation) return;
          for (const row of rows) {
            if (row.advisorId !== userId || row.status !== 'in_progress')
              continue;
            const attempt = await api.getAttempt(row.id, controller.signal);
            if (controller.signal.aborted || run !== generation) return;
            if (attempt.id !== row.id || attempt.advisorId !== userId)
              throw new ApiError('contract');
            if (attempt.status === 'in_progress') {
              retryAt = 0;
              publish({ status: 'active', active: attempt, error: null });
              return;
            }
            // Leer materializa vencimientos: continuar buscando, no inferir por reloj local.
          }
          if (rows.length < 50) {
            retryAt = 0;
            publish({ status: 'clear', active: null, error: null });
            return;
          }
          const next = rows.at(-1)?.sequenceNumber;
          if (next === undefined || (before !== undefined && next >= before))
            throw new ApiError('contract');
          before = next;
        }
      } catch (failure) {
        if (controller.signal.aborted || run !== generation) return;
        const error =
          failure instanceof ApiError ? failure : new ApiError('network');
        retryAt =
          error.retryAfterMs === null ? 0 : Date.now() + error.retryAfterMs;
        publish({
          status: 'unavailable',
          active: state.active,
          error,
        });
      } finally {
        if (run === generation) flight = undefined;
      }
    })();
    flight = { controller, promise };
    return promise;
  }
  function invalidate() {
    cancel();
    return revalidate();
  }
  function reportBlocked() {
    blocked = true;
    // Nunca se libera por un aviso del navegador; solo tras consulta del servidor.
    try {
      onNotify();
    } catch {
      /* La sincronización opcional no desbloquea el chat. */
    }
    void invalidate();
  }
  function observeAttempt(attempt: ExamAttempt) {
    if (attempt.advisorId !== userId) return;
    if (attempt.status !== 'in_progress' && state.active?.id !== attempt.id) {
      // Consultar un resultado antiguo no debe liberar otro examen activo.
      void revalidate();
      return;
    }
    cancel();
    retryAt = 0;
    publish({
      status: attempt.status === 'in_progress' ? 'active' : 'clear',
      active: attempt.status === 'in_progress' ? attempt : null,
      error: null,
    });
    try {
      onNotify();
    } catch {
      /* El servidor sigue siendo la autoridad. */
    }
  }
  return {
    getSnapshot: () => state,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    revalidate,
    invalidate,
    cancel,
    observeAttempt,
    beginStart: () => {
      cancel();
      blockedBeforeStart = blocked;
      blocked = true;
      publish({ ...state, status: 'checking', error: null });
    },
    startFailed: (error: ApiError) => {
      retryAt = Math.max(retryAt, Date.now() + (error.retryAfterMs ?? 0));
      // Estos rechazos no crean un intento. Un timeout o fallo de red sí deja
      // el resultado incierto: conserva el bloqueo hasta reconciliar.
      if (
        error.kind === 'http' &&
        ([401, 403, 404, 422, 429].includes(error.status ?? 0) ||
          error.code === 'EXAMS_NOT_READY' ||
          error.code === 'EXAM_NOT_CONFIGURED')
      ) {
        blocked = blockedBeforeStart || state.active !== null;
        publish({ ...state, status: 'unavailable', error });
      }
      void invalidate();
    },
    chatGuard: {
      isAllowed: () => !blocked,
      onBlocked: reportBlocked,
    },
    setNotify: (listener: () => void) => {
      onNotify = listener;
    },
  };
}
export type ExamCoordinator = ReturnType<typeof createExamCoordinator>;
