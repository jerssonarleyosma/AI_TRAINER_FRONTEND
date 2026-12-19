import { useEffect } from 'react';
import { LogOut, ShieldCheck } from 'lucide-react';
import { StatusNotice } from '../../shared/ui/StatusNotice';
import { useSession } from '../auth/session/use-session';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AsesorDashboardPage } from './pages/AsesorDashboardPage';
import { FormadorDashboardPage } from './pages/FormadorDashboardPage';
import { GerenteDashboardPage } from './pages/GerenteDashboardPage';
import { StaffDashboardPage } from './pages/StaffDashboardPage';
import type { AppRole } from '../../app/layout/AppSidebar';

function isAppRole(role: string): role is AppRole {
  return (
    role === 'admin' ||
    role === 'gerente' ||
    role === 'formador' ||
    role === 'asesor' ||
    role === 'staff'
  );
}

export function WelcomePage() {
  const { state, actions } = useSession();

  useEffect(() => {
    document.getElementById('main-content')?.focus();
  }, []);

  if (state.status !== 'authenticated') return null;

  const assignedRoles = state.user.roles.filter(isAppRole);
  const assignedRole = assignedRoles[0];
  if (assignedRoles.length !== 1 || !assignedRole) {
    return (
      <section className="mx-auto w-full max-w-xl rounded-2xl border-2 border-atento-primary bg-white p-6 shadow-[6px_6px_0px_#0F172A] sm:p-8">
        <div className="mb-5 inline-flex items-center gap-2 rounded-full border-2 border-atento-primary bg-[#FEE2E2] px-3 py-1.5 font-mono text-xs font-bold uppercase tracking-[0.08em] text-[#DC2626] shadow-[2px_2px_0px_#0F172A]">
          <ShieldCheck className="h-4 w-4" aria-hidden />
          Acceso sin configurar
        </div>
        <h1 className="text-3xl font-black tracking-[-0.03em]">
          No podemos elegir tu panel
        </h1>
        <p className="mt-3 text-text-secondary">
          Tu cuenta necesita tener exactamente un rol de la aplicación: admin,
          gerente, formador o asesor. Contacta al administrador para revisar la
          asignación.
        </p>
        {state.csrfError && (
          <div className="mt-5">
            <StatusNotice title="Protección pendiente de preparar">
              Se volverá a preparar antes de la próxima operación.
            </StatusNotice>
          </div>
        )}
        <button
          className="mt-7 inline-flex min-h-11 items-center gap-2 rounded-xl border-2 border-atento-primary bg-[#F26430] px-4 font-bold text-white shadow-[4px_4px_0px_#0F172A] transition hover:-translate-y-0.5 hover:shadow-[5px_5px_0px_#0F172A] active:translate-x-[3px] active:translate-y-[3px] active:shadow-[1px_1px_0px_#0F172A]"
          onClick={() => void actions.logout()}
        >
          <LogOut className="h-4 w-4" aria-hidden />
          Cerrar sesión
        </button>
      </section>
    );
  }

  if (assignedRole === 'admin') {
    return <AdminDashboardPage />;
  }
  if (assignedRole === 'gerente') {
    return <GerenteDashboardPage />;
  }
  if (assignedRole === 'formador') {
    return <FormadorDashboardPage userId={state.user.id} />;
  }
  if (assignedRole === 'staff') {
    return <StaffDashboardPage />;
  }
  return <AsesorDashboardPage />;
}
