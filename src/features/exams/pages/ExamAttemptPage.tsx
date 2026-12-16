import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowLeft, BookOpen, ClipboardCheck } from 'lucide-react';
import { ApiError } from '../../../shared/api/errors';
import { PageHeader } from '../../../shared/ui/PageHeader';
import { useSession } from '../../auth/session/use-session';
import type { ExamAttempt } from '../api/contracts';
import { createExamsApi } from '../api/exams-api';
import { ExamError } from '../components/ExamError';
import { ExamRunner } from '../components/ExamRunner';
import { useExams } from '../state/use-exams';
import { ExamQuestionResult } from '../components/ExamQuestionResult';
import { ExamReviewPanel } from '../components/ExamReviewPanel';
import { useAdvisorNames } from './use-advisor-names';

export function ExamAttemptPage() {
  const { attemptId = '' } = useParams();
  return <AttemptDetails key={attemptId} id={attemptId} />;
}

function AttemptDetails({ id }: { id: string }) {
  const { state: session } = useSession();
  const { controller } = useExams();
  const names = useAdvisorNames();
  const [api] = useState(createExamsApi);
  const [attempt, setAttempt] = useState<ExamAttempt | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [request, setRequest] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    void api
      .getAttempt(id, abort.signal)
      .then((value) => {
        if (!abort.signal.aborted) {
          setAttempt(value);
          controller.observeAttempt(value);
        }
      })
      .catch((failure: unknown) => {
        if (!abort.signal.aborted)
          setError(
            failure instanceof ApiError ? failure : new ApiError('network'),
          );
      });
    return () => abort.abort();
  }, [api, id, request, controller]);
  if (error)
    return (
      <ExamError
        error={error}
        onRetry={() => {
          setError(null);
          setRequest((value) => value + 1);
        }}
      />
    );
  if (!attempt) return <p role="status">Consultando intento…</p>;
  const statusLabel =
    attempt.status === 'in_progress'
      ? 'En curso'
      : attempt.status === 'pending_review'
        ? 'Pendiente de revisión'
        : 'Calificado';
  const advisorName =
    names.get(attempt.advisorId) ??
    'Nombre no disponible en el directorio autorizado';

  return (
    <section
      aria-labelledby="attempt-title"
      className="flex min-h-0 flex-1 flex-col space-y-4 overflow-hidden"
    >
      <div className="shrink-0">
        <PageHeader
          icon={ClipboardCheck}
          titleId="attempt-title"
          title={attempt.title}
          subtitle={`Detalle de evaluación · ${statusLabel}`}
          actions={
            <nav
              aria-label="Acciones del intento"
              className="flex flex-wrap gap-2"
            >
              {attempt.status !== 'in_progress' && (
                <Link
                  to={`/training/modules?documentId=${attempt.documentId}`}
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-atento-secondary px-4 py-2 text-sm font-medium text-surface hover:bg-atento-primary active:bg-atento-complementary disabled:cursor-not-allowed disabled:bg-background disabled:text-text-secondary dark:text-white"
                >
                  <BookOpen className="h-4 w-4" aria-hidden />
                  Volver al curso
                </Link>
              )}
              {session.status === 'authenticated' &&
                session.user.roles.some(
                  (role) => role === 'formador' || role === 'admin',
                ) && (
                  <Link
                    to="/training/exams/reviews"
                    className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-atento-secondary px-4 py-2 text-sm font-medium text-surface hover:bg-atento-primary active:bg-atento-complementary disabled:cursor-not-allowed disabled:bg-background disabled:text-text-secondary"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden />
                    Volver a calificaciones pendientes
                  </Link>
                )}
            </nav>
          }
        />
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pb-6 pr-1">

      <div
        aria-label="Datos del intento"
        className="flex flew-row gap-4 rounded-xl border-2 border-atento-primary bg-white shadow-[3px_3px_0px_#0F172A] p-1 dark:text-white"
      >
        <div className="p-2 pl-6">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-text-secondary">
            Estado
          </p>
          <p className="mt-2">
            <span className="inline-flex min-h-8 items-center rounded-full border-2 border-atento-primary bg-[#DBEAFE] px-3 text-sm font-bold text-atento-secondary">
              {statusLabel}
            </span>
          </p>
        </div>
        <div className="p-2 border-l-2 border-dashed border-atento-secondary/40 pl-6">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-text-secondary">
            Nota
          </p>
          <p className="mt-2 text-lg font-black">
            {attempt.grade === null
              ? 'Pendiente'
              : `${attempt.grade.toLocaleString('es')} / 10`}
          </p>
        </div>
        <div className="p-2 border-l-2 border-dashed border-atento-secondary/40 pl-6">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-text-secondary">
            Plazo del servidor
          </p>
          <p className="mt-2 font-bold">
            {new Date(attempt.expiresAt).toLocaleString('es')}
          </p>
        </div>
        <div className="p-2 border-l-2 border-dashed border-atento-secondary/40 pl-6">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-text-secondary">
            Asesor
          </p>
          <p className="mt-2 font-bold wrap-anywhere"> {advisorName}</p>
        </div>
      </div>

      {session.status === 'authenticated' &&
        attempt.advisorId === session.user.id &&
        session.user.roles.some(
          (role) => role === 'formador' || role === 'admin',
        ) &&
        attempt.status === 'pending_review' && (
          <p className="rounded-xl border-2 border-atento-primary bg-[#FFF1E9] p-4 text-sm">
            No puedes calificar tu propio intento. Debe revisarlo otra persona
            autorizada.
          </p>
        )}
      {attempt.status === 'in_progress' &&
        session.status === 'authenticated' &&
        attempt.advisorId === session.user.id ? (
        <ExamRunner
          key={attempt.id}
          initial={attempt}
          api={api}
          onResult={setAttempt}
        />
      ) : session.status === 'authenticated' &&
        attempt.advisorId !== session.user.id &&
        session.user.roles.some(
          (role) => role === 'formador' || role === 'admin',
        ) &&
        attempt.status !== 'in_progress' ? (
        <ExamReviewPanel
          key={attempt.id}
          attempt={attempt}
          reviewerId={session.user.id}
          api={api}
          onUpdate={setAttempt}
        />
      ) : (
        <ol className="space-y-4">
          {attempt.questions.map((question) => (
            <ExamQuestionResult
              key={question.id}
              question={question}
              status={attempt.status}
            />
          ))}
        </ol>
      )}
      </div>
    </section>
  );
}
