import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpenCheck,
  Bot,
  CalendarDays,
  CheckCircle2,
  Clock,
  FileText,
  LoaderCircle,
  Lock,
  Radio,
} from 'lucide-react';
import { createCohortsApi } from '../../cohorts/api/cohorts-api';
import type { TrainingDocument } from '../api/contracts';

const cohortsApi = createCohortsApi();

type CohortCourseMeta = {
  campaignName: string;
  cohortName: string;
  dayNumber: number;
  scheduledDate: string;
  startTime: string;
  endTime: string;
  isAiEnabled: boolean;
  notes: string | null;
  itemOrder: number;
  passed: boolean;
  bestGrade: number | null;
  passingGrade: number;
  latestExamStatus: string | null;
  canAccess: boolean;
  blockingDayNumber: number | null;
};

type CourseCatalogProps = {
  documents: TrainingDocument[];
  loading: boolean;
  onSelectDocument: (id: string) => void;
  isStaff?: boolean;
  isAsesor?: boolean;
};

export function CourseCatalog({
  documents,
  loading,
  onSelectDocument,
  isStaff = false,
  isAsesor = false,
}: CourseCatalogProps) {
  const [cohortMetaByDoc, setCohortMetaByDoc] = useState<
    Record<string, CohortCourseMeta>
  >({});
  const [cohortsLoaded, setCohortsLoaded] = useState(isStaff);
  const isCohortsLoaded = isStaff || cohortsLoaded;

  useEffect(() => {
    if (isStaff) return;
    const controller = new AbortController();
    void cohortsApi
      .listCohorts(controller.signal)
      .then(async (res) => {
        if (res.data.cohorts.length === 0) {
          setCohortMetaByDoc({});
          setCohortsLoaded(true);
          return;
        }
        const calendars = await Promise.all(
          res.data.cohorts.map((cohort) =>
            cohortsApi.getCalendar(cohort.id, controller.signal),
          ),
        );
        if (controller.signal.aborted) return;
        const nextMap: Record<string, CohortCourseMeta> = {};
        for (const cal of calendars) {
          for (const day of cal.data.days) {
            for (const item of day.items) {
              nextMap[item.documentId] = {
                campaignName: cal.data.cohort.campaignName,
                cohortName: cal.data.cohort.name,
                dayNumber: day.dayNumber,
                scheduledDate: day.scheduledDate,
                startTime: day.startTime,
                endTime: day.endTime,
                isAiEnabled: day.isAiEnabled,
                notes: day.notes,
                itemOrder: item.itemOrder,
                passed: item.passed,
                bestGrade: item.bestGrade,
                passingGrade: item.passingGrade,
                latestExamStatus: item.latestExamStatus,
                canAccess: item.canAccess,
                blockingDayNumber: day.blockingDayNumber,
              };
            }
          }
        }
        setCohortMetaByDoc(nextMap);
        setCohortsLoaded(true);
      })
      .catch(() => {
        if (!controller.signal.aborted) setCohortsLoaded(true);
      });

    return () => controller.abort();
  }, [isStaff]);

  const orderedDocs = useMemo(() => {
    const baseDocs =
      isAsesor && isCohortsLoaded
        ? documents.filter((doc) => Boolean(cohortMetaByDoc[doc.id]))
        : documents;
    return [...baseDocs].sort((a, b) => {
      const ma = cohortMetaByDoc[a.id];
      const mb = cohortMetaByDoc[b.id];
      if (ma && mb) {
        return ma.dayNumber !== mb.dayNumber
          ? ma.dayNumber - mb.dayNumber
          : ma.itemOrder - mb.itemOrder;
      }
      if (ma) return -1;
      if (mb) return 1;
      return 0;
    });
  }, [documents, cohortMetaByDoc, isAsesor, isCohortsLoaded]);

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

  if (orderedDocs.length === 0) {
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
      {orderedDocs.map((doc) => {
        const meta = cohortMetaByDoc[doc.id];
        const locked = meta ? !meta.canAccess : false;

        return (
          <article
            key={doc.id}
            className={`flex flex-col justify-between rounded-2xl border-2 border-atento-primary bg-white p-5 shadow-[4px_4px_0px_#0F172A] transition dark:border-slate-700 dark:bg-[#111827] ${locked ? 'opacity-80' : 'hover:-translate-y-0.5'
              }`}
          >
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center rounded-full border border-atento-primary bg-[#DBEAFE] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.06em] text-atento-secondary dark:border-blue-500/40 dark:bg-blue-950/60 dark:text-blue-200">
                  {meta ? `${meta.campaignName} · Día ${meta.dayNumber}` : doc.campaign}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {meta?.passed ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#166534] dark:bg-emerald-950/60 dark:text-[#86EFAC]">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
                      Aprobado
                    </span>
                  ) : locked ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-red-600 dark:bg-red-950/50 dark:text-red-400">
                      <Lock className="h-3 w-3" aria-hidden />
                      Bloqueado
                    </span>
                  ) : (
                    <>
                      {!isStaff && meta && (
                        <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                          {meta.latestExamStatus === 'pending_review'
                            ? 'En revisión'
                            : meta.bestGrade !== null
                              ? 'Por aprobar'
                              : 'Pendiente'}
                        </span>
                      )}
                      {meta?.isAiEnabled ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#E85A2A] dark:bg-orange-950/50">
                          <Bot className="h-3 w-3" aria-hidden />
                          AI Trainer
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase text-[#0D448C] dark:text-blue-300">
                          <Radio className="h-3 w-3" aria-hidden />
                          {isStaff ? 'Biblioteca Staff' : meta ? 'En vivo' : 'Publicado'}
                        </span>
                      )}
                    </>
                  )}
                </div>
              </div>

              <h2 className="mt-3 text-lg font-black leading-snug text-slate-900 dark:text-slate-100">
                {doc.title}
              </h2>
              <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {doc.description ||
                  (isStaff
                    ? 'Manual operativo con lecciones guiadas y tutor virtual IA de consulta libre.'
                    : 'Manual interactivo con lecciones guiadas, tutor virtual IA y examen final.')}
              </p>

              <div className="mt-3 space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-[11px] text-slate-700 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200">
                {meta && (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 font-semibold">
                        <CalendarDays className="h-3.5 w-3.5 text-[#0D448C] dark:text-blue-400" aria-hidden />
                        {meta.scheduledDate}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono font-semibold">
                        <Clock className="h-3.5 w-3.5 text-slate-500" aria-hidden />
                        {meta.startTime.slice(0, 5)}–{meta.endTime.slice(0, 5)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 font-semibold">
                      <Award className="h-3.5 w-3.5 shrink-0 text-[#E85A2A]" aria-hidden />
                      <span>
                        {meta.passed
                          ? `Aprobado con ${meta.bestGrade ?? '—'}/10`
                          : meta.latestExamStatus === 'pending_review'
                            ? 'Examen en revisión por tu formador'
                            : meta.bestGrade !== null
                              ? `Mejor intento: ${meta.bestGrade}/10 (mín. ${meta.passingGrade}/10)`
                              : `Requiere examen ≥ ${meta.passingGrade}/10`}
                      </span>
                    </div>
                    {meta.notes && (
                      <p className="border-t border-slate-200 pt-1 text-[11px] italic text-slate-600 dark:border-slate-700 dark:text-slate-300">
                        Nota: {meta.notes}
                      </p>
                    )}
                  </>
                )}
                <div className="flex items-center gap-1.5 text-[10px] text-slate-500 dark:text-slate-400">
                  <FileText className="h-3 w-3 shrink-0" aria-hidden />
                  <span className="truncate">
                    {doc.fileName} ({Math.max(1, Math.round(doc.fileSize / 1024))} KB)
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-dashed border-border pt-3">
              <span className="font-mono text-[11px] font-semibold text-text-secondary">
                {locked
                  ? meta?.blockingDayNumber
                    ? `Aprueba Día ${meta.blockingDayNumber} primero`
                    : 'Día futuro bloqueado'
                  : meta
                    ? meta.cohortName
                    : 'Curso disponible'}
              </span>
              {locked ? (
                <span className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-100 px-3 text-xs font-bold text-red-600 dark:border-slate-700 dark:bg-slate-800 dark:text-red-400">
                  <Lock className="h-3.5 w-3.5" aria-hidden />
                  Bloqueado
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => onSelectDocument(doc.id)}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border-2 border-atento-primary bg-[#E85A2A] px-3.5 text-xs font-bold text-white shadow-[2px_2px_0px_#0F172A] transition hover:opacity-95"
                >
                  Entrar al curso
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                </button>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}
