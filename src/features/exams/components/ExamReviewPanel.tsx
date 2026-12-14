import { useEffect, useState } from 'react';
import { ApiError } from '../../../shared/api/errors';
import { Button } from '../../../shared/ui/Button';
import { StatusNotice } from '../../../shared/ui/StatusNotice';
import type {
  ExamAttempt,
  ExamQuestionView,
  ExamReviewInput,
} from '../api/contracts';
import type { ExamsApi } from '../api/exams-api';
import { ExamError } from './ExamError';
import { ExamQuestionResult } from './ExamQuestionResult';
import { ExamQuestionReviewForm } from './ExamQuestionReviewForm';
import { createReviewOperations } from '../state/review-operations';
import { useAdvisorNames } from '../pages/use-advisor-names';

export function ExamReviewPanel({
  attempt,
  reviewerId,
  api,
  onUpdate,
}: {
  attempt: ExamAttempt;
  reviewerId: string;
  api: ExamsApi;
  onUpdate: (attempt: ExamAttempt) => void;
}) {
  const [busy, setBusy] = useState<'reload' | 'suggestion' | 'review' | null>(
    null,
  );
  const [error, setError] = useState<ApiError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reloadVersion, setReloadVersion] = useState(0);
  const names = useAdvisorNames();
  const [operations] = useState(createReviewOperations);
  useEffect(() => {
    operations.activate();
    return () => operations.dispose();
  }, [operations]);

  function validateAttempt(value: ExamAttempt) {
    if (
      value.id !== attempt.id ||
      value.advisorId !== attempt.advisorId ||
      value.advisorId === reviewerId
    )
      throw new ApiError('contract');
  }
  function eligible(question: ExamQuestionView) {
    return (
      attempt.status === 'pending_review' &&
      attempt.advisorId !== reviewerId &&
      question.questionType === 'open_text' &&
      question.response !== null &&
      'text' in question.response &&
      question.isCorrect === null &&
      question.reviewedAt === null &&
      question.reviewedBy === null &&
      typeof question.referenceAnswer === 'string' &&
      question.referenceAnswer.trim().length > 0 &&
      typeof question.rubric === 'string' &&
      question.rubric.trim().length > 0
    );
  }
  async function run<T>(
    kind: 'reload' | 'suggestion' | 'review',
    action: (signal: AbortSignal) => Promise<T>,
    apply: (value: T) => void,
  ): Promise<T | null> {
    const abort = operations.begin(kind === 'reload');
    if (!abort) return null;
    setBusy(kind);
    setError(null);
    setNotice(null);
    try {
      const value = await action(abort.signal);
      if (!operations.isCurrent(abort)) return null;
      apply(value);
      operations.accept();
      return value;
    } catch (failure) {
      if (operations.isCurrent(abort)) {
        const issue =
          failure instanceof ApiError ? failure : new ApiError('network');
        operations.fail(issue);
        setError(issue);
        setNotice(
          kind === 'review'
            ? 'No se confirmó la evaluación. Consulta el intento antes de volver a decidir; la operación no se reenviará automáticamente.'
            : kind === 'suggestion'
              ? 'No se confirmó la sugerencia. No se repetirá la llamada de IA automáticamente. Puedes actualizar y continuar con una revisión manual.'
              : 'No se pudo actualizar el intento. La edición sigue bloqueada.',
        );
        const reconcile =
          kind !== 'reload' &&
          (issue.code === 'EXAM_REVISION_CONFLICT' ||
            issue.code === 'REVIEW_CLOSED') &&
          !issue.retryAfterMs;
        if (reconcile) {
          setBusy('reload');
          try {
            const value = await api.getAttempt(attempt.id, abort.signal);
            if (operations.isCurrent(abort)) {
              validateAttempt(value);
              onUpdate(value);
              setReloadVersion((version) => version + 1);
              setError(null);
              operations.accept();
              setNotice(
                'El estado cambió en otra sesión. Se recargó el intento; revisa los datos antes de decidir de nuevo.',
              );
            }
          } catch (refreshFailure) {
            if (operations.isCurrent(abort)) {
              const refreshError =
                refreshFailure instanceof ApiError
                  ? refreshFailure
                  : new ApiError('network');
              operations.fail(refreshError);
              setError(refreshError);
              setNotice(
                'El estado cambió y no se pudo actualizar el intento. La edición sigue bloqueada.',
              );
            }
          }
        }
      }
    } finally {
      if (operations.finish(abort)) setBusy(null);
    }
    return null;
  }
  async function refresh(
    message = 'Intento actualizado desde el servidor. Se descartaron decisiones locales no confirmadas.',
  ) {
    await run(
      'reload',
      (signal) => api.getAttempt(attempt.id, signal),
      (value) => {
        validateAttempt(value);
        onUpdate(value);
        setReloadVersion((version) => version + 1);
        setNotice(message);
      },
    );
  }
  async function suggest(question: ExamQuestionView) {
    if (!eligible(question)) return null;
    return run(
      'suggestion',
      (signal) => api.requestSuggestion(question.submissionId, signal),
      (value) => {
        if (value.answerRevision !== question.revision)
          throw new ApiError('http', {
            status: 409,
            code: 'EXAM_REVISION_CONFLICT',
          });
        setNotice(
          'Sugerencia recibida. No se ha calificado la respuesta ni seleccionado una decisión por ti.',
        );
      },
    );
  }
  async function confirm(question: ExamQuestionView, input: ExamReviewInput) {
    if (!eligible(question) || input.expectedRevision !== question.revision)
      return;
    await run(
      'review',
      (signal) => api.reviewSubmission(question.submissionId, input, signal),
      (value) => {
        validateAttempt(value);
        const reviewed = value.questions.find(
          (item) => item.submissionId === question.submissionId,
        );
        if (
          value.status === 'in_progress' ||
          !reviewed ||
          reviewed.id !== question.id ||
          reviewed.isCorrect !== input.isCorrect ||
          reviewed.reviewedBy !== reviewerId ||
          reviewed.reviewedAt === null ||
          reviewed.revision <= input.expectedRevision
        )
          throw new ApiError('contract');
        onUpdate(value);
        setNotice(
          value.status === 'graded'
            ? 'Evaluación confirmada. El backend ha actualizado la nota definitiva del examen.'
            : 'Evaluación confirmada. El examen conserva respuestas pendientes de revisión.',
        );
      },
    );
  }
  const pending = attempt.questions.filter(
    (question) =>
      question.questionType === 'open_text' &&
      question.response !== null &&
      question.isCorrect === null,
  ).length;
  return (
    <section aria-label="Revisión del examen" className="space-y-5">
      <p className="font-semibold">
        Asesor:{' '}
        {names.get(attempt.advisorId) ??
          'Nombre no disponible en el directorio autorizado'}
      </p>
      <p className="text-xs wrap-anywhere">
        ID del asesor: {attempt.advisorId}
      </p>
      <StatusNotice title="Calificación humana">
        La autorización y la nota corresponden al backend. Revisa cada respuesta
        abierta de forma independiente; las revisiones confirmadas son
        definitivas.
      </StatusNotice>
      <p>
        Respuestas abiertas pendientes en este intento:{' '}
        <strong>{pending}</strong>
      </p>
      {busy && (
        <p role="status">
          {busy === 'suggestion'
            ? 'Solicitando sugerencia de IA…'
            : busy === 'review'
              ? 'Confirmando evaluación con el servidor…'
              : 'Actualizando intento…'}
        </p>
      )}
      {notice && (
        <StatusNotice title="Estado de revisión">{notice}</StatusNotice>
      )}
      {error ? (
        <ExamError
          key={`${error.kind}:${error.status}:${error.code}:${error.retryAfterMs}`}
          error={error}
          onRetry={() => {
            void refresh();
          }}
        />
      ) : (
        <Button
          disabled={busy !== null}
          onClick={() => {
            void refresh();
          }}
        >
          Actualizar intento
        </Button>
      )}
      <ol className="space-y-5">
        {attempt.questions.map((question) => (
          <ExamQuestionResult
            key={`${question.id}:${question.revision}:${attempt.status}:${reloadVersion}`}
            question={question}
            status={attempt.status}
            reviewer
          >
            {eligible(question) ? (
              <ExamQuestionReviewForm
                question={question}
                disabled={busy !== null || error !== null}
                onSuggest={() => suggest(question)}
                onConfirm={(input) => confirm(question, input)}
              />
            ) : (
              question.questionType === 'open_text' && (
                <p className="text-sm">
                  {question.isCorrect !== null || question.reviewedAt !== null
                    ? 'Revisión cerrada: esta evaluación no se puede modificar.'
                    : attempt.status === 'pending_review' &&
                        question.response !== null
                      ? 'No están disponibles los materiales de revisión autorizados para esta respuesta. Actualiza el intento; no se inventarán referencias ni rúbricas.'
                      : 'Esta respuesta no admite revisión en su estado actual.'}
                </p>
              )
            )}
            {!eligible(question) && question.questionType === 'open_text' && (
              <div className="space-y-2 text-sm">
                {question.referenceAnswer && (
                  <p className="whitespace-pre-wrap wrap-anywhere">
                    Respuesta de referencia: {question.referenceAnswer}
                  </p>
                )}
                {question.rubric && (
                  <p className="whitespace-pre-wrap wrap-anywhere">
                    Rúbrica: {question.rubric}
                  </p>
                )}
                {question.suggestions?.map((item) => (
                  <p
                    key={item.id}
                    className="whitespace-pre-wrap wrap-anywhere"
                  >
                    Sugerencia de IA (revisión {item.answerRevision}; no es una
                    decisión):{' '}
                    {item.suggestion.suggestedCorrect
                      ? 'Correcta'
                      : 'Incorrecta'}
                    . {item.suggestion.reason}
                  </p>
                ))}
              </div>
            )}
            {question.reviewedBy && (
              <p className="text-xs wrap-anywhere">
                Revisado por: {question.reviewedBy}
                {question.reviewedAt
                  ? ` · ${new Date(question.reviewedAt).toLocaleString('es')}`
                  : ''}
              </p>
            )}
          </ExamQuestionResult>
        ))}
      </ol>
    </section>
  );
}
