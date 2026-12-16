import { ArrowRight, BookOpenCheck, LoaderCircle } from 'lucide-react';
import type { TrainingDocument } from '../api/contracts';

type CourseCatalogProps = {
  documents: TrainingDocument[];
  loading: boolean;
  onSelectDocument: (id: string) => void;
};

export function CourseCatalog({
  documents,
  loading,
  onSelectDocument,
}: CourseCatalogProps) {
  if (loading) {
    return (
      <div
        role="status"
        className="flex min-h-56 flex-col items-center justify-center rounded-2xl border-2 border-atento-primary bg-white p-8 shadow-[4px_4px_0px_#0F172A] dark:bg-[#111827]"
      >
        <LoaderCircle
          className="h-8 w-8 animate-spin text-[#E85A2A]"
          aria-hidden
        />
        <p className="mt-3 text-sm font-bold text-text-secondary">
          Cargando catálogo de cursos…
        </p>
      </div>
    );
  }

  if (documents.length === 0) {
    return (
      <div className="rounded-2xl border-2 border-dashed border-[#CBD5E1] bg-[#F4F7FB] p-8 text-center dark:border-[#334155] dark:bg-[#111827]">
        <BookOpenCheck
          className="mx-auto h-8 w-8 text-atento-secondary"
          aria-hidden
        />
        <h2 className="mt-3 text-lg font-black text-atento-primary">
          Todavía no hay módulos publicados
        </h2>
        <p className="mt-1 text-sm text-text-secondary">
          Cuando el formador publique un manual, aparecerá aquí para que puedas
          estudiarlo.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
      {documents.map((doc) => (
        <article
          key={doc.id}
          className="flex flex-col justify-between rounded-2xl border-2 border-atento-primary bg-white p-5 shadow-[4px_4px_0px_#0F172A] transition hover:-translate-y-0.5 dark:bg-[#111827]"
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center rounded-full border border-atento-primary bg-[#DBEAFE] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.06em] text-atento-secondary">
                {doc.campaign}
              </span>
              <span className="font-mono text-[10px] font-bold uppercase text-[#166534] dark:text-[#86EFAC]">
                Publicado
              </span>
            </div>

            <h2 className="mt-3 text-lg font-black leading-snug text-atento-primary">
              {doc.title}
            </h2>
            <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-text-secondary">
              {doc.description ||
                'Manual interactivo con lecciones guiadas, tutor virtual IA y examen final.'}
            </p>
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-dashed border-border pt-3.5">
            <span className="font-mono text-[11px] font-semibold text-text-secondary">
              Curso disponible
            </span>
            <button
              type="button"
              onClick={() => onSelectDocument(doc.id)}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border-2 border-atento-primary bg-[#E85A2A] px-3.5 text-xs font-bold text-white shadow-[2px_2px_0px_#0F172A] transition hover:opacity-95"
            >
              Entrar al curso
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </button>
          </div>
        </article>
      ))}
    </div>
  );
}
