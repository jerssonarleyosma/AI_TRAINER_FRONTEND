import { useEffect, useState } from 'react';
import { BarChart3, BookOpen, LayoutDashboard, UsersRound } from 'lucide-react';
import type { ApiError } from '../../../shared/api/errors';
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
import {
  DashboardShell,
  type DashboardNavigationItem,
} from '../components/DashboardShell';

type AdminSection = 'resumen' | 'personas' | 'programas';

const navigation: DashboardNavigationItem[] = [
  { id: 'resumen', label: 'Resumen', icon: LayoutDashboard },
  { id: 'personas', label: 'Usuarios y roles', icon: UsersRound },
  { id: 'programas', label: 'Programas', icon: BookOpen },
];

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

export function AdminDashboardPage({
  email,
  csrfError,
  onLogout,
}: {
  email: string;
  csrfError: ApiError | null;
  onLogout: () => void;
}) {
  const [activeSection, setActiveSection] = useState<AdminSection>('resumen');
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

  function changeSection(section: string) {
    if (
      section === 'resumen' ||
      section === 'personas' ||
      section === 'programas'
    ) {
      setActiveSection(section);
    }
  }

  return (
    <DashboardShell
      role="admin"
      email={email}
      csrfError={csrfError}
      navigation={navigation}
      activeSection={activeSection}
      title={title}
      description={description}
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
    </DashboardShell>
  );
}

function formatCount(value: number | undefined, hasError: boolean): string {
  if (value !== undefined) return new Intl.NumberFormat('es-CO').format(value);
  return hasError ? '—' : '…';
}
