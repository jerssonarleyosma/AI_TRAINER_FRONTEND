import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  BarChart3,
  Bell,
  BookOpen,
  BriefcaseBusiness,
  CalendarDays,
  CheckCircle2,
  Clock3,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Settings2,
  ShieldCheck,
  Sparkles,
  UsersRound,
  type LucideIcon,
} from 'lucide-react';
import type { ApiError } from '../../shared/api/errors';
import { Link } from 'react-router';
import { useSession } from '../auth/session/use-session';
import { StatusNotice } from '../../shared/ui/StatusNotice';

type DashboardRole = 'admin' | 'formador' | 'asesor';
type SectionId =
  'resumen' | 'personas' | 'programas' | 'seguimiento' | 'ajustes';

type NavigationItem = {
  id: SectionId;
  label: string;
  icon: LucideIcon;
};

type Metric = {
  label: string;
  value: string;
  caption: string;
  icon: LucideIcon;
};

const roleNames: Record<DashboardRole, string> = {
  admin: 'Administrador',
  formador: 'Formador',
  asesor: 'Asesor',
};

const dashboards: Record<
  DashboardRole,
  {
    eyebrow: string;
    title: string;
    description: string;
    navigation: NavigationItem[];
    metrics: Metric[];
  }
> = {
  admin: {
    eyebrow: 'CENTRO DE CONTROL',
    title: 'Vista general',
    description: 'Gestiona la plataforma y revisa la actividad reciente.',
    navigation: [
      { id: 'resumen', label: 'Resumen', icon: LayoutDashboard },
      { id: 'personas', label: 'Usuarios y roles', icon: UsersRound },
      { id: 'programas', label: 'Programas', icon: BookOpen },
      { id: 'ajustes', label: 'Configuración', icon: Settings2 },
    ],
    metrics: [
      {
        label: 'Usuarios activos',
        value: '128',
        caption: '+8 este mes',
        icon: UsersRound,
      },
      {
        label: 'Programas',
        value: '12',
        caption: '3 en borrador',
        icon: BookOpen,
      },
      {
        label: 'Sesiones hoy',
        value: '24',
        caption: 'Últimas 24 horas',
        icon: BarChart3,
      },
    ],
  },
  formador: {
    eyebrow: 'ESPACIO DE FORMACIÓN',
    title: 'Tus cursos',
    description:
      'Acompaña el avance de tus estudiantes y prepara nuevas actividades.',
    navigation: [
      { id: 'resumen', label: 'Mi resumen', icon: LayoutDashboard },
      { id: 'programas', label: 'Mis cursos', icon: GraduationCap },
      { id: 'personas', label: 'Estudiantes', icon: UsersRound },
      { id: 'seguimiento', label: 'Actividades', icon: CheckCircle2 },
    ],
    metrics: [
      {
        label: 'Cursos activos',
        value: '4',
        caption: '2 grupos en curso',
        icon: BookOpen,
      },
      {
        label: 'Estudiantes',
        value: '86',
        caption: 'En tus grupos',
        icon: UsersRound,
      },
      {
        label: 'Avance promedio',
        value: '72%',
        caption: '+6% esta semana',
        icon: BarChart3,
      },
    ],
  },
  asesor: {
    eyebrow: 'ESPACIO DE ASESORÍA',
    title: 'Seguimiento de hoy',
    description: 'Organiza tus conversaciones y acompaña cada proceso.',
    navigation: [
      { id: 'resumen', label: 'Mi resumen', icon: LayoutDashboard },
      { id: 'personas', label: 'Personas', icon: UsersRound },
      { id: 'seguimiento', label: 'Seguimientos', icon: MessageSquare },
      { id: 'programas', label: 'Agenda', icon: CalendarDays },
    ],
    metrics: [
      {
        label: 'Procesos activos',
        value: '18',
        caption: 'En acompañamiento',
        icon: BriefcaseBusiness,
      },
      {
        label: 'Pendientes',
        value: '7',
        caption: 'Requieren seguimiento',
        icon: Clock3,
      },
      {
        label: 'Satisfacción',
        value: '94%',
        caption: 'Encuesta de ejemplo',
        icon: Sparkles,
      },
    ],
  },
};

const demoRows: Record<
  DashboardRole,
  { name: string; detail: string; status: string }[]
> = {
  admin: [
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
  ],
  formador: [
    {
      name: 'Comunicación efectiva',
      detail: 'Grupo A · 28 estudiantes',
      status: 'EN CURSO',
    },
    {
      name: 'Liderazgo práctico',
      detail: 'Grupo B · 19 estudiantes',
      status: 'EN CURSO',
    },
    {
      name: 'Retroalimentación',
      detail: 'Actividad · 12 entregas',
      status: 'REVISAR',
    },
  ],
  asesor: [
    {
      name: 'Sesión de orientación',
      detail: 'Hoy · 10:30 · Sala virtual',
      status: 'PRÓXIMA',
    },
    {
      name: 'Seguimiento de proceso',
      detail: 'Hoy · 14:00 · Pendiente',
      status: 'PENDIENTE',
    },
    {
      name: 'Nueva solicitud',
      detail: 'Acompañamiento inicial',
      status: 'NUEVA',
    },
  ],
};

function isDashboardRole(role: string): role is DashboardRole {
  return role === 'admin' || role === 'formador' || role === 'asesor';
}

export function WelcomePage() {
  const { state, actions } = useSession();
  const [activeSection, setActiveSection] = useState<SectionId>('resumen');

  useEffect(() => {
    document.getElementById('main-content')?.focus();
  }, []);

  if (state.status !== 'authenticated') return null;

  const assignedRoles = state.user.roles.filter(isDashboardRole);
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
          formador o asesor. Contacta al administrador para revisar la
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

  return (
    <Dashboard
      role={assignedRole}
      email={state.user.email}
      csrfError={state.csrfError}
      activeSection={activeSection}
      onSectionChange={setActiveSection}
      onLogout={() => void actions.logout()}
    />
  );
}

function Dashboard({
  role,
  email,
  csrfError,
  activeSection,
  onSectionChange,
  onLogout,
}: {
  role: DashboardRole;
  email: string;
  csrfError: ApiError | null;
  activeSection: SectionId;
  onSectionChange: (section: SectionId) => void;
  onLogout: () => void;
}) {
  const config = dashboards[role];
  const activeItem = config.navigation.find(
    (item) => item.id === activeSection,
  );
  const selectedItem = activeItem ?? config.navigation[0]!;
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
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#DBEAFE]">
                Espacio de trabajo
              </span>
            </span>
          </div>

          <div className="mt-4 flex items-center gap-3 rounded-xl border-2 border-atento-primary bg-white p-3 shadow-[2px_2px_0px_#0F172A]">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-atento-primary bg-[#DBEAFE] font-black uppercase text-atento-secondary">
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

          <p className="mb-2 mt-5 px-2 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#DBEAFE]">
            Menú principal
          </p>
          <nav
            aria-label={`Navegación de ${roleNames[role]}`}
            className="flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible"
          >
            {config.navigation.map(({ id, label, icon: Icon }) => {
              const isActive = selectedItem.id === id;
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
          </nav>
          {role === 'asesor' ? (
            <Link
              to="/training/modules"
              className="mt-2 inline-flex min-h-11 items-center gap-3 rounded-lg border-2 border-white bg-[#F26430] px-3 text-sm font-bold text-white shadow-[3px_3px_0px_#0F172A] transition hover:-translate-y-0.5 hover:shadow-[4px_4px_0px_#0F172A]"
            >
              <GraduationCap className="h-4 w-4" aria-hidden />
              Mis Módulos de Formación
            </Link>
          ) : role === 'admin' || role === 'formador' ? (
            <Link
              to="/training/materials"
              className="mt-2 inline-flex min-h-11 items-center gap-3 rounded-lg border-2 border-white bg-[#F26430] px-3 text-sm font-bold text-white shadow-[3px_3px_0px_#0F172A] transition hover:-translate-y-0.5 hover:shadow-[4px_4px_0px_#0F172A]"
            >
              <BookOpen className="h-4 w-4" aria-hidden />
              Gestión de Material Formativo
            </Link>
          ) : null}

          <div className="mt-auto hidden rounded-lg border-2 border-white/70 bg-white/10 p-3 text-white lg:block">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#BFDBFE]">
              Prototipo visual
            </p>
            <p className="mt-1 text-xs leading-relaxed text-white">
              Contenido de demostración. Las funciones de negocio se conectarán
              después.
            </p>
          </div>
        </aside>

        <div className="min-w-0 rounded-xl border-2 border-atento-primary bg-white">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-atento-primary bg-[#F4F7FB] px-4 py-3 sm:px-6">
            <div className="min-w-0">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-atento-secondary">
                {config.eyebrow}
              </p>
              <p className="mt-1 max-w-full truncate text-xs text-text-secondary">
                {email}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-atento-primary bg-[#DBEAFE] px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.06em] text-atento-secondary shadow-[2px_2px_0px_#0F172A]">
                <span className="h-2 w-2 rounded-full bg-[#F26430]" />
                {roleNames[role]}
              </span>
              <span
                aria-hidden="true"
                className="flex h-10 w-10 items-center justify-center rounded-lg border-2 border-atento-primary bg-white shadow-[2px_2px_0px_#0F172A]"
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
                  {selectedItem.id === 'resumen'
                    ? config.title
                    : selectedItem.label}
                </h1>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-text-secondary">
                  {selectedItem.id === 'resumen'
                    ? config.description
                    : `Vista de demostración para ${selectedItem.label.toLowerCase()}.`}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-atento-primary bg-[#FFF1E9] px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em] shadow-[2px_2px_0px_#0F172A]">
                <span className="h-2 w-2 rounded-full bg-[#F26430]" />
                Datos de demostración
              </span>
            </div>

            {selectedItem.id === 'resumen' ? (
              <Overview role={role} />
            ) : (
              <ModulePreview item={selectedItem} />
            )}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t-2 border-dashed border-[#CBD5E1] pt-4">
              <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-text-secondary">
                Acceso seguro · sesión protegida
              </p>
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex min-h-10 items-center gap-2 rounded-lg border-2 border-atento-primary bg-white px-3 text-sm font-bold shadow-[2px_2px_0px_#0F172A] transition hover:-translate-y-0.5 hover:shadow-[3px_3px_0px_#0F172A] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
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

function Overview({ role }: { role: DashboardRole }) {
  return (
    <div className="mt-6">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {dashboards[role].metrics.map(
          ({ label, value, caption, icon: Icon }) => (
            <article
              key={label}
              className="rounded-xl border-2 border-atento-primary bg-white p-4 shadow-[3px_3px_0px_#0F172A]"
            >
              <div className="flex items-start justify-between gap-3">
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-text-secondary">
                  {label}
                </p>
                <span className="flex h-9 w-9 items-center justify-center rounded-lg border-2 border-atento-primary bg-[#DBEAFE] text-atento-secondary">
                  <Icon className="h-4 w-4" aria-hidden />
                </span>
              </div>
              <p className="mt-3 text-3xl font-black tracking-[-0.04em]">
                {value}
              </p>
              <p className="mt-1 text-xs font-semibold text-text-secondary">
                {caption}
              </p>
            </article>
          ),
        )}
      </div>

      <section className="mt-6 overflow-hidden rounded-xl border-2 border-atento-primary bg-white shadow-[3px_3px_0px_#0F172A]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-atento-primary bg-[#EFF6FF] px-4 py-3">
          <div>
            <h2 className="font-black tracking-[-0.02em]">
              {role === 'admin'
                ? 'Herramientas de administración'
                : role === 'formador'
                  ? 'Actividad de formación'
                  : 'Tu agenda'}
            </h2>
            <p className="mt-0.5 text-xs text-text-secondary">
              Resumen de ejemplo para este perfil
            </p>
          </div>
          <ArrowUpRight className="h-5 w-5 text-atento-secondary" aria-hidden />
        </div>
        <ul className="divide-y-2 divide-dashed divide-[#E2E8F0] px-4">
          {demoRows[role].map((row) => (
            <li
              key={row.name}
              className="flex flex-wrap items-center justify-between gap-3 py-3.5"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-2 border-atento-primary bg-[#FFF1E9] text-[#F26430]">
                  {role === 'admin' ? (
                    <ShieldCheck className="h-4 w-4" aria-hidden />
                  ) : role === 'formador' ? (
                    <BookOpen className="h-4 w-4" aria-hidden />
                  ) : (
                    <CalendarDays className="h-4 w-4" aria-hidden />
                  )}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold">
                    {row.name}
                  </span>
                  <span className="block truncate text-xs text-text-secondary">
                    {row.detail}
                  </span>
                </span>
              </div>
              <span className="rounded-full border-2 border-atento-primary bg-white px-2.5 py-1 font-mono text-[9px] font-bold tracking-[0.06em] shadow-[1px_1px_0px_#0F172A]">
                {row.status}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function ModulePreview({ item }: { item: NavigationItem }) {
  const Icon = item.icon;
  return (
    <section className="mt-6 flex min-h-64 flex-col items-center justify-center rounded-xl border-2 border-dashed border-atento-primary bg-[#F4F7FB] px-6 py-10 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-xl border-2 border-atento-primary bg-[#DBEAFE] text-atento-secondary shadow-[3px_3px_0px_#0F172A]">
        <Icon className="h-6 w-6" aria-hidden />
      </span>
      <h2 className="mt-5 text-xl font-black">{item.label}</h2>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-text-secondary">
        Este módulo es parte del mockup. La navegación cambia entre secciones,
        pero sus datos y acciones se conectarán en una fase posterior.
      </p>
      <span className="mt-4 inline-flex items-center gap-1.5 rounded-full border-2 border-atento-primary bg-white px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em] shadow-[2px_2px_0px_#0F172A]">
        <Sparkles className="h-3.5 w-3.5 text-[#F26430]" aria-hidden />
        En preparación
      </span>
    </section>
  );
}
