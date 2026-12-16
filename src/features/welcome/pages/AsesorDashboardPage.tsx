import { useEffect, useState } from 'react';
import { BookOpen, Clock3, LayoutDashboard, Sparkles } from 'lucide-react';
import { ExamDashboardStatus } from '../../exams/components/ExamDashboardStatus';
import { PageHeader } from '../../../shared/ui/PageHeader';
import { StatusNotice } from '../../../shared/ui/StatusNotice';
import { createTrainingApi } from '../../training/api/training-api';
import type { AsesorDashboardSummary } from '../../training/api/contracts';
import {
  DashboardOverview,
  type DashboardActivityRow,
  type DashboardMetric,
} from '../components/DashboardOverview';

const trainingApi = createTrainingApi();

const activityRows: DashboardActivityRow[] = [
  {
    name: 'Continúa tu formación',
    detail: 'Revisa tus materiales y completa las evaluaciones pendientes',
    status: 'DISPONIBLE',
  },
];

export function AsesorDashboardPage() {
  const [summary, setSummary] = useState<AsesorDashboardSummary | null>(null);
  const [summaryError, setSummaryError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void trainingApi
      .getAsesorDashboardSummary(controller.signal)
      .then((response) => setSummary(response.data))
      .catch(() => {
        if (!controller.signal.aborted) setSummaryError(true);
      });

    return () => controller.abort();
  }, []);

  const metrics: DashboardMetric[] = [
    {
      label: 'Materiales asignados',
      value: formatCount(summary?.materialCount, summaryError),
      caption: 'Materiales publicados compartidos contigo',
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
    </>
  );
}

function formatCount(value: number | undefined, hasError: boolean): string {
  if (value !== undefined) return new Intl.NumberFormat('es-CO').format(value);
  return hasError ? '—' : '…';
}
