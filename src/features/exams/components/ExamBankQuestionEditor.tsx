import { useState, type FormEvent } from 'react';
import { Button } from '../../../shared/ui/Button';
import type { TrainingQuiz } from '../../training/api/contracts';
import {
  examBankQuestionSchema,
  type ExamBankQuestion,
} from '../api/contracts';

export function ExamBankQuestionEditor({
  question,
  disabled,
  onSave,
}: {
  question: TrainingQuiz;
  disabled: boolean;
  onSave: (value: ExamBankQuestion) => Promise<void>;
}) {
  const [draft, setDraft] = useState(() => ({
    questionType: question.questionType ?? '',
    question: question.question,
    options: question.options.join('\n'),
    correctIndices: (
      question.correctIndices ??
      (question.correctIndex === undefined ? [] : [question.correctIndex])
    ).join(','),
    referenceAnswer: question.referenceAnswer ?? '',
    rubric: question.rubric ?? '',
    explanation: question.explanation ?? '',
    difficulty: question.difficulty,
    durationSeconds: question.durationSeconds?.toString() ?? '',
  }));
  const [error, setError] = useState<string | null>(null);
  function update(key: keyof typeof draft, value: string) {
    setDraft((current) => ({ ...current, [key]: value }));
    setError(null);
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = examBankQuestionSchema.safeParse({
      ...draft,
      options: draft.options === '' ? [] : draft.options.split('\n'),
      correctIndices:
        draft.correctIndices.trim() === ''
          ? []
          : draft.correctIndices
              .split(',')
              .map((value) => (value.trim() === '' ? NaN : Number(value))),
      durationSeconds:
        draft.durationSeconds === '' ? NaN : Number(draft.durationSeconds),
    });
    if (!parsed.success) {
      setError(
        'Revisa la definición completa: tipo, opciones, índices correctos, explicación y tiempo entero entre 15 y 3600 segundos. Las abiertas necesitan referencia y rúbrica.',
      );
      return;
    }
    await onSave(parsed.data);
  }
  const inputClass =
    'mt-1 w-full rounded-lg border-2 border-atento-primary bg-white p-3 text-sm font-normal';
  return (
    <form
      aria-label={`Configurar pregunta: ${question.question}`}
      onSubmit={(event) => {
        void submit(event);
      }}
      className="space-y-3 rounded-xl border border-border bg-background p-4"
    >
      <fieldset disabled={disabled} className="space-y-3 disabled:opacity-60">
        <legend className="font-bold">Pregunta del banco</legend>
        <label className="block text-sm font-semibold">
          Tipo de pregunta
          <select
            required
            value={draft.questionType}
            onChange={(event) => update('questionType', event.target.value)}
            className={inputClass}
          >
            <option value="">Selecciona el tipo</option>
            <option value="single_choice">Una opción</option>
            <option value="multiple_choice">Varias opciones</option>
            <option value="true_false">Verdadero / falso</option>
            <option value="open_text">Texto abierto</option>
          </select>
        </label>
        <label className="block text-sm font-semibold">
          Enunciado
          <textarea
            required
            maxLength={2000}
            value={draft.question}
            onChange={(event) => update('question', event.target.value)}
            className={inputClass}
          />
        </label>
        <label className="block text-sm font-semibold">
          Opciones (una por línea; vacío para texto abierto)
          <textarea
            value={draft.options}
            onChange={(event) => update('options', event.target.value)}
            className={inputClass}
          />
        </label>
        <label className="block text-sm font-semibold">
          Índices correctos (desde 0, separados por coma; vacío para texto
          abierto)
          <input
            value={draft.correctIndices}
            onChange={(event) => update('correctIndices', event.target.value)}
            className={inputClass}
          />
        </label>
        <p className="text-xs">
          Varias opciones requiere al menos dos índices distintos.
          Verdadero/falso exige las opciones «Verdadero» y «Falso», en ese
          orden.
        </p>
        <label className="block text-sm font-semibold">
          Respuesta de referencia
          <textarea
            maxLength={8000}
            value={draft.referenceAnswer}
            onChange={(event) => update('referenceAnswer', event.target.value)}
            className={inputClass}
          />
        </label>
        <label className="block text-sm font-semibold">
          Rúbrica
          <textarea
            maxLength={8000}
            value={draft.rubric}
            onChange={(event) => update('rubric', event.target.value)}
            className={inputClass}
          />
        </label>
        <label className="block text-sm font-semibold">
          Explicación
          <textarea
            required
            maxLength={4000}
            value={draft.explanation}
            onChange={(event) => update('explanation', event.target.value)}
            className={inputClass}
          />
        </label>
        <label className="block text-sm font-semibold">
          Dificultad
          <select
            value={draft.difficulty}
            onChange={(event) => update('difficulty', event.target.value)}
            className={inputClass}
          >
            <option value="basico">Básico</option>
            <option value="intermedio">Intermedio</option>
            <option value="critico">Crítico</option>
          </select>
        </label>
        <label className="block text-sm font-semibold">
          Tiempo de la pregunta (segundos)
          <input
            required
            type="number"
            min={15}
            max={3600}
            step={1}
            value={draft.durationSeconds}
            onChange={(event) => update('durationSeconds', event.target.value)}
            className={inputClass}
          />
        </label>
        <Button type="submit">Guardar definición completa</Button>
      </fieldset>
      {error && (
        <p role="alert" className="text-sm text-error">
          {error}
        </p>
      )}
    </form>
  );
}
