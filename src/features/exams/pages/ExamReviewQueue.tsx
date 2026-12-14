import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { ApiError } from '../../../shared/api/errors';
import { Button } from '../../../shared/ui/Button';
import { useSession } from '../../auth/session/use-session';
import { ClipboardCheck, 
  RotateCcwClock,
  SquareUserRound,
  MousePointerClick,
  ReceiptText
} from 'lucide-react';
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
      <section className="rounded-2xl border-2 border-atento-primary bg-white p-6 shadow-[5px_5px_0px_#0F172A]">
        <h1 className="text-2xl font-black">Acceso restringido</h1>
        <p className="mt-2 text-sm leading-relaxed text-text-secondary">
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
    <section
      aria-labelledby="review-queue-title"
      className="space-y-5 p-5 sm:p-6 overflow-auto"
    >
      <header className="flex items-start gap-4 border-b-2 border-dashed border-orange-300 pb-5">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border-2 border-atento-primary bg-[#F26430] text-white shadow-[3px_3px_0px_#0F172A]">
          <ClipboardCheck className="h-6 w-6" aria-hidden />
        </span>
        <div>
          <p className="font-mono text-[12px] font-bold uppercase tracking-[0.12em] text-[#F26430]">
            SEGUIMIENTO DE EVALUACIONES
          </p>
          <h1
            id="review-queue-title"
            className="mt-1 text-4xl font-black tracking-[-0.04em]"
          >
            Calificaciones pendientes
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-text-secondary">
            Revisa las evaluaciones pendientes dentro de tu ámbito autorizado.
            No puedes calificar tu propio intento; el filtro se aplica a las
            páginas consultadas, no a un total global.
          </p>
        </div>
      </header>
      <div className="flex flex-wrap items-center gap-3">
        <Link
          to="/training/exams"
          className="inline-flex gap-2 min-h-11 items-center justify-center rounded-lg bg-atento-secondary px-4 py-3 font-medium text-surface hover:bg-atento-primary active:bg-atento-complementary disabled:cursor-not-allowed disabled:bg-background disabled:text-text-secondary"
        >
          Ver historial completo <ReceiptText />
        </Link>
        {!error && (
          <Button
            disabled={loading}
            onClick={() => {
              setRows([]);
              load();
            }}
          >
            Actualizar pendientes <RotateCcwClock />
          </Button>
        )}
      </div>
      {loading && (
        <p
          role="status"
          className="rounded-xl border-l-8 border-orange-300 bg-orange-300/40 p-4 text-lg text-shadow-atento-primary font-bold"
        >
          Consultando calificaciones…
        </p>
      )}
      {error && <ExamError error={error} onRetry={() => load(before)} />}
      <ul
        aria-label="Intentos pendientes de calificación"
        className="space-y-4"
      >
        {pending.map((row) => (
          <li
            key={row.id}
            className="space-y-2 rounded-2xl border-dashed border-2 border-orange-300 bg-white p-5"
          >
            <h2 className="font-bold text-2xl flex justify-between gap-2">
              <p>🟠 {row.title}</p>
              
              <Link
                to={`/training/exams/attempts/${row.id}`}
                className="inline-flex items-center font-bold text-atento-secondary text-xl gap-2 hover:bg-blue-100 rounded-lg px-2"
              >
                🔵 Seleccionar intento <MousePointerClick className="w-6 h-6" />
              </Link>
            </h2>
            <div className="flex flex-row gap-4 text-atento-primary">
              <p className="text-base wrap-anywhere flex gap-2 items-center">
                <span className='bg-amber-100 p-2 rounded-lg'><SquareUserRound className='w-6 h-6 text-amber-700'/></span> 
                Nombre de asesor: {' '}
                <span className='font-bold'>
                  {names.get(row.advisorId) ??
                  'Nombre no disponible en el directorio autorizado'}
                </span>
              </p>
              <p className="text-4xl wrap-anywhere flex gap-2 items-center text-orange-500">-</p>
              <p className="text-base wrap-anywhere flex gap-2 items-center">
                Nota:{' '}
                <strong>
                  {row.grade === null
                    ? 'Pendiente'
                    : `${row.grade.toLocaleString('es')} / 10`}
                </strong>
              </p>
              <p className="text-4xl wrap-anywhere flex gap-2 items-center text-orange-500">-</p>
              <p className="text-base wrap-anywhere flex gap-2 items-center">
                Entrega:{' '}
                <span className='font-bold'>
                  {row.submittedAt
                    ? new Date(row.submittedAt).toLocaleString('es')
                    : 'Sin fecha de entrega'}
                </span>
              </p>
            </div>            
          </li>
        ))}
      </ul>
      {!loading && !error && pending.length === 0 && (
        <p className="rounded-xl border-l-8 border-atento-secondary bg-atento-secondary/40 p-4 text-lg text-shadow-atento-primary font-bold">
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
