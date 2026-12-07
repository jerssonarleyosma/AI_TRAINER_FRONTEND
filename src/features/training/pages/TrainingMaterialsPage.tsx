import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import {
  ArrowUpRight,
  BookOpen,
  Check,
  FileText,
  LoaderCircle,
  Plus,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import { useSession } from '../../auth/session/use-session';
import { ApiError } from '../../../shared/api/errors';
import { StatusNotice } from '../../../shared/ui/StatusNotice';
import {
  createTrainingApi,
  uploadToSignedUrl,
  type LessonRevision,
  type QuizRevision,
  type UploadInput,
} from '../api/training-api';
import type {
  TrainingCurriculum,
  TrainingDocument,
  TrainingLesson,
  TrainingQuiz,
} from '../api/contracts';

const trainingApi = createTrainingApi();
const maxFileSize = 25 * 1024 * 1024;
const allowedTypes: Record<string, UploadInput['mimeType']> = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  txt: 'text/plain',
  md: 'text/markdown',
};
const statusLabels: Record<TrainingDocument['status'], string> = {
  uploaded: 'Subido',
  processing: 'Procesando con IA…',
  ready: 'Listo para revisión',
  published: 'Publicado',
  error: 'Error',
};

function messageFor(error: unknown): string {
  return error instanceof ApiError
    ? error.message
    : 'No se pudo completar la operación. Inténtalo nuevamente.';
}

function getMimeType(fileName: string): UploadInput['mimeType'] | null {
  const extension = fileName.split('.').pop()?.toLowerCase() ?? '';
  return allowedTypes[extension] ?? null;
}

function statusStyle(status: TrainingDocument['status']) {
  if (status === 'error') return 'bg-[#FEE2E2] text-[#DC2626]';
  if (status === 'ready') return 'bg-[#DBEAFE] text-atento-secondary';
  if (status === 'published') return 'bg-[#DCFCE7] text-[#166534]';
  if (status === 'processing') return 'bg-[#FFF1E9] text-[#B93812]';
  return 'bg-white text-atento-primary';
}

export function TrainingMaterialsPage() {
  const { state } = useSession();
  const userId = state.status === 'authenticated' ? state.user.id : null;
  const canManage =
    state.status === 'authenticated' &&
    state.user.roles.some((role) => role === 'admin' || role === 'formador');

  const [documents, setDocuments] = useState<TrainingDocument[]>([]);
  const [selectedDocument, setSelectedDocument] =
    useState<TrainingDocument | null>(null);
  const [curriculum, setCurriculum] = useState<TrainingCurriculum | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [campaign, setCampaign] = useState('');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);

  async function loadDocuments(signal?: AbortSignal) {
    const response = await trainingApi.listDocuments(signal);
    setDocuments(response.data.documents);
  }

  useEffect(() => {
    if (!userId || !canManage) return;
    const controller = new AbortController();
    void trainingApi
      .listDocuments(controller.signal)
      .then((response) => setDocuments(response.data.documents))
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) setError(messageFor(failure));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [userId, canManage]);

  if (state.status !== 'authenticated') return null;
  if (!canManage) {
    return (
      <section className="rounded-2xl border-2 border-atento-primary bg-white p-6 shadow-[6px_6px_0px_#0F172A]">
        <h1 className="text-2xl font-black">Acceso restringido</h1>
        <p className="mt-2 text-sm text-text-secondary">
          La gestión de material está disponible para administradores y
          formadores.
        </p>
        <Link
          className="mt-4 inline-flex font-bold text-atento-secondary underline"
          to="/welcome"
        >
          Volver al panel
        </Link>
      </section>
    );
  }

  async function handleUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    if (!file) {
      setError('Selecciona un archivo PDF, DOCX, TXT o Markdown.');
      return;
    }
    if (file.size < 1 || file.size > maxFileSize) {
      setError('El archivo debe tener un tamaño máximo de 25 MB.');
      return;
    }
    const mimeType = getMimeType(file.name);
    if (!mimeType) {
      setError('Formato no admitido. Usa PDF, DOCX, TXT o Markdown.');
      return;
    }

    setBusy(true);
    setProgress(0);
    try {
      const input: UploadInput = {
        title,
        campaign,
        fileName: file.name,
        mimeType,
        fileSize: file.size,
        ...(description.trim() ? { description: description.trim() } : {}),
      };
      const response = await trainingApi.createUploadUrl(input);
      await uploadToSignedUrl(
        response.data.signedUrl,
        file,
        mimeType,
        setProgress,
      );
      setSelectedDocument(response.data.document);
      setCurriculum(null);
      setNotice('Archivo cargado. Ya puedes iniciar la ingesta pedagógica.');
      setTitle('');
      setCampaign('');
      setDescription('');
      setFile(null);
      await loadDocuments();
    } catch (failure) {
      setError(messageFor(failure));
    } finally {
      setBusy(false);
    }
  }

  async function selectDocument(document: TrainingDocument) {
    setSelectedDocument(document);
    setCurriculum(null);
    setError(null);
    if (document.status !== 'ready' && document.status !== 'published') return;
    setBusy(true);
    try {
      const response = await trainingApi.getCurriculum(document.id);
      setCurriculum(response.data);
    } catch (failure) {
      setError(messageFor(failure));
    } finally {
      setBusy(false);
    }
  }

  async function processDocument(document: TrainingDocument) {
    setBusy(true);
    setError(null);
    setNotice(null);
    setSelectedDocument({ ...document, status: 'processing' });
    try {
      const response = await trainingApi.processDocument(document.id);
      setCurriculum(response.data);
      setSelectedDocument(response.data.document);
      await loadDocuments();
      setNotice('Clase generada. Revísala antes de publicarla.');
    } catch (failure) {
      setError(messageFor(failure));
      setSelectedDocument({ ...document, status: 'error' });
      try {
        await loadDocuments();
      } catch (refreshFailure) {
        setError(`${messageFor(failure)} ${messageFor(refreshFailure)}`);
      }
    } finally {
      setBusy(false);
    }
  }

  async function publishDocument(document: TrainingDocument) {
    setBusy(true);
    setError(null);
    try {
      const response = await trainingApi.publishDocument(document.id);
      setSelectedDocument(response.data.document);
      setNotice('Material publicado para los asesores.');
      await loadDocuments();
    } catch (failure) {
      setError(messageFor(failure));
    } finally {
      setBusy(false);
    }
  }

  async function saveLesson(lesson: TrainingLesson, revision: LessonRevision) {
    if (!selectedDocument) return;
    setBusy(true);
    setError(null);
    try {
      await trainingApi.updateLesson(selectedDocument.id, lesson.id, revision);
      const response = await trainingApi.getCurriculum(selectedDocument.id);
      setCurriculum(response.data);
      setNotice('Revisión guardada.');
    } catch (failure) {
      setError(messageFor(failure));
    } finally {
      setBusy(false);
    }
  }

  async function saveQuiz(quiz: TrainingQuiz, revision: QuizRevision) {
    if (!selectedDocument) return;
    setBusy(true);
    setError(null);
    try {
      await trainingApi.updateQuiz(selectedDocument.id, quiz.id, revision);
      const response = await trainingApi.getCurriculum(selectedDocument.id);
      setCurriculum(response.data);
      setNotice('Pregunta de evaluación actualizada.');
    } catch (failure) {
      setError(messageFor(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col">
      <header className="mb-4 flex shrink-0 flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#F26430]">
            INGESTA PEDAGÓGICA CON IA
          </p>
          <h1 className="mt-2 text-3xl font-black tracking-[-0.04em] sm:text-4xl">
            Gestión de Material Formativo
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-text-secondary">
            Carga manuales, revisa la clase generada y publícala cuando el
            contenido esté aprobado.
          </p>
        </div>
        {state.user.roles.includes('formador') && (
          <Link
            to="/training/modules"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border-2 border-atento-primary bg-[#DBEAFE] px-4 font-bold text-atento-secondary shadow-[3px_3px_0px_#0F172A] transition hover:-translate-y-0.5"
          >
            <BookOpen className="h-4 w-4" aria-hidden />
            Vista previa de módulos
          </Link>
        )}
      </header>

      {error && (
        <div className="mb-5">
          <StatusNotice title="No se pudo completar la operación" tone="error">
            {error}
          </StatusNotice>
        </div>
      )}
      {notice && (
        <div className="mb-5">
          <StatusNotice title="Material formativo">{notice}</StatusNotice>
        </div>
      )}

      <div className="grid min-h-0 flex-1 items-stretch gap-4 xl:grid-cols-[minmax(19rem,0.82fr)_minmax(0,1.8fr)]">
        <div className="flex min-h-0 flex-col gap-4 xl:overflow-y-auto xl:pr-2">
          <form
            onSubmit={(event) => void handleUpload(event)}
            className="shrink-0 rounded-2xl border-2 border-atento-primary bg-white p-5 shadow-[5px_5px_0px_#0F172A]"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg border-2 border-atento-primary bg-[#F26430] text-white shadow-[2px_2px_0px_#0F172A]">
                <Plus className="h-5 w-5" aria-hidden />
              </span>
              <div>
                <h2 className="text-lg font-black">Cargar documento</h2>
                <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-text-secondary">
                  PDF · DOCX · TXT · MD / máx. 25 MB
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-4">
              <label
                className="block text-sm font-bold"
                htmlFor="training-title"
              >
                Título
                <input
                  id="training-title"
                  required
                  maxLength={200}
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  className="mt-1.5 min-h-11 w-full rounded-lg border-2 border-atento-primary bg-white px-3 text-sm font-normal shadow-[2px_2px_0px_#0F172A] focus:shadow-[3px_3px_0px_#38BDF8]"
                  placeholder="Ej. Protocolo de atención"
                />
              </label>
              <label
                className="block text-sm font-bold"
                htmlFor="training-campaign"
              >
                Campaña
                <input
                  id="training-campaign"
                  required
                  maxLength={100}
                  value={campaign}
                  onChange={(event) => setCampaign(event.target.value)}
                  className="mt-1.5 min-h-11 w-full rounded-lg border-2 border-atento-primary bg-white px-3 text-sm font-normal shadow-[2px_2px_0px_#0F172A] focus:shadow-[3px_3px_0px_#38BDF8]"
                  placeholder="Ej. Onboarding 2026"
                />
              </label>
              <label
                className="block text-sm font-bold"
                htmlFor="training-description"
              >
                Descripción{' '}
                <span className="font-normal text-text-secondary">
                  (opcional)
                </span>
                <textarea
                  id="training-description"
                  rows={2}
                  maxLength={2000}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  className="mt-1.5 w-full rounded-lg border-2 border-atento-primary bg-white px-3 py-2 text-sm font-normal shadow-[2px_2px_0px_#0F172A] focus:shadow-[3px_3px_0px_#38BDF8]"
                />
              </label>

              <div
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault();
                  setFile(event.dataTransfer.files[0] ?? null);
                }}
                className="rounded-xl border-2 border-dashed border-atento-primary bg-[#F4F7FB] p-4 text-center"
              >
                <UploadCloud
                  className="mx-auto h-7 w-7 text-atento-secondary"
                  aria-hidden
                />
                <p className="mt-2 text-sm font-bold">
                  {file ? file.name : 'Arrastra tu archivo aquí'}
                </p>
                <label
                  htmlFor="training-file"
                  className="mt-1 inline-block cursor-pointer text-sm font-bold text-atento-secondary underline"
                >
                  {file ? 'Elegir otro archivo' : 'o buscar en el dispositivo'}
                </label>
                <input
                  id="training-file"
                  type="file"
                  accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown"
                  className="sr-only"
                  onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                />
                <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.06em] text-text-secondary">
                  {file
                    ? `${(file.size / (1024 * 1024)).toFixed(2)} MB`
                    : 'El archivo va directo a Storage mediante URL firmada'}
                </p>
              </div>

              {busy && progress > 0 && (
                <div>
                  <div className="mb-1 flex justify-between font-mono text-[10px] font-bold uppercase">
                    <span>Subiendo archivo</span>
                    <span>{progress}%</span>
                  </div>
                  <progress
                    className="h-3 w-full overflow-hidden rounded-full border border-atento-primary accent-[#F26430]"
                    max={100}
                    value={progress}
                  />
                </div>
              )}
              <button
                type="submit"
                disabled={busy}
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border-2 border-atento-primary bg-[#F26430] px-4 font-bold text-white shadow-[4px_4px_0px_#0F172A] transition hover:-translate-y-0.5 hover:shadow-[5px_5px_0px_#0F172A] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {busy ? (
                  <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden />
                ) : (
                  <UploadCloud className="h-4 w-4" aria-hidden />
                )}
                Crear carga y subir
              </button>
            </div>
          </form>
        </div>

        <section className="flex min-w-0 flex-col rounded-2xl border-2 border-atento-primary bg-white p-5 shadow-[5px_5px_0px_#0F172A] sm:p-6 xl:min-h-0 xl:overflow-y-auto xl:overscroll-contain">
          {!selectedDocument ? (
            <div className="flex shrink-0 flex-col items-center justify-center py-5 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-xl border-2 border-atento-primary bg-[#DBEAFE] text-atento-secondary shadow-[3px_3px_0px_#0F172A]">
                <BookOpen className="h-6 w-6" aria-hidden />
              </span>
              <h2 className="mt-4 text-xl font-black">Revisión pedagógica</h2>
              <p className="mt-2 max-w-md text-sm text-text-secondary">
                Selecciona un material o carga uno nuevo para generar su
                estructura de lecciones.
              </p>
            </div>
          ) : null}
          <MaterialSelector
            documents={documents}
            selectedDocument={selectedDocument}
            loading={loading}
            onSelect={(document) => void selectDocument(document)}
          />
          {selectedDocument ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-dashed border-[#CBD5E1] py-6">
                <div>
                  <p className="font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#F26430]">
                    {selectedDocument.campaign} ·{' '}
                    {statusLabels[selectedDocument.status]}
                  </p>
                  <h2 className="mt-1 text-2xl font-black tracking-[-0.03em]">
                    {selectedDocument.title}
                  </h2>
                </div>
                {selectedDocument.status === 'uploaded' ||
                selectedDocument.status === 'error' ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void processDocument(selectedDocument)}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl border-2 border-atento-primary bg-[#F26430] px-4 font-bold text-white shadow-[4px_4px_0px_#0F172A] transition hover:-translate-y-0.5 disabled:opacity-60"
                  >
                    {busy ? (
                      <LoaderCircle
                        className="h-4 w-4 animate-spin"
                        aria-hidden
                      />
                    ) : (
                      <Sparkles className="h-4 w-4" aria-hidden />
                    )}
                    Generar Clase con IA
                  </button>
                ) : null}
                {selectedDocument.status === 'ready' && curriculum && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void publishDocument(selectedDocument)}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl border-2 border-atento-primary bg-[#1E3A8A] px-4 font-bold text-white shadow-[4px_4px_0px_#0F172A] transition hover:-translate-y-0.5 disabled:opacity-60"
                  >
                    <Check className="h-4 w-4" aria-hidden />
                    Publicar para Asesores
                  </button>
                )}
              </div>

              {selectedDocument.status === 'processing' && (
                <div className="mt-5 flex items-center gap-3 rounded-xl border-2 border-atento-primary bg-[#FFF1E9] p-4">
                  <LoaderCircle
                    className="h-5 w-5 animate-spin text-[#F26430]"
                    aria-hidden
                  />
                  <p className="text-sm font-bold">
                    La IA está procesando el documento. No cierres esta página.
                  </p>
                </div>
              )}
              {busy &&
                !curriculum &&
                selectedDocument.status !== 'uploaded' && (
                  <div className="mt-5 flex items-center gap-2 text-sm text-text-secondary">
                    <LoaderCircle
                      className="h-4 w-4 animate-spin"
                      aria-hidden
                    />
                    Cargando contenido…
                  </div>
                )}
              {curriculum && (
                <CurriculumReview
                  key={selectedDocument.id}
                  curriculum={curriculum}
                  editable={selectedDocument.status === 'ready'}
                  saving={busy}
                  onSave={saveLesson}
                  onSaveQuiz={saveQuiz}
                />
              )}
            </>
          ) : null}
        </section>
      </div>
    </div>
  );
}

function MaterialSelector({
  documents,
  selectedDocument,
  loading,
  onSelect,
}: {
  documents: TrainingDocument[];
  selectedDocument: TrainingDocument | null;
  loading: boolean;
  onSelect: (document: TrainingDocument) => void;
}) {
  return (
    <section
      aria-labelledby="materials-list-title"
      className="shrink-0 rounded-xl border-2 border-atento-primary bg-[#F4F7FB] p-4 shadow-[3px_3px_0px_#0F172A]"
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <h3 id="materials-list-title" className="text-lg font-black">
            Materiales
          </h3>
          <p className="text-xs text-text-secondary">
            Selecciona un documento para revisarlo o procesarlo.
          </p>
        </div>
        {loading && (
          <LoaderCircle
            className="h-4 w-4 shrink-0 animate-spin text-atento-secondary"
            aria-label="Cargando materiales"
          />
        )}
      </div>
      {documents.length === 0 && !loading ? (
        <p className="rounded-lg border-2 border-dashed border-[#CBD5E1] bg-white p-3 text-sm text-text-secondary">
          Aún no hay documentos. Carga uno desde el formulario de la izquierda.
        </p>
      ) : (
        <ul className="grid max-h-48 gap-2 overflow-y-auto overscroll-contain pr-1 sm:grid-cols-2 2xl:grid-cols-3">
          {documents.map((document) => {
            const isSelected = selectedDocument?.id === document.id;
            return (
              <li key={document.id}>
                <button
                  type="button"
                  aria-current={isSelected ? 'true' : undefined}
                  onClick={() => onSelect(document)}
                  className={`h-full w-full rounded-xl border-2 p-3 text-left transition hover:-translate-y-0.5 hover:shadow-[3px_3px_0px_#0F172A] ${
                    isSelected
                      ? 'border-atento-primary bg-[#DBEAFE] shadow-[3px_3px_0px_#0F172A]'
                      : 'border-[#CBD5E1] bg-white hover:border-atento-primary'
                  }`}
                >
                  <span className="flex items-start justify-between gap-2">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-bold">
                        {document.title}
                      </span>
                      <span className="mt-1 block truncate text-xs text-text-secondary">
                        {document.campaign} · {document.fileName}
                      </span>
                    </span>
                    <FileText
                      className="h-4 w-4 shrink-0 text-atento-secondary"
                      aria-hidden
                    />
                  </span>
                  <span
                    className={`mt-2 inline-flex rounded-full border border-atento-primary px-2 py-0.5 font-mono text-[9px] font-bold uppercase ${statusStyle(document.status)}`}
                  >
                    {statusLabels[document.status]}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function CurriculumReview({
  curriculum,
  editable,
  saving,
  onSave,
  onSaveQuiz,
}: {
  curriculum: TrainingCurriculum;
  editable: boolean;
  saving: boolean;
  onSave: (lesson: TrainingLesson, revision: LessonRevision) => Promise<void>;
  onSaveQuiz: (quiz: TrainingQuiz, revision: QuizRevision) => Promise<void>;
}) {
  const [selectedLessonId, setSelectedLessonId] = useState(
    curriculum.lessons[0]?.id ?? '',
  );
  const selectedLesson =
    curriculum.lessons.find((lesson) => lesson.id === selectedLessonId) ??
    curriculum.lessons[0];

  return (
    <div className="mt-5 space-y-5">
      <div className="rounded-xl border-2 border-atento-primary bg-[#EFF6FF] p-4">
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-atento-secondary">
          Vista previa de revisión · {curriculum.lessons.length} lecciones ·{' '}
          {curriculum.quizzes.length} preguntas
        </p>
        <p className="mt-1 text-sm text-text-secondary">
          Confirma que los ejemplos, respuestas y recomendaciones estén
          respaldados por el documento original.
        </p>
      </div>

      <section aria-label="Lecciones del material">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h3 className="text-lg font-black">Lecciones generadas</h3>
            <p className="text-xs text-text-secondary">
              Selecciona una tarjeta para revisar su contenido.
            </p>
          </div>
          <span className="rounded-full border-2 border-atento-primary bg-[#DBEAFE] px-3 py-1 font-mono text-[10px] font-bold uppercase text-atento-secondary">
            {curriculum.lessons.length} bloques
          </span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
          {curriculum.lessons.map((lesson, index) => {
            const isSelected = selectedLesson?.id === lesson.id;
            return (
              <button
                key={`${lesson.id}-${JSON.stringify(lesson)}`}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setSelectedLessonId(lesson.id)}
                className={`min-h-32 rounded-xl border-2 p-4 text-left shadow-[3px_3px_0px_#0F172A] transition hover:-translate-y-0.5 hover:shadow-[4px_4px_0px_#0F172A] ${
                  isSelected
                    ? 'border-atento-primary bg-[#DBEAFE]'
                    : 'border-[#CBD5E1] bg-white hover:border-atento-primary'
                }`}
              >
                <span className="flex items-start justify-between gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg border-2 border-atento-primary bg-[#F26430] font-mono text-xs font-black text-white">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="rounded-full border border-atento-primary bg-white px-2 py-1 font-mono text-[9px] font-bold uppercase text-atento-secondary">
                    {lesson.estimatedMinutes} min
                  </span>
                </span>
                <span className="mt-3 block line-clamp-2 text-sm font-black text-atento-primary">
                  {lesson.title}
                </span>
                <span className="mt-1 block line-clamp-2 text-xs leading-relaxed text-text-secondary">
                  {lesson.summary}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {selectedLesson && (
        <LessonReview
          key={`${selectedLesson.id}-${JSON.stringify(selectedLesson)}`}
          lesson={selectedLesson}
          editable={editable}
          saving={saving}
          onSave={(revision) => onSave(selectedLesson, revision)}
        />
      )}

      <section
        aria-labelledby="quiz-review-title"
        className="rounded-xl border-2 border-atento-primary bg-white p-4 shadow-[3px_3px_0px_#0F172A]"
      >
        <details>
          <summary className="flex list-none items-center justify-between gap-3 text-lg font-black">
            <span id="quiz-review-title">Banco de evaluación</span>
            <span className="rounded-full border-2 border-atento-primary bg-[#DBEAFE] px-3 py-1 font-mono text-[10px] font-bold uppercase text-atento-secondary">
              {curriculum.quizzes.length} preguntas
            </span>
          </summary>
          <p className="mt-2 text-sm text-text-secondary">
            Revisa el sustento y la respuesta correcta antes de publicar.
          </p>
          <ol className="mt-3 max-h-[28rem] space-y-3 overflow-y-auto overscroll-contain pr-2">
            {curriculum.quizzes.map((quiz, index) => (
              <QuizReview
                key={quiz.id}
                quiz={quiz}
                index={index}
                editable={editable}
                saving={saving}
                onSave={(revision) => onSaveQuiz(quiz, revision)}
              />
            ))}
          </ol>
        </details>
      </section>
    </div>
  );
}

function QuizReview({
  quiz,
  index,
  editable,
  saving,
  onSave,
}: {
  quiz: TrainingQuiz;
  index: number;
  editable: boolean;
  saving: boolean;
  onSave: (revision: QuizRevision) => Promise<void>;
}) {
  const [draft, setDraft] = useState<QuizRevision>(() => ({
    question: quiz.question,
    options: quiz.options,
    correctIndex: quiz.correctIndex ?? 0,
    explanation: quiz.explanation ?? '',
    difficulty: quiz.difficulty,
  }));
  const [saved, setSaved] = useState(false);

  function update<K extends keyof QuizRevision>(
    key: K,
    value: QuizRevision[K],
  ) {
    setDraft((current) => ({ ...current, [key]: value }));
    setSaved(false);
  }

  return (
    <li className="rounded-lg border-2 border-[#CBD5E1] bg-[#F8FAFC] p-3">
      <p className="font-mono text-[10px] font-bold uppercase text-atento-secondary">
        Pregunta {index + 1}
      </p>
      <label className="mt-2 block text-xs font-bold">
        Enunciado
        <textarea
          disabled={!editable}
          rows={2}
          value={draft.question}
          onChange={(event) => update('question', event.target.value)}
          className="mt-1 w-full rounded-lg border-2 border-atento-primary bg-white px-3 py-2 text-sm font-normal disabled:bg-[#F4F7FB]"
        />
      </label>
      <label className="mt-2 block text-xs font-bold">
        Opciones (una por línea)
        <textarea
          disabled={!editable}
          rows={4}
          value={draft.options.join('\n')}
          onChange={(event) =>
            update(
              'options',
              event.target.value
                .split('\n')
                .map((item) => item.trim())
                .filter(Boolean),
            )
          }
          className="mt-1 w-full rounded-lg border-2 border-atento-primary bg-white px-3 py-2 text-sm font-normal disabled:bg-[#F4F7FB]"
        />
      </label>
      <div className="mt-2 grid gap-3 sm:grid-cols-2">
        <label className="block text-xs font-bold">
          Índice correcto (comienza en 0)
          <input
            disabled={!editable}
            type="number"
            min={0}
            max={draft.options.length - 1}
            value={draft.correctIndex}
            onChange={(event) =>
              update(
                'correctIndex',
                Number.parseInt(event.target.value, 10) || 0,
              )
            }
            className="mt-1 w-full rounded-lg border-2 border-atento-primary bg-white px-3 py-2 text-sm font-normal disabled:bg-[#F4F7FB]"
          />
        </label>
        <label className="block text-xs font-bold">
          Dificultad
          <select
            disabled={!editable}
            value={draft.difficulty}
            onChange={(event) => {
              const difficulty = event.target.value;
              if (
                difficulty === 'basico' ||
                difficulty === 'intermedio' ||
                difficulty === 'critico'
              ) {
                update('difficulty', difficulty);
              }
            }}
            className="mt-1 min-h-10 w-full rounded-lg border-2 border-atento-primary bg-white px-3 text-sm font-normal disabled:bg-[#F4F7FB]"
          >
            <option value="basico">Básico</option>
            <option value="intermedio">Intermedio</option>
            <option value="critico">Crítico</option>
          </select>
        </label>
      </div>
      <label className="mt-2 block text-xs font-bold">
        Explicación
        <textarea
          disabled={!editable}
          rows={2}
          value={draft.explanation}
          onChange={(event) => update('explanation', event.target.value)}
          className="mt-1 w-full rounded-lg border-2 border-atento-primary bg-white px-3 py-2 text-sm font-normal disabled:bg-[#F4F7FB]"
        />
      </label>
      {editable && (
        <button
          type="button"
          disabled={saving}
          onClick={() => {
            void onSave(draft).then(() => setSaved(true));
          }}
          className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-lg border-2 border-atento-primary bg-[#DBEAFE] px-3 text-sm font-bold text-atento-secondary shadow-[2px_2px_0px_#0F172A] disabled:opacity-60"
        >
          {saved ? (
            <Check className="h-4 w-4" aria-hidden />
          ) : (
            <ArrowUpRight className="h-4 w-4" aria-hidden />
          )}
          {saved ? 'Pregunta guardada' : 'Guardar pregunta'}
        </button>
      )}
    </li>
  );
}

function LessonReview({
  lesson,
  editable,
  saving,
  onSave,
}: {
  lesson: TrainingLesson;
  editable: boolean;
  saving: boolean;
  onSave: (revision: LessonRevision) => Promise<void>;
}) {
  const [draft, setDraft] = useState<LessonRevision>(() => ({
    title: lesson.title,
    summary: lesson.summary,
    mentorScript: lesson.mentorScript,
    keyPoints: lesson.keyPoints,
    criticalErrors: lesson.criticalErrors,
    checkpointQuestion: {
      ...lesson.checkpointQuestion,
      correctIndex: lesson.checkpointQuestion.correctIndex ?? 0,
      expectedAnswer: lesson.checkpointQuestion.expectedAnswer ?? '',
      feedback: lesson.checkpointQuestion.feedback ?? '',
    },
    estimatedMinutes: lesson.estimatedMinutes,
  }));
  const [saved, setSaved] = useState(false);

  function update<K extends keyof LessonRevision>(
    key: K,
    value: LessonRevision[K],
  ) {
    setDraft((current) => ({ ...current, [key]: value }));
    setSaved(false);
  }

  function updateCheckpoint<
    K extends keyof LessonRevision['checkpointQuestion'],
  >(key: K, value: LessonRevision['checkpointQuestion'][K]) {
    setDraft((current) => ({
      ...current,
      checkpointQuestion: {
        ...current.checkpointQuestion,
        [key]: value,
      },
    }));
    setSaved(false);
  }

  return (
    <article className="rounded-xl border-2 border-atento-primary bg-white p-4 shadow-[3px_3px_0px_#0F172A]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-black">Lección {lesson.lessonOrder}</h3>
        <span className="rounded-full border-2 border-atento-primary bg-[#DBEAFE] px-2.5 py-1 font-mono text-[10px] font-bold uppercase text-atento-secondary">
          {lesson.estimatedMinutes} min
        </span>
      </div>
      <div className="mt-4 space-y-3">
        <label className="block text-xs font-bold">
          Título
          <input
            disabled={!editable}
            value={draft.title}
            onChange={(event) => update('title', event.target.value)}
            className="mt-1 w-full rounded-lg border-2 border-atento-primary px-3 py-2 text-sm font-normal disabled:bg-[#F4F7FB]"
          />
        </label>
        <label className="block text-xs font-bold">
          Resumen
          <textarea
            disabled={!editable}
            rows={2}
            value={draft.summary}
            onChange={(event) => update('summary', event.target.value)}
            className="mt-1 w-full rounded-lg border-2 border-atento-primary px-3 py-2 text-sm font-normal disabled:bg-[#F4F7FB]"
          />
        </label>
        <label className="block text-xs font-bold">
          Guion pedagógico
          <textarea
            disabled={!editable}
            rows={7}
            value={draft.mentorScript}
            onChange={(event) => update('mentorScript', event.target.value)}
            className="mt-1 w-full rounded-lg border-2 border-atento-primary px-3 py-2 text-sm font-normal leading-relaxed disabled:bg-[#F4F7FB]"
          />
        </label>
        <label className="block text-xs font-bold">
          Puntos clave (uno por línea)
          <textarea
            disabled={!editable}
            rows={3}
            value={draft.keyPoints.join('\n')}
            onChange={(event) =>
              update(
                'keyPoints',
                event.target.value
                  .split('\n')
                  .map((item) => item.trim())
                  .filter(Boolean),
              )
            }
            className="mt-1 w-full rounded-lg border-2 border-atento-primary px-3 py-2 text-sm font-normal disabled:bg-[#F4F7FB]"
          />
        </label>
        <label className="block text-xs font-bold">
          Errores críticos (uno por línea)
          <textarea
            disabled={!editable}
            rows={2}
            value={draft.criticalErrors.join('\n')}
            onChange={(event) =>
              update(
                'criticalErrors',
                event.target.value
                  .split('\n')
                  .map((item) => item.trim())
                  .filter(Boolean),
              )
            }
            className="mt-1 w-full rounded-lg border-2 border-atento-primary px-3 py-2 text-sm font-normal disabled:bg-[#F4F7FB]"
          />
        </label>
        <div className="rounded-lg border-2 border-[#CBD5E1] bg-[#F8FAFC] p-3">
          <p className="text-xs font-black uppercase tracking-[0.06em]">
            Pregunta de control
          </p>
          <label className="mt-2 block text-xs font-bold">
            Pregunta
            <input
              disabled={!editable}
              value={draft.checkpointQuestion.question}
              onChange={(event) =>
                updateCheckpoint('question', event.target.value)
              }
              className="mt-1 w-full rounded-lg border-2 border-atento-primary bg-white px-3 py-2 text-sm font-normal disabled:bg-[#F4F7FB]"
            />
          </label>
          <label className="mt-2 block text-xs font-bold">
            Opciones (una por línea)
            <textarea
              disabled={!editable}
              rows={3}
              value={draft.checkpointQuestion.options.join('\n')}
              onChange={(event) =>
                updateCheckpoint(
                  'options',
                  event.target.value
                    .split('\n')
                    .map((item) => item.trim())
                    .filter(Boolean),
                )
              }
              className="mt-1 w-full rounded-lg border-2 border-atento-primary bg-white px-3 py-2 text-sm font-normal disabled:bg-[#F4F7FB]"
            />
          </label>
          <label className="mt-2 block text-xs font-bold">
            Índice de respuesta correcta (comienza en 0)
            <input
              disabled={!editable}
              type="number"
              min={0}
              max={draft.checkpointQuestion.options.length - 1}
              value={draft.checkpointQuestion.correctIndex}
              onChange={(event) =>
                updateCheckpoint(
                  'correctIndex',
                  Number.parseInt(event.target.value, 10) || 0,
                )
              }
              className="mt-1 w-24 rounded-lg border-2 border-atento-primary bg-white px-3 py-2 text-sm font-normal disabled:bg-[#F4F7FB]"
            />
          </label>
          <label className="mt-2 block text-xs font-bold">
            Respuesta esperada
            <textarea
              disabled={!editable}
              rows={2}
              value={draft.checkpointQuestion.expectedAnswer}
              onChange={(event) =>
                updateCheckpoint('expectedAnswer', event.target.value)
              }
              className="mt-1 w-full rounded-lg border-2 border-atento-primary bg-white px-3 py-2 text-sm font-normal disabled:bg-[#F4F7FB]"
            />
          </label>
          <label className="mt-2 block text-xs font-bold">
            Retroalimentación
            <textarea
              disabled={!editable}
              rows={2}
              value={draft.checkpointQuestion.feedback}
              onChange={(event) =>
                updateCheckpoint('feedback', event.target.value)
              }
              className="mt-1 w-full rounded-lg border-2 border-atento-primary bg-white px-3 py-2 text-sm font-normal disabled:bg-[#F4F7FB]"
            />
          </label>
        </div>
        {editable && (
          <button
            type="button"
            disabled={saving}
            onClick={() => {
              void onSave(draft).then(() => setSaved(true));
            }}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg border-2 border-atento-primary bg-[#DBEAFE] px-3 text-sm font-bold text-atento-secondary shadow-[2px_2px_0px_#0F172A] disabled:opacity-60"
          >
            {saved ? (
              <Check className="h-4 w-4" aria-hidden />
            ) : (
              <ArrowUpRight className="h-4 w-4" aria-hidden />
            )}
            {saved ? 'Revisión guardada' : 'Guardar revisión'}
          </button>
        )}
      </div>
    </article>
  );
}
