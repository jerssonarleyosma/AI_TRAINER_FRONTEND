import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type SubmitEvent,
} from 'react';
import { createPortal } from 'react-dom';
import {
  BookOpenText,
  MessageCircle,
  MessageSquareText,
  MicAudioLines,
  X,
} from 'lucide-react';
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
import assistantImage from './ayudante.png';

type Props = {
  document: { id: string; title: string };
  documents?: Array<{ id: string; title: string; campaign?: string }>;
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
  documents = [document],
  onVerifySession,
  api,
  accessGuard,
}: Props) {
  const [open, setOpen] = useState(false);
  const [selectedId, setSelectedId] = useState(document.id);
  const [documentSearch, setDocumentSearch] = useState('');
  const [questionsApi] = useState(() => api ?? createCourseQuestionsApi());
  const panelId = useId();
  const headingId = useId();
  const contextId = useId();
  const launcher = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const selectedDocument =
    documents.find((item) => item.id === selectedId) ?? document;
  const filteredDocuments = documents.filter((item) =>
    `${item.title} ${item.campaign ?? ''}`
      .toLocaleLowerCase('es')
      .includes(documentSearch.trim().toLocaleLowerCase('es')),
  );
  const close = useCallback(() => {
    setOpen(false);
    setSelectedId(document.id);
    setDocumentSearch('');
    launcher.current?.focus({ preventScroll: true });
  }, [document.id]);

  useEffect(() => {
    if (!open) return;
    const onEscape = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = panel.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && globalThis.document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (
        !event.shiftKey &&
        globalThis.document.activeElement === last
      ) {
        event.preventDefault();
        first?.focus();
      }
    };
    globalThis.document.addEventListener('keydown', onEscape);
    return () => globalThis.document.removeEventListener('keydown', onEscape);
  }, [open, close]);

  return createPortal(
    <section
      aria-label="Asistente del curso"
      className={
        open
          ? 'fixed inset-0 z-50'
          : 'fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-50'
      }
    >
      {open ? (
        <div className="flex h-full w-full items-start justify-center overflow-y-auto bg-slate-950/60 p-2 sm:items-center sm:p-0">
          <div
            ref={panel}
            id={panelId}
            role="dialog"
            aria-modal="true"
            aria-labelledby={headingId}
            aria-describedby={contextId}
            className="relative flex h-[95dvh] min-h-[32rem] w-[95vw] min-w-0 flex-col overflow-x-hidden overflow-y-auto rounded-2xl border-2 border-atento-primary bg-[#F4F7FB] shadow-[8px_8px_0px_#4c4c4c]"
          >
            <header className="shrink-0 border-b-2 border-atento-primary bg-white">
              <div className="flex items-start justify-between gap-4 px-4 py-4 sm:px-7 sm:py-5 bg-blue-50">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border-2 border-atento-primary bg-[#3084f2] text-white shadow-[3px_3px_0px_#0F172A]">
                    <MessageCircle className="h-7 w-7" aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <p className="font-mono text-[12px] font-bold uppercase tracking-[0.12em] text-[#307af2]">
                      AI TRAINER · AYUDANTE DE FORMACIÓN
                    </p>
                    <h2
                      id={headingId}
                      className="mt-1 text-xl font-black tracking-[-0.03em] text-atento-primary sm:text-2xl"
                    >
                      Asistente del curso
                    </h2>
                    <p
                      id={contextId}
                      className="mt-1 text-sm leading-relaxed text-text-secondary"
                    >
                      Consulta tus manuales publicados. Las respuestas se basan
                      únicamente en el material seleccionado.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Cerrar asistente"
                  aria-controls={panelId}
                  onClick={close}
                  className="flex min-h-12 min-w-12 shrink-0 items-center justify-center rounded-lg border-2 border-blue-100 bg-blue-500 text-white shadow-[2px_2px_0px_#2b7fff] transition hover:-translate-y-0.5"
                >
                  <X className="size-8" aria-hidden="true" />
                </button>
              </div>

              <div className="border-t border-dashed border-[#CBD5E1] px-4 py-3 sm:px-7">
                <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
                  <div className="min-w-0 flex-1">
                    <div className="mb-2 flex items-center justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-black text-atento-primary">
                          Materiales publicados:{' '}
                          <span className="font-extralight">
                            {documents.length} materiales disponibles
                          </span>
                        </h3>
                      </div>
                    </div>
                    <div
                      role="group"
                      aria-label="Selecciona un material para consultar"
                      className="flex gap-2 overflow-x-auto py-2"
                    >
                      {filteredDocuments.map((item) => {
                        const selected = item.id === selectedDocument.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => setSelectedId(item.id)}
                            className={`min-h-11 max-w-64 shrink-0 rounded-xl border-2 px-3 py-2 text-left transition hover:-translate-y-0.5 ${
                              selected
                                ? 'bg-atento-secondary text-surface hover:bg-atento-primary active:bg-atento-complementary'
                                : 'border-[#CBD5E1] bg-white text-atento-primary hover:border-atento-primary'
                            }`}
                          >
                            <span className="flex items-center gap-2">
                              <BookOpenText
                                className="h-4 w-4 shrink-0"
                                aria-hidden
                              />
                              <span className="truncate text-sm font-bold">
                                {item.title}
                              </span>
                            </span>
                            {item.campaign && (
                              <span className="mt-1 block truncate pl-6 text-[10px] text-text-secondary">
                                {item.campaign}
                              </span>
                            )}
                          </button>
                        );
                      })}
                      {filteredDocuments.length === 0 && (
                        <p className="py-2 text-sm text-text-secondary">
                          No hay materiales que coincidan con la búsqueda.
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </header>

            <CourseChat
              key={selectedDocument.id}
              documentId={selectedDocument.id}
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
        tabIndex={open ? -1 : 0}
        aria-hidden={open}
        className={`relative flex size-14 shrink-0 items-center justify-center rounded-full border-2 border-atento-primary bg-atento-secondary text-surface shadow-lg hover:bg-atento-primary ${
          open ? 'sr-only' : ''
        }`}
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
    <div className="flex min-h-0 flex-1 flex-col">
      <ol
        aria-label="Conversación del curso"
        className="flex min-h-[18rem] flex-1 flex-col space-y-5 overflow-y-auto bg-white p-4 sm:min-h-[30rem] sm:p-6"
      >
        {turns.length > 0 && dictation.phase === 'listening' && (
          <li className="sticky top-2 z-10 flex items-center gap-3 self-start rounded-xl border-2 border-orange-400 bg-white/95 p-2 shadow-[3px_3px_0px_#0F172A]">
            <AssistantPortrait listening compact />
            <span className="text-sm font-bold text-orange-700">
              Escuchando…
            </span>
          </li>
        )}
        {turns.length === 0 && (
          <li className="my-auto mx-auto flex w-full max-w-xl flex-col items-center text-center sm:p-6">
            <AssistantPortrait listening={dictation.phase === 'listening'} />
            <p className="text-2xl font-black text-atento-primary">
              ¿Qué te gustaría aprender?
            </p>
            <p className="mt-1 text-sm leading-relaxed text-text-secondary">
              Escribe una pregunta sobre el material seleccionado y el asistente
              te acompañará usando únicamente el manual y el contexto reciente
              de esta conversación.
            </p>
          </li>
        )}
        {turns.map((turn, index) => (
          <li key={turn.id} className="space-y-3">
            <div className="flex justify-end">
              <div className="max-w-[90%] rounded-2xl rounded-br-sm border-2 border-orange-400 bg-orange-50 p-4 shadow-[3px_3px_0px_#0F172A] sm:max-w-[75%]">
                <p className="mb-1 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-orange-700">
                  Tú
                </p>
                <p className="whitespace-pre-wrap wrap-anywhere text-sm leading-relaxed text-atento-primary">
                  {turn.question}
                </p>
              </div>
            </div>
            {turn.status === 'pending' && (
              <div className="flex justify-start">
                <p
                  role="status"
                  className="max-w-[90%] rounded-2xl rounded-bl-sm border-2 border-atento-primary bg-white p-4 text-sm text-text-secondary shadow-[3px_3px_0px_#0F172A] sm:max-w-[75%]"
                >
                  Procesando la pregunta…
                </p>
              </div>
            )}
            {turn.status === 'failed' && (
              <div className="flex justify-start">
                <div className="max-w-[95%] space-y-3 sm:max-w-[80%]">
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
              </div>
            )}
            {turn.status === 'complete' && (
              <div className="flex justify-start">
                <div className="max-w-[95%] space-y-3 rounded-2xl rounded-bl-sm border-2 border-orange-400 bg-orange-100 p-4 shadow-[-3px_3px_0px_#0F172A] sm:max-w-[80%] sm:p-5">
                  <div role="status" aria-atomic="true">
                    <p className="font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-orange-700">
                      {turn.answer.status === 'insufficient_context'
                        ? 'Sin evidencia suficiente en este curso'
                        : 'Asistente del curso'}
                    </p>
                    <p className="mt-2 whitespace-pre-wrap wrap-anywhere text-sm leading-relaxed text-atento-primary">
                      {turn.answer.answer}
                    </p>
                  </div>
                  {turn.answer.sources.length > 0 && (
                    <details className="rounded-xl border-2 border-orange-400 bg-orange-200/60 p-3 text-sm">
                      <summary className="cursor-pointer font-semibold text-orange-700">
                        Referencias ({turn.answer.sources.length})
                      </summary>
                      <ul className="mt-3 space-y-4">
                        {turn.answer.sources.map((source, sourceIndex) => (
                          <li key={`${source.chunkId}:${sourceIndex}`}>
                            <p className="font-semibold">
                              {source.sectionTitle || 'Sección sin título'}
                            </p>
                            <blockquote className="mt-2 whitespace-pre-wrap wrap-anywhere border-l-2 border-orange-400 pl-3">
                              {source.excerpt}
                            </blockquote>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                  {speech.supported && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          dictation.cancel();
                          speech.read(turn.id, turn.answer.answer);
                        }}
                        aria-label={`Leer respuesta ${index + 1}`}
                        className={`inline-flex gap-2 min-h-11 items-center justify-center rounded-lg bg-orange-700 px-4 py-3 font-medium text-surface hover:bg-atento-primary active:bg-atento-complementary disabled:cursor-not-allowed disabled:bg-background disabled:text-text-secondary`}
                      >
                        Leer
                      </button>
                      {speech.reading === turn.id && (
                        <button
                          type="button"
                          onClick={speech.stop}
                          aria-label={`Leer respuesta ${index + 1}`}
                          className={`inline-flex gap-2 min-h-11 items-center justify-center rounded-lg bg-orange-700 px-4 py-3 font-medium text-surface hover:bg-atento-primary active:bg-atento-complementary disabled:cursor-not-allowed disabled:bg-background disabled:text-text-secondary`}
                        >
                          Detener
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </li>
        ))}
        {speech.error && (
          <li role="status" className="text-sm text-text-secondary">
            {speech.error}
          </li>
        )}
      </ol>

      <div className="shrink-0 border-t-2 border-atento-primary bg-[#0f172a] px-4 py-3 sm:px-6 sm:py-4">
        <form
          aria-label="Preguntar al asistente del curso"
          onSubmit={submit}
          noValidate
          className="space-y-2"
        >
          <label htmlFor={questionId} className="sr-only">
            Pregunta sobre este curso
          </label>
          <p id={helpId} className="sr-only">
            Entre 3 y 2000 caracteres después de quitar espacios al inicio y al
            final.
          </p>
          <div className="flex items-end gap-2 sm:gap-3">
            <textarea
              ref={input}
              id={questionId}
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              rows={2}
              placeholder="Escribe tu pregunta sobre este material..."
              disabled={pending || blocked}
              readOnly={dictation.active}
              aria-invalid={validation ? true : undefined}
              aria-describedby={`${helpId}${validation ? ` ${errorId}` : ''}`}
              className="min-h-10 min-w-0 flex-1 resize-y rounded-xl ring-2 ring-white/50 bg-white/30 p-3 text-sm text-white placeholder:text-white focus:bg-white/50 focus:outline-2 focus:outline-offset-2 focus:outline-white disabled:bg-background sm:p-4"
            />
            <div className="flex shrink-0 gap-2">
              <Button
                type="submit"
                pending={pending}
                disabled={blocked || dictation.active}
                title="Enviar pregunta por texto"
                className="size-12 p-0 sm:size-18"
              >
                <MessageSquareText className="h-8 w-8" aria-hidden />
                <span className="sr-only">Enviar pregunta</span>
              </Button>
              <button
                type="button"
                aria-label="Modo voz"
                aria-pressed={voiceMode}
                aria-describedby={voiceHelpId}
                title={voiceMode ? 'Desactivar modo voz' : 'Dictar pregunta'}
                disabled={
                  !dictation.supported || (!voiceMode && (pending || blocked))
                }
                onClick={toggleVoiceMode}
                className={`flex size-12 shrink-0 items-center justify-center rounded-lg border-2 border-atento-primary shadow-[2px_2px_0px_#0F172A] transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50 sm:size-18 ${
                  voiceMode
                    ? 'bg-atento-secondary text-white'
                    : 'bg-atento-secondary text-white'
                }`}
              >
                <MicAudioLines className="h-8 w-8" aria-hidden="true" />
              </button>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-text-secondary">
              {question.trim().length}/2000 caracteres
            </span>
            {dictation.active && (
              <div className="flex items-center gap-2">
                <p
                  role="status"
                  className="text-xs font-semibold text-atento-secondary"
                >
                  {dictation.phase === 'starting'
                    ? 'Solicitando acceso al micrófono…'
                    : dictation.phase === 'stopping'
                      ? 'Finalizando dictado…'
                      : 'Escuchando…'}
                </p>
                <Button
                  onClick={dictation.stop}
                  disabled={dictation.phase === 'stopping'}
                  className="min-h-9 px-3 py-1 text-xs"
                >
                  Detener dictado
                </Button>
              </div>
            )}
            {voiceMode && !dictation.active && (
              <Button
                onClick={startDictation}
                disabled={pending || blocked}
                className="min-h-9 px-3 py-1 text-xs"
              >
                Volver a dictar
              </Button>
            )}
          </div>
          {validation && (
            <p id={errorId} role="alert" className="text-sm text-error">
              {validation}
            </p>
          )}
          {blocked && (
            <p role="status" className="text-sm text-text-secondary">
              Espera el tiempo indicado por el servidor antes de enviar otra
              pregunta. No se reenviará ninguna automáticamente.
            </p>
          )}
          {!dictation.supported && (
            <p className="text-xs text-text-secondary">
              El dictado no está disponible en este navegador. Puedes escribir
              tu pregunta.
            </p>
          )}
          {dictation.error && (
            <p role="status" className="text-sm text-error">
              {dictation.error}
            </p>
          )}
          <p id={voiceHelpId} className="sr-only">
            Activa el micrófono para dictar. El navegador puede enviar audio a
            su proveedor de reconocimiento; esta aplicación no graba ni guarda
            audio. Revisa la transcripción y pulsa Enviar pregunta. Mientras el
            modo voz esté activo, las nuevas respuestas se leerán
            automáticamente si hay soporte de lectura. Desactivarlo detiene
            micrófono y lectura.
          </p>
        </form>

        <footer className="mt-3 grid gap-2 border-t border-dashed border-[#CBD5E1] pt-3 text-xs leading-relaxed text-white/80 sm:grid-cols-2">
          <p>
            <strong className="text-white">
              El contexto de la conversación es temporal.
            </strong>{' '}
            Se comparten hasta seis intercambios recientes con el servicio de IA
            para entender seguimientos; permanecen en la interfaz solo mientras
            el asistente está abierto y se borran al cerrarlo, cambiar de curso
            o salir de esta vista.
          </p>
          <p>
            <strong className="text-white">La lectura es opcional.</strong>{' '}
            {speech.supported
              ? 'Algunas voces pueden utilizar servicios del navegador o del sistema; no se garantiza procesamiento local.'
              : 'La lectura en voz no está disponible en este navegador. Puedes usar el chat de texto.'}
          </p>
        </footer>
      </div>
    </div>
  );
}

function AssistantPortrait({
  listening,
  compact = false,
}: {
  listening: boolean;
  compact?: boolean;
}) {
  return (
    <span
      data-listening={listening}
      className={`relative inline-flex ${compact ? 'shrink-0' : 'mb-0'}`}
    >
      {listening && (
        <>
          <span
            aria-hidden="true"
            className="absolute -inset-2 animate-ping rounded-[2rem] border-2 border-orange-500 opacity-60 motion-reduce:animate-none"
          />
          <span
            aria-hidden="true"
            className="absolute -inset-2 animate-ping rounded-[2rem] border-2 border-orange-500 opacity-40 [animation-delay:500ms] motion-reduce:animate-none"
          />
        </>
      )}
      <img
        src={assistantImage}
        alt={compact ? '' : 'Ayudante de AI Trainer'}
        className={`relative object-cover transition-shadow ${
          compact ? 'size-12' : 'size-36 sm:size-80'
        } ${
          listening
            ? 'ring-4 ring-orange-400 ring-offset-2 shadow-[0_0_24px_#f97316]'
            : ''
        }`}
      />
    </span>
  );
}
