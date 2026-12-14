import { useState, type FormEvent } from 'react';
import { Button } from '../../../shared/ui/Button';
import {
  examReviewInputSchema,
  type ExamQuestionView,
  type ExamReviewInput,
} from '../api/contracts';
import type { ExamsApi } from '../api/exams-api';

type Suggestion = Awaited<ReturnType<ExamsApi['requestSuggestion']>>;
export function ExamQuestionReviewForm({
  question,
  disabled,
  onSuggest,
  onConfirm,
}: {
  question: ExamQuestionView;
  disabled: boolean;
  onSuggest: () => Promise<Suggestion | null>;
  onConfirm: (input: ExamReviewInput) => Promise<void>;
}) {
  const [decision, setDecision] = useState('');
  const [feedback, setFeedback] = useState('');
  const [suggestion, setSuggestion] = useState<Suggestion | null>(null);
  const [suggestionId, setSuggestionId] = useState('');
  const [confirmation, setConfirmation] = useState<ExamReviewInput | null>(
    null,
  );
  const [validation, setValidation] = useState<string | null>(null);
  const suggestions = [
    ...(question.suggestions ?? []).map((item) => ({
      suggestionId: item.id,
      answerRevision: item.answerRevision,
      suggestion: item.suggestion,
    })),
    ...(suggestion ? [suggestion] : []),
  ].filter(
    (item, index, all) =>
      all.findIndex((other) => other.suggestionId === item.suggestionId) ===
      index,
  );
  function prepare(event: FormEvent) {
    event.preventDefault();
    if (disabled) return;
    const parsed = examReviewInputSchema.safeParse({
      isCorrect: decision === '' ? undefined : decision === 'correct',
      feedback,
      expectedRevision: question.revision,
      ...(suggestionId ? { suggestionId } : {}),
    });
    if (!parsed.success) {
      setValidation(
        'Selecciona Correcta o Incorrecta y escribe un comentario entre 1 y 4000 caracteres.',
      );
      return;
    }
    setValidation(null);
    setConfirmation(parsed.data);
  }
  return (
    <section
      aria-label={`Calificar respuesta ${question.ordinal}`}
      className="space-y-4 border-t border-border pt-4"
    >
      <p className="text-sm">
        Evalúa contra el material original. La decisión definitiva es humana e
        inmutable.
      </p>
      <div className="space-y-3 rounded-xl border border-border bg-background p-4">
        <p className="whitespace-pre-wrap wrap-anywhere">
          <strong>Respuesta de referencia:</strong> {question.referenceAnswer}
        </p>
        <p className="whitespace-pre-wrap wrap-anywhere">
          <strong>Rúbrica:</strong> {question.rubric}
        </p>
      </div>
      <p className="text-sm">
        La IA es opcional y no califica. No se harán reintentos automáticos de
        esta solicitud.
      </p>
      <Button
        disabled={disabled || confirmation !== null}
        onClick={() => {
          void onSuggest().then((value) => {
            if (value) setSuggestion(value);
          });
        }}
      >
        Solicitar sugerencia de IA
      </Button>
      {suggestions.map((item) => (
        <div
          key={item.suggestionId}
          className="space-y-2 rounded-xl border border-border bg-background p-4"
        >
          <p className="font-semibold">
            Sugerencia de IA · no es una calificación
          </p>
          <p>
            {item.suggestion.suggestedCorrect
              ? 'Sugiere: Correcta'
              : 'Sugiere: Incorrecta'}
          </p>
          <p className="whitespace-pre-wrap wrap-anywhere">
            {item.suggestion.reason}
          </p>
          {item.answerRevision !== question.revision && (
            <p className="text-sm">
              Sugerencia de una revisión anterior: no se puede asociar a esta
              decisión.
            </p>
          )}
        </div>
      ))}
      <form onSubmit={prepare} className="space-y-4">
        <fieldset
          disabled={disabled || confirmation !== null}
          className="space-y-3 disabled:opacity-60"
        >
          <legend className="mb-2 font-bold">Decisión del formador</legend>
          <label className="flex min-h-11 items-center gap-3">
            <input
              required
              type="radio"
              name={`decision-${question.submissionId}`}
              checked={decision === 'correct'}
              onChange={() => setDecision('correct')}
            />
            Correcta
          </label>
          <label className="flex min-h-11 items-center gap-3">
            <input
              required
              type="radio"
              name={`decision-${question.submissionId}`}
              checked={decision === 'incorrect'}
              onChange={() => setDecision('incorrect')}
            />
            Incorrecta
          </label>
          <label className="block text-sm font-semibold">
            Comentario de evaluación (obligatorio)
            <textarea
              required
              maxLength={4000}
              rows={4}
              value={feedback}
              onChange={(event) => setFeedback(event.target.value)}
              className="mt-2 w-full rounded-xl border-2 border-atento-primary bg-white p-3"
            />
          </label>
          <p className="text-xs">{feedback.length} / 4000 caracteres</p>
          {suggestions.some(
            (item) => item.answerRevision === question.revision,
          ) && (
            <label className="block text-sm font-semibold">
              Sugerencia asociada a la decisión (opcional)
              <select
                value={suggestionId}
                onChange={(event) => setSuggestionId(event.target.value)}
                className="mt-2 min-h-11 w-full rounded-lg border-2 border-atento-primary bg-white p-3"
              >
                <option value="">
                  Revisión manual, sin sugerencia asociada
                </option>
                {suggestions
                  .filter((item) => item.answerRevision === question.revision)
                  .map((item, index) => (
                    <option key={item.suggestionId} value={item.suggestionId}>
                      Sugerencia {index + 1}:{' '}
                      {item.suggestion.suggestedCorrect
                        ? 'Correcta'
                        : 'Incorrecta'}
                    </option>
                  ))}
              </select>
            </label>
          )}
          <Button type="submit">Revisar decisión antes de confirmar</Button>
        </fieldset>
        {validation && (
          <p role="alert" className="text-sm text-error">
            {validation}
          </p>
        )}
      </form>
      {confirmation && (
        <div
          role="group"
          aria-label="Confirmación de evaluación definitiva"
          className="space-y-3 rounded-xl border-2 border-atento-primary bg-background p-4"
        >
          <h3 className="font-bold">Confirma tu evaluación definitiva</h3>
          <p>
            Decisión:{' '}
            <strong>
              {confirmation.isCorrect ? 'Correcta' : 'Incorrecta'}
            </strong>
          </p>
          <p className="whitespace-pre-wrap wrap-anywhere">
            Comentario: {confirmation.feedback}
          </p>
          <p className="text-sm">
            Puedes contradecir a la IA. Una vez confirmada, la revisión no se
            puede modificar. La nota la calcula el backend.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button
              disabled={disabled}
              onClick={() => {
                void onConfirm(confirmation);
              }}
            >
              Confirmar evaluación definitiva
            </Button>
            <Button disabled={disabled} onClick={() => setConfirmation(null)}>
              Volver a editar decisión
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
