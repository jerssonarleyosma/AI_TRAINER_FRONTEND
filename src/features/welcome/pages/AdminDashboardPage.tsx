import { useEffect, useState } from 'react';
import { BarChart3, BookOpen, LayoutDashboard, UsersRound } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { PageHeader } from '../../../shared/ui/PageHeader';
import { StatusNotice } from '../../../shared/ui/StatusNotice';
import { createAdminDashboardApi } from '../api/admin-dashboard-api';
import type { AdminDashboardSummary } from '../api/contracts';
import { AdminProgramsView } from '../components/admin/AdminProgramsView';
import { AdminUsersView } from '../components/admin/AdminUsersView';
import {
  DashboardOverview,
  type DashboardActivityRow,
  type DashboardMetric,
} from '../components/DashboardOverview';

type AdminSection = 'resumen' | 'personas' | 'programas';

const activityRows: DashboardActivityRow[] = [
  {
    name: 'Gestión de usuarios',
    detail: 'Revisa cuentas y asignaciones',
    status: 'CONTROL',
  },
  {
    name: 'Programas formativos',
    detail: 'Contenido publicado y borradores',
    status: 'CONTENIDO',
  },
  {
    name: 'Actividad de la plataforma',
    detail: 'Resumen de uso reciente',
    status: 'SISTEMA',
  },
];

function parseAdminSection(value: string | null): AdminSection {
  if (value === 'personas' || value === 'programas') return value;
  return 'resumen';
}

export function AdminDashboardPage() {
  const [searchParams] = useSearchParams();
  const activeSection = parseAdminSection(searchParams.get('section'));
  const [summary, setSummary] = useState<AdminDashboardSummary | null>(null);
  const [summaryError, setSummaryError] = useState(false);

  useEffect(() => {
    if (activeSection !== 'resumen') return;

    const controller = new AbortController();
    void createAdminDashboardApi()
      .getSummary(controller.signal)
      .then(setSummary)
      .catch(() => {
        if (!controller.signal.aborted) setSummaryError(true);
      });

    return () => controller.abort();
  }, [activeSection]);

  const metrics: DashboardMetric[] = [
    {
      label: 'Usuarios registrados',
      value: formatCount(summary?.userCount, summaryError),
      caption: summary
        ? 'Cuentas activas e inactivas'
        : summaryError
          ? 'Dato no disponible'
          : 'Cargando datos reales…',
      icon: UsersRound,
    },
    {
      label: 'Programas',
      value: formatCount(summary?.documentCount, summaryError),
      caption: summary
        ? 'Materiales y documentos existentes'
        : summaryError
          ? 'Dato no disponible'
          : 'Cargando datos reales…',
      icon: BookOpen,
    },
    {
      label: 'Sesiones hoy',
      value: formatCount(summary?.sessionsToday, summaryError),
      caption: summary
        ? 'Conexiones realizadas hoy'
        : summaryError
          ? 'Dato no disponible'
          : 'Cargando datos reales…',
      icon: BarChart3,
    },
  ];

  const title =
    activeSection === 'resumen'
      ? 'Bienvenido al panel de información'
      : activeSection === 'programas'
        ? 'Materiales / Documentos'
        : 'Usuarios y roles';
  const description =
    activeSection === 'resumen'
      ? 'Gestiona la plataforma y revisa la actividad reciente.'
      : 'Consulta la información disponible para este perfil.';
  const icon =
    activeSection === 'resumen'
      ? LayoutDashboard
      : activeSection === 'personas'
        ? UsersRound
        : BookOpen;

  return (
    <>
      <PageHeader
        icon={icon}
        title={title}
        subtitle={description}
        actions={
          <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-atento-primary bg-[#FFF1E9] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] shadow-[2px_2px_0px_#0F172A]">
            <span className="h-2 w-2 rounded-full bg-[#F26430]" />
            {activeSection === 'resumen'
              ? 'Indicadores'
              : 'Consulta de información'}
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
            role="admin"
            metrics={metrics}
            activityTitle="Herramientas de administración"
            activityRows={activityRows}
          />
        </>
      ) : activeSection === 'personas' ? (
        <AdminUsersView />
      ) : (
        <AdminProgramsView />
      )}
    </>
  );
}

function formatCount(value: number | undefined, hasError: boolean): string {
  if (value !== undefined) return new Intl.NumberFormat('es-CO').format(value);
  return hasError ? '—' : '…';
}
