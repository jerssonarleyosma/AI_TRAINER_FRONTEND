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
          Falta configurar el examen. El formador debe revisar las preguntas y
          sus tiempos. No se puede iniciar todavía.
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
