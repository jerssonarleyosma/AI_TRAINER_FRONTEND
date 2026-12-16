import { CheckCircle2, Clock3, XCircle } from 'lucide-react';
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
  const correction =
    question.isCorrect === null
      ? {
          label: 'Pendiente',
          Icon: Clock3,
          className: 'border-amber-700 bg-amber-50 text-amber-950',
        }
      : question.isCorrect
        ? {
            label: 'Correcta',
            Icon: CheckCircle2,
            className: 'border-emerald-700 bg-emerald-50 text-emerald-950',
          }
        : {
            label: 'Incorrecta',
            Icon: XCircle,
            className: 'border-red-700 bg-red-50 text-red-950',
          };

  return (
    <li className="space-y-3 rounded-2xl border-dashed border-2 border-atento-primary bg-white p-5 dark:text-white">
      <h2 className="font-semibold">
        {question.ordinal}. {question.question}
      </h2>
      <p className="whitespace-pre-wrap wrap-anywhere">
        <strong>Respuesta de asesor:</strong> {answerText(question)}
      </p>
      {status !== 'in_progress' && (
        <div
          className={`flex items-center gap-3 rounded-xl border-2 p-3 font-semibold ${correction.className}`}
        >
          <correction.Icon className="h-5 w-5 shrink-0" aria-hidden />
          <p>
            Corrección: <span className="font-bold">{correction.label}</span>
          </p>
        </div>
      )}
      {(status === 'graded' || (reviewer && status === 'pending_review')) && (
        <>
          {question.correctIndices && (
            <p>
              <span className="font-bold">Respuesta:</span>{' '}
              {question.correctIndices
                .map(
                  (index) => question.options[index] ?? 'Opción no disponible',
                )
                .join(' · ')}
            </p>
          )}
          {question.explanation && (
            <p className="whitespace-pre-wrap">
              <span className="font-bold">Explicación:</span> {question.explanation}
            </p>
          )}
          {question.feedback && (
            <p className="whitespace-pre-wrap">
              <span className="font-bold">Comentario del formador:</span> {question.feedback}
            </p>
          )}
        </>
      )}
      {children}
    </li>
  );
}
