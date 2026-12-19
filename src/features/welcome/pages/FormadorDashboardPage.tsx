import { useEffect, useState } from 'react';
import { BarChart3, BookOpen, Briefcase, CalendarRange, GraduationCap, UsersRound } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { PageHeader } from '../../../shared/ui/PageHeader';
import { StatusNotice } from '../../../shared/ui/StatusNotice';
import { createCohortsApi } from '../../cohorts/api/cohorts-api';
import type { Campaign } from '../../cohorts/api/contracts';
import { createTrainingApi } from '../../training/api/training-api';
import type { FormadorDashboardSummary } from '../../training/api/contracts';
import { TrainerAssignmentsView } from '../components/formador/TrainerAssignmentsView';
import {
  DashboardOverview,
  type DashboardActivityRow,
  type DashboardMetric,
} from '../components/DashboardOverview';

type FormadorSection = 'resumen' | 'asignaciones';

const trainingApi = createTrainingApi();
const cohortsApi = createCohortsApi();

const activityRows: DashboardActivityRow[] = [
  {
    name: '1. Grupos de formación',
    detail: 'Crea un grupo, define los días e inscribe a tus asesores',
    status: 'IR A GRUPOS',
    to: '/cohorts',
  },
  {
    name: '2. Material formativo',
    detail: 'Sube manuales, genera lecciones con IA y publícalos',
    status: 'IR A MATERIAL',
    to: '/training/materials',
  },
  {
    name: '3. Asignaciones y Por calificar',
    detail: 'Asigna material directo o revisa evaluaciones abiertas',
    status: 'IR A ASIGNACIONES',
    to: '/welcome?section=asignaciones',
  },
];

function parseFormadorSection(value: string | null): FormadorSection {
  return value === 'asignaciones' ? 'asignaciones' : 'resumen';
}

export function FormadorDashboardPage({ userId }: { userId: string }) {
  const [searchParams] = useSearchParams();
  const activeSection = parseFormadorSection(searchParams.get('section'));
  const [summary, setSummary] = useState<FormadorDashboardSummary | null>(null);
  const [summaryError, setSummaryError] = useState(false);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);

  useEffect(() => {
    if (activeSection !== 'resumen') return;

    const controller = new AbortController();
    void trainingApi
      .getFormadorDashboardSummary(controller.signal)
      .then((response) => setSummary(response.data))
      .catch(() => {
        if (!controller.signal.aborted) setSummaryError(true);
      });

    void cohortsApi
      .listCampaigns(controller.signal)
      .then((response) => setCampaigns(response.data.campaigns))
      .catch(() => {
        // Si aún no hay campañas asignadas o falla, se mantiene vacío
      });

    return () => controller.abort();
  }, [activeSection]);

  const metrics: DashboardMetric[] = [
    {
      label: 'Materiales activos',
      value: formatCount(summary?.materialCount, summaryError),
      caption: 'Materiales generados por ti',
      icon: BookOpen,
    },
    {
      label: 'Asesores',
      value: formatCount(summary?.advisorCount, summaryError),
      caption: 'Usuarios con rol asesor',
      icon: UsersRound,
    },
    {
      label: 'Quizzes generados',
      value: formatCount(summary?.quizCount, summaryError),
      caption: 'Preguntas en tus materiales',
      icon: BarChart3,
    },
  ];

  return (
    <>
      <PageHeader
        icon={activeSection === 'resumen' ? GraduationCap : BookOpen}
        title={
          activeSection === 'resumen'
            ? 'Bienvenido al panel de información'
            : 'Asignación a asesores'
        }
        subtitle={
          activeSection === 'resumen'
            ? 'Acompaña el avance de tus asesores y prepara nuevas actividades.'
            : 'Consulta los materiales publicados y concede o retira acceso a cada asesor.'
        }
        actions={
          <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-atento-primary bg-[#FFF1E9] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] shadow-[2px_2px_0px_#0F172A]">
            <span className="h-2 w-2 rounded-full bg-[#F26430]" />
            Consulta de información
          </span>
        }
      />

      {activeSection === 'resumen' ? (
        <>
          {summaryError && (
            <div className="mb-4">
              <StatusNotice
                title="No se pudieron cargar los indicadores"
                tone="error"
              >
                Actualiza la página para volver a consultar los datos.
              </StatusNotice>
            </div>
          )}
          <DashboardOverview
            role="formador"
            metrics={metrics}
            activityTitle="Actividad de formación"
            activityRows={activityRows}
          />

          <section className="mt-4 rounded-2xl border-2 border-atento-primary bg-white p-4 shadow-[4px_4px_0px_#0F172A] dark:border-slate-700 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Briefcase className="h-4 w-4 text-[#0D448C] dark:text-blue-400" aria-hidden />
                <h2 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-slate-100">
                  Mis campañas asignadas ({campaigns.length})
                </h2>
              </div>
              <Link
                to="/cohorts"
                className="inline-flex items-center gap-1.5 rounded-lg border border-atento-primary bg-[#0D448C] px-3 py-1 text-xs font-bold text-white"
              >
                <CalendarRange className="h-3.5 w-3.5" aria-hidden />
                <span>Ir a Grupos de formación</span>
              </Link>
            </div>
            {campaigns.length === 0 ? (
              <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                Aún no tienes campañas asignadas. Un <strong>Gerente</strong> o{' '}
                <strong>Administrador</strong> debe asignarte desde el módulo{' '}
                <strong>Campañas</strong>.
              </p>
            ) : (
              <div className="mt-3 flex flex-wrap gap-2">
                {campaigns.map((camp) => (
                  <span
                    key={camp.id}
                    className="inline-flex items-center gap-2 rounded-full border-2 border-atento-primary bg-blue-50 px-3 py-1 text-xs font-bold text-[#0D448C] dark:border-blue-500 dark:bg-blue-950/50 dark:text-blue-200"
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${camp.isActive ? 'bg-emerald-500' : 'bg-slate-400'
                        }`}
                    />
                    <span>{camp.name}</span>
                  </span>
                ))}
              </div>
            )}
          </section>
        </>
      ) : (
        <TrainerAssignmentsView userId={userId} />
      )}
    </>
  );
}

function formatCount(value: number | undefined, hasError: boolean): string {
  if (value !== undefined) return new Intl.NumberFormat('es-CO').format(value);
  return hasError ? '—' : '…';
}
