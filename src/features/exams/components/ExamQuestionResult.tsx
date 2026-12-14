import type { ReactNode } from 'react';
import type { ExamAttempt, ExamQuestionView } from '../api/contracts';

function answerText(question: ExamQuestionView) {
  const response = question.response;
  if (response === null) return 'Sin respuesta guardada';
  if ('text' in response) return response.text;
  if ('value' in response) return response.value ? 'Verdadero' : 'Falso';
  return response.selectedIndices
    .map((index) => question.options[index] ?? 'Opción no disponible')
    .join(' · ');
}

export function ExamQuestionResult({
  question,
  status,
  reviewer = false,
  children,
}: {
  question: ExamQuestionView;
  status: ExamAttempt['status'];
  reviewer?: boolean;
  children?: ReactNode;
}) {
  return (
    <li className="space-y-3 rounded-2xl border-2 border-atento-primary bg-white p-5 shadow-[3px_3px_0px_#0F172A]">
      <h2 className="font-semibold">
        {question.ordinal}. {question.question}
      </h2>
      <p className="whitespace-pre-wrap wrap-anywhere">
        <strong>Respuesta guardada:</strong> {answerText(question)}
      </p>
      {status !== 'in_progress' && (
        <p>
          Corrección:{' '}
          {question.isCorrect === null
            ? 'Pendiente'
            : question.isCorrect
              ? 'Correcta'
              : 'Incorrecta'}
        </p>
      )}
      {(status === 'graded' || (reviewer && status === 'pending_review')) && (
        <>
          {question.correctIndices && (
            <p>
              Opciones correctas entregadas por el backend:{' '}
              {question.correctIndices
                .map(
                  (index) => question.options[index] ?? 'Opción no disponible',
                )
                .join(' · ')}
            </p>
          )}
          {question.explanation && (
            <p className="whitespace-pre-wrap">
              Explicación: {question.explanation}
            </p>
          )}
          {question.feedback && (
            <p className="whitespace-pre-wrap">
              Comentario del formador: {question.feedback}
            </p>
          )}
        </>
      )}
      {children}
    </li>
  );
}
