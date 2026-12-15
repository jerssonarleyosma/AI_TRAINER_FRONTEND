import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Award, ClipboardList, MousePointerClick } from 'lucide-react';
import { ApiError } from '../../../shared/api/errors';
import { Button } from '../../../shared/ui/Button';
import { useSession } from '../../auth/session/use-session';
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
  const { state: session } = useSession();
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

  const description =
    session.status !== 'authenticated'
      ? 'Consulta el estado y los resultados de los exámenes disponibles.'
      : session.user.roles.includes('admin')
        ? 'Consulta los intentos y resultados de los asesores para supervisar el avance de las evaluaciones.'
        : session.user.roles.includes('formador')
          ? 'Da seguimiento a los intentos de tus asesores, sus resultados y los exámenes que requieren revisión.'
          : session.user.roles.includes('asesor')
            ? 'Consulta tus intentos, revisa las evaluaciones y obtén tu certificado cuando apruebes con una nota de 10/10.'
            : 'Consulta el estado y los resultados de los exámenes disponibles.';

  return (
    <section
      aria-labelledby="exam-history-title"
      className="space-y-5 p-5 sm:p-6 overflow-auto"
    >
      <header className="flex items-start gap-4 border-b-2 border-dashed border-orange-300 pb-5">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border-2 border-atento-primary bg-[#F26430] text-white shadow-[3px_3px_0px_#0F172A]">
          <ClipboardList className="h-6 w-6" aria-hidden />
        </span>
        <div>
          <p className="font-mono text-[12px] font-bold uppercase tracking-[0.12em] text-[#F26430]">
            SEGUIMIENTO DE EVALUACIONES
          </p>
          <h1
            id="exam-history-title"
            className="mt-1 text-4xl font-black tracking-[-0.04em]"
          >
            Historial de exámenes
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-text-secondary">
            {description}
          </p>
        </div>
      </header>
      {loading && (
        <p
          role="status"
          className="rounded-xl border-l-8 border-orange-300 bg-orange-300/40 p-4 text-lg text-shadow-atento-primary font-bold"
        >
          Cargando historial…
        </p>
      )}
      {error && <ExamError error={error} onRetry={() => fetchPage(cursor)} />}
      <ul aria-label="Intentos de examen" className="space-y-4">
        {rows.map((row) => (
          <li
            key={row.id}
            className="space-y-2 rounded-2xl border-dashed border-2 border-orange-300 bg-white p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-black tracking-[-0.02em]">
                  <Link
                    to={`/training/exams/attempts/${row.id}`}
                    className="text-atento-secondary underline underline-offset-4"
                  >
                    Revisa: {row.title}{' '}
                    <MousePointerClick className="w-5 h-5 inline-block" />
                  </Link>
                </h2>
              </div>
              <div className='flex gap-2'>
                <span className="inline-flex min-h-8 items-center rounded-full bg-orange-100 px-3 font-mono text-[12px] font-bold uppercase tracking-[0.06em] text-orange-700">
                  {statusLabels[row.status]}
                </span>
                {row.status === 'graded' &&
                  (row.grade === 10 ? (
                    <Link
                      to={`/training/exams/attempts/${row.id}/certificate`}
                      className="inline-flex text-xs items-center gap-2 rounded-lg border-dashed border-2 border-blue-500 bg-blue-100 px-4 font-bold text-blue-900 transition hover:-translate-y-0.5"
                    >
                      <Award className="h-4 w-4" aria-hidden />
                      Ver certificado
                    </Link>
                  ) : (
                    ""
                  ))}
              </div>
            </div>
            <div className="grid gap-2 border-t border-dashed border-[#CBD5E1] pt-3 text-sm sm:grid-cols-2">
              <p className="wrap-anywhere text-atento-primary">
                Nombre del asesor:
                <span className="font-bold">
                  {names.get(row.advisorId) ??
                    'Nombre no disponible en el directorio autorizado'}
                </span>
              </p>
              <p>
                Nota:{' '}
                <strong>
                  {row.grade === null
                    ? 'Pendiente'
                    : row.grade.toLocaleString('es', {
                        maximumFractionDigits: 2,
                      })}
                </strong>
                {row.grade !== null && ' / 10'}
              </p>
              <p className="text-atento-primary">
                Inicio:{' '}
                <strong>{new Date(row.startedAt).toLocaleString('es')}</strong>
              </p>
              <p className="text-atento-primary">
                Entrega:{' '}
                <strong>
                  {row.submittedAt
                    ? new Date(row.submittedAt).toLocaleString('es')
                    : 'Sin fecha de entrega'}
                </strong>
              </p>
            </div>
            {row.status === 'graded' &&
              (row.grade === 10 ? (
                ""
              ) : (
                <p className="rounded-lg border-l-4 border-amber-600 bg-amber-50 p-3 text-sm text-amber-950 mt-4">
                  Aún no estás certificado. Debes aprobar con una nota de 10/10.
                  Recuerda que puedes volver a presentar el examen.
                </p>
              ))}
          </li>
        ))}
      </ul>
      {!loading && !error && rows.length === 0 && (
        <p className="rounded-xl border-2 border-atento-primary bg-[#F8FAFC] p-4 text-sm text-text-secondary">
          No hay intentos disponibles para tu usuario.
        </p>
      )}
      {!loading && !error && more && (
        <Button onClick={() => fetchPage(rows.at(-1)?.sequenceNumber)}>
          Cargar más intentos
        </Button>
      )}
    </section>
  );
}
