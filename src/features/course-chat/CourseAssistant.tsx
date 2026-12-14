import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type SubmitEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { MessageCircle, MicAudioLines, X } from 'lucide-react';
import { Button } from '../../shared/ui/Button';
import { StatusNotice } from '../../shared/ui/StatusNotice';
import {
  createCourseQuestionsApi,
  type CourseQuestionsApi,
} from './api/course-questions-api';
import { questionInputSchema } from './api/contracts';
import { questionErrorMessage } from './question-errors';
import {
  useCourseConversation,
  type ChatAccessGuard,
} from './use-course-conversation';
import { useAnswerSpeech } from './use-answer-speech';
import { useQuestionDictation } from './use-question-dictation';

type Props = {
  document: { id: string; title: string };
  onVerifySession: () => Promise<void>;
  api?: CourseQuestionsApi;
  accessGuard?: ChatAccessGuard;
};

export function CourseAssistant(props: Props) {
  // El key impide conservar mensajes o voz de otro documento.
  return <ScopedAssistant key={props.document.id} {...props} />;
}

function ScopedAssistant({
  document,
  onVerifySession,
  api,
  accessGuard,
}: Props) {
  const [open, setOpen] = useState(false);
  const [questionsApi] = useState(() => api ?? createCourseQuestionsApi());
  const panelId = useId();
  const headingId = useId();
  const contextId = useId();
  const launcher = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => {
    setOpen(false);
    launcher.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (!open) return;
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      close();
    };
    globalThis.document.addEventListener('keydown', onEscape);
    return () => globalThis.document.removeEventListener('keydown', onEscape);
  }, [open, close]);

  // Portal para no quedar recortado por los contenedores del curso con scroll.
  return createPortal(
    <section
      aria-label="Asistente del curso"
      className="fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 flex max-w-[calc(100vw-2rem)] flex-col items-end gap-3"
    >
      {open ? (
        <div
          id={panelId}
          role="dialog"
          aria-labelledby={headingId}
          aria-describedby={contextId}
          className="flex max-h-[calc(100dvh-7rem-env(safe-area-inset-bottom))] w-[calc(100vw-2rem)] max-w-full flex-col overflow-hidden rounded-2xl border-2 border-atento-primary bg-surface shadow-xl sm:w-[26rem]"
        >
          <div className="shrink-0 border-b border-border p-4">
            <div className="flex items-center justify-between gap-3">
              <h2 id={headingId} className="text-lg font-bold">
                Asistente del curso
              </h2>
              <button
                type="button"
                aria-label="Cerrar asistente"
                onClick={close}
                className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-atento-secondary hover:bg-background"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>
            <p id={contextId} className="mt-2 text-sm text-atento-primary">
              Estás consultando el curso: <strong>{document.title}</strong>. Las
              respuestas se basan únicamente en su material.
            </p>
          </div>
          <div className="min-h-0 overflow-y-auto overscroll-contain p-4">
            <CourseChat
              documentId={document.id}
              api={questionsApi}
              onVerifySession={onVerifySession}
              {...(accessGuard ? { accessGuard } : {})}
            />
          </div>
        </div>
      ) : (
        <span id={contextId} className="sr-only">
          Curso: {document.title}
        </span>
      )}
      <button
        ref={launcher}
        type="button"
        aria-label={open ? 'Ocultar asistente' : 'Preguntar sobre este curso'}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-describedby={contextId}
        title={open ? 'Ocultar asistente' : 'Preguntar sobre este curso'}
        onClick={() => {
          if (open) close();
          else setOpen(true);
        }}
        className="relative flex size-14 shrink-0 items-center justify-center rounded-full border-2 border-atento-primary bg-atento-secondary text-surface shadow-lg hover:bg-atento-primary"
      >
        {!open && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -inset-2 animate-pulse rounded-full border-4 border-atento-accent motion-reduce:animate-none"
          />
        )}
        <MessageCircle className="size-6" aria-hidden="true" />
      </button>
    </section>,
    globalThis.document.body,
  );
}

function CourseChat({
  documentId,
  api,
  onVerifySession,
  accessGuard,
}: {
  documentId: string;
  api: CourseQuestionsApi;
  onVerifySession: () => Promise<void>;
  accessGuard?: ChatAccessGuard;
}) {
  const { turns, pending, blocked, send } = useCourseConversation(
    documentId,
    api,
    accessGuard,
  );
  const speech = useAnswerSpeech();
  const dictation = useQuestionDictation();
  const [voiceMode, setVoiceMode] = useState(false);
  const voiceEnabled = useRef(false);
  const [question, setQuestion] = useState('');
  const [validation, setValidation] = useState<string | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const questionId = useId();
  const helpId = useId();
  const errorId = useId();
  const voiceHelpId = useId();

  useEffect(() => {
    input.current?.focus();
  }, []);

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || blocked || dictation.active) return;
    const parsed = questionInputSchema.safeParse({ question });
    if (!parsed.success) {
      setValidation(parsed.error.issues[0]?.message ?? 'Revisa la pregunta.');
      input.current?.focus();
      return;
    }
    speech.stop();
    setValidation(null);
    setQuestion('');
    const readOnAnswer = voiceEnabled.current;
    void send(parsed.data.question, (id, answer) => {
      // La preferencia actual evita audio si se desactivó durante la petición.
      // Solo se invoca para una respuesta nueva del contexto todavía abierto.
      if (readOnAnswer && voiceEnabled.current) speech.read(id, answer.answer);
    });
  }

  function startDictation() {
    speech.stop();
    dictation.start(question, setQuestion);
  }

  function toggleVoiceMode() {
    if (voiceEnabled.current) {
      voiceEnabled.current = false;
      setVoiceMode(false);
      dictation.cancel();
      speech.stop();
    } else {
      voiceEnabled.current = true;
      setVoiceMode(true);
      startDictation();
    }
  }

  return (
    <div className="space-y-5">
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
                      onClick={() => {
                        dictation.cancel();
                        speech.read(turn.id, turn.answer.answer);
                      }}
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
      <div className="space-y-3 rounded-lg border border-border p-3">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            aria-label="Modo voz"
            aria-pressed={voiceMode}
            aria-describedby={voiceHelpId}
            disabled={
              !dictation.supported || (!voiceMode && (pending || blocked))
            }
            onClick={toggleVoiceMode}
            className={`flex min-h-11 min-w-11 items-center justify-center rounded-lg border-2 border-atento-primary disabled:cursor-not-allowed disabled:opacity-60 ${
              voiceMode
                ? 'bg-atento-secondary text-surface'
                : 'bg-surface text-atento-secondary'
            }`}
          >
            <MicAudioLines className="size-5" aria-hidden="true" />
          </button>
          <span className="text-sm font-semibold">
            {voiceMode ? 'Modo voz activado' : 'Modo voz desactivado'}
          </span>
          {dictation.active && (
            <Button
              onClick={dictation.stop}
              disabled={dictation.phase === 'stopping'}
            >
              Detener dictado
            </Button>
          )}
          {voiceMode && !dictation.active && (
            <Button onClick={startDictation} disabled={pending || blocked}>
              Volver a dictar
            </Button>
          )}
        </div>
        <p id={voiceHelpId} className="text-xs text-text-secondary">
          Activa el micrófono para dictar. El navegador puede enviar audio a su
          proveedor de reconocimiento; esta aplicación no graba ni guarda audio.
          Revisa la transcripción y pulsa Enviar pregunta. Mientras el modo voz
          esté activo, las nuevas respuestas se leerán automáticamente si hay
          soporte de lectura. Desactivarlo detiene micrófono y lectura.
        </p>
        {!dictation.supported && (
          <p className="text-sm text-text-secondary">
            El dictado no está disponible en este navegador. Puedes escribir tu
            pregunta.
          </p>
        )}
        {dictation.active && (
          <p
            role="status"
            className="text-sm font-semibold text-atento-secondary"
          >
            {dictation.phase === 'starting'
              ? 'Solicitando acceso al micrófono…'
              : dictation.phase === 'stopping'
                ? 'Finalizando dictado…'
                : 'Escuchando…'}
          </p>
        )}
        {dictation.error && (
          <p role="status" className="text-sm text-error">
            {dictation.error}
          </p>
        )}
      </div>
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
          readOnly={dictation.active}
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
          <Button
            type="submit"
            pending={pending}
            disabled={blocked || dictation.active}
          >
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
