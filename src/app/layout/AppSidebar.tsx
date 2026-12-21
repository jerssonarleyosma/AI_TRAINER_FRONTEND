import {
  BookOpen,
  Briefcase,
  CalendarDays,
  CalendarRange,
  ClipboardCheck,
  GraduationCap,
  History,
  LayoutDashboard,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  SlidersHorizontal,
  Sun,
  UsersRound,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { useTheme } from '../theme/use-theme';

export type AppRole = 'admin' | 'gerente' | 'formador' | 'asesor' | 'staff';

type SectionNavItem = {
  id: string;
  label: string;
  icon: LucideIcon;
};

const roleNames: Record<AppRole, string> = {
  admin: 'Administrador',
  gerente: 'Gerente',
  formador: 'Formador',
  asesor: 'Asesor',
  staff: 'Staff Atento',
};

const sectionItemsByRole: Record<AppRole, SectionNavItem[]> = {
  admin: [
    { id: 'resumen', label: 'Resumen', icon: LayoutDashboard },
    { id: 'personas', label: 'Usuarios y roles', icon: UsersRound },
  ],
  gerente: [{ id: 'resumen', label: 'Resumen gerencial', icon: LayoutDashboard }],
  formador: [{ id: 'resumen', label: 'Mi resumen', icon: GraduationCap }],
  asesor: [{ id: 'resumen', label: 'Mi resumen', icon: LayoutDashboard }],
  staff: [{ id: 'resumen', label: 'Inicio', icon: LayoutDashboard }],
};

type AppSidebarProps = {
  role: AppRole;
  collapsed: boolean;
  onToggleCollapse?: () => void;
  onCloseMobile?: () => void;
};

export function AppSidebar({
  role,
  collapsed,
  onToggleCollapse,
  onCloseMobile,
}: AppSidebarProps) {
  const { pathname } = useLocation();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();

  const sections = sectionItemsByRole[role];
  const currentSection = searchParams.get('section') ?? 'resumen';
  const isWelcome = pathname === '/welcome';
  const isExamHistory =
    pathname === '/training/exams' ||
    pathname.startsWith('/training/exams/attempts');
  const isExamReviews = pathname.startsWith('/training/exams/reviews');
  const isModules = pathname.startsWith('/training/modules');
  const isMaterials = pathname.startsWith('/training/materials');
  const isConfigure = pathname.startsWith('/training/configure');
  const isCampaigns = pathname.startsWith('/campaigns');
  const isCohorts = pathname.startsWith('/cohorts');
  const isCalendar = pathname.startsWith('/training/calendar');

  const navItemClass = (active: boolean) =>
    `flex min-h-10 min-w-0 items-center gap-2.5 overflow-hidden rounded-lg border-2 text-left text-sm font-bold transition duration-150 ${collapsed ? 'w-11 justify-center px-0' : 'w-full px-3 py-2'
    } ${active
      ? 'border-atento-primary bg-[#E85A2A] text-white shadow-[2px_2px_0px_#0F172A]'
      : 'border-transparent bg-transparent text-white/90 hover:bg-white/10 hover:text-white'
    }`;

  return (
    <aside
      className={`flex h-full shrink-0 flex-col rounded-xl border-2 border-atento-primary bg-atento-secondary text-white shadow-[4px_4px_0px_#0F172A] transition-[width] duration-200 dark:bg-[#0F2A5C] ${collapsed ? 'items-center px-2 py-3 lg:w-20' : 'w-full px-3.5 py-3.5 lg:w-64'
        }`}
    >
      <div
        className={`flex w-full items-center border-b-2 border-dashed border-white/30 pb-3.5 ${collapsed ? 'justify-center' : 'justify-between gap-2'
          }`}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="sidebar-monogram flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-2 border-white/80 bg-white font-mono text-xs font-black tracking-tighter text-[#1E3A8A] shadow-[2px_2px_0px_#0F172A]">
            AT
          </span>
          {!collapsed && (
            <div className="min-w-0">
              <span className="block text-base font-black leading-tight tracking-[-0.03em] text-white">
                AI Trainer
              </span>
              <span className="block whitespace-nowrap font-mono text-[10px] font-bold tracking-[0.04em] text-atento-accent">
                Entrenamiento Inteligente
              </span>
            </div>
          )}
        </div>
        {onCloseMobile && (
          <button
            type="button"
            aria-label="Cerrar menú lateral"
            onClick={onCloseMobile}
            className="flex h-9 w-9 items-center justify-center rounded-lg border-2 border-white/40 text-white hover:bg-white/10 lg:hidden"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        )}
      </div>

      {!collapsed && (
        <p className="mb-2 mt-4 px-2 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-atento-accent">
          Menú principal
        </p>
      )}

      <nav
        aria-label={`Navegación de ${roleNames[role]}`}
        className={`flex w-full flex-col gap-1.5 ${collapsed ? 'mt-4 items-center' : ''}`}
      >
        {sections.map(({ id, label, icon: Icon }) => {
          const isActive = isWelcome && currentSection === id;
          return (
            <button
              key={id}
              type="button"
              title={collapsed ? label : undefined}
              aria-label={collapsed ? label : undefined}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => {
                void navigate(
                  id === 'resumen' ? '/welcome' : `/welcome?section=${id}`,
                );
                onCloseMobile?.();
              }}
              className={navItemClass(isActive)}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden />
              {!collapsed && <span className="truncate">{label}</span>}
            </button>
          );
        })}

        {(role === 'admin' || role === 'gerente') && (
          <Link
            to="/campaigns"
            title={collapsed ? 'Campañas' : undefined}
            aria-label={collapsed ? 'Campañas' : undefined}
            aria-current={isCampaigns ? 'page' : undefined}
            onClick={onCloseMobile}
            className={navItemClass(isCampaigns)}
          >
            <Briefcase className="h-4 w-4 shrink-0" aria-hidden />
            {!collapsed && <span className="truncate">Campañas</span>}
          </Link>
        )}

        {(role === 'gerente' || role === 'formador') && (
          <Link
            to="/cohorts"
            title={collapsed ? 'Grupos de formación' : undefined}
            aria-label={collapsed ? 'Grupos de formación' : undefined}
            aria-current={isCohorts ? 'page' : undefined}
            onClick={onCloseMobile}
            className={navItemClass(isCohorts)}
          >
            <CalendarRange className="h-4 w-4 shrink-0" aria-hidden />
            {!collapsed && <span className="truncate">Grupos de formación</span>}
          </Link>
        )}

        {(role === 'formador' || role === 'asesor') && (
          <Link
            to="/training/calendar"
            title={collapsed ? 'Calendario' : undefined}
            aria-label={collapsed ? 'Calendario' : undefined}
            aria-current={isCalendar ? 'page' : undefined}
            onClick={onCloseMobile}
            className={navItemClass(isCalendar)}
          >
            <CalendarDays className="h-4 w-4 shrink-0" aria-hidden />
            {!collapsed && <span className="truncate">Calendario</span>}
          </Link>
        )}

        {(role === 'admin' || role === 'formador') && (
          <>
            <Link
              to="/training/materials"
              title={collapsed ? 'Material formativo' : undefined}
              aria-label={collapsed ? 'Material formativo' : undefined}
              aria-current={isMaterials ? 'page' : undefined}
              onClick={onCloseMobile}
              className={navItemClass(isMaterials)}
            >
              <BookOpen className="h-4 w-4 shrink-0" aria-hidden />
              {!collapsed && (
                <span className="truncate">Material formativo</span>
              )}
            </Link>
            <Link
              to="/training/configure"
              title={collapsed ? 'Configurar material' : undefined}
              aria-label={collapsed ? 'Configurar material' : undefined}
              aria-current={isConfigure ? 'page' : undefined}
              onClick={onCloseMobile}
              className={navItemClass(isConfigure)}
            >
              <SlidersHorizontal className="h-4 w-4 shrink-0" aria-hidden />
              {!collapsed && (
                <span className="truncate">Configurar material</span>
              )}
            </Link>
          </>
        )}

        {role === 'formador' && (
          <>
            <button
              type="button"
              title={collapsed ? 'Asignaciones' : undefined}
              aria-label={collapsed ? 'Asignaciones' : undefined}
              aria-current={
                isWelcome && currentSection === 'asignaciones'
                  ? 'page'
                  : undefined
              }
              onClick={() => {
                void navigate('/welcome?section=asignaciones');
                onCloseMobile?.();
              }}
              className={navItemClass(
                isWelcome && currentSection === 'asignaciones',
              )}
            >
              <BookOpen className="h-4 w-4 shrink-0" aria-hidden />
              {!collapsed && <span className="truncate">Asignaciones</span>}
            </button>
            <Link
              to="/training/exams/reviews"
              title={collapsed ? 'Por calificar' : undefined}
              aria-label={collapsed ? 'Por calificar' : undefined}
              aria-current={isExamReviews ? 'page' : undefined}
              onClick={onCloseMobile}
              className={navItemClass(isExamReviews)}
            >
              <ClipboardCheck className="h-4 w-4 shrink-0" aria-hidden />
              {!collapsed && <span className="truncate">Por calificar</span>}
            </Link>
          </>
        )}

        {role === 'staff' && (
          <Link
            to="/training/modules"
            title={collapsed ? 'Biblioteca Staff' : undefined}
            aria-label={collapsed ? 'Biblioteca Staff' : undefined}
            aria-current={isModules ? 'page' : undefined}
            onClick={onCloseMobile}
            className={navItemClass(isModules)}
          >
            <BookOpen className="h-4 w-4 shrink-0" aria-hidden />
            {!collapsed && (
              <span className="truncate">Biblioteca Staff</span>
            )}
          </Link>
        )}

        {role === 'asesor' && (
          <Link
            to="/training/modules"
            title={collapsed ? 'Módulos de formación' : undefined}
            aria-label={collapsed ? 'Módulos de formación' : undefined}
            aria-current={isModules ? 'page' : undefined}
            onClick={onCloseMobile}
            className={navItemClass(isModules)}
          >
            <GraduationCap className="h-4 w-4 shrink-0" aria-hidden />
            {!collapsed && (
              <span className="truncate">Módulos de formación</span>
            )}
          </Link>
        )}

        {(role === 'formador' || role === 'asesor') && (
          <Link
            to="/training/exams"
            title={collapsed ? 'Historial de exámenes' : undefined}
            aria-label={collapsed ? 'Historial de exámenes' : undefined}
            aria-current={isExamHistory ? 'page' : undefined}
            onClick={onCloseMobile}
            className={navItemClass(isExamHistory)}
          >
            <History className="h-4 w-4 shrink-0" aria-hidden />
            {!collapsed && (
              <span className="truncate">Historial de exámenes</span>
            )}
          </Link>
        )}
      </nav>

      {onToggleCollapse && (
        <div className="mt-auto flex w-full flex-col items-center gap-2 pt-3">
          <button
            type="button"
            onClick={onToggleCollapse}
            title={
              collapsed ? 'Expandir barra lateral' : 'Colapsar barra lateral'
            }
            aria-label={
              collapsed ? 'Expandir barra lateral' : 'Colapsar barra lateral'
            }
            className={`hidden min-h-9 items-center justify-center gap-2 rounded-lg border border-white/30 bg-white/10 text-xs font-bold text-atento-accent transition hover:bg-white/20 lg:flex ${collapsed ? 'w-11 px-0' : 'w-full px-3'
              }`}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4 shrink-0" aria-hidden />
            ) : (
              <>
                <PanelLeftClose className="h-4 w-4 shrink-0" aria-hidden />
                <span>Contraer menú</span>
              </>
            )}
          </button>

          <div
            className={`flex w-full border-t border-white/15 pt-2 ${collapsed
              ? 'flex-col items-center gap-1.5'
              : 'items-center justify-between gap-2'
              }`}
          >
            <button
              type="button"
              onClick={toggleTheme}
              title={
                theme === 'dark'
                  ? 'Cambiar a modo claro'
                  : 'Cambiar a modo oscuro'
              }
              aria-label={
                theme === 'dark'
                  ? 'Cambiar a modo claro'
                  : 'Cambiar a modo oscuro'
              }
              className={`inline-flex items-center justify-center gap-1.5 rounded-md border border-white/25 bg-white/10 text-xs font-semibold text-white/90 transition hover:bg-white/20 ${collapsed ? 'h-8 w-8 px-0' : 'h-7 px-2'
                }`}
            >
              {theme === 'dark' ? (
                <Sun className="h-3.5 w-3.5 text-[#FDBA9A]" aria-hidden />
              ) : (
                <Moon className="h-3.5 w-3.5" aria-hidden />
              )}
              {!collapsed && (
                <span>{theme === 'dark' ? 'Oscuro' : 'Claro'}</span>
              )}
            </button>
            <span className="font-mono text-xs text-white/60">
              {collapsed ? '2.2.6' : 'v2.2.6'}
            </span>
          </div>
        </div>
      )}
    </aside>
  );
}
