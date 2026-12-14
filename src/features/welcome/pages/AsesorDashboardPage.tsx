import { useEffect, useState } from 'react';
import { BookOpen, Clock3, LayoutDashboard, Sparkles } from 'lucide-react';
import type { ApiError } from '../../../shared/api/errors';
import { ExamDashboardStatus } from '../../exams/components/ExamDashboardStatus';
import { StatusNotice } from '../../../shared/ui/StatusNotice';
import { createTrainingApi } from '../../training/api/training-api';
import type { AsesorDashboardSummary } from '../../training/api/contracts';
import {
  DashboardOverview,
  type DashboardActivityRow,
  type DashboardMetric,
} from '../components/DashboardOverview';
import {
  DashboardShell,
  type DashboardNavigationItem,
} from '../components/DashboardShell';

const trainingApi = createTrainingApi();
const navigation: DashboardNavigationItem[] = [
  { id: 'resumen', label: 'Mi resumen', icon: LayoutDashboard },
];

const activityRows: DashboardActivityRow[] = [
  {
    name: 'Continúa tu formación',
    detail: 'Revisa tus materiales y completa las evaluaciones pendientes',
    status: 'DISPONIBLE',
  },
];

export function AsesorDashboardPage({
  email,
  csrfError,
  onLogout,
}: {
  email: string;
  csrfError: ApiError | null;
  onLogout: () => void;
}) {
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
    <DashboardShell
      role="asesor"
      email={email}
      csrfError={csrfError}
      navigation={navigation}
      activeSection="resumen"
      title="Mi formación"
      description="Consulta tus materiales asignados y el estado de tus evaluaciones."
      onSectionChange={() => undefined}
      onLogout={onLogout}
    >
      <ExamDashboardStatus />
      {summaryError && (
        <div className="mt-5">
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
    </DashboardShell>
  );
}

function formatCount(value: number | undefined, hasError: boolean): string {
  if (value !== undefined) return new Intl.NumberFormat('es-CO').format(value);
  return hasError ? '—' : '…';
}
