import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { ApiError } from '../../../shared/api/errors';
import { Button } from '../../../shared/ui/Button';
import { createExamsApi } from '../api/exams-api';
import type { ExamHistoryRow } from '../api/contracts';
import { ExamError } from '../components/ExamError';
import { useAdvisorNames } from './use-advisor-names';

const statusLabels = {
  in_progress: 'En curso',
  pending_review: 'Pendiente de revisión',
  graded: 'Calificado',
};
export function ExamHistoryPage() {
  const names = useAdvisorNames();
  const [api] = useState(createExamsApi);
  const [rows, setRows] = useState<ExamHistoryRow[]>([]);
  const [cursor, setCursor] = useState<number | undefined>();
  const [more, setMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);
  const [request, setRequest] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    void api
      .listAttempts(cursor, abort.signal)
      .then((page) => {
        if (abort.signal.aborted) return;
        setRows((previous) => [
          ...previous,
          ...page.filter((row) => !previous.some((item) => item.id === row.id)),
        ]);
        setMore(page.length === 50);
      })
      .catch((failure: unknown) => {
        if (!abort.signal.aborted)
          setError(
            failure instanceof ApiError ? failure : new ApiError('network'),
          );
      })
      .finally(() => {
        if (!abort.signal.aborted) setLoading(false);
      });
    return () => abort.abort();
  }, [api, cursor, request]);
  function fetchPage(next?: number) {
    setLoading(true);
    setError(null);
    setCursor(next);
    setRequest((value) => value + 1);
  }
  return (
    <section aria-labelledby="exam-history-title" className="space-y-5">
      <h1 id="exam-history-title" className="text-3xl font-bold">
        Historial de exámenes
      </h1>
      <p className="text-text-secondary">
        Intentos propios o revisables según los permisos del backend. Se
        conservan todos los intentos y la mejor nota la determina el servidor.
      </p>
      <p className="text-sm text-text-secondary">
        Puedes presentar el examen al final del curso o continuar un intento en
        curso desde este historial.
      </p>
      {loading && <p role="status">Cargando historial…</p>}
      {error && <ExamError error={error} onRetry={() => fetchPage(cursor)} />}
      <ul aria-label="Intentos de examen" className="space-y-4">
        {rows.map((row) => (
          <li
            key={row.id}
            className="space-y-2 rounded-xl border border-border bg-surface p-4"
          >
            <Link
              to={`/training/exams/attempts/${row.id}`}
              className="font-semibold text-atento-secondary underline"
            >
              {row.title}
            </Link>
            <p className="text-sm">
              {names.get(row.advisorId) ??
                'Nombre no disponible en el directorio autorizado'}
            </p>
            <p className="text-sm wrap-anywhere">
              ID del asesor: {row.advisorId}
            </p>
            <p>
              {statusLabels[row.status]} · Nota:{' '}
              <strong>
                {row.grade === null
                  ? 'Pendiente'
                  : row.grade.toLocaleString('es', {
                      maximumFractionDigits: 2,
                    })}
              </strong>
              {row.grade !== null && ' / 10'}
            </p>
            {row.isBest && (
              <p className="font-semibold text-atento-secondary">
                Mejor intento según el backend
              </p>
            )}
            <p className="text-sm text-text-secondary">
              Inicio: {new Date(row.startedAt).toLocaleString('es')} · Entrega:{' '}
              {row.submittedAt
                ? new Date(row.submittedAt).toLocaleString('es')
                : 'Sin fecha de entrega'}
            </p>
          </li>
        ))}
      </ul>
      {!loading && !error && rows.length === 0 && (
        <p>No hay intentos disponibles para tu usuario.</p>
      )}
      {!loading && !error && more && (
        <Button onClick={() => fetchPage(rows.at(-1)?.sequenceNumber)}>
          Cargar más intentos
        </Button>
      )}
    </section>
  );
}
