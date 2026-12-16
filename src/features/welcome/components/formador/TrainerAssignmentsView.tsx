import { useEffect, useState } from 'react';
import { BookOpen, FileText } from 'lucide-react';
import { Link } from 'react-router';
import { StatusNotice } from '../../../../shared/ui/StatusNotice';
import { createTrainingApi } from '../../../training/api/training-api';
import type {
  TrainingAssignment,
  TrainingDocument,
} from '../../../training/api/contracts';

const trainingApi = createTrainingApi();

export function TrainerAssignmentsView({ userId }: { userId: string }) {
  const [assignments, setAssignments] = useState<TrainingAssignment[] | null>(
    null,
  );
  const [documents, setDocuments] = useState<TrainingDocument[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [selectedDocuments, setSelectedDocuments] = useState<
    Record<string, string>
  >({});
  const [busyAdvisorId, setBusyAdvisorId] = useState<string | null>(null);
  const [actionError, setActionError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.all([
      trainingApi.getFormadorAssignments(controller.signal),
      trainingApi.listDocuments(controller.signal),
    ])
      .then(([assignmentResponse, documentResponse]) => {
        if (controller.signal.aborted) return;
        setAssignments(assignmentResponse.data.assignments);
        setDocuments(
          documentResponse.data.documents.filter(
            (document) =>
              document.createdBy === userId && document.status === 'published',
          ),
        );
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadError(true);
      });
    return () => controller.abort();
  }, [userId]);

  const advisors = new Map<
    string,
    {
      id: string;
      name: string;
      documents: { id: string; title: string }[];
    }
  >();
  for (const assignment of assignments ?? []) {
    const advisor = advisors.get(assignment.advisorId) ?? {
      id: assignment.advisorId,
      name:
        [assignment.firstName, assignment.lastName]
          .filter(Boolean)
          .join(' ')
          .trim() || 'Nombre no disponible',
      documents: [],
    };
    if (assignment.documentId && assignment.documentTitle) {
      advisor.documents.push({
        id: assignment.documentId,
        title: assignment.documentTitle,
      });
    }
    advisors.set(assignment.advisorId, advisor);
  }

  async function assignDocument(advisorId: string, documentId: string) {
    const document = documents?.find((item) => item.id === documentId);
    if (!document) return;
    setBusyAdvisorId(advisorId);
    setActionError(false);
    try {
      await trainingApi.assignDocument(advisorId, documentId);
      setAssignments((current) => [
        ...(current ?? []),
        {
          advisorId,
          firstName: advisors.get(advisorId)?.name ?? null,
          lastName: null,
          documentId,
          documentTitle: document.title,
        },
      ]);
      setSelectedDocuments((current) => {
        const next = { ...current };
        delete next[advisorId];
        return next;
      });
    } catch {
      setActionError(true);
    } finally {
      setBusyAdvisorId(null);
    }
  }

  async function revokeDocument(advisorId: string, documentId: string) {
    setBusyAdvisorId(advisorId);
    setActionError(false);
    try {
      await trainingApi.revokeDocument(advisorId, documentId);
      setAssignments((current) => {
        const remaining = (current ?? []).filter(
          (assignment) =>
            assignment.advisorId !== advisorId ||
            assignment.documentId !== documentId,
        );
        if (
          remaining.some((assignment) => assignment.advisorId === advisorId)
        ) {
          return remaining;
        }
        return [
          ...remaining,
          {
            advisorId,
            firstName: advisors.get(advisorId)?.name ?? null,
            lastName: null,
            documentId: null,
            documentTitle: null,
          },
        ];
      });
    } catch {
      setActionError(true);
    } finally {
      setBusyAdvisorId(null);
    }
  }

  return (
    <section aria-label="Asignación de materiales a asesores" className="mt-6">
      {loadError ? (
        <StatusNotice
          title="No se pudieron cargar las asignaciones"
          tone="error"
        >
          Actualiza la página para volver a consultar los asesores y materiales.
        </StatusNotice>
      ) : assignments === null || documents === null ? (
        <p
          role="status"
          className="rounded-xl border-2 border-[#CBD5E1] p-5 text-sm text-text-secondary"
        >
          Cargando asesores y materiales…
        </p>
      ) : (
        <>
          {documents.length === 0 && (
            <div className="mb-4 rounded-xl border-2 border-[#CBD5E1] bg-[#F4F7FB] p-4 text-sm">
              <p className="font-bold">
                No tienes materiales publicados para asignar.
              </p>
              <p className="mt-1 text-text-secondary">
                Carga, procesa y publica un material antes de conceder acceso.
              </p>
              <Link
                to="/training/materials"
                className="mt-3 inline-flex font-bold text-atento-secondary underline"
              >
                Ir a gestión de material formativo
              </Link>
            </div>
          )}

          {advisors.size === 0 ? (
            <p className="rounded-xl border-2 border-dashed border-[#CBD5E1] p-5 text-sm text-text-secondary">
              No hay usuarios con el rol asesor.
            </p>
          ) : (
            <ul className="space-y-4">
              {[...advisors.values()].map((advisor) => {
                const availableDocuments = documents.filter(
                  (document) =>
                    !advisor.documents.some((item) => item.id === document.id),
                );
                const selectedDocument =
                  selectedDocuments[advisor.id] ??
                  availableDocuments[0]?.id ??
                  '';

                return (
                  <li
                    key={advisor.id}
                    className="rounded-xl bg-orange-50 p-4 shadow-[3px_3px_0px_#bf4e25]"
                  >
                    <h2 className="flex items-center gap-2 text-lg font-black">
                      <span className="rounded-lg bg-orange-600 px-2 py-1 text-orange-100">
                        <FileText className="h-6 w-6" aria-hidden />
                      </span>
                      {advisor.name}
                    </h2>
                    <p className="mt-1 text-xs text-text-secondary">
                      Materiales asignados
                    </p>
                    {advisor.documents.length ? (
                      <ul className="mt-2 space-y-2">
                        {advisor.documents.map((document) => (
                          <li
                            key={document.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border-l-4 border-[#e27638] bg-[#eabfa4] px-3 py-2 dark:text-orange-950"
                          >
                            <span className="flex min-w-0 items-center gap-2 text-sm font-semibold">
                              <BookOpen
                                className="h-4 w-4 shrink-0 text-amber-700"
                                aria-hidden
                              />
                              <span className="truncate">{document.title}</span>
                            </span>
                            <button
                              type="button"
                              disabled={busyAdvisorId === advisor.id}
                              onClick={() =>
                                void revokeDocument(advisor.id, document.id)
                              }
                              className="min-h-9 rounded-lg border border-amber-700 px-3 text-xs font-bold text-amber-700 hover:border-2 disabled:opacity-50"
                            >
                              Quitar acceso
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-2 text-sm text-text-secondary">
                        No tiene materiales asignados.
                      </p>
                    )}

                    {availableDocuments.length > 0 && (
                      <div className="mt-4 flex flex-wrap gap-2">
                        <label
                          className="sr-only"
                          htmlFor={`material-${advisor.id}`}
                        >
                          Material para {advisor.name}
                        </label>
                        <select
                          id={`material-${advisor.id}`}
                          value={selectedDocument}
                          onChange={(event) =>
                            setSelectedDocuments((current) => ({
                              ...current,
                              [advisor.id]: event.target.value,
                            }))
                          }
                          className="min-h-10 min-w-0 flex-1 rounded-lg bg-white px-3 text-sm ring-2 ring-amber-700"
                        >
                          {availableDocuments.map((document) => (
                            <option key={document.id} value={document.id}>
                              {document.title}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={
                            !selectedDocument || busyAdvisorId === advisor.id
                          }
                          onClick={() =>
                            void assignDocument(advisor.id, selectedDocument)
                          }
                          className="min-h-10 rounded-lg border-2 border-atento-primary bg-[#F26430] px-4 text-sm font-bold text-white shadow-[2px_2px_0px_#0F172A] disabled:opacity-50"
                        >
                          {busyAdvisorId === advisor.id
                            ? 'Guardando…'
                            : 'Dar acceso'}
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      {actionError && (
        <div className="mt-4">
          <StatusNotice title="No se pudo actualizar el permiso" tone="error">
            Verifica tu conexión y vuelve a intentarlo.
          </StatusNotice>
        </div>
      )}
    </section>
  );
}
