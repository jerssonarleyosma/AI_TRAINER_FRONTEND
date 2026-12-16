import { useId, useState } from 'react';
import { Sparkles, Volume2, VolumeX, X } from 'lucide-react';
import {
  createCourseQuestionsApi,
  type CourseQuestionsApi,
} from './api/course-questions-api';
import type { ChatAccessGuard } from './use-course-conversation';
import { CourseChat } from './CourseChat';

type Props = {
  document: { id: string; title: string };
  lessonTitle?: string | undefined;
  onVerifySession: () => Promise<void>;
  onClose?: (() => void) | undefined;
  api?: CourseQuestionsApi;
  accessGuard?: ChatAccessGuard;
  autoFocus?: boolean;
};

export function CourseAssistant(props: Props) {
  // El key impide conservar mensajes o voz de otro documento.
  return <ScopedAssistant key={props.document.id} {...props} />;
}

function ScopedAssistant({
  document,
  lessonTitle,
  onVerifySession,
  onClose,
  api,
  accessGuard,
  autoFocus = false,
}: Props) {
  const [questionsApi] = useState(() => api ?? createCourseQuestionsApi());
  const [autoRead, setAutoRead] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [stopSignal, setStopSignal] = useState(0);
  const headingId = useId();
  const contextId = useId();
  const speechSupported =
    typeof window !== 'undefined' &&
    typeof window.speechSynthesis !== 'undefined' &&
    typeof window.SpeechSynthesisUtterance === 'function';

  return (
    <section
      aria-label="Asistente del curso"
      aria-labelledby={headingId}
      aria-describedby={contextId}
      className="flex h-full max-h-full min-h-0 flex-col overflow-hidden rounded-2xl border-2 border-atento-primary bg-white shadow-[5px_5px_0px_#0F172A] dark:bg-[#111827]"
    >
      <header className="flex shrink-0 items-center justify-between gap-2 border-b-2 border-atento-primary bg-[#c9d8ed] px-4 py-2 dark:bg-[#1E293B]">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 border-atento-primary bg-[#E85A2A] text-white shadow-[2px_2px_0px_#0F172A]">
            <Sparkles className="h-4 w-4" aria-hidden />
          </span>
          <div className="min-w-0">
            <h2
              id={headingId}
              className="truncate text-sm font-black text-atento-primary"
            >
              Formador Virtual IA
            </h2>
            <p
              id={contextId}
              className="truncate text-[11px] font-medium text-text-secondary"
            >
              {document.title}
              {lessonTitle ? ` · ${lessonTitle}` : ''}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {speechSupported && (
            <button
              type="button"
              aria-label={
                isSpeaking
                  ? 'Silenciar lectura'
                  : autoRead
                    ? 'Desactivar lectura automática'
                    : 'Activar lectura automática'
              }
              title={
                isSpeaking
                  ? 'Silenciar lectura'
                  : autoRead
                    ? 'Lectura en voz alta activada'
                    : 'Activar lectura en voz alta'
              }
              aria-pressed={autoRead}
              onClick={() => {
                if (isSpeaking) {
                  setStopSignal((s) => s + 1);
                } else {
                  setAutoRead((prev) => {
                    if (prev) setStopSignal((s) => s + 1);
                    return !prev;
                  });
                }
              }}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border border-atento-primary transition ${
                isSpeaking || autoRead
                  ? 'bg-[#E85A2A] text-white'
                  : 'bg-white text-atento-secondary hover:bg-atento-accent/50 dark:bg-[#0F172A]'
              }`}
            >
              {isSpeaking ? (
                <VolumeX className="h-4 w-4" aria-hidden />
              ) : (
                <Volume2 className="h-4 w-4" aria-hidden />
              )}
            </button>
          )}

          {onClose && (
            <button
              type="button"
              aria-label="Ocultar tutor"
              onClick={onClose}
              className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-atento-primary bg-white px-2.5 text-xs font-bold text-atento-primary transition hover:bg-atento-accent/50 dark:bg-[#0F172A]"
            >
              <X className="h-3.5 w-3.5" aria-hidden />
              <span className="hidden sm:inline">Ocultar</span>
            </button>
          )}
        </div>
      </header>

      <CourseChat
        key={document.id}
        documentId={document.id}
        api={questionsApi}
        onVerifySession={onVerifySession}
        autoFocus={autoFocus}
        autoRead={autoRead}
        stopSpeechSignal={stopSignal}
        onSpeakingChange={setIsSpeaking}
        {...(accessGuard ? { accessGuard } : {})}
      />
    </section>
  );
}
