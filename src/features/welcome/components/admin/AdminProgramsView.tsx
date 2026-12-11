import { useEffect, useState } from 'react';
import { ArrowUpRight, BookOpen } from 'lucide-react';
import { Link } from 'react-router';
import { StatusNotice } from '../../../../shared/ui/StatusNotice';
import { createTrainingApi } from '../../../training/api/training-api';
import type { TrainingDocument } from '../../../training/api/contracts';

const trainingApi = createTrainingApi();

export function AdminProgramsView() {
  const [documents, setDocuments] = useState<TrainingDocument[] | null>(null);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void trainingApi
      .listDocuments(controller.signal)
      .then((response) => {
        setDocuments(
          response.data.documents.filter(
            (document) => document.status === 'published',
          ),
        );
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadError(true);
      });

    return () => controller.abort();
  }, []);

  return (
    <section
      aria-label="Programas publicados"
      className="mt-6 rounded-lg bg-atento-secondary/10 px-4 py-2 pb-4"
    >
      <div className="mb-4">
        <p className="mt-1 text-sm text-text-secondary">
          Selecciona un material para abrir sus módulos de formación.
        </p>
      </div>

      {loadError ? (
        <StatusNotice title="No se pudieron cargar los materiales" tone="error">
          Actualiza la página para volver a consultar el contenido publicado.
        </StatusNotice>
      ) : documents === null ? (
        <p
          role="status"
          className="rounded-xl border-2 border-[#CBD5E1] bg-white p-5 text-sm text-text-secondary"
        >
          Cargando materiales publicados…
        </p>
      ) : documents.length === 0 ? (
        <div className="rounded-xl border-2 border-dashed border-[#CBD5E1] bg-white p-6 text-center">
          <BookOpen
            className="mx-auto h-8 w-8 text-atento-secondary"
            aria-hidden
          />
          <p className="mt-3 font-bold">Todavía no hay materiales publicados</p>
          <p className="mt-1 text-sm text-text-secondary">
            Cuando se publique un material, aparecerá aquí.
          </p>
        </div>
      ) : (
        <ul className="flex flex-wrap items-center justify-center gap-4">
          {documents.map((document) => (
            <li key={document.id} className="w-full">
              <Link
                to={`/training/modules?documentId=${encodeURIComponent(document.id)}`}
                className="group flex h-full flex-col rounded-xl border-2 border-atento-primary bg-white p-4 text-atento-primary shadow-[3px_3px_0px_#0F172A] transition hover:-translate-y-0.5 hover:bg-[#EFF6FF] hover:shadow-[4px_4px_0px_#0F172A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-atento-secondary"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="rounded-full border border-atento-primary bg-[#DBEAFE] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.06em] text-atento-secondary">
                    {document.campaign}
                  </span>
                  <span className="flex items-center gap-1 text-sm font-bold text-atento-secondary group-hover:text-[#F26430]">
                    Abrir módulos
                    <ArrowUpRight className="h-4 w-4" aria-hidden />
                  </span>
                </div>
                <p className="mt-2 flex items-center gap-2 text-lg font-black leading-snug">
                  {document.title}
                  {document.description && (
                    <span className="text-lg leading-relaxed text-text-secondary">
                      - {document.description}
                    </span>
                  )}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
