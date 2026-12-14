import {
  Bell,
  BookOpen,
  ClipboardCheck,
  GraduationCap,
  History,
  LogOut,
  Sparkles,
  UsersRound,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { ApiError } from '../../../shared/api/errors';
import { StatusNotice } from '../../../shared/ui/StatusNotice';

export type DashboardRole = 'admin' | 'formador' | 'asesor';

export type DashboardNavigationItem = {
  id: string;
  label: string;
  icon: LucideIcon;
};

const roleNames: Record<DashboardRole, string> = {
  admin: 'Administrador',
  formador: 'Formador',
  asesor: 'Asesor',
};

const examHistoryLink = {
  label: 'Historial de exámenes',
  to: '/training/exams',
};
const examReviewLink = {
  label: 'Calificaciones pendientes',
  to: '/training/exams/reviews',
};

export function DashboardShell({
  role,
  email,
  csrfError,
  navigation,
  activeSection,
  title,
  description,
  onSectionChange,
  onLogout,
  children,
}: {
  role: DashboardRole;
  email: string;
  csrfError: ApiError | null;
  navigation: DashboardNavigationItem[];
  activeSection: string;
  title: string;
  description: string;
  onSectionChange: (section: string) => void;
  onLogout: () => void;
  children: ReactNode;
}) {
  const firstName = email.split('@')[0] ?? 'usuario';

  return (
    <section
      aria-label={`Panel de ${roleNames[role]}`}
      className="w-full rounded-2xl border-2 border-atento-primary bg-white p-3 shadow-[4px_4px_0px_#0F172A] sm:p-5 lg:shadow-[8px_8px_0px_#0F172A]"
    >
      <div className="grid gap-4 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <aside className="flex min-w-0 flex-col rounded-xl border-2 border-atento-primary bg-atento-secondary p-3 text-white shadow-[4px_4px_0px_#0F172A] sm:p-4">
          <div className="flex items-center gap-3 border-b-2 border-dashed border-white/30 pb-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border-2 border-atento-primary bg-[#F26430] text-white shadow-[3px_3px_0px_#0F172A]">
              <Sparkles className="h-5 w-5" aria-hidden />
            </span>
            <span>
              <span className="block text-lg font-black tracking-[-0.03em]">
                AI Trainer
              </span>
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-atento-accent">
                Espacio de trabajo
              </span>
            </span>
          </div>

          <div className="mt-4 flex items-center gap-3 rounded-xl border-2 border-atento-primary bg-white p-3 shadow-[2px_2px_0px_#0F172A]">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-atento-primary bg-atento-accent font-black uppercase text-atento-secondary">
              {firstName.charAt(0)}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-bold text-atento-primary">
                {firstName}
              </span>
              <span className="block truncate font-mono text-[10px] text-text-secondary">
                {roleNames[role]}
              </span>
            </span>
          </div>

          <p className="mb-2 mt-5 px-2 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-atento-accent">
            Menú principal
          </p>
          <nav
            aria-label={`Navegación de ${roleNames[role]}`}
            className="flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible"
          >
            {navigation.map(({ id, label, icon: Icon }) => {
              const isActive = activeSection === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => onSectionChange(id)}
                  className={`inline-flex min-h-11 shrink-0 items-center gap-3 rounded-lg border-2 px-3 text-left text-sm font-bold transition duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-atento-secondary lg:w-full ${
                    isActive
                      ? 'border-white bg-white text-atento-secondary shadow-[3px_3px_0px_#0F172A]'
                      : 'border-transparent bg-transparent text-white hover:border-white/60 hover:bg-white/10 hover:shadow-[2px_2px_0px_#0F172A]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden />
                  {label}
                </button>
              );
            })}
            <Link
              to={examHistoryLink.to}
              className="inline-flex min-h-11 shrink-0 items-center gap-3 rounded-lg border-2 border-transparent px-3 text-left text-sm font-bold text-white transition duration-150 hover:border-white/60 hover:bg-white/10 hover:shadow-[2px_2px_0px_#0F172A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-atento-secondary lg:w-full"
            >
              <History className="h-4 w-4 shrink-0" aria-hidden />
              {examHistoryLink.label}
            </Link>
            {role !== 'asesor' && (
              <Link
                to={examReviewLink.to}
                className="inline-flex min-h-11 shrink-0 items-center gap-3 rounded-lg border-2 border-transparent px-3 text-left text-sm font-bold text-white transition duration-150 hover:border-white/60 hover:bg-white/10 hover:shadow-[2px_2px_0px_#0F172A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-atento-secondary lg:w-full"
              >
                <ClipboardCheck className="h-4 w-4 shrink-0" aria-hidden />
                {examReviewLink.label}
              </Link>
            )}
          </nav>

          {role === 'asesor' ? (
            <Link
              to="/training/modules"
              className="mt-2 inline-flex min-h-11 items-center gap-3 rounded-lg border-2 border-white bg-[#F26430] px-3 text-sm font-bold text-white shadow-[3px_3px_0px_#0F172A] transition hover:-translate-y-0.5 hover:shadow-[4px_4px_0px_#0F172A]"
            >
              <GraduationCap className="h-4 w-4" aria-hidden />
              Mis Módulos de Formación
            </Link>
          ) : (
            <Link
              to="/training/materials"
              className="mt-2 inline-flex min-h-11 items-center gap-3 rounded-lg border-2 border-white bg-[#F26430] px-3 text-sm font-bold text-white shadow-[3px_3px_0px_#0F172A] transition hover:-translate-y-0.5 hover:shadow-[4px_4px_0px_#0F172A]"
            >
              <BookOpen className="h-4 w-4" aria-hidden />
              Gestión de Material Formativo
            </Link>
          )}

          <div className="mt-4 hidden rounded-lg border-2 border-white/70 bg-white/10 p-3 text-white lg:block">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#BFDBFE]">
              Espacio de trabajo
            </p>
            <p className="mt-1 text-xs leading-relaxed text-white">
              Consulta las funciones disponibles para tu perfil y gestiona tu
              formación desde este panel.
            </p>
          </div>
        </aside>

        <div className="min-w-0 overflow-hidden rounded-xl border-2 border-atento-primary bg-white">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-atento-primary bg-[#c9d8ed] px-4 py-3 sm:px-6">
            <div className="min-w-0">
              <p className="font-mono text-[12px] font-bold uppercase tracking-[0.12em] text-atento-secondary">
                {role === 'admin'
                  ? 'Dashboard de administración'
                  : role === 'formador'
                    ? 'ESPACIO DE FORMACIÓN'
                    : 'ESPACIO DE ASESORÍA'}
              </p>
              <p className="mt-1 flex items-center gap-1 truncate text-xs text-text-secondary">
                <UsersRound className="h-3 w-3" aria-hidden />
                Usuario: <span className="font-bold">{email}</span>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-atento-primary bg-white px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.06em] text-atento-secondary shadow-[2px_2px_0px_#0F172A]">
                <span className="h-2 w-2 rounded-full bg-[#F26430]" />
                {roleNames[role]}
              </span>
              <span
                aria-hidden="true"
                className="flex h-10 w-10 items-center justify-center rounded-lg border-2 border-atento-primary bg-atento-secondary text-white shadow-[2px_2px_0px_#0F172A]"
              >
                <Bell className="h-4 w-4" aria-hidden />
              </span>
            </div>
          </header>

          <div className="p-4 sm:p-6">
            {csrfError && (
              <div className="mb-5">
                <StatusNotice title="Protección pendiente de preparar">
                  Tu sesión está verificada. La protección CSRF se preparará
                  antes de la próxima operación.
                </StatusNotice>
              </div>
            )}

            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#F26430]">
                  Hola, {firstName}
                </p>
                <h1 className="mt-1 text-3xl font-black tracking-[-0.04em] sm:text-4xl">
                  {title}
                </h1>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-text-secondary">
                  {description}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-atento-primary bg-[#FFF1E9] px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em] shadow-[2px_2px_0px_#0F172A]">
                <span className="h-2 w-2 rounded-full bg-[#F26430]" />
                {role === 'admin' && activeSection === 'resumen'
                  ? 'Indicadores'
                  : 'Consulta de información'}
              </span>
            </div>

            {children}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t-2 border-dashed border-[#CBD5E1] pt-4">
              <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-text-secondary">
                Acceso seguro · sesión protegida
              </p>
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex min-h-10 items-center gap-2 rounded-lg border-2 border-atento-primary bg-orange-300/20 px-3 text-sm font-bold text-orange-700 shadow-[2px_2px_0px_#0F172A] transition hover:-translate-y-0.5 hover:shadow-[3px_3px_0px_#0F172A] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
              >
                <LogOut className="h-4 w-4" aria-hidden />
                Cerrar sesión
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
