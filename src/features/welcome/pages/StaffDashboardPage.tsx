import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, BookOpen, Bot, Search } from 'lucide-react';
import { Link } from 'react-router';
import { PageHeader } from '../../../shared/ui/PageHeader';
import { createTrainingApi } from '../../training/api/training-api';
import type { TrainingDocument } from '../../training/api/contracts';

const trainingApi = createTrainingApi();

export function StaffDashboardPage() {
  const [documents, setDocuments] = useState<TrainingDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    void trainingApi
      .listDocuments(controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) {
          setDocuments(
            res.data.documents.filter((doc) => doc.status === 'published'),
          );
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return documents;
    return documents.filter(
      (doc) =>
        doc.title.toLowerCase().includes(q) ||
        doc.campaign.toLowerCase().includes(q) ||
        (doc.description ?? '').toLowerCase().includes(q),
    );
  }, [documents, query]);

  return (
    <div className="w-full space-y-5">
      <PageHeader
        icon={BookOpen}
        title="Biblioteca Staff Atento"
        subtitle="Consulta libre de manuales operativos, procesos y soporte con el Tutor Virtual IA, sin exámenes ni fechas límite."
        actions={
          <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-atento-primary bg-orange-50 px-3 py-1 font-mono text-[11px] font-bold uppercase text-[#E85A2A] dark:border-orange-500/40 dark:bg-orange-950/40">
            <Bot className="h-3.5 w-3.5" aria-hidden />
            Consulta Libre · Sin Exámenes
          </span>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-atento-primary bg-white p-3.5 shadow-[3px_3px_0px_#0F172A] dark:border-slate-700 dark:bg-slate-900">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar manual o tema operativo..."
            className="w-full rounded-lg border border-slate-300 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 focus:border-[#0D448C] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>
        <Link
          to="/training/modules"
          className="inline-flex items-center gap-2 rounded-lg border-2 border-atento-primary bg-[#0D448C] px-4 py-2 text-xs font-bold text-white shadow-[2px_2px_0px_#0F172A] transition hover:-translate-y-0.5"
        >
          Abrir Biblioteca Completa
          <ArrowRight className="h-3.5 w-3.5" aria-hidden />
        </Link>
      </div>

      {loading ? (
        <div className="rounded-xl border-2 border-slate-200 bg-white p-8 text-center text-sm font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
          Cargando manuales disponibles…
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-8 text-center dark:border-slate-700 dark:bg-slate-900">
          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
            No hay manuales publicados para Staff Atento con ese criterio.
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Cuando un Administrador o Formador publique un manual para Staff Atento, aparecerá aquí automáticamente.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((doc) => (
            <article
              key={doc.id}
              className="flex flex-col justify-between rounded-2xl border-2 border-atento-primary bg-white p-5 shadow-[4px_4px_0px_#0F172A] transition hover:-translate-y-0.5 dark:border-slate-700 dark:bg-slate-900"
            >
              <div>
                <span className="inline-flex items-center rounded-full border border-[#0D448C]/30 bg-blue-50 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#0D448C] dark:border-blue-500/40 dark:bg-blue-950/60 dark:text-blue-200">
                  {doc.campaign}
                </span>
                <h2 className="mt-3 text-base font-black text-slate-900 dark:text-slate-100">
                  {doc.title}
                </h2>
                <p className="mt-1 line-clamp-2 text-xs text-slate-600 dark:text-slate-300">
                  {doc.description ||
                    'Manual operativo disponible para lectura libre y consultas al Tutor Virtual IA.'}
                </p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-3 dark:border-slate-800">
                <span className="font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                  Acceso libre
                </span>
                <Link
                  to={`/training/modules?documentId=${doc.id}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border-2 border-atento-primary bg-[#E85A2A] px-3 py-1.5 text-xs font-bold text-white shadow-[2px_2px_0px_#0F172A] transition hover:-translate-y-0.5"
                >
                  Consultar
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
