import { useEffect, useId, useRef, useState, type SubmitEvent } from 'react';
import { Button } from '../../shared/ui/Button';
import { StatusNotice } from '../../shared/ui/StatusNotice';
import {
  createCourseQuestionsApi,
  type CourseQuestionsApi,
} from './api/course-questions-api';
import { questionInputSchema } from './api/contracts';
import { questionErrorMessage } from './question-errors';
import { useCourseConversation } from './use-course-conversation';
import { useAnswerSpeech } from './use-answer-speech';

type Props = {
  document: { id: string; title: string };
  onVerifySession: () => Promise<void>;
  api?: CourseQuestionsApi;
};

export function CourseAssistant(props: Props) {
  // El key impide conservar mensajes o voz de otro documento.
  return <ScopedAssistant key={props.document.id} {...props} />;
}

function ScopedAssistant({ document, onVerifySession, api }: Props) {
  const [open, setOpen] = useState(false);
  const [questionsApi] = useState(() => api ?? createCourseQuestionsApi());
  const panelId = useId();
  return (
    <section
      aria-label="Asistente del curso"
      className="min-w-0 rounded-xl border-2 border-atento-primary bg-surface p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h3 className="text-lg font-bold">Asistente del curso</h3>
        <Button
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? 'Cerrar asistente' : 'Preguntar sobre este curso'}
        </Button>
      </div>
      <p className="mt-3 text-sm text-atento-primary">
        Estás consultando el curso: <strong>{document.title}</strong>. Las
        respuestas se basan únicamente en su material.
      </p>
      {open && (
        <div id={panelId}>
          <CourseChat
            documentId={document.id}
            api={questionsApi}
            onVerifySession={onVerifySession}
          />
        </div>
      )}
    </section>
  );
}

function CourseChat({
  documentId,
  api,
  onVerifySession,
}: {
  documentId: string;
  api: CourseQuestionsApi;
  onVerifySession: () => Promise<void>;
}) {
  const { turns, pending, blocked, send } = useCourseConversation(
    documentId,
    api,
  );
  const speech = useAnswerSpeech();
  const [question, setQuestion] = useState('');
  const [validation, setValidation] = useState<string | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const questionId = useId();
  const helpId = useId();
  const errorId = useId();

  useEffect(() => {
    input.current?.focus();
  }, []);

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || blocked) return;
    const parsed = questionInputSchema.safeParse({ question });
    if (!parsed.success) {
      setValidation(parsed.error.issues[0]?.message ?? 'Revisa la pregunta.');
      input.current?.focus();
      return;
    }
    speech.stop();
    setValidation(null);
    setQuestion('');
    void send(parsed.data.question);
  }

  return (
    <div className="mt-5 space-y-5">
      <p className="text-sm text-text-secondary">
        Cada pregunta es independiente: no se envía el historial al backend. La
        conversación solo permanece en memoria y se borra al cerrar el
        asistente, cambiar de curso o salir de esta vista.
      </p>
      <ol aria-label="Conversación del curso" className="space-y-4">
        {turns.map((turn, index) => (
          <li
            key={turn.id}
            className="min-w-0 space-y-3 rounded-lg border border-border p-4"
          >
            <p className="whitespace-pre-wrap wrap-anywhere text-sm">
              <strong>Tu pregunta:</strong> {turn.question}
            </p>
            {turn.status === 'pending' && (
              <p role="status">Procesando la pregunta…</p>
            )}
            {turn.status === 'failed' && (
              <div className="space-y-3">
                <StatusNotice
                  title="No se pudo completar la consulta"
                  tone="error"
                >
                  {questionErrorMessage(turn.error)}
                  {turn.error.status === 429 &&
                    turn.error.retryAfterMs !== null && (
                      <p className="mt-2">
                        Tiempo de espera indicado por el servidor:{' '}
                        {Math.ceil(turn.error.retryAfterMs / 1000)} segundos.
                      </p>
                    )}
                </StatusNotice>
                {turn.error.status === 401 && (
                  <Button
                    onClick={() => {
                      void onVerifySession();
                    }}
                  >
                    Comprobar sesión
                  </Button>
                )}
              </div>
            )}
            {turn.status === 'complete' && (
              <>
                <div role="status" aria-atomic="true">
                  <p className="text-sm font-bold">
                    {turn.answer.status === 'insufficient_context'
                      ? 'Sin evidencia suficiente en este curso'
                      : 'Respuesta del asistente'}
                  </p>
                  <p className="mt-2 whitespace-pre-wrap wrap-anywhere text-sm leading-relaxed">
                    {turn.answer.answer}
                  </p>
                </div>
                {turn.answer.sources.length > 0 && (
                  <details className="rounded-lg border border-border p-3 text-sm">
                    <summary className="cursor-pointer font-semibold text-atento-secondary">
                      Referencias ({turn.answer.sources.length})
                    </summary>
                    <ul className="mt-3 space-y-4">
                      {turn.answer.sources.map((source, sourceIndex) => (
                        <li key={`${source.chunkId}:${sourceIndex}`}>
                          <p className="font-semibold">
                            {source.sectionTitle || 'Sección sin título'}
                          </p>
                          <blockquote className="mt-2 whitespace-pre-wrap wrap-anywhere border-l-2 border-atento-secondary pl-3">
                            {source.excerpt}
                          </blockquote>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
                {speech.supported && (
                  <div className="flex flex-wrap gap-3">
                    <Button
                      onClick={() => speech.read(turn.id, turn.answer.answer)}
                      aria-label={`Leer respuesta ${index + 1}`}
                    >
                      Leer
                    </Button>
                    {speech.reading === turn.id && (
                      <Button onClick={speech.stop}>Detener</Button>
                    )}
                  </div>
                )}
              </>
            )}
          </li>
        ))}
      </ol>
      {speech.error && (
        <p role="status" className="text-sm text-text-secondary">
          {speech.error}
        </p>
      )}
      <form
        aria-label="Preguntar al asistente del curso"
        onSubmit={submit}
        noValidate
        className="space-y-3"
      >
        <label htmlFor={questionId} className="block font-semibold">
          Pregunta sobre este curso
        </label>
        <p id={helpId} className="text-sm text-text-secondary">
          Entre 3 y 2000 caracteres después de quitar espacios al inicio y al
          final.
        </p>
        <textarea
          ref={input}
          id={questionId}
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          rows={3}
          disabled={pending || blocked}
          aria-invalid={validation ? true : undefined}
          aria-describedby={`${helpId}${validation ? ` ${errorId}` : ''}`}
          className="w-full resize-y rounded-lg border border-atento-secondary bg-surface p-3 text-atento-primary disabled:bg-background"
        />
        {validation && (
          <p id={errorId} role="alert" className="text-sm text-error">
            {validation}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" pending={pending} disabled={blocked}>
            Enviar pregunta
          </Button>
          <span className="text-sm text-text-secondary">
            {question.trim().length}/2000 caracteres
          </span>
        </div>
        {blocked && (
          <p role="status" className="text-sm text-text-secondary">
            Espera el tiempo indicado por el servidor antes de enviar otra
            pregunta. No se reenviará ninguna automáticamente.
          </p>
        )}
      </form>
      <p className="text-xs text-text-secondary">
        {speech.supported
          ? 'La lectura es opcional. Algunas voces pueden utilizar servicios del navegador o del sistema; no se garantiza procesamiento local.'
          : 'La lectura en voz no está disponible en este navegador. Puedes usar el chat de texto.'}
      </p>
    </div>
  );
}
