import { useEffect, useState } from 'react';
import { ArrowRight, BookOpen, CalendarDays, Clock3, LayoutDashboard, Sparkles } from 'lucide-react';
import { Link } from 'react-router';
import { ExamDashboardStatus } from '../../exams/components/ExamDashboardStatus';
import { PageHeader } from '../../../shared/ui/PageHeader';
import { StatusNotice } from '../../../shared/ui/StatusNotice';
import { createTrainingApi } from '../../training/api/training-api';
import type { AsesorDashboardSummary } from '../../training/api/contracts';
import { createCohortsApi } from '../../cohorts/api/cohorts-api';
import type { AdvisorProgressSummary, Cohort } from '../../cohorts/api/contracts';
import { CatchupBanner } from '../../cohorts/components/CatchupBanner';
import {
  DashboardOverview,
  type DashboardActivityRow,
  type DashboardMetric,
} from '../components/DashboardOverview';

const trainingApi = createTrainingApi();
const cohortsApi = createCohortsApi();

const activityRows: DashboardActivityRow[] = [
  {
    name: 'Continúa tu formación',
    detail: 'Consulta tu calendario de capacitación y completa tus evaluaciones',
    status: 'IR AL CALENDARIO',
    to: '/training/calendar',
  },
];

export function AsesorDashboardPage() {
  const [summary, setSummary] = useState<AsesorDashboardSummary | null>(null);
  const [summaryError, setSummaryError] = useState(false);
  const [cohortSummary, setCohortSummary] = useState<AdvisorProgressSummary | null>(null);
  const [activeCohort, setActiveCohort] = useState<Cohort | null>(null);
  const [cohortCoursesCount, setCohortCoursesCount] = useState(0);
  const [hasCohort, setHasCohort] = useState<boolean | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void trainingApi
      .getAsesorDashboardSummary(controller.signal)
      .then((response) => setSummary(response.data))
      .catch(() => {
        if (!controller.signal.aborted) setSummaryError(true);
      });

    void cohortsApi
      .listCohorts(controller.signal)
      .then(async (res) => {
        if (res.data.cohorts.length === 0) {
          setHasCohort(false);
          return;
        }
        setHasCohort(true);
        const calendars = await Promise.all(
          res.data.cohorts.map((c) => cohortsApi.getCalendar(c.id, controller.signal)),
        );
        if (controller.signal.aborted) return;
        const firstCal = calendars[0];
        if (firstCal) {
          setActiveCohort(firstCal.data.cohort);
          setCohortSummary(firstCal.data.summary);
        }
        const docIds = new Set(
          calendars.flatMap((cal) =>
            cal.data.days.flatMap((d) => d.items.map((i) => i.documentId)),
          ),
        );
        setCohortCoursesCount(docIds.size);
      })
      .catch(() => {
        if (!controller.signal.aborted) setHasCohort(false);
      });

    return () => controller.abort();
  }, []);

  const effectiveMaterialCount =
    hasCohort === false
      ? 0
      : summary !== null
        ? Math.max(summary.materialCount, cohortCoursesCount)
        : cohortCoursesCount > 0
          ? cohortCoursesCount
          : undefined;

  const metrics: DashboardMetric[] = [
    {
      label: 'Materiales asignados',
      value: formatCount(effectiveMaterialCount, summaryError),
      caption: 'Cursos disponibles en tu formación',
      icon: BookOpen,
    },
    {
      label: 'Pendientes',
      value: formatCount(summary?.pendingQuizCount, summaryError),
      caption: 'Quizzes que tienes por responder',
      icon: Clock3,
    },
    {
      label: 'Satisfacción',
      value: '94%',
      caption: 'Encuesta de ejemplo',
      icon: Sparkles,
    },
  ];

  return (
    <>
      <PageHeader
        icon={LayoutDashboard}
        title="Mi formación"
        subtitle="Consulta tus materiales asignados y el estado de tus evaluaciones."
        actions={
          <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-atento-primary bg-[#FFF1E9] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] shadow-[2px_2px_0px_#0F172A]">
            <span className="h-2 w-2 rounded-full bg-[#F26430]" />
            Consulta de información
          </span>
        }
      />

      <ExamDashboardStatus />
      {hasCohort === false && (
        <div className="mb-4">
          <StatusNotice title="Pendiente de asignación a campaña/grupo">
            Aún no estás inscrito en ninguna campaña o grupo de formación. Cuando tu
            formador o gerente te asigne a un grupo, verás aquí tus cursos y evaluaciones.
          </StatusNotice>
        </div>
      )}
      <CatchupBanner summary={cohortSummary} cohortName={activeCohort?.name} />
      {summaryError && (
        <div className="mb-4">
          <StatusNotice title="No se pudo cargar tu resumen" tone="error">
            Actualiza la página para volver a consultar tus materiales y
            quizzes.
          </StatusNotice>
        </div>
      )}
      <DashboardOverview
        role="asesor"
        metrics={metrics}
        activityTitle="Tu formación"
        activityRows={activityRows}
      />

      {activeCohort && (
        <section className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-atento-primary bg-white p-4 shadow-[4px_4px_0px_#0F172A] dark:border-slate-700 dark:bg-slate-900">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-[#0D448C] px-2 py-0.5 text-[10px] font-black uppercase text-white">
                {activeCohort.campaignName}
              </span>
              <h2 className="text-sm font-black text-slate-900 dark:text-slate-100">
                {activeCohort.name}
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              {activeCohort.startDate} → {activeCohort.endDate}
              {cohortSummary
                ? ` · Día actual: ${cohortSummary.currentDayNumber} · Progreso: ${cohortSummary.progressPercent}%`
                : ''}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/training/calendar"
              className="inline-flex items-center gap-1.5 rounded-lg border-2 border-atento-primary bg-[#0D448C] px-3 py-1.5 text-xs font-bold text-white shadow-[2px_2px_0px_#0F172A]"
            >
              <CalendarDays className="h-3.5 w-3.5" aria-hidden />
              <span>Ver calendario</span>
            </Link>
            {cohortSummary?.nextRequiredDocumentId && (
              <Link
                to={`/training/modules?documentId=${cohortSummary.nextRequiredDocumentId}`}
                className="inline-flex items-center gap-1.5 rounded-lg border-2 border-atento-primary bg-[#E85A2A] px-3 py-1.5 text-xs font-bold text-white shadow-[2px_2px_0px_#0F172A]"
              >
                <span>Ir al curso</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              </Link>
            )}
          </div>
        </section>
      )}
    </>
  );
}

function formatCount(value: number | undefined, hasError: boolean): string {
  if (value !== undefined) return new Intl.NumberFormat('es-CO').format(value);
  return hasError ? '—' : '…';
}
