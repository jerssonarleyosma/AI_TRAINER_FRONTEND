import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { ArrowRight, FileText, LoaderCircle, SlidersHorizontal, Upload } from 'lucide-react';
import { ApiError } from '../../../shared/api/errors';
import { PageHeader } from '../../../shared/ui/PageHeader';
import { StatusNotice } from '../../../shared/ui/StatusNotice';
import { useSession } from '../../auth/session/use-session';
import { createTrainingApi, type LessonRevision } from '../api/training-api';
import type {
  DocumentAudience,
  TrainingCurriculum,
  TrainingDocument,
  TrainingLesson,
} from '../api/contracts';
import { MaterialConfigModal } from '../components/MaterialConfigModal';
import { statusLabels, statusStyle } from '../utils/material-status';

const trainingApi = createTrainingApi();

function audienceLabel(audience: DocumentAudience | undefined): string {
  if (audience === 'staff') return 'Staff Atento';
  if (audience === 'all') return 'Grupos + Staff';
  return 'Capacitación (Grupos)';
}

export function ConfigureMaterialsPage() {
  const { state } = useSession();
  const userId = state.status === 'authenticated' ? state.user.id : null;
  const canManage =
    state.status === 'authenticated' &&
    state.user.roles.some((role) => role === 'admin' || role === 'formador');
  const isAdmin =
    state.status === 'authenticated' && state.user.roles.includes('admin');

  const [documents, setDocuments] = useState<TrainingDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);

  const [selectedDoc, setSelectedDoc] = useState<TrainingDocument | null>(null);
  const [curriculum, setCurriculum] = useState<TrainingCurriculum | null>(null);
  const [modalBusy, setModalBusy] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [modalNotice, setModalNotice] = useState<string | null>(null);

  async function refreshList(signal?: AbortSignal) {
    const res = await trainingApi.listDocuments(signal);
    setDocuments(res.data.documents);
  }

  useEffect(() => {
    if (!userId || !canManage) return;
    const controller = new AbortController();
    void trainingApi
      .listDocuments(controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) {
          setDocuments(res.data.documents);
          setPageError(null);
        }
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          setPageError(
            err instanceof ApiError
              ? err.message
              : 'No se pudo cargar la lista de materiales.',
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [userId, canManage]);

  const uniqueDocuments = useMemo(
    () => Array.from(new Map(documents.map((d) => [d.id, d])).values()),
    [documents],
  );

  async function openMaterial(doc: TrainingDocument) {
    setSelectedDoc(doc);
    setCurriculum(null);
    setModalError(null);
    setModalNotice(null);
    if (doc.status !== 'ready' && doc.status !== 'published') return;
    setModalBusy(true);
    try {
      const res = await trainingApi.getCurriculum(doc.id);
      setCurriculum(res.data);
    } catch (err) {
      setModalError(
        err instanceof ApiError
          ? err.message
          : 'No se pudo cargar el contenido del material.',
      );
    } finally {
      setModalBusy(false);
    }
  }

  async function handleUpdateAudience(nextAudience: DocumentAudience) {
    if (!selectedDoc) return;
    setModalBusy(true);
    setModalError(null);
    try {
      const res = await trainingApi.updateAudience(selectedDoc.id, nextAudience);
      setSelectedDoc(res.data.document);
      setModalNotice('Público objetivo actualizado.');
      await refreshList();
    } catch (err) {
      setModalError(
        err instanceof ApiError ? err.message : 'No se pudo actualizar el público.',
      );
    } finally {
      setModalBusy(false);
    }
  }

  async function handleProcess() {
    if (!selectedDoc) return;
    setModalBusy(true);
    setModalError(null);
    setModalNotice(null);
    try {
      const res = await trainingApi.processDocument(selectedDoc.id);
      setSelectedDoc(res.data.document);
      setCurriculum(res.data);
      setModalNotice('Contenido generado con IA. Ya puedes revisar lecciones y configurar el examen.');
      await refreshList();
    } catch (err) {
      setModalError(
        err instanceof ApiError ? err.message : 'No se pudo procesar el documento.',
      );
    } finally {
      setModalBusy(false);
    }
  }

  async function handlePublish() {
    if (!selectedDoc) return;
    setModalBusy(true);
    setModalError(null);
    try {
      const res = await trainingApi.publishDocument(selectedDoc.id);
      setSelectedDoc(res.data.document);
      setModalNotice('Material publicado correctamente.');
      await refreshList();
    } catch (err) {
      setModalError(
        err instanceof ApiError ? err.message : 'No se pudo publicar el material.',
      );
    } finally {
      setModalBusy(false);
    }
  }

  async function handleSaveLesson(lesson: TrainingLesson, revision: LessonRevision) {
    if (!selectedDoc) return;
    setModalBusy(true);
    setModalError(null);
    try {
      await trainingApi.updateLesson(selectedDoc.id, lesson.id, revision);
      const updated = await trainingApi.getCurriculum(selectedDoc.id);
      setCurriculum(updated.data);
      setModalNotice(`Lección ${lesson.lessonOrder} actualizada.`);
    } catch (err) {
      setModalError(
        err instanceof ApiError ? err.message : 'No se pudo guardar la lección.',
      );
      throw err;
    } finally {
      setModalBusy(false);
    }
  }

  if (state.status !== 'authenticated') return null;
  if (!canManage) {
    return (
      <StatusNotice title="Acceso restringido" tone="error">
        Esta vista está disponible únicamente para administradores y formadores.
      </StatusNotice>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader
        icon={SlidersHorizontal}
        title="Configurar material"
        subtitle="Selecciona cualquier curso o manual para editar sus lecciones, definir el público y configurar su examen final."
        actions={
          <Link
            to="/training/materials"
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border-2 border-atento-primary bg-white px-4 text-sm font-bold text-atento-primary shadow-[3px_3px_0px_#0F172A] transition hover:-translate-y-0.5 dark:bg-slate-800 dark:text-slate-100"
          >
            <Upload className="h-4 w-4" aria-hidden />
            <span>Subir nuevo archivo</span>
          </Link>
        }
      />

      {pageError && (
        <StatusNotice title="Atención" tone="error">
          {pageError}
        </StatusNotice>
      )}

      {loading ? (
        <div
          role="status"
          className="flex min-h-48 flex-col items-center justify-center rounded-2xl border-2 border-atento-primary bg-white p-8 shadow-[4px_4px_0px_#0F172A] dark:border-slate-700 dark:bg-slate-900"
        >
          <LoaderCircle className="h-7 w-7 animate-spin text-[#E85A2A]" aria-hidden />
          <p className="mt-3 text-sm font-bold text-text-secondary">
            Cargando materiales…
          </p>
        </div>
      ) : uniqueDocuments.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
            Todavía no hay materiales cargados.
          </p>
          <Link
            to="/training/materials"
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg border-2 border-atento-primary bg-[#E85A2A] px-4 py-2 text-xs font-bold text-white shadow-[2px_2px_0px_#0F172A]"
          >
            Ir a Material formativo
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {uniqueDocuments.map((doc) => (
            <article
              key={doc.id}
              className="flex flex-col justify-between rounded-2xl border-2 border-atento-primary bg-white p-5 shadow-[4px_4px_0px_#0F172A] transition hover:-translate-y-0.5 dark:border-slate-700 dark:bg-slate-900"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center rounded-full border border-atento-primary bg-[#DBEAFE] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.06em] text-atento-secondary dark:border-blue-500/40 dark:bg-blue-950/60 dark:text-blue-200">
                    {doc.campaign}
                  </span>
                  <span
                    className={`inline-flex rounded-full border border-atento-primary px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${statusStyle(doc.status)}`}
                  >
                    {statusLabels[doc.status]}
                  </span>
                </div>

                <h2 className="mt-3 text-lg font-black leading-snug text-slate-900 dark:text-slate-100">
                  {doc.title}
                </h2>
                <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {doc.description || 'Material formativo disponible para revisión y configuración.'}
                </p>

                <div className="mt-3 space-y-1 rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-[11px] text-slate-700 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200">
                  <div className="flex items-center gap-1.5">
                    <FileText className="h-3.5 w-3.5 shrink-0 text-[#0D448C] dark:text-blue-400" aria-hidden />
                    <span className="truncate font-medium">
                      {doc.fileName} ({Math.max(1, Math.round(doc.fileSize / 1024))} KB)
                    </span>
                  </div>
                  <p className="font-semibold text-slate-600 dark:text-slate-300">
                    Público: {audienceLabel(doc.audience)}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void openMaterial(doc)}
                className="mt-4 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border-2 border-atento-primary bg-[#E85A2A] px-4 text-xs font-bold text-white shadow-[2px_2px_0px_#0F172A] transition hover:opacity-95"
              >
                <span>Configurar lecciones y examen</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              </button>
            </article>
          ))}
        </div>
      )}

      {selectedDoc && (
        <MaterialConfigModal
          document={selectedDoc}
          curriculum={curriculum}
          isAdmin={isAdmin}
          busy={modalBusy}
          error={modalError}
          notice={modalNotice}
          onClose={() => setSelectedDoc(null)}
          onUpdateAudience={(next) => void handleUpdateAudience(next)}
          onProcess={() => void handleProcess()}
          onPublish={() => void handlePublish()}
          onSaveLesson={handleSaveLesson}
        />
      )}
    </div>
  );
}
