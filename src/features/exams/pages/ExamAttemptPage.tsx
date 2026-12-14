import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ApiError } from '../../../shared/api/errors';
import { useSession } from '../../auth/session/use-session';
import type { ExamAttempt } from '../api/contracts';
import { createExamsApi } from '../api/exams-api';
import { ExamError } from '../components/ExamError';
import { ExamRunner } from '../components/ExamRunner';
import { useExams } from '../state/use-exams';
import { ExamQuestionResult } from '../components/ExamQuestionResult';
import { ExamReviewPanel } from '../components/ExamReviewPanel';

export function ExamAttemptPage() {
  const { attemptId = '' } = useParams();
  return <AttemptDetails key={attemptId} id={attemptId} />;
}

function AttemptDetails({ id }: { id: string }) {
  const { state: session } = useSession();
  const { controller } = useExams();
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
  return (
    <section aria-labelledby="attempt-title" className="space-y-5">
      <h1 id="attempt-title" className="text-3xl font-bold">
        {attempt.title}
      </h1>
      <Link
        to={`/training/modules?documentId=${attempt.documentId}`}
        className="inline-flex min-h-11 items-center font-semibold text-atento-secondary underline"
      >
        Volver al curso
      </Link>
      {session.status === 'authenticated' &&
        session.user.roles.some(
          (role) => role === 'formador' || role === 'admin',
        ) && (
          <Link
            to="/training/exams/reviews"
            className="ml-4 inline-flex min-h-11 items-center font-semibold text-atento-secondary underline"
          >
            Volver a calificaciones pendientes
          </Link>
        )}
      <p>
        Estado:{' '}
        {attempt.status === 'in_progress'
          ? 'En curso'
          : attempt.status === 'pending_review'
            ? 'Pendiente de revisión'
            : 'Calificado'}
      </p>
      <p>
        Nota:{' '}
        <strong>
          {attempt.grade === null
            ? 'Pendiente'
            : `${attempt.grade.toLocaleString('es')} / 10`}
        </strong>
      </p>
      <p>
        Plazo del servidor: {new Date(attempt.expiresAt).toLocaleString('es')}.
        Recargar no lo reinicia.
      </p>
      {session.status === 'authenticated' &&
        attempt.advisorId === session.user.id &&
        session.user.roles.some(
          (role) => role === 'formador' || role === 'admin',
        ) &&
        attempt.status === 'pending_review' && (
          <p className="text-sm">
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
    </section>
  );
}
