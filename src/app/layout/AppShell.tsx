import { useEffect, useState } from 'react';
import { Outlet, useLocation, useSearchParams } from 'react-router';
import { useSession } from '../../features/auth/session/use-session';
import { StatusNotice } from '../../shared/ui/StatusNotice';
import { AppSidebar, type AppRole } from './AppSidebar';
import { Topbar } from './Topbar';
import { useNavbarData } from './use-navbar-data';

const roleNames: Record<AppRole, string> = {
  admin: 'Administrador',
  gerente: 'Gerente',
  formador: 'Formador',
  asesor: 'Asesor',
  staff: 'Staff Atento',
};

const spaceTitles: Record<AppRole, string> = {
  admin: 'Dashboard de administración',
  gerente: 'Espacio de gerencia',
  formador: 'Espacio de formación',
  asesor: 'Espacio de asesoría',
  staff: 'Biblioteca Staff Atento',
};

const sidebarStorageKey = 'ai-trainer.sidebar-collapsed';

function isAppRole(role: string): role is AppRole {
  return (
    role === 'admin' ||
    role === 'gerente' ||
    role === 'formador' ||
    role === 'asesor' ||
    role === 'staff'
  );
}

function readCollapsedState(): boolean {
  try {
    return globalThis.localStorage?.getItem(sidebarStorageKey) === 'true';
  } catch {
    return false;
  }
}

export function AppShell({
  routeLabel,
}: {
  routeLabel?: string | undefined;
}) {
  const { state, actions } = useSession();
  const { pathname } = useLocation();
  const [searchParams] = useSearchParams();
  const { publishedDocs } = useNavbarData();
  const [collapsed, setCollapsed] = useState(readCollapsedState);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!mobileOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setMobileOpen(false);
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  if (state.status !== 'authenticated') return null;

  const assignedRoles = state.user.roles.filter(isAppRole);
  const role: AppRole | undefined =
    assignedRoles.length === 1 ? assignedRoles[0] : undefined;

  if (!role) {
    return <Outlet />;
  }

  function toggleSidebar() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        globalThis.localStorage?.setItem(sidebarStorageKey, String(next));
      } catch {
        // Ignorar si storage está bloqueado.
      }
      return next;
    });
  }

  const isWelcome = pathname === '/welcome';
  const activeDocumentId =
    pathname === '/training/modules' ? searchParams.get('documentId') : null;
  const activeCourseTitle = activeDocumentId
    ? publishedDocs.find((doc) => doc.id === activeDocumentId)?.title
    : undefined;

  const breadcrumb = isWelcome
    ? { currentLabel: spaceTitles[role] }
    : activeCourseTitle
      ? {
        parentLabel: 'Panel',
        parentTo: '/welcome',
        middleLabel: 'Módulos de formación',
        middleTo: '/training/modules',
        currentLabel: activeCourseTitle,
      }
      : {
        parentLabel: 'Panel',
        parentTo: '/welcome',
        currentLabel: routeLabel ?? 'Formación',
      };

  return (
    <section
      aria-label={`Panel de ${roleNames[role]}`}
      className="flex min-h-0 w-full flex-1 flex-col rounded-2xl border-2 border-atento-primary bg-white p-3 shadow-[4px_4px_0px_#0F172A] sm:p-4 lg:shadow-[6px_6px_0px_#0F172A]"
    >
      <div className="flex min-h-0 flex-1 flex-col gap-4 lg:flex-row">
        <div className="hidden min-h-0 lg:flex">
          <AppSidebar
            role={role}
            collapsed={collapsed}
            onToggleCollapse={toggleSidebar}
          />
        </div>

        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-slate-950/60"
              aria-hidden="true"
              onClick={() => setMobileOpen(false)}
            />
            <div className="relative z-10 h-full w-72 max-w-[85vw] p-3">
              <AppSidebar
                role={role}
                collapsed={false}
                onCloseMobile={() => setMobileOpen(false)}
              />
            </div>
          </div>
        )}

        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-xl border-2 border-atento-primary bg-white">
          <Topbar
            breadcrumb={breadcrumb}
            email={state.user.email}
            roleLabel={roleNames[role]}
            onLogout={() => void actions.logout()}
            sidebarCollapsed={collapsed}
            onToggleSidebar={toggleSidebar}
            onOpenMobileSidebar={() => setMobileOpen(true)}
          />

          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-3 sm:p-4">
            {state.csrfError && isWelcome && (
              <div className="mb-4">
                <StatusNotice title="Protección pendiente de preparar">
                  Tu sesión está verificada. La protección CSRF se preparará
                  antes de la próxima operación.
                </StatusNotice>
              </div>
            )}
            <Outlet />
          </div>
        </div>
      </div>
    </section>
  );
}
