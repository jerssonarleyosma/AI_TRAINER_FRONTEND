import { useEffect, useState } from 'react';
import { BarChart3, BookOpen, GraduationCap, UsersRound } from 'lucide-react';
import type { ApiError } from '../../../shared/api/errors';
import { StatusNotice } from '../../../shared/ui/StatusNotice';
import { createTrainingApi } from '../../training/api/training-api';
import type { FormadorDashboardSummary } from '../../training/api/contracts';
import { TrainerAssignmentsView } from '../components/formador/TrainerAssignmentsView';
import { ExamReviewQueue } from '../../exams/pages/ExamReviewQueue';
import {
  DashboardOverview,
  type DashboardActivityRow,
  type DashboardMetric,
} from '../components/DashboardOverview';
import {
  DashboardShell,
  type DashboardNavigationItem,
} from '../components/DashboardShell';

type FormadorSection = 'resumen' | 'asignaciones' | 'calificaciones';

const trainingApi = createTrainingApi();
const navigation: DashboardNavigationItem[] = [
  { id: 'resumen', label: 'Mi resumen', icon: GraduationCap },
  { id: 'asignaciones', label: 'Asignaciones', icon: BookOpen },
  { id: 'calificaciones', label: 'Calificaciones', icon: BarChart3 },
];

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

export function FormadorDashboardPage({
  userId,
  email,
  csrfError,
  onLogout,
}: {
  userId: string;
  email: string;
  csrfError: ApiError | null;
  onLogout: () => void;
}) {
  const [activeSection, setActiveSection] =
    useState<FormadorSection>('resumen');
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

  function changeSection(section: string) {
    if (
      section === 'resumen' ||
      section === 'asignaciones' ||
      section === 'calificaciones'
    ) {
      setActiveSection(section);
    }
  }

  return (
    <DashboardShell
      role="formador"
      email={email}
      csrfError={csrfError}
      navigation={navigation}
      activeSection={activeSection}
      title={
        activeSection === 'resumen'
          ? 'Bienvenido al panel de información'
          : activeSection === 'asignaciones'
            ? 'Asignación a asesores'
            : 'Calificación de exámenes'
      }
      description={
        activeSection === 'resumen'
          ? 'Acompaña el avance de tus asesores y prepara nuevas actividades.'
          : activeSection === 'asignaciones'
            ? 'Consulta los materiales publicados y concede o retira acceso a cada asesor.'
            : 'Revisa respuestas abiertas y confirma la evaluación de tus asesores.'
      }
      onSectionChange={changeSection}
      onLogout={onLogout}
    >
      {activeSection === 'resumen' ? (
        <>
          {summaryError && (
            <div className="mt-5">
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
      ) : activeSection === 'calificaciones' ? (
        <ExamReviewQueue />
      ) : (
        <TrainerAssignmentsView userId={userId} />
      )}
    </DashboardShell>
  );
}

function formatCount(value: number | undefined, hasError: boolean): string {
  if (value !== undefined) return new Intl.NumberFormat('es-CO').format(value);
  return hasError ? '—' : '…';
}
