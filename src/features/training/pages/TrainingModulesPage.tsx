import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  LoaderCircle,
} from 'lucide-react';
import { useSession } from '../../auth/session/use-session';
import { ApiError } from '../../../shared/api/errors';
import { StatusNotice } from '../../../shared/ui/StatusNotice';
import { createTrainingApi } from '../api/training-api';
import { CourseAssistant } from '../../course-chat/CourseAssistant';
import { useExams } from '../../exams/state/use-exams';
import { ExamChatGate } from '../../exams/components/ExamChatGate';
import { PresentExam } from '../../exams/components/PresentExam';
import type {
  TrainingCurriculum,
  TrainingDocument,
  TrainingLesson,
} from '../api/contracts';

const trainingApi = createTrainingApi();

function messageFor(error: unknown): string {
  if (error instanceof ApiError && error.code === 'EXAM_IN_PROGRESS')
    return 'El material no se puede consultar durante el examen. Retoma el intento en curso.';
  return error instanceof ApiError
    ? error.message
    : 'No se pudo cargar el módulo. Inténtalo nuevamente.';
}

export function TrainingModulesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedDocumentId = searchParams.get('documentId');
  return (
    <TrainingModulesContent
      key={requestedDocumentId ?? 'first-published'}
      requestedDocumentId={requestedDocumentId}
      onSelectDocument={(id) => setSearchParams({ documentId: id })}
    />
  );
}

function TrainingModulesContent({
  requestedDocumentId,
  onSelectDocument,
}: {
  requestedDocumentId: string | null;
  onSelectDocument: (id: string) => void;
}) {
  const { state, actions } = useSession();
  const { state: examState, controller: exams } = useExams();
  const userId = state.status === 'authenticated' ? state.user.id : null;
  const canStudy =
    state.status === 'authenticated' &&
    state.user.roles.some(
      (role) => role === 'admin' || role === 'asesor' || role === 'formador',
    );
  const [documents, setDocuments] = useState<TrainingDocument[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [curriculum, setCurriculum] = useState<TrainingCurriculum | null>(null);
  const [lessonIndex, setLessonIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [materialBlocked, setMaterialBlocked] = useState(false);

  useEffect(() => {
    if (!userId || !canStudy) return;
    const controller = new AbortController();
    void trainingApi
      .listDocuments(controller.signal)
      .then(async (response) => {
        if (controller.signal.aborted) return;
        const published = response.data.documents.filter(
          (document) => document.status === 'published',
        );
        setDocuments(published);
        const selectedDocument = requestedDocumentId
          ? published.find((document) => document.id === requestedDocumentId)
          : published[0];
        if (!selectedDocument) {
          if (requestedDocumentId) {
            setError(
              'El material solicitado no está disponible o no está publicado.',
            );
          }
          return;
        }
        setSelectedId(selectedDocument.id);
        const curriculumResponse = await trainingApi.getCurriculum(
          selectedDocument.id,
          controller.signal,
        );
        if (controller.signal.aborted) return;
        if (curriculumResponse.data.document.id !== selectedDocument.id) {
          throw new ApiError('contract');
        }
        setCurriculum(curriculumResponse.data);
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) {
          if (
            failure instanceof ApiError &&
            failure.code === 'EXAM_IN_PROGRESS'
          ) {
            setMaterialBlocked(true);
            exams.chatGuard.onBlocked();
          }
          setError(messageFor(failure));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [userId, canStudy, requestedDocumentId, exams]);

  if (state.status !== 'authenticated') return null;
  if (!canStudy) {
    return (
      <section className="rounded-2xl border-2 border-atento-primary bg-white p-6 shadow-[6px_6px_0px_#0F172A]">
        <h1 className="text-2xl font-black">Acceso restringido</h1>
        <p className="mt-2 text-sm text-text-secondary">
          Los módulos están disponibles para administradores, asesores y
          formadores.
        </p>
        <Link
          className="mt-4 inline-flex font-bold text-atento-secondary underline"
          to="/welcome"
        >
          Volver al panel
        </Link>
      </section>
    );
  }

  const currentLesson = curriculum?.lessons[lessonIndex] ?? null;
  const selectedDocument = documents.find(
    (document) => document.id === selectedId,
  );
  const isPreview = state.user.roles.includes('formador');

  function chooseDocument(document: TrainingDocument) {
    if (document.id !== selectedId) onSelectDocument(document.id);
  }

  return (
    <div className="training-route-page flex min-h-0 w-full flex-1 flex-col">
      <header className="mb-4 flex shrink-0 flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#F26430]">
            APRENDIZAJE CONTINUO
          </p>
          <h1 className="mt-2 text-3xl font-black tracking-[-0.04em] sm:text-4xl">
            Mis Módulos de Formación
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-text-secondary">
            Estudia cada lección con ayuda del asistente y presenta el examen
            final al terminar el curso.
          </p>
        </div>
        <Link
          to={isPreview ? '/training/materials' : '/welcome'}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border-2 border-atento-primary bg-white px-4 font-bold shadow-[3px_3px_0px_#0F172A] transition hover:-translate-y-0.5"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          {isPreview ? 'Gestión de material' : 'Volver al panel'}
        </Link>
      </header>

      {isPreview && (
        <div className="mb-5">
          <StatusNotice title="Vista previa del formador">
            Estás viendo el mismo recorrido de aprendizaje que verá un asesor.
          </StatusNotice>
        </div>
      )}
      {error && (
        <div className="mb-5">
          <StatusNotice title="No se pudo completar la operación" tone="error">
            {error}
            {materialBlocked && (
              <Link
                to={
                  examState.active
                    ? `/training/exams/attempts/${examState.active.id}`
                    : '/training/exams'
                }
                className="mt-2 inline-flex min-h-11 items-center font-bold underline"
              >
                Retomar examen
              </Link>
            )}
          </StatusNotice>
        </div>
      )}

      <div className="grid min-h-0 flex-1 items-stretch gap-4 xl:grid-cols-[minmax(18rem,0.68fr)_minmax(0,1.8fr)]">
        <aside className="flex min-h-0 flex-col rounded-2xl border-2 border-atento-primary bg-white p-5 shadow-[5px_5px_0px_#0F172A] xl:overflow-y-auto">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-black">Manuales publicados</h2>
              <p className="text-xs text-text-secondary">
                {documents.length} módulos
              </p>
            </div>
            {loading && (
              <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden />
            )}
          </div>
          {documents.length === 0 && !loading ? (
            <div className="rounded-xl border-2 border-dashed border-[#CBD5E1] bg-[#F4F7FB] p-4">
              <BookOpenCheck
                className="h-6 w-6 text-atento-secondary"
                aria-hidden
              />
              <p className="mt-2 text-sm font-bold">
                Todavía no hay módulos publicados
              </p>
              <p className="mt-1 text-xs text-text-secondary">
                Cuando el formador publique un manual, aparecerá aquí.
              </p>
            </div>
          ) : (
            <ul className="space-y-2 xl:min-h-0 xl:flex-1 xl:overflow-y-auto xl:pr-1">
              {documents.map((document) => (
                <li key={document.id}>
                  <button
                    type="button"
                    onClick={() => chooseDocument(document)}
                    aria-current={
                      selectedId === document.id ? 'page' : undefined
                    }
                    className={`w-full rounded-xl border-2 p-3 text-left transition ${
                      selectedId === document.id
                        ? 'border-atento-primary bg-[#DBEAFE] shadow-[3px_3px_0px_#0F172A]'
                        : 'border-[#CBD5E1] bg-white hover:border-atento-primary'
                    }`}
                  >
                    <span className="block text-sm font-bold">
                      {document.title}
                    </span>
                    <span className="mt-1 block text-xs text-text-secondary">
                      {document.campaign}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>

        <main className="min-w-0 xl:min-h-0 xl:overflow-y-auto xl:overscroll-contain xl:pr-2">
          {!curriculum ? (
            <section className="flex min-h-72 flex-col items-center justify-center rounded-2xl border-2 border-atento-primary bg-white p-6 text-center shadow-[5px_5px_0px_#0F172A]">
              {loading ? (
                <LoaderCircle
                  className="h-8 w-8 animate-spin text-[#F26430]"
                  aria-hidden
                />
              ) : (
                <BookOpenCheck
                  className="h-8 w-8 text-atento-secondary"
                  aria-hidden
                />
              )}
              <h2 className="mt-4 text-xl font-black">
                {selectedDocument
                  ? 'Cargando módulo…'
                  : 'Elige un manual para comenzar'}
              </h2>
            </section>
          ) : (
            <div className="space-y-4">
              <section className="rounded-2xl border-2 border-atento-primary bg-[#F26430] p-5 text-white shadow-[5px_5px_0px_#0F172A]">
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.12em]">
                  {curriculum.document.campaign}
                </p>
                <h2 className="mt-1 text-2xl font-black">
                  {curriculum.document.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-white/90">
                  {curriculum.document.description ||
                    'Recorrido pedagógico a partir del manual de formación.'}
                </p>
                <div className="mt-4 grid gap-2 sm:grid-cols-2 2xl:grid-cols-3">
                  {curriculum.lessons.map((lesson, index) => (
                    <button
                      key={lesson.id}
                      type="button"
                      onClick={() => setLessonIndex(index)}
                      aria-current={lessonIndex === index ? 'step' : undefined}
                      className={`min-h-24 rounded-xl border-2 p-3 text-left shadow-[2px_2px_0px_#0F172A] transition hover:-translate-y-0.5 hover:shadow-[3px_3px_0px_#0F172A] ${
                        lessonIndex === index
                          ? 'border-atento-primary bg-white text-atento-primary'
                          : 'border-white/70 bg-white/10 text-white hover:bg-white/20'
                      }`}
                      aria-label={`Ir a lección ${index + 1}: ${lesson.title}`}
                    >
                      <span className="flex items-start justify-between gap-2">
                        <span className="font-mono text-[10px] font-black uppercase tracking-[0.08em]">
                          Lección {String(index + 1).padStart(2, '0')}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold ${
                            lessonIndex === index
                              ? 'border-atento-primary bg-[#DBEAFE] text-atento-secondary'
                              : 'border-white/70 text-white'
                          }`}
                        >
                          {lesson.estimatedMinutes} min
                        </span>
                      </span>
                      <span className="mt-2 block line-clamp-2 text-sm font-black">
                        {lesson.title}
                      </span>
                      <span
                        className={`mt-1 block line-clamp-2 text-xs ${
                          lessonIndex === index
                            ? 'text-text-secondary'
                            : 'text-white/80'
                        }`}
                      >
                        {lesson.summary}
                      </span>
                    </button>
                  ))}
                </div>
              </section>

              <ExamChatGate>
                <CourseAssistant
                  key={`${userId}:${curriculum.document.id}`}
                  document={curriculum.document}
                  documents={documents.map(({ id, title, campaign }) => ({
                    id,
                    title,
                    campaign,
                  }))}
                  onVerifySession={actions.check}
                  accessGuard={exams.chatGuard}
                />
              </ExamChatGate>

              {currentLesson && (
                <>
                  <LessonStudyCard
                    lesson={currentLesson}
                    index={lessonIndex}
                    total={curriculum.lessons.length}
                    onPrevious={() =>
                      setLessonIndex((current) => Math.max(0, current - 1))
                    }
                    onNext={() =>
                      setLessonIndex((current) =>
                        Math.min(curriculum.lessons.length - 1, current + 1),
                      )
                    }
                  />
                  {lessonIndex === curriculum.lessons.length - 1 && (
                    <PresentExam documentId={curriculum.document.id} />
                  )}
                </>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

function LessonStudyCard({
  lesson,
  index,
  total,
  onPrevious,
  onNext,
}: {
  lesson: TrainingLesson;
  index: number;
  total: number;
  onPrevious: () => void;
  onNext: () => void;
}) {
  return (
    <article className="rounded-2xl border-2 border-atento-primary bg-white p-5 shadow-[5px_5px_0px_#0F172A] sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-atento-secondary">
          LECCIÓN {String(index + 1).padStart(2, '0')} /{' '}
          {String(total).padStart(2, '0')}
        </p>
        <span className="rounded-full border-2 border-atento-primary bg-[#DBEAFE] px-3 py-1 font-mono text-[10px] font-bold uppercase text-atento-secondary">
          {lesson.estimatedMinutes} min
        </span>
      </div>
      <h3 className="mt-2 text-2xl font-black">{lesson.title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-text-secondary">
        {lesson.summary}
      </p>

      <div className="mt-5 rounded-xl border-2 border-atento-primary bg-[#F8FAFC] p-4">
        <h4 className="flex items-center gap-2 font-black">
          <BookOpenCheck
            className="h-4 w-4 text-atento-secondary"
            aria-hidden
          />
          Conversación con tu formador
        </h4>
        <div className="mt-3 whitespace-pre-wrap text-sm leading-7 text-atento-primary">
          {lesson.mentorScript}
        </div>
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <section className="rounded-xl border-2 border-atento-primary bg-[#ECFDF5] p-4">
          <h4 className="font-black text-[#166534]">Ideas para recordar</h4>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed">
            {lesson.keyPoints.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </section>
        <section className="rounded-xl border-2 border-atento-primary bg-[#FFF1E9] p-4">
          <h4 className="font-black text-[#B93812]">
            Errores que debes evitar
          </h4>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed">
            {lesson.criticalErrors.map((criticalError) => (
              <li key={criticalError}>{criticalError}</li>
            ))}
          </ul>
        </section>
      </div>

      <div className="mt-5 flex justify-between gap-3">
        <button
          type="button"
          onClick={onPrevious}
          disabled={index === 0}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg border-2 border-atento-primary bg-white px-3 text-sm font-bold shadow-[2px_2px_0px_#0F172A] disabled:opacity-40"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Anterior
        </button>
        <button
          type="button"
          onClick={onNext}
          disabled={index === total - 1}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg border-2 border-atento-primary bg-[#F26430] px-3 text-sm font-bold text-white shadow-[2px_2px_0px_#0F172A] disabled:opacity-40"
        >
          Siguiente lección
          <ArrowRight className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </article>
  );
}
