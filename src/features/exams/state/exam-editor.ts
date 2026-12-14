import { ApiError } from '../../../shared/api/errors';
import {
  examAnswerSchema,
  type ExamAttempt,
  type ExamSaveInput,
} from '../api/contracts';
import type { ExamsApi } from '../api/exams-api';

type Answer = ExamSaveInput['answer'];
export type DraftQuestion = {
  answer: Answer;
  revision: number;
  version: number;
  savedVersion: number;
  status: 'saved' | 'pending' | 'saving' | 'error';
};
type EditorState = {
  attempt: ExamAttempt;
  drafts: Record<string, DraftQuestion>;
  busy: boolean;
  frozen: boolean;
  error: ApiError | null;
  notice: string | null;
};
const asError = (error: unknown) =>
  error instanceof ApiError ? error : new ApiError('network');
function draftsFor(attempt: ExamAttempt): Record<string, DraftQuestion> {
  return Object.fromEntries(
    attempt.questions.map((question) => [
      question.id,
      {
        answer: question.response,
        revision: question.revision,
        version: 0,
        savedVersion: 0,
        status: 'saved' as const,
      },
    ]),
  );
}

// Una cola por pregunta, sin persistencia en el navegador y sin reenvíos tras
// errores. Cada petición captura versión y revisión; una respuesta antigua no
// puede sustituir un borrador posterior.
export function createExamEditor(
  initial: ExamAttempt,
  api: Pick<ExamsApi, 'saveAnswer' | 'submitAttempt' | 'getAttempt'>,
  onAttempt: (attempt: ExamAttempt) => void,
) {
  let state: EditorState = {
    attempt: initial,
    drafts: draftsFor(initial),
    busy: false,
    frozen: initial.status !== 'in_progress',
    error: null,
    notice: null,
  };
  const listeners = new Set<() => void>();
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  const flights = new Map<string, Promise<void>>();
  let abort = new AbortController();
  let generation = 0;
  let disposed = false;
  let reconciling = false;
  let retryAt = 0;
  function publish(next: Partial<EditorState>) {
    state = { ...state, ...next };
    if (!disposed) listeners.forEach((listener) => listener());
  }
  function update(id: string, value: Partial<DraftQuestion>) {
    const draft = state.drafts[id];
    if (draft)
      publish({ drafts: { ...state.drafts, [id]: { ...draft, ...value } } });
  }
  function clearTimers() {
    timers.forEach(clearTimeout);
    timers.clear();
  }
  function current(run: number) {
    return !disposed && run === generation;
  }
  function accept(attempt: ExamAttempt) {
    if (attempt.id !== initial.id || attempt.advisorId !== initial.advisorId)
      throw new ApiError('contract');
    publish({
      attempt,
      drafts: draftsFor(attempt),
      frozen: attempt.status !== 'in_progress',
    });
    onAttempt(attempt);
  }
  async function reconcile(
    notice = 'Se recargó el estado del servidor. Revisa las respuestas antes de continuar.',
  ) {
    if (disposed || reconciling || Date.now() < retryAt) return;
    reconciling = true;
    clearTimers();
    const run = ++generation;
    abort.abort();
    abort = new AbortController();
    flights.clear();
    publish({
      frozen: true,
      busy: true,
      error: null,
      notice:
        'Consultando el estado del servidor. Los borradores no confirmados no se consideran guardados.',
    });
    try {
      const attempt = await api.getAttempt(initial.id, abort.signal);
      if (current(run)) {
        accept(attempt);
        publish({ notice });
      }
    } catch (failure) {
      if (current(run)) {
        const error = asError(failure);
        retryAt = Date.now() + (error.retryAfterMs ?? 0);
        publish({ error, frozen: true });
      }
    } finally {
      if (current(run)) {
        reconciling = false;
        publish({ busy: false });
      }
    }
  }
  function send(id: string): Promise<void> {
    const existing = flights.get(id);
    if (existing) return existing;
    const run = generation;
    const task = (async () => {
      // El primer await evita carreras al registrar la promesa de esta cola.
      await Promise.resolve();
      while (current(run)) {
        const draft = state.drafts[id];
        if (!draft || draft.version === draft.savedVersion) return;
        if (state.frozen || Date.parse(state.attempt.expiresAt) <= Date.now())
          return;
        const version = draft.version;
        update(id, { status: 'saving' });
        try {
          const parsed = examAnswerSchema.safeParse(
            draft.answer && 'text' in draft.answer && !draft.answer.text.trim()
              ? null
              : draft.answer,
          );
          if (!parsed.success) throw new ApiError('validation');
          const result = await api.saveAnswer(
            initial.id,
            id,
            {
              answer: parsed.data,
              expectedRevision: draft.revision,
            },
            abort.signal,
          );
          if (!current(run)) return;
          if (!result.saved) {
            publish({
              frozen: true,
              notice:
                'El examen ya está cerrado. Se consultarán las respuestas que sí llegaron al servidor.',
            });
            // No se ejecuta submit ni se da por guardado el borrador local.
            void reconcile(
              'El examen se cerró. Se recuperaron únicamente las respuestas confirmadas por el servidor.',
            );
            return;
          }
          if (result.revision <= draft.revision) throw new ApiError('contract');
          const latest = state.drafts[id];
          update(id, {
            revision: result.revision,
            savedVersion: version,
            status: latest?.version === version ? 'saved' : 'pending',
          });
        } catch (failure) {
          if (!current(run)) return;
          const error = asError(failure);
          retryAt = Date.now() + (error.retryAfterMs ?? 0);
          update(id, { status: 'error' });
          publish({ error });
          // Una revisión desconocida o un conflicto requiere GET, no retry.
          publish({ frozen: true });
          clearTimers();
          if (error.code === 'EXAM_REVISION_CONFLICT')
            void reconcile(
              'Otra pestaña cambió la respuesta. Se recargó el intento; los borradores no confirmados no se sobrescribieron en el servidor.',
            );
          throw error;
        }
      }
    })();
    flights.set(id, task);
    void task
      .finally(() => {
        if (flights.get(id) === task) flights.delete(id);
      })
      .catch(() => {});
    return task;
  }
  function edit(id: string, answer: Answer) {
    const draft = state.drafts[id];
    if (
      !draft ||
      disposed ||
      state.frozen ||
      state.busy ||
      Date.parse(state.attempt.expiresAt) <= Date.now()
    )
      return;
    update(id, { answer, version: draft.version + 1, status: 'pending' });
    const timer = timers.get(id);
    if (timer) clearTimeout(timer);
    timers.set(
      id,
      setTimeout(() => {
        timers.delete(id);
        void send(id).catch(() => {});
      }, 600),
    );
  }
  async function submit() {
    if (disposed || state.busy || state.frozen) return;
    if (Date.parse(state.attempt.expiresAt) <= Date.now()) {
      await reconcile(
        'El plazo terminó. Consultando el cierre y las respuestas guardadas en el servidor.',
      );
      return;
    }
    clearTimers();
    const run = generation;
    publish({ busy: true, error: null });
    try {
      await Promise.all(Object.keys(state.drafts).map(send));
      if (!current(run) || state.frozen) return;
      if (
        Object.values(state.drafts).some(
          (draft) => draft.version !== draft.savedVersion,
        )
      )
        throw new ApiError('contract');
      const attempt = await api.submitAttempt(initial.id, abort.signal);
      if (current(run)) accept(attempt);
    } catch (failure) {
      if (current(run)) {
        const error = asError(failure);
        retryAt = Date.now() + (error.retryAfterMs ?? 0);
        publish({ error, frozen: true });
      }
    } finally {
      if (current(run)) publish({ busy: false });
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
    edit,
    submit,
    reconcile,
    activate: () => {
      disposed = false;
      reconciling = false;
      abort = new AbortController();
    },
    dispose: () => {
      disposed = true;
      generation++;
      clearTimers();
      abort.abort();
      flights.clear();
    },
  };
}
