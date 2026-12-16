import { useEffect, useState, useSyncExternalStore } from 'react';
import { Button } from '../../../shared/ui/Button';
import { StatusNotice } from '../../../shared/ui/StatusNotice';
import type { ExamAttempt } from '../api/contracts';
import type { ExamsApi } from '../api/exams-api';
import { createExamEditor } from '../state/exam-editor';
import { useExams } from '../state/use-exams';
import { ExamError } from './ExamError';
import { ExamQuestionInput } from './ExamQuestionInput';

function formatExamTime(seconds: number) {
  const rounded = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(rounded / 60)}:${String(rounded % 60).padStart(2, '0')}`;
}

export function ExamRunner({
  initial,
  api,
  onResult,
}: {
  initial: ExamAttempt;
  api: ExamsApi;
  onResult: (attempt: ExamAttempt) => void;
}) {
  const { state: examState, controller } = useExams();
  const [editor] = useState(() =>
    createExamEditor(initial, api, (attempt) => {
      controller.observeAttempt(attempt);
      if (attempt.status !== 'in_progress') onResult(attempt);
    }),
  );
  const state = useSyncExternalStore(editor.subscribe, editor.getSnapshot);
  const [now, setNow] = useState(Date.now);
  const expired = Date.parse(state.attempt.expiresAt) <= now;
  useEffect(() => {
    editor.activate();
    return editor.dispose;
  }, [editor]);
  useEffect(() => {
    const warnUnsaved = (event: BeforeUnloadEvent) => {
      const snapshot = editor.getSnapshot();
      if (
        snapshot.busy ||
        Object.values(snapshot.drafts).some(
          (draft) => draft.version !== draft.savedVersion,
        )
      ) {
        event.preventDefault();
      }
    };
    window.addEventListener('beforeunload', warnUnsaved);
    return () => window.removeEventListener('beforeunload', warnUnsaved);
  }, [editor]);
  useEffect(() => {
    if (examState.status === 'clear')
      void editor.reconcile(
        'El estado del examen cambió en el servidor. Consultando el intento actualizado.',
      );
  }, [editor, examState.status]);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (expired)
      void editor.reconcile(
        'El plazo terminó. Se consulta al servidor para confirmar el cierre; no se supone que los borradores estén guardados.',
      );
  }, [editor, expired]);
  useEffect(() => {
    const reconnect = () => {
      void editor.reconcile(
        'Conexión recuperada. Se recargaron las respuestas del servidor; comprueba cualquier borrador que no estuviera guardado.',
      );
    };
    window.addEventListener('online', reconnect);
    return () => window.removeEventListener('online', reconnect);
  }, [editor]);
  const total =
    (Date.parse(state.attempt.expiresAt) -
      Date.parse(state.attempt.startedAt)) /
    1000;
  const labels = {
    saved: 'Guardada',
    pending: 'Pendiente de guardar',
    saving: 'Guardando…',
    error: 'No guardada',
  };
  return (
    <section aria-label="Resolver examen" className="space-y-5 dark:text-white">
      <StatusNotice title="Chat bloqueado durante el examen">
        Responde sin ayuda del asistente. Las respuestas se guardan
        automáticamente. Antes de entregar se confirmarán todos los guardados
        pendientes.
      </StatusNotice>
      <p>
        Duración total: <strong>{formatExamTime(total)}</strong> (plazo fijado
        por el servidor).
      </p>
      <p
        role="timer"
        aria-label="Tiempo restante"
        className="text-xl font-bold"
      >
        Tiempo restante:{' '}
        {formatExamTime((Date.parse(state.attempt.expiresAt) - now) / 1000)}
      </p>
      {state.notice && (
        <StatusNotice title="Estado actualizado">{state.notice}</StatusNotice>
      )}
      {state.error && (
        <ExamError
          key={`${state.error.kind}:${state.error.code}`}
          error={state.error}
          onRetry={() => {
            void editor.reconcile();
          }}
        />
      )}
      {state.frozen && !state.error && (
        <p role="status">
          Edición detenida mientras se confirma el estado del examen.
        </p>
      )}
      {expired && !state.busy && !state.error && (
        <Button
          onClick={() => {
            void editor.reconcile(
              'Comprobando el cierre del examen con el servidor.',
            );
          }}
        >
          Comprobar cierre del examen
        </Button>
      )}
      <ol className="space-y-5">
        {state.attempt.questions.map((question) => {
          const draft = state.drafts[question.id]!;
          return (
            <li
              key={question.id}
              className="space-y-3 rounded-2xl border-2 border-atento-primary bg-white p-5 shadow-[3px_3px_0px_#0F172A]"
            >
              <ExamQuestionInput
                question={question}
                answer={draft.answer}
                disabled={state.busy || state.frozen || expired}
                onChange={(answer) => editor.edit(question.id, answer)}
              />
              <p role="status" className="text-sm">
                {labels[draft.status]}
              </p>
            </li>
          );
        })}
      </ol>
      <Button
        disabled={state.busy || state.frozen || expired}
        onClick={() => {
          void editor.submit();
        }}
      >
        {state.busy ? 'Confirmando estado…' : 'Entregar examen'}
      </Button>
      <p className="text-sm text-text-secondary">
        La nota la calcula el servidor. Las respuestas abiertas pueden quedar
        pendientes de revisión.
      </p>
    </section>
  );
}
