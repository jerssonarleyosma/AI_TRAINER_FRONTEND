import { useEffect, useRef, useState } from 'react';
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
import { createAdminDashboardApi } from './api/admin-dashboard-api';
import type {
  AdminDashboardSummary,
  AdminRole,
  AdminRoleCount,
  AdminRoleUser,
} from './api/contracts';
import { createTrainingApi } from '../training/api/training-api';
import type { TrainingDocument } from '../training/api/contracts';

const trainingApi = createTrainingApi();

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
    eyebrow: 'Dashboard de administración',
    title: 'Bienvenido al panel de información',
    description: 'Gestiona la plataforma y revisa la actividad reciente.',
    navigation: [
      { id: 'resumen', label: 'Resumen', icon: LayoutDashboard },
      { id: 'personas', label: 'Usuarios y roles', icon: UsersRound },
      { id: 'programas', label: 'Programas', icon: BookOpen },
    ],
    metrics: [
      {
        label: 'Usuarios registrados',
        value: '—',
        caption: 'Cuentas activas e inactivas',
        icon: UsersRound,
      },
      {
        label: 'Programas',
        value: '—',
        caption: 'Materiales y documentos existentes',
        icon: BookOpen,
      },
      {
        label: 'Sesiones hoy',
        value: '—',
        caption: 'Conexiones realizadas hoy',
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

          <div className="mt-4 hidden rounded-lg border-2 border-white/70 bg-white/10 p-3 text-white lg:block">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#BFDBFE]">
              Prototipo visual
            </p>
            <p className="mt-1 text-xs leading-relaxed text-white">
              Contenido de demostración. Las funciones adicionales como creacion
              de usuarios o funciones de negocio se implementarán en fases
              posteriores.
            </p>
          </div>
        </aside>

        <div className="min-w-0 rounded-xl border-2 border-atento-primary bg-white overflow-hidden">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-atento-primary bg-[#c9d8ed] px-4 py-3 sm:px-6">
            <div className="min-w-0">
              <p className="font-mono text-[12px] font-bold uppercase tracking-[0.12em] text-atento-secondary">
                {config.eyebrow}
              </p>
              <p className="mt-1 max-w-full truncate text-xs text-text-secondary flex items-center gap-1">
                <UsersRound className="h-3 w-3" /> Usuario:{' '}
                <span className="font-bold">{email}</span>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-atento-primary bg-white px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.06em] text-atento-secondary shadow-[2px_2px_0px_#0F172A]">
                <span className="h-2 w-2 rounded-full bg-[#F26430]" />
                {roleNames[role]}
              </span>
              <span
                aria-hidden="true"
                className="flex h-10 w-10 items-center justify-center rounded-lg border-2 border-atento-primary bg-atento-secondary shadow-[2px_2px_0px_#0F172A] text-white"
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
                    : selectedItem.id === 'programas'
                      ? 'Materiales / Documentos'
                      : selectedItem.label}
                </h1>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-text-secondary">
                  {selectedItem.id === 'resumen'
                    ? config.description
                    : selectedItem.id === 'programas'
                    ? 'Contenido cargado en la base de datos'
                    : selectedItem.id === 'personas'
                    ? 'Contenido cargado en la base de datos'
                    : `Vista de tipo de roles existentes y usuarios.`}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-atento-primary bg-[#FFF1E9] px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em] shadow-[2px_2px_0px_#0F172A]">
                <span className="h-2 w-2 rounded-full bg-[#F26430]" />
                {role === 'admin' && selectedItem.id === 'resumen'
                  ? 'Indicadores'
                  : 'Consulta de información'}
              </span>
            </div>

            {selectedItem.id === 'resumen' ? (
              <Overview role={role} />
            ) : selectedItem.id === 'personas' && role === 'admin' ? (
              <AdminUsersView />
            ) : selectedItem.id === 'programas' && role === 'admin' ? (
              <AdminProgramsView />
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
                className="inline-flex min-h-10 items-center gap-2 text-orange-700 rounded-lg border-2 border-atento-primary bg-orange-300/20 px-3 text-sm font-bold shadow-[2px_2px_0px_#0F172A] transition hover:-translate-y-0.5 hover:shadow-[3px_3px_0px_#0F172A] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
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
  const [summary, setSummary] = useState<AdminDashboardSummary | null>(null);
  const [summaryError, setSummaryError] = useState(false);

  useEffect(() => {
    if (role !== 'admin') return;

    const controller = new AbortController();
    void createAdminDashboardApi()
      .getSummary(controller.signal)
      .then(setSummary)
      .catch(() => {
        if (!controller.signal.aborted) setSummaryError(true);
      });

    return () => controller.abort();
  }, [role]);

  const summaryByLabel: Record<string, number | undefined> = {
    'Usuarios registrados': summary?.userCount,
    Programas: summary?.documentCount,
    'Sesiones hoy': summary?.sessionsToday,
  };
  const metricCaptions: Record<string, string> = {
    'Usuarios registrados': 'Cuentas activas e inactivas',
    Programas: 'Materiales y documentos existentes',
    'Sesiones hoy': 'Conexiones realizadas hoy',
  };

  return (
    <div className="mt-6">
      {role === 'admin' && summaryError && (
        <div className="mb-4">
          <StatusNotice
            title="No se pudieron cargar los indicadores"
            tone="error"
          >
            Actualiza la página para volver a consultar los datos.
          </StatusNotice>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {dashboards[role].metrics.map(
          ({ label, value, caption, icon: Icon }) => {
            const count = role === 'admin' ? summaryByLabel[label] : undefined;
            const metricValue =
              role !== 'admin'
                ? value
                : count === undefined
                  ? summaryError
                    ? '—'
                    : '…'
                  : new Intl.NumberFormat().format(count);
            const metricCaption =
              role !== 'admin'
                ? caption
                : count === undefined
                  ? summaryError
                    ? 'Dato no disponible'
                    : 'Cargando datos reales…'
                  : (metricCaptions[label] ?? caption);

            return (
              <article
                key={label}
                className="rounded-xl border-2 border-atento-primary bg-white p-4 shadow-[3px_3px_0px_#0F172A] hover:bg-amber-700/10"
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-text-secondary">
                    {label}
                  </p>
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg border-2 border-orange-700 bg-orange-100 text-orange-700">
                    <Icon className="h-4 w-4" aria-hidden />
                  </span>
                </div>
                <p className="mt-3 text-4xl font-black tracking-[-0.04em]">
                  {metricValue}
                </p>
                <p className="mt-1 text-xs font-semibold text-text-secondary">
                  {metricCaption}
                </p>
              </article>
            );
          },
        )}
      </div>

      <section className="mt-6 overflow-hidden rounded-xl border-2 border-atento-primary bg-white shadow-[3px_3px_0px_#0F172A]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-atento-primary bg-[#c9d8ed] px-4 py-3">
          <div>
            <h2 className="font-black tracking-[-0.02em] text-atento-secondary">
              {role === 'admin'
                ? 'Herramientas de administración'
                : role === 'formador'
                  ? 'Actividad de formación'
                  : 'Tu agenda'}
            </h2>
            <p className="mt-0.5 text-xs text-text-secondary">
              Resumen de funcionalidades para este perfil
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
      <span className="flex h-14 w-14 items-center justify-center rounded-xl border-2 border-atento-primary bg-atento-accent text-atento-secondary shadow-[3px_3px_0px_#0F172A]">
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

const adminRoleCards: {
  role: AdminRole;
  title: string;
  description: string;
}[] = [
  {
    role: 'admin',
    title: 'Administrador',
    description: 'Administra usuarios, roles y contenidos de la plataforma.',
  },
  {
    role: 'formador',
    title: 'Formador',
    description: 'Gestiona materiales y acompaña el aprendizaje.',
  },
  {
    role: 'asesor',
    title: 'Asesor',
    description:
      'Rol básico de consulta: accede únicamente a materiales y contenidos publicados.',
  },
];

function AdminUsersView() {
  const [roleCounts, setRoleCounts] = useState<AdminRoleCount[] | null>(null);
  const [roleCountsError, setRoleCountsError] = useState(false);
  const [selectedRole, setSelectedRole] = useState<AdminRole | null>(null);
  const [roleUsers, setRoleUsers] = useState<{
    role: AdminRole;
    users: AdminRoleUser[];
  } | null>(null);
  const [usersLoading, setUsersLoading] = useState<AdminRole | null>(null);
  const [usersError, setUsersError] = useState(false);
  const usersRequest = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void createAdminDashboardApi()
      .getRoleCounts(controller.signal)
      .then(setRoleCounts)
      .catch(() => {
        if (!controller.signal.aborted) setRoleCountsError(true);
      });

    return () => {
      controller.abort();
      usersRequest.current?.abort();
    };
  }, []);

  function selectRole(role: AdminRole) {
    if (selectedRole === role) {
      usersRequest.current?.abort();
      setSelectedRole(null);
      setUsersLoading(null);
      return;
    }

    usersRequest.current?.abort();
    const controller = new AbortController();
    usersRequest.current = controller;
    setSelectedRole(role);
    setRoleUsers(null);
    setUsersLoading(role);
    setUsersError(false);

    void createAdminDashboardApi()
      .getUsersForRole(role, controller.signal)
      .then((users) => {
        if (!controller.signal.aborted) setRoleUsers({ role, users });
      })
      .catch(() => {
        if (!controller.signal.aborted) setUsersError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setUsersLoading(null);
      });
  }

  const selectedCard = adminRoleCards.find(
    (card) => card.role === selectedRole,
  );
  const displayedUsers =
    roleUsers?.role === selectedRole ? roleUsers.users : null;

  return (
    <section aria-label="Usuarios y roles" className="mt-6">
      <div className="grid gap-4 md:grid-cols-3">
        {adminRoleCards.map(({ role, title, description }, index) => {
          const userCount = roleCounts?.find(
            (item) => item.role === role,
          )?.userCount;
          const isSelected = selectedRole === role;
          const isEvenCard = index % 2 === 1;
          const cardStyle = isEvenCard
            ? `border-[#F26430] bg-[#F26430]/30 text-slate-900 ${
                isSelected ? 'ring-2 ring-[#F26430]' : 'hover:bg-[#F26430]/40'
              }`
            : isSelected
              ? 'border-[#F26430] bg-[#FFF1E9] text-red-700 ring-2 ring-[#F26430]'
              : 'border-atento-primary bg-white text-atento-primary';

          return (
            <button
              key={role}
              type="button"
              aria-expanded={isSelected}
              aria-controls={isSelected ? `role-users-${role}` : undefined}
              onClick={() => selectRole(role)}
              className={`rounded-xl border-2 p-4 text-left shadow-[3px_3px_0px_#0F172A] transition hover:-translate-y-0.5 hover:shadow-[4px_4px_0px_#0F172A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-atento-secondary ${
                cardStyle
              }`}
            >
              <span className="flex items-start justify-between gap-3">
                <span className="text-lg font-black">{title}</span>
                <UsersRound
                  className={`h-5 w-5 shrink-0 ${
                    isEvenCard ? 'text-orange-800' : 'text-amber-500'
                  }`}
                  aria-hidden
                />
              </span>
              <span
                className={`mt-2 block min-h-10 text-sm leading-relaxed ${
                  isEvenCard ? 'text-text-secondary' : 'text-text-secondary'
                }`}
              >
                {description}
              </span>
              <span className="mt-4 block text-3xl font-black">
                {userCount === undefined
                  ? roleCountsError
                    ? '—'
                    : '…'
                  : new Intl.NumberFormat('es-CO').format(userCount)}
              </span>
              <span
                className={`text-xs font-semibold ${
                  isEvenCard ? 'text-text-secondary' : 'text-text-secondary'
                }`}
              >
                {userCount === undefined
                  ? roleCountsError
                    ? 'Cantidad no disponible'
                    : 'Cargando usuarios…'
                  : userCount === 1
                    ? 'usuario'
                    : 'usuarios'}
              </span>
            </button>
          );
        })}
      </div>

      {roleCountsError && (
        <div className="mt-4">
          <StatusNotice
            title="No se pudieron cargar las cantidades"
            tone="error"
          >
            Actualiza la página para volver a consultar los roles.
          </StatusNotice>
        </div>
      )}

      {selectedRole && selectedCard && (
        <section
          id={`role-users-${selectedRole}`}
          aria-labelledby="selected-role-users-title"
          className="mt-6 overflow-hidden rounded-xl border-2 border-atento-primary bg-white shadow-[3px_3px_0px_#0F172A]"
        >
          <div className="border-b-2 border-atento-primary bg-[#c9d8ed] px-4 py-3 sm:px-5">
            <h2
              id="selected-role-users-title"
              className="font-black text-atento-secondary"
            >
              Usuarios con rol {selectedCard.title}
            </h2>
            <p className="mt-1 text-xs text-text-secondary">
              Nombres e imágenes de perfil disponibles.
            </p>
          </div>

          {usersLoading === selectedRole ? (
            <p role="status" className="p-5 text-sm text-text-secondary">
              Cargando usuarios…
            </p>
          ) : usersError ? (
            <div className="p-4">
              <StatusNotice title="No se pudo cargar la lista" tone="error">
                Vuelve a seleccionar el rol para intentarlo de nuevo.
              </StatusNotice>
            </div>
          ) : displayedUsers?.length ? (
            <ul className="divide-y divide-dashed divide-[#CBD5E1] px-4">
              {displayedUsers.map((user) => {
                const fullName = [user.firstName, user.lastName]
                  .filter(Boolean)
                  .join(' ')
                  .trim();

                return (
                  <li key={user.id} className="flex items-center gap-3 py-3">
                    <UserAvatar user={user} name={fullName} />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-bold">
                        {fullName || 'Nombre no disponible'}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="p-5 text-sm text-text-secondary">
              Este rol no tiene usuarios asignados.
            </p>
          )}
        </section>
      )}
    </section>
  );
}

function AdminProgramsView() {
  const [documents, setDocuments] = useState<TrainingDocument[] | null>(null);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void trainingApi
      .listDocuments(controller.signal)
      .then((response) => {
        setDocuments(
          response.data.documents.filter(
            (document) => document.status === 'published',
          ),
        );
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadError(true);
      });

    return () => controller.abort();
  }, []);

  return (
    <section aria-label="Programas publicados" className="mt-6 bg-atento-secondary/10 px-4 py-2 pb-4 rounded-lg">
      <div className="mb-4">
        <p className="mt-1 text-sm text-text-secondary">
          Selecciona un material para abrir sus módulos de formación.
        </p>
      </div>

      {loadError ? (
        <StatusNotice title="No se pudieron cargar los materiales" tone="error">
          Actualiza la página para volver a consultar el contenido publicado.
        </StatusNotice>
      ) : documents === null ? (
        <p
          role="status"
          className="rounded-xl border-2 border-[#CBD5E1] bg-white p-5 text-sm text-text-secondary"
        >
          Cargando materiales publicados…
        </p>
      ) : documents.length === 0 ? (
        <div className="rounded-xl border-2 border-dashed border-[#CBD5E1] bg-white p-6 text-center">
          <BookOpen
            className="mx-auto h-8 w-8 text-atento-secondary"
            aria-hidden
          />
          <p className="mt-3 font-bold">Todavía no hay materiales publicados</p>
          <p className="mt-1 text-sm text-text-secondary">
            Cuando se publique un material, aparecerá aquí.
          </p>
        </div>
      ) : (
        <ul className="flex justify-center items-center gap-4 flex-wrap">
          {documents.map((document) => (
            <li key={document.id} className="w-full">
              <Link
                to={`/training/modules?documentId=${encodeURIComponent(document.id)}`}
                className="group flex h-full flex-col rounded-xl border-2 border-atento-primary bg-white p-4 text-atento-primary shadow-[3px_3px_0px_#0F172A] transition hover:-translate-y-0.5 hover:bg-[#EFF6FF] hover:shadow-[4px_4px_0px_#0F172A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-atento-secondary"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="rounded-full border border-atento-primary bg-[#DBEAFE] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.06em] text-atento-secondary">
                    {document.campaign}
                  </span>                  
                  <span className="flex items-center gap-1 text-sm font-bold text-atento-secondary group-hover:text-[#F26430]">
                    Abrir módulos
                    <ArrowUpRight className="h-4 w-4" aria-hidden />
                  </span>
                </div>
                <p className="mt-2 text-lg font-black leading-snug flex items-center gap-2">
                  {document.title}
                  {document.description && (
                    <span className="text-lg leading-relaxed text-text-secondary">
                      - {document.description}
                    </span>
                  )}
                </p>                
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function UserAvatar({ user, name }: { user: AdminRoleUser; name: string }) {
  const [imageFailed, setImageFailed] = useState(false);
  const initial = name.charAt(0).toLocaleUpperCase('es-CO') || '?';

  return (
    <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-atento-primary bg-[#DBEAFE] font-black text-atento-secondary">
      {user.avatarUrl && !imageFailed ? (
        <img
          src={user.avatarUrl}
          alt={`Avatar de ${name}`}
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
          onError={() => setImageFailed(true)}
        />
      ) : (
        initial
      )}
    </span>
  );
}
