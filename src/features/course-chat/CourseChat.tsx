import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type SubmitEvent,
} from 'react';
import { MessageSquareText, MicAudioLines } from 'lucide-react';
import { Button } from '../../shared/ui/Button';
import { StatusNotice } from '../../shared/ui/StatusNotice';
import type { CourseQuestionsApi } from './api/course-questions-api';
import { questionInputSchema } from './api/contracts';
import { questionErrorMessage } from './question-errors';
import {
  useCourseConversation,
  type ChatAccessGuard,
} from './use-course-conversation';
import { useAnswerSpeech } from './use-answer-speech';
import { useQuestionDictation } from './use-question-dictation';
import { TrainerAvatar, type TrainerVisualState } from './TrainerAvatar';

export function CourseChat({
  documentId,
  api,
  onVerifySession,
  accessGuard,
  autoFocus = false,
  autoRead = false,
  stopSpeechSignal = 0,
  onSpeakingChange,
}: {
  documentId: string;
  api: CourseQuestionsApi;
  onVerifySession: () => Promise<void>;
  accessGuard?: ChatAccessGuard;
  autoFocus?: boolean;
  autoRead?: boolean;
  stopSpeechSignal?: number;
  onSpeakingChange?: (speaking: boolean) => void;
}) {
  const { turns, pending, blocked, send } = useCourseConversation(
    documentId,
    api,
    accessGuard,
  );
  const speech = useAnswerSpeech();
  const dictation = useQuestionDictation();
  const autoReadRef = useRef(autoRead);
  const [question, setQuestion] = useState('');
  const [validation, setValidation] = useState<string | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const questionId = useId();
  const helpId = useId();
  const errorId = useId();
  const voiceHelpId = useId();

  useEffect(() => {
    autoReadRef.current = autoRead;
  }, [autoRead]);

  useEffect(() => {
    if (stopSpeechSignal > 0) speech.stop();
  }, [stopSpeechSignal, speech]);

  useEffect(() => {
    onSpeakingChange?.(speech.reading !== null);
  }, [speech.reading, onSpeakingChange]);

  const trainerState: TrainerVisualState = dictation.active
    ? 'listening'
    : pending
      ? 'thinking'
      : speech.reading !== null
        ? 'speaking'
        : 'idle';

  useEffect(() => {
    if (autoFocus) input.current?.focus();
  }, [autoFocus]);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [turns]);

  const submitText = useCallback(
    (rawText: string, fromVoice: boolean) => {
      if (pending || blocked) return;
      const parsed = questionInputSchema.safeParse({ question: rawText });
      if (!parsed.success) {
        setValidation(
          parsed.error.issues[0]?.message ?? 'Revisa la pregunta.',
        );
        input.current?.focus();
        return;
      }
      speech.stop();
      setValidation(null);
      setQuestion('');
      const shouldSpeak = fromVoice || autoReadRef.current;
      void send(parsed.data.question, (id, answer) => {
        if (shouldSpeak) speech.read(id, answer.answer);
      });
    },
    [pending, blocked, send, speech],
  );

  function handleFormSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (dictation.active) return;
    submitText(question, false);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      if (!dictation.active) submitText(question, false);
    }
  }

  function toggleVoiceCapture() {
    if (dictation.active) {
      dictation.stop();
      return;
    }
    speech.stop();
    dictation.start(question, setQuestion, (finalText) => {
      submitText(finalText, true);
    });
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
      {/* Columna izquierda: Pizarra del Formador Virtual */}
      <aside className="flex shrink-0 flex-col overflow-hidden border-b-2 border-atento-primary bg-[#0F2A5C] p-2.5 lg:w-64 lg:border-b-0 lg:border-r-2 xl:w-72">
        <TrainerAvatar state={trainerState} speechTick={speech.speechTick} />
      </aside>

      {/* Columna derecha: Área de Conversación */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <ol
          ref={listRef}
          aria-label="Conversación del curso"
          className="flex min-h-0 flex-1 flex-col space-y-3 overflow-y-auto bg-white p-3 dark:bg-[#111827]"
        >
          {turns.length === 0 && (
            <li className="my-auto mx-auto max-w-xs py-6 text-center">
              <p className="text-sm font-black text-atento-primary">
                ¿Qué te gustaría repasar?
              </p>
              <p className="mt-1 text-xs leading-relaxed text-text-secondary">
                Saluda o pregúntame por texto o micrófono. Al terminar de hablar
                se enviará automáticamente.
              </p>
            </li>
          )}

          {turns.map((turn, index) => (
            <li key={turn.id} className="space-y-3">
              <div className="flex justify-end">
                <div className="max-w-[90%] rounded-2xl rounded-br-sm border-2 border-[#E85A2A] bg-[#FFF1E9] p-3 shadow-[2px_2px_0px_#0F172A] dark:bg-[#E85A2A]/20">
                  <p className="mb-1 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#B93812] dark:text-[#FDBA9A]">
                    Tú
                  </p>
                  <p className="whitespace-pre-wrap wrap-anywhere text-xs leading-relaxed text-atento-primary">
                    {turn.question}
                  </p>
                </div>
              </div>

              {turn.status === 'pending' && (
                <div className="flex justify-start">
                  <p
                    role="status"
                    className="max-w-[90%] rounded-2xl rounded-bl-sm border-2 border-atento-primary bg-[#F4F7FB] p-3 text-xs text-text-secondary shadow-[2px_2px_0px_#0F172A] dark:bg-[#1E293B]"
                  >
                    Consultando el manual…
                  </p>
                </div>
              )}

              {turn.status === 'failed' && (
                <div className="space-y-2">
                  <StatusNotice
                    title="No se pudo completar la consulta"
                    tone="error"
                  >
                    {questionErrorMessage(turn.error)}
                    {turn.error.status === 429 &&
                      turn.error.retryAfterMs !== null && (
                        <p className="mt-1">
                          Espera {Math.ceil(turn.error.retryAfterMs / 1000)}{' '}
                          segundos antes de reintentar.
                        </p>
                      )}
                  </StatusNotice>
                  {turn.error.status === 401 && (
                    <Button onClick={() => void onVerifySession()}>
                      Comprobar sesión
                    </Button>
                  )}
                </div>
              )}

              {turn.status === 'complete' && (
                <div className="flex justify-start">
                  <div className="max-w-[95%] space-y-2.5 rounded-2xl rounded-bl-sm border-2 border-atento-primary bg-[#F4F7FB] p-3.5 shadow-[2px_2px_0px_#0F172A] dark:bg-[#1E293B]">
                    <div role="status" aria-atomic="true">
                      <p className="font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#E85A2A]">
                        {turn.answer.status === 'insufficient_context'
                          ? 'Sin evidencia suficiente en este curso'
                          : 'Formador Virtual IA'}
                      </p>
                      <p className="mt-1.5 whitespace-pre-wrap wrap-anywhere text-xs leading-relaxed text-atento-primary">
                        {turn.answer.answer}
                      </p>
                    </div>

                    {turn.answer.sources.length > 0 && (
                      <details className="rounded-lg border border-atento-primary bg-white p-2.5 text-xs dark:bg-[#0F172A]">
                        <summary className="cursor-pointer font-bold text-atento-secondary">
                          Referencias ({turn.answer.sources.length})
                        </summary>
                        <ul className="mt-2 space-y-2.5">
                          {turn.answer.sources.map((source, sourceIndex) => (
                            <li key={`${source.chunkId}:${sourceIndex}`}>
                              <p className="font-semibold">
                                {source.sectionTitle || 'Sección sin título'}
                              </p>
                              <blockquote className="mt-1 whitespace-pre-wrap wrap-anywhere border-l-2 border-[#E85A2A] pl-2.5 text-text-secondary">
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
                          className="inline-flex min-h-8 items-center rounded-lg border border-atento-primary bg-[#E85A2A] px-3 py-1 text-xs font-bold text-white transition hover:opacity-90"
                        >
                          Leer
                        </button>
                        {speech.reading === turn.id && (
                          <button
                            type="button"
                            onClick={speech.stop}
                            aria-label={`Detener lectura ${index + 1}`}
                            className="inline-flex min-h-8 items-center rounded-lg border border-atento-primary bg-atento-secondary px-3 py-1 text-xs font-bold text-white"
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
            <li role="status" className="text-xs text-text-secondary">
              {speech.error}
            </li>
          )}
        </ol>

        <div className="shrink-0 border-t-2 border-atento-primary bg-[#0F172A] p-3">
          <form
            aria-label="Preguntar al asistente del curso"
            onSubmit={handleFormSubmit}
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
            <div className="flex items-end gap-2">
              <textarea
                ref={input}
                id={questionId}
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                onKeyDown={handleKeyDown}
                rows={2}
                placeholder="Escribe tu pregunta (Enter para enviar)..."
                disabled={pending || blocked}
                readOnly={dictation.active}
                aria-invalid={validation ? true : undefined}
                aria-describedby={`${helpId}${validation ? ` ${errorId}` : ''}`}
                className="min-h-10 min-w-0 flex-1 resize-none rounded-xl border border-white/30 bg-white/10 p-2.5 text-xs text-white placeholder:text-white/60 focus:bg-white/15 focus:outline-2 focus:outline-offset-2 focus:outline-white disabled:opacity-50"
              />
              <div className="flex shrink-0 gap-1.5">
                <Button
                  type="submit"
                  pending={pending}
                  disabled={blocked || dictation.active}
                  title="Enviar pregunta (Enter)"
                  className="h-11 px-3 text-xs"
                >
                  <MessageSquareText className="h-4 w-4" aria-hidden />
                  <span className="sr-only">Enviar pregunta</span>
                </Button>
                <button
                  type="button"
                  aria-label="Modo voz"
                  aria-pressed={dictation.active}
                  aria-describedby={voiceHelpId}
                  title={
                    dictation.active ? 'Detener dictado' : 'Dictar pregunta'
                  }
                  disabled={!dictation.supported || pending || blocked}
                  onClick={toggleVoiceCapture}
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border-2 border-white/40 text-white transition disabled:cursor-not-allowed disabled:opacity-50 ${
                    dictation.active
                      ? 'animate-pulse bg-[#E85A2A]'
                      : 'bg-atento-secondary hover:bg-[#1E40AF]'
                  }`}
                >
                  <MicAudioLines className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/70">
              <span>{question.trim().length}/2000 · Enter envía</span>
              {dictation.active && (
                <span role="status" className="font-semibold text-[#FDBA9A]">
                  {dictation.phase === 'starting'
                    ? 'Solicitando micrófono…'
                    : dictation.phase === 'stopping'
                      ? 'Enviando…'
                      : 'Escuchando…'}
                </span>
              )}
            </div>

            {validation && (
              <p id={errorId} role="alert" className="text-xs text-[#FCA5A5]">
                {validation}
              </p>
            )}
            {dictation.error && (
              <p role="status" className="text-xs text-[#FCA5A5]">
                {dictation.error}
              </p>
            )}
            <p id={voiceHelpId} className="sr-only">
              Activa el micrófono para dictar; al terminar tu frase se enviará
              y leerá automáticamente.
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
