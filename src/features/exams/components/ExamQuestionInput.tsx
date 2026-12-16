import type { ExamQuestionView, ExamSaveInput } from '../api/contracts';

type Answer = ExamSaveInput['answer'];
export function ExamQuestionInput({
  question,
  answer,
  disabled,
  onChange,
}: {
  question: ExamQuestionView;
  answer: Answer;
  disabled: boolean;
  onChange: (value: Answer) => void;
}) {
  const id = `answer-${question.id}`;
  const selected =
    answer && 'selectedIndices' in answer ? answer.selectedIndices : [];
  return (
    <fieldset disabled={disabled} className="space-y-3 disabled:opacity-70">
      <legend className="mb-3 font-bold">
        {question.ordinal}. {question.question}
      </legend>
      {question.questionType === 'open_text' ? (
        <>
          <label htmlFor={id} className="block text-sm">
            Tu respuesta (máximo 8000 caracteres)
          </label>
          <textarea
            id={id}
            maxLength={8000}
            rows={6}
            value={answer && 'text' in answer ? answer.text : ''}
            onChange={(event) => onChange({ text: event.target.value })}
            className="w-full rounded-xl border-2 border-atento-primary bg-white p-3"
          />
          <p className="text-xs">
            {answer && 'text' in answer ? answer.text.length : 0} / 8000
          </p>
        </>
      ) : question.questionType === 'true_false' ? (
        [true, false].map((value) => (
          <label
            key={String(value)}
            className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-border bg-white p-3 text-slate-900 transition hover:border-atento-secondary dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <input
              type="radio"
              name={id}
              checked={
                answer !== null && 'value' in answer && answer.value === value
              }
              onChange={() => onChange({ value })}
            />
            {value ? 'Verdadero' : 'Falso'}
          </label>
        ))
      ) : (
        question.options.map((option, index) => (
          <label
            key={index}
            className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-border bg-white p-3 text-slate-900 transition hover:border-atento-secondary dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <input
              type={
                question.questionType === 'multiple_choice'
                  ? 'checkbox'
                  : 'radio'
              }
              name={id}
              checked={selected.includes(index)}
              onChange={() => {
                const indices =
                  question.questionType === 'multiple_choice'
                    ? selected.includes(index)
                      ? selected.filter((value) => value !== index)
                      : [...selected, index].sort((a, b) => a - b)
                    : [index];
                onChange(indices.length ? { selectedIndices: indices } : null);
              }}
            />
            {option}
          </label>
        ))
      )}
      <button
        type="button"
        onClick={() => onChange(null)}
        className="inline-flex min-h-11 items-center rounded-lg text-sm font-semibold underline"
      >
        Limpiar respuesta
      </button>
    </fieldset>
  );
}
