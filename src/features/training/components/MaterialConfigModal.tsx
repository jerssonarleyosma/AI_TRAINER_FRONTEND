import { useEffect, useState } from 'react';
import { Check, LoaderCircle, Sparkles, X } from 'lucide-react';
import { StatusNotice } from '../../../shared/ui/StatusNotice';
import { StyledSelect } from '../../../shared/ui/StyledSelect';
import { ExamConfiguration } from '../../exams/components/ExamConfiguration';
import { CurriculumReview } from '../pages/TrainingMaterialsPage';
import { statusLabels, statusStyle } from '../utils/material-status';
import type { LessonRevision } from '../api/training-api';
import type {
  DocumentAudience,
  TrainingCurriculum,
  TrainingDocument,
  TrainingLesson,
} from '../api/contracts';

type MaterialConfigModalProps = {
  document: TrainingDocument;
  curriculum: TrainingCurriculum | null;
  isAdmin: boolean;
  busy: boolean;
  error: string | null;
  notice: string | null;
  onClose: () => void;
  onUpdateAudience: (audience: DocumentAudience) => void;
  onProcess: () => void;
  onPublish: () => void;
  onSaveLesson: (lesson: TrainingLesson, revision: LessonRevision) => Promise<void>;
};

export function MaterialConfigModal({
  document,
  curriculum,
  isAdmin,
  busy,
  error,
  notice,
  onClose,
  onUpdateAudience,
  onProcess,
  onPublish,
  onSaveLesson,
}: MaterialConfigModalProps) {
  const [tab, setTab] = useState<'lessons' | 'exam'>('lessons');
  const canConfigure =
    document.status === 'ready' || document.status === 'published';

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="material-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-2 backdrop-blur-xs sm:p-3"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="flex h-[94vh] w-full max-w-[96vw] flex-col overflow-hidden rounded-2xl border-2 border-atento-primary bg-white shadow-[8px_8px_0px_#0F172A] dark:border-slate-700 dark:bg-slate-900">
        <header className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-slate-200 bg-slate-50 px-5 py-4 dark:border-slate-700 dark:bg-slate-800/80">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#F26430]">
                {document.campaign}
              </span>
              <span
                className={`inline-flex rounded-full border border-atento-primary px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${statusStyle(document.status)}`}
              >
                {statusLabels[document.status]}
              </span>
            </div>
            <h2
              id="material-modal-title"
              className="mt-1 truncate text-xl font-black tracking-tight text-slate-900 dark:text-slate-100"
            >
              {document.title}
            </h2>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              {isAdmin ? (
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                    Público:
                  </span>
                  <StyledSelect
                    aria-label="Público del material"
                    value={document.audience ?? 'training'}
                    disabled={busy}
                    onChange={(event) =>
                      onUpdateAudience(event.target.value as DocumentAudience)
                    }
                  >
                    <option value="training">Capacitación (Grupos)</option>
                    <option value="staff">Staff Atento (Libre)</option>
                    <option value="all">Ambos (Grupos + Staff)</option>
                  </StyledSelect>
                </div>
              ) : (
                <span className="rounded-md bg-slate-200 px-2 py-1 text-xs font-bold text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                  Público:{' '}
                  {document.audience === 'staff'
                    ? 'Staff Atento (Libre)'
                    : document.audience === 'all'
                      ? 'Ambos (Grupos + Staff)'
                      : 'Capacitación (Grupos)'}
                </span>
              )}
              {(document.status === 'uploaded' || document.status === 'error') && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={onProcess}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border-2 border-atento-primary bg-[#F26430] px-3 text-xs font-bold text-white shadow-[2px_2px_0px_#0F172A] disabled:opacity-60"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden />
                  Generar Clase con IA
                </button>
              )}
              {document.status === 'ready' && curriculum && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={onPublish}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border-2 border-atento-primary bg-[#1E3A8A] px-3 text-xs font-bold text-white shadow-[2px_2px_0px_#0F172A] disabled:opacity-60"
                >
                  <Check className="h-3.5 w-3.5" aria-hidden />
                  Publicar material
                </button>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal"
            className="rounded-lg border-2 border-slate-300 bg-white p-2 text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </header>

        {canConfigure && (
          <div
            role="tablist"
            aria-label="Secciones de configuración"
            className="flex flex-wrap gap-2 border-b border-slate-200 bg-white px-5 py-3 dark:border-slate-700 dark:bg-slate-900"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'lessons'}
              onClick={() => setTab('lessons')}
              className={`rounded-xl border-2 px-4 py-2 text-xs font-black uppercase tracking-wider transition ${tab === 'lessons'
                ? 'border-atento-primary bg-[#0D448C] text-white shadow-[2px_2px_0px_#0F172A]'
                : 'border-slate-300 bg-white text-slate-700 hover:border-atento-primary dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
            >
              Lecciones y contenido
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'exam'}
              onClick={() => setTab('exam')}
              className={`rounded-xl border-2 px-4 py-2 text-xs font-black uppercase tracking-wider transition ${tab === 'exam'
                ? 'border-atento-primary bg-[#E85A2A] text-white shadow-[2px_2px_0px_#0F172A]'
                : 'border-slate-300 bg-white text-slate-700 hover:border-atento-primary dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
            >
              Configuración de examen
            </button>
          </div>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          {error && (
            <div className="mb-4">
              <StatusNotice title="Atención" tone="error">
                {error}
              </StatusNotice>
            </div>
          )}
          {notice && (
            <div className="mb-4">
              <StatusNotice title="Estado">{notice}</StatusNotice>
            </div>
          )}

          {document.status === 'processing' && (
            <div className="flex items-center gap-3 rounded-xl border-2 border-atento-primary bg-[#FFF1E9] p-4 text-sm font-bold text-slate-900 dark:bg-orange-950/40 dark:text-slate-100">
              <LoaderCircle className="h-5 w-5 animate-spin text-[#F26430]" aria-hidden />
              <span>La IA está procesando el documento. No cierres esta ventana.</span>
            </div>
          )}

          {busy && !curriculum && document.status !== 'uploaded' && (
            <div className="flex items-center gap-2 py-8 text-sm text-text-secondary">
              <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden />
              <span>Cargando contenido del material…</span>
            </div>
          )}

          {curriculum && tab === 'lessons' && (
            <CurriculumReview
              key={document.id}
              curriculum={curriculum}
              editable={document.status === 'ready'}
              saving={busy}
              onSave={onSaveLesson}
            />
          )}

          {canConfigure && tab === 'exam' && (
            <ExamConfiguration
              key={document.id}
              documentId={document.id}
              contentVersion={curriculum}
              disabled={busy}
            />
          )}
        </div>
      </div>
    </div>
  );
}
