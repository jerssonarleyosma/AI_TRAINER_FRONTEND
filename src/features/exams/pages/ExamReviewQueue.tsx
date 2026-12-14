import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { ApiError } from '../../../shared/api/errors';
import { Button } from '../../../shared/ui/Button';
import { useSession } from '../../auth/session/use-session';
import { createExamsApi } from '../api/exams-api';
import type { ExamHistoryRow } from '../api/contracts';
import { ExamError } from '../components/ExamError';
import { useAdvisorNames } from './use-advisor-names';

export function ExamReviewQueue() {
  const { state } = useSession();
  if (state.status !== 'authenticated') return null;
  if (
    !state.user.roles.some((role) => role === 'formador' || role === 'admin')
  ) {
    return (
      <section>
        <h1 className="text-2xl font-bold">Acceso restringido</h1>
        <p>
          La calificación está disponible para formadores y administradores
          autorizados.
        </p>
      </section>
    );
  }
  return <AuthorizedReviewQueue key={state.user.id} userId={state.user.id} />;
}

function AuthorizedReviewQueue({ userId }: { userId: string }) {
  const names = useAdvisorNames();
  const [api] = useState(createExamsApi);
  const [rows, setRows] = useState<ExamHistoryRow[]>([]);
  const [before, setBefore] = useState<number | undefined>();
  const [next, setNext] = useState<number | undefined>();
  const [more, setMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);
  const [request, setRequest] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    void api
      .listAttempts(before, abort.signal)
      .then((page) => {
        if (abort.signal.aborted) return;
        setRows((previous) =>
          before === undefined
            ? page
            : [
                ...previous,
                ...page.filter(
                  (row) => !previous.some((item) => item.id === row.id),
                ),
              ],
        );
        // Cursor de la página original, no de los pendientes filtrados.
        setNext(page.at(-1)?.sequenceNumber);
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
  }, [api, before, request]);
  function load(cursor?: number) {
    setError(null);
    setLoading(true);
    setBefore(cursor);
    setRequest((value) => value + 1);
  }
  const pending = rows.filter(
    (row) => row.status === 'pending_review' && row.advisorId !== userId,
  );
  return (
    <section aria-labelledby="review-queue-title" className="space-y-5">
      <h1 id="review-queue-title" className="text-3xl font-black">
        Calificaciones pendientes
      </h1>
      <p className="text-sm text-text-secondary">
        Solo se muestran intentos pendientes devueltos por el backend para tu
        ámbito autorizado. No puedes calificar tu propio intento. El filtro se
        aplica a las páginas consultadas, no a un total global.
      </p>
      <Link
        to="/training/exams"
        className="inline-flex min-h-11 items-center font-semibold text-atento-secondary underline"
      >
        Ver historial completo
      </Link>
      {!error && (
        <Button
          disabled={loading}
          onClick={() => {
            setRows([]);
            load();
          }}
        >
          Actualizar pendientes
        </Button>
      )}
      {loading && <p role="status">Consultando calificaciones…</p>}
      {error && <ExamError error={error} onRetry={() => load(before)} />}
      <ul
        aria-label="Intentos pendientes de calificación"
        className="space-y-4"
      >
        {pending.map((row) => (
          <li
            key={row.id}
            className="space-y-2 rounded-2xl border-2 border-atento-primary bg-white p-5 shadow-[3px_3px_0px_#0F172A]"
          >
            <h2 className="font-bold">{row.title}</h2>
            <p>
              {names.get(row.advisorId) ??
                'Nombre no disponible en el directorio autorizado'}
            </p>
            <p className="text-xs wrap-anywhere">
              ID del asesor: {row.advisorId}
            </p>
            <p>
              Nota:{' '}
              <strong>
                {row.grade === null
                  ? 'Pendiente'
                  : `${row.grade.toLocaleString('es')} / 10`}
              </strong>
            </p>
            <p className="text-sm">
              Entrega:{' '}
              {row.submittedAt
                ? new Date(row.submittedAt).toLocaleString('es')
                : 'Sin fecha de entrega'}
            </p>
            <Link
              to={`/training/exams/attempts/${row.id}`}
              className="inline-flex min-h-11 items-center font-bold text-atento-secondary underline"
            >
              Revisar examen de {names.get(row.advisorId) ?? row.advisorId}
            </Link>
          </li>
        ))}
      </ul>
      {!loading && !error && pending.length === 0 && (
        <p>
          {more
            ? 'No hay pendientes en las páginas consultadas. Carga más para continuar buscando.'
            : 'No hay calificaciones pendientes en los intentos consultados.'}
        </p>
      )}
      {!loading && !error && more && (
        <Button onClick={() => load(next)}>
          Cargar más intentos para revisar
        </Button>
      )}
    </section>
  );
}
