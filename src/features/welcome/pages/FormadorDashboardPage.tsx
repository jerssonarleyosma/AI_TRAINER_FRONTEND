import { useEffect, useState } from 'react';
import { BarChart3, BookOpen, GraduationCap, UsersRound } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { PageHeader } from '../../../shared/ui/PageHeader';
import { StatusNotice } from '../../../shared/ui/StatusNotice';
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

const activityRows: DashboardActivityRow[] = [
  {
    name: 'Cargar y procesar materiales',
    detail: 'Genera módulos y preguntas a partir de documentos',
    status: 'DISPONIBLE',
  },
  {
    name: 'Publicar contenido formativo',
    detail: 'Revisa el material generado antes de compartirlo',
    status: 'DISPONIBLE',
  },
  {
    name: 'Asignar material a asesores',
    detail: 'Administra los permisos desde “Asignaciones”',
    status: 'DISPONIBLE',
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

  useEffect(() => {
    if (activeSection !== 'resumen') return;

    const controller = new AbortController();
    void trainingApi
      .getFormadorDashboardSummary(controller.signal)
      .then((response) => setSummary(response.data))
      .catch(() => {
        if (!controller.signal.aborted) setSummaryError(true);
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
