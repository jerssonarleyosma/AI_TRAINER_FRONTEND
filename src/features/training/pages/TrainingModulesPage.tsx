import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  ArrowLeft,
  CheckCircle2,
  GraduationCap,
  LoaderCircle,
  Sparkles,
} from 'lucide-react';
import { useSession } from '../../auth/session/use-session';
import { ApiError } from '../../../shared/api/errors';
import { PageHeader } from '../../../shared/ui/PageHeader';
import { StatusNotice } from '../../../shared/ui/StatusNotice';
import { createTrainingApi } from '../api/training-api';
import { createCohortsApi } from '../../cohorts/api/cohorts-api';
import { CourseAssistant } from '../../course-chat/CourseAssistant';
import { useExams } from '../../exams/state/use-exams';
import { ExamChatGate } from '../../exams/components/ExamChatGate';
import { PresentExam } from '../../exams/components/PresentExam';
import { CourseCatalog } from '../components/CourseCatalog';
import { LessonStudyCard } from '../components/LessonStudyCard';
import type { TrainingCurriculum, TrainingDocument } from '../api/contracts';

const trainingApi = createTrainingApi();
const cohortsApi = createCohortsApi();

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
      key={requestedDocumentId ?? 'catalog'}
      requestedDocumentId={requestedDocumentId}
      onSelectDocument={(id) => setSearchParams({ documentId: id })}
      onBackToCatalog={() => setSearchParams({})}
    />
  );
}

function TrainingModulesContent({
  requestedDocumentId,
  onSelectDocument,
  onBackToCatalog,
}: {
  requestedDocumentId: string | null;
  onSelectDocument: (id: string) => void;
  onBackToCatalog: () => void;
}) {
  const { state, actions } = useSession();
  const { state: examState, controller: exams } = useExams();
  const userId = state.status === 'authenticated' ? state.user.id : null;
  const isStaff =
    state.status === 'authenticated' &&
    state.user.roles.includes('staff') &&
    !state.user.roles.includes('admin') &&
    !state.user.roles.includes('formador') &&
    !state.user.roles.includes('asesor');
  const isAsesorOnly =
    state.status === 'authenticated' &&
    state.user.roles.includes('asesor') &&
    !state.user.roles.includes('admin') &&
    !state.user.roles.includes('formador');
  const canStudy =
    state.status === 'authenticated' &&
    state.user.roles.some(
      (role) =>
        role === 'admin' ||
        role === 'asesor' ||
        role === 'formador' ||
        role === 'staff',
    );
  const [documents, setDocuments] = useState<TrainingDocument[]>([]);
  const [curriculum, setCurriculum] = useState<TrainingCurriculum | null>(null);
  const [lessonIndex, setLessonIndex] = useState(0);
  const progressStorageKey =
    userId && requestedDocumentId
      ? `ai-trainer.course-progress:${userId}:${requestedDocumentId}`
      : null;
  const [visitedLessons, setVisitedLessons] = useState<Set<number>>(() => {
    if (!progressStorageKey) return new Set([0]);
    try {
      const saved = globalThis.localStorage?.getItem(progressStorageKey);
      if (saved) {
        const parsed = JSON.parse(saved) as unknown;
        if (Array.isArray(parsed)) {
          const indices = parsed.filter(
            (n): n is number => typeof n === 'number' && n >= 0,
          );
          if (indices.length > 0) return new Set([0, ...indices]);
        }
      }
    } catch {
      // Ignorar si storage no está disponible.
    }
    return new Set([0]);
  });
  const [tutorOpen, setTutorOpen] = useState(true);
  const [tutorFocusKey, setTutorFocusKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [hasCohort, setHasCohort] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [materialBlocked, setMaterialBlocked] = useState(false);

  useEffect(() => {
    function handleOpenTutor() {
      setTutorOpen(true);
      setTutorFocusKey((k) => k + 1);
    }
    window.addEventListener('ai-trainer:open-tutor', handleOpenTutor);
    return () =>
      window.removeEventListener('ai-trainer:open-tutor', handleOpenTutor);
  }, []);

  useEffect(() => {
    if (!userId || !canStudy) return;
    const controller = new AbortController();
    if (!requestedDocumentId && isAsesorOnly) {
      void cohortsApi
        .listCohorts(controller.signal)
        .then((res) => {
          if (!controller.signal.aborted) {
            setHasCohort(res.data.cohorts.length > 0);
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) setHasCohort(false);
        });
    }
    void trainingApi
      .listDocuments(controller.signal)
      .then(async (response) => {
        if (controller.signal.aborted) return;
        const published = response.data.documents.filter(
          (document) => document.status === 'published',
        );
        setDocuments(published);
        if (!requestedDocumentId) return;

        const selectedDocument = published.find(
          (document) => document.id === requestedDocumentId,
        );
        if (!selectedDocument) {
          setError(
            'El material solicitado no está disponible o no está publicado.',
          );
          return;
        }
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
  }, [userId, canStudy, requestedDocumentId, exams, isAsesorOnly]);

  if (state.status !== 'authenticated') return null;
  if (!canStudy) {
    return (
      <section className="rounded-2xl border-2 border-atento-primary bg-white p-6 shadow-[6px_6px_0px_#0F172A]">
        <h1 className="text-2xl font-black">Acceso restringido</h1>
        <p className="mt-2 text-sm text-text-secondary">
          Los módulos están disponibles para administradores, asesores y
          formadores.
        </p>
      </section>
    );
  }

  const isPreview = state.user.roles.includes('formador');
  const currentLesson = curriculum?.lessons[lessonIndex] ?? null;

  function selectLesson(index: number) {
    setLessonIndex(index);
    setVisitedLessons((prev) => {
      const next = new Set(prev).add(index);
      if (progressStorageKey) {
        try {
          globalThis.localStorage?.setItem(
            progressStorageKey,
            JSON.stringify([...next]),
          );
        } catch {
          // Ignorar si storage está bloqueado.
        }
      }
      return next;
    });
  }

  if (!requestedDocumentId) {
    return (
      <div className="training-route-page flex min-h-0 w-full flex-1 flex-col">
        <PageHeader
          icon={GraduationCap}
          title={isStaff ? 'Biblioteca Staff Atento' : 'Módulos de formación'}
          subtitle={
            isStaff
              ? 'Elige un manual publicado para consultarlo libremente con el Formador Virtual IA, sin exámenes.'
              : 'Elige un curso publicado para estudiar sus lecciones con el Formador Virtual IA.'
          }
          actions={
            isPreview ? (
              <Link
                to="/training/materials"
                className="inline-flex min-h-10 items-center gap-2 rounded-xl border-2 border-atento-primary bg-white px-4 text-sm font-bold shadow-[3px_3px_0px_#0F172A] transition hover:-translate-y-0.5"
              >
                Gestión de material
              </Link>
            ) : undefined
          }
        />

        {isPreview && (
          <div className="mb-4">
            <StatusNotice title="Vista previa del formador">
              Estás viendo el mismo recorrido de aprendizaje que verá un asesor.
            </StatusNotice>
          </div>
        )}

        {isAsesorOnly && hasCohort === false && (
          <div className="mb-4">
            <StatusNotice title="Pendiente de asignación a campaña/grupo">
              Aún no estás inscrito en ninguna campaña o grupo de formación. Cuando tu
              formador o gerente te asigne a un grupo, verás aquí tus cursos publicados.
            </StatusNotice>
          </div>
        )}

        {error && (
          <div className="mb-4">
            <StatusNotice title="No se pudo completar la operación" tone="error">
              {error}
            </StatusNotice>
          </div>
        )}

        <CourseCatalog
          documents={isAsesorOnly && hasCohort === false ? [] : documents}
          loading={loading}
          onSelectDocument={onSelectDocument}
          isStaff={isStaff}
          isAsesor={isAsesorOnly}
        />
      </div>
    );
  }

  return (
    <div className="training-route-page flex min-h-0 w-full flex-1 flex-col space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onBackToCatalog}
            className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border-2 border-atento-primary bg-white px-3 text-xs font-bold text-atento-primary shadow-[2px_2px_0px_#0F172A] transition hover:-translate-y-0.5 dark:bg-[#1E293B]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
            Cambiar de curso
          </button>
          {curriculum && (
            <div className="min-w-0">
              <h1 className="truncate text-lg font-black text-atento-primary sm:text-xl">
                {curriculum.document.title}
              </h1>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setTutorOpen((prev) => !prev)}
          aria-expanded={tutorOpen}
          className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border-2 border-[#E85A2A] bg-[#FFF1E9] px-3 text-xs font-bold text-[#B93812] shadow-[2px_2px_0px_#0F172A] transition hover:bg-[#E85A2A] hover:text-white dark:bg-[#E85A2A]/20 dark:text-[#FDBA9A] dark:hover:bg-[#E85A2A] dark:hover:text-white"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden />
          {tutorOpen ? 'Ocultar tutor' : 'Mostrar tutor IA'}
        </button>
      </div>

      {materialBlocked ? (
        <div className="rounded-2xl border-2 border-atento-primary bg-white p-6 shadow-[5px_5px_0px_#0F172A] dark:bg-[#111827]">
          <h2 className="text-lg font-black text-atento-primary">
            Examen en curso
          </h2>
          <p className="mt-2 text-sm text-text-secondary">
            El material del curso no se puede consultar mientras tienes un
            examen activo. Retoma tu evaluación para continuar.
          </p>
          <Link
            to={
              examState.active
                ? `/training/exams/attempts/${examState.active.id}`
                : '/training/exams'
            }
            className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-lg border-2 border-atento-primary bg-[#E85A2A] px-4 text-sm font-bold text-white shadow-[3px_3px_0px_#0F172A] transition hover:opacity-95"
          >
            Retomar examen en curso →
          </Link>
        </div>
      ) : error && !curriculum ? (
        <div className="rounded-2xl border-2 border-atento-primary bg-white p-6 shadow-[5px_5px_0px_#0F172A] dark:bg-[#111827]">
          <StatusNotice title="No se pudo completar la operación" tone="error">
            {error}
          </StatusNotice>
        </div>
      ) : !curriculum ? (
        <div
          role="status"
          className="flex min-h-64 flex-col items-center justify-center rounded-2xl border-2 border-atento-primary bg-white p-8 shadow-[4px_4px_0px_#0F172A] dark:bg-[#111827]"
        >
          <LoaderCircle
            className="h-8 w-8 animate-spin text-[#E85A2A]"
            aria-hidden
          />
          <p className="mt-3 text-sm font-bold text-text-secondary">
            Cargando aula de estudio…
          </p>
        </div>
      ) : (
        <>
          <nav
            aria-label="Progreso y lecciones del curso"
            className="flex flex-wrap items-center gap-1.5 rounded-xl border-2 border-atento-primary bg-[#F4F7FB] p-2 dark:bg-[#1E293B]"
          >
            {curriculum.lessons.map((lesson, index) => {
              const active = lessonIndex === index;
              const visited = visitedLessons.has(index);
              return (
                <button
                  key={lesson.id}
                  type="button"
                  onClick={() => selectLesson(index)}
                  aria-current={active ? 'step' : undefined}
                  aria-label={`Ir a lección ${index + 1}: ${lesson.title}`}
                  className={`inline-flex min-h-8 items-center gap-1.5 rounded-lg border-2 px-2.5 text-xs font-bold transition ${active
                    ? 'border-atento-primary bg-[#E85A2A] text-white shadow-[2px_2px_0px_#0F172A]'
                    : 'border-atento-primary/40 bg-white text-atento-primary hover:border-atento-primary dark:bg-[#0F172A]'
                    }`}
                >
                  {visited && !active && (
                    <CheckCircle2
                      className="h-3.5 w-3.5 text-[#166534] dark:text-[#86EFAC]"
                      aria-hidden
                    />
                  )}
                  <span>Lección {index + 1}</span>
                </button>
              );
            })}
            <span className="ml-auto font-mono text-[11px] font-bold text-text-secondary">
              {visitedLessons.size}/{curriculum.lessons.length} revisadas
            </span>
          </nav>

          <div className="grid min-h-0 flex-1 grid-cols-1 items-stretch gap-4 lg:grid-cols-12">
            {tutorOpen && (
              <div className="flex min-h-[460px] flex-col lg:col-span-7 lg:h-full lg:min-h-[460px]">
                <ExamChatGate>
                  <CourseAssistant
                    key={`${userId}:${curriculum.document.id}`}
                    document={curriculum.document}
                    lessonTitle={currentLesson?.title}
                    onVerifySession={actions.check}
                    onClose={() => setTutorOpen(false)}
                    accessGuard={exams.chatGuard}
                    autoFocus={tutorFocusKey > 0}
                  />
                </ExamChatGate>
              </div>
            )}

            <div
              className={`flex min-h-[460px] flex-col lg:h-full lg:min-h-[460px] ${tutorOpen ? 'lg:col-span-5' : 'lg:col-span-12'}`}
            >
              {currentLesson && (
                <LessonStudyCard
                  key={currentLesson.id}
                  lesson={currentLesson}
                  index={lessonIndex}
                  total={curriculum.lessons.length}
                  onPrevious={() =>
                    selectLesson(Math.max(0, lessonIndex - 1))
                  }
                  onNext={() =>
                    selectLesson(
                      Math.min(curriculum.lessons.length - 1, lessonIndex + 1),
                    )
                  }
                  examSlot={
                    isStaff ? undefined : (() => {
                      const reviewedCount = curriculum.lessons.filter((_, idx) =>
                        visitedLessons.has(idx),
                      ).length;
                      return (
                        <PresentExam
                          documentId={curriculum.document.id}
                          compact
                          locked={reviewedCount < curriculum.lessons.length}
                          reviewedCount={reviewedCount}
                          totalLessons={curriculum.lessons.length}
                        />
                      );
                    })()
                  }
                />
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
