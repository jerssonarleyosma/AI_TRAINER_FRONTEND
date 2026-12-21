import type { ExamPreview } from '../api/contracts';

export function ExamPreviewNotice({ preview }: { preview: ExamPreview }) {
  return (
    <div
      role="status"
      className="space-y-2 rounded-xl border border-border bg-background p-4"
    >
      <p>
        Preguntas seleccionadas: <strong>{preview.questionCount}</strong>
      </p>
      {preview.ready && preview.durationSeconds !== null ? (
        <p>
          Duración total:{' '}
          <strong>
            {Math.floor(preview.durationSeconds / 60)} min{' '}
            {preview.durationSeconds % 60} s
          </strong>
        </p>
      ) : (
        <p>
          Examen pendiente de configurar por el formador. Debe revisar las
          preguntas y sus tiempos antes de poder iniciarlo.
        </p>
      )}
      {preview.questionCount > 50 && (
        <p>
          El examen supera el límite de 50 preguntas. No se recortará
          automáticamente.
        </p>
      )}
    </div>
  );
}
