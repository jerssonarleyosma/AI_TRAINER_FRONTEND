import { useState, type FormEvent } from 'react';
import { z } from 'zod';
import { Button } from '../../../shared/ui/Button';
import {
  examCheckpointConfigSchema,
  type ExamCheckpointConfiguration,
} from '../api/contracts';

type Entry = ExamCheckpointConfiguration['checkpoints'][number];
const legacyCheckpoint = z
  .object({
    question: z.string().trim().min(1),
    options: z.array(z.string().trim().min(1)).min(2).max(8),
    correctIndex: z.number().int().nonnegative(),
    feedback: z.string().trim().min(1),
  })
  .refine((value) => value.correctIndex < value.options.length);

export function ExamCheckpointEditor({
  entry,
  disabled,
  onSave,
}: {
  entry: Entry;
  disabled: boolean;
  onSave: (durationSeconds: number) => Promise<void>;
}) {
  const [time, setTime] = useState(entry.durationSeconds?.toString() ?? '');
  const [error, setError] = useState<string | null>(null);
  const parsed = legacyCheckpoint.safeParse(entry.checkpoint);
  async function submit(event: FormEvent) {
    event.preventDefault();
    const input = examCheckpointConfigSchema.safeParse({
      durationSeconds: time === '' ? NaN : Number(time),
    });
    if (!input.success) {
      setError('Elige un número entero entre 15 y 3600 segundos.');
      return;
    }
    setError(null);
    await onSave(input.data.durationSeconds);
  }
  return (
    <li className="space-y-3 rounded-xl border border-border bg-background p-4">
      <h4 className="font-bold">{entry.title ?? 'Lección sin título'}</h4>
      {!entry.includedInExam ? (
        <p>
          Duplicado exacto excluido: no necesita tiempo propio; se usa el tiempo
          de la pregunta del banco.
        </p>
      ) : (
        <p>
          {entry.valid
            ? 'Checkpoint configurado.'
            : 'Configuración pendiente o inválida.'}
        </p>
      )}
      {parsed.success ? (
        <>
          <p>{parsed.data.question}</p>
          <ol className="list-inside list-decimal">
            {parsed.data.options.map((option, index) => (
              <li key={index}>
                {option}
                {index === parsed.data.correctIndex ? ' (correcta)' : ''}
              </li>
            ))}
          </ol>
          <p className="text-sm">Explicación: {parsed.data.feedback}</p>
        </>
      ) : (
        <p className="text-sm">
          Contenido legacy inválido o incompleto. Corrige el enunciado, las
          opciones, el índice correcto o el feedback desde la edición de la
          lección. Este control solo guarda el tiempo; no corrige soluciones.
        </p>
      )}
      {entry.includedInExam && (
        <form
          onSubmit={(event) => {
            void submit(event);
          }}
          className="space-y-3"
        >
          <label className="block text-sm font-semibold">
            Tiempo del checkpoint (segundos)
            <input
              required
              type="number"
              min={15}
              max={3600}
              step={1}
              disabled={disabled}
              value={time}
              onChange={(event) => {
                setTime(event.target.value);
                setError(null);
              }}
              className="mt-1 w-full rounded-lg border-2 border-atento-primary bg-white p-3"
            />
          </label>
          <Button type="submit" disabled={disabled}>
            Guardar tiempo del checkpoint
          </Button>
          {error && (
            <p role="alert" className="text-sm text-error">
              {error}
            </p>
          )}
        </form>
      )}
    </li>
  );
}
