import {
  ChevronRight,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Sparkles,
  Sun,
} from 'lucide-react';
import { Link, useLocation } from 'react-router';
import { useTheme } from '../theme/use-theme';
import { NotificationsMenu } from './NotificationsMenu';
import { QuickSearch } from './QuickSearch';
import { UserMenu } from './UserMenu';
import { useNavbarData } from './use-navbar-data';

export type TopbarBreadcrumb = {
  parentLabel?: string;
  parentTo?: string;
  middleLabel?: string;
  middleTo?: string;
  currentLabel: string;
};

type TopbarProps = {
  breadcrumb: TopbarBreadcrumb;
  email?: string | undefined;
  roleLabel?: string | undefined;
  onLogout?: (() => void) | undefined;
  sidebarCollapsed?: boolean | undefined;
  onToggleSidebar?: (() => void) | undefined;
  onOpenMobileSidebar?: (() => void) | undefined;
};

export function Topbar({
  breadcrumb,
  email,
  roleLabel,
  onLogout,
  sidebarCollapsed,
  onToggleSidebar,
  onOpenMobileSidebar,
}: TopbarProps) {
  const { publishedDocs, notifications, notificationCount } = useNavbarData();
  const { theme, toggleTheme } = useTheme();
  const { pathname, search } = useLocation();
  const inClassroom =
    pathname === '/training/modules' &&
    new URLSearchParams(search).has('documentId');

  return (
    <header className="relative z-40 grid h-14 shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b-2 border-atento-primary bg-white px-4 dark:bg-[#111827] sm:px-5">
      <div className="flex min-w-0 items-center gap-2 overflow-hidden">
        {onOpenMobileSidebar && (
          <button
            type="button"
            aria-label="Abrir menú lateral"
            onClick={onOpenMobileSidebar}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-2 border-atento-primary bg-white text-atento-primary transition hover:bg-atento-accent/50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 lg:hidden"
          >
            <Menu className="h-4 w-4" aria-hidden />
          </button>
        )}

        {onToggleSidebar && (
          <button
            type="button"
            aria-label={
              sidebarCollapsed
                ? 'Expandir barra lateral'
                : 'Colapsar barra lateral'
            }
            aria-expanded={!sidebarCollapsed}
            onClick={onToggleSidebar}
            className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg border-2 border-atento-primary bg-white text-atento-secondary transition hover:bg-atento-accent/50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 lg:inline-flex"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" aria-hidden />
            ) : (
              <PanelLeftClose className="h-4 w-4" aria-hidden />
            )}
          </button>
        )}

        <nav
          aria-label="Miga de pan"
          className="flex min-w-0 flex-1 items-center gap-1.5 text-xs sm:text-sm"
        >
          <Link
            to={breadcrumb.parentTo ?? '/welcome'}
            className="shrink-0 font-semibold text-text-secondary transition hover:text-atento-secondary hover:underline"
          >
            {breadcrumb.parentLabel ?? 'Inicio'}
          </Link>
          {breadcrumb.middleLabel && breadcrumb.middleTo && (
            <>
              <ChevronRight
                className="hidden h-3.5 w-3.5 shrink-0 text-text-secondary xl:inline"
                aria-hidden
              />
              <Link
                to={breadcrumb.middleTo}
                className="hidden shrink-0 font-semibold text-text-secondary transition hover:text-atento-secondary hover:underline xl:inline"
              >
                {breadcrumb.middleLabel}
              </Link>
            </>
          )}
          <ChevronRight
            className="h-3.5 w-3.5 shrink-0 text-text-secondary"
            aria-hidden
          />
          <span
            aria-current="page"
            className="truncate font-bold text-atento-primary"
          >
            {breadcrumb.currentLabel}
          </span>
        </nav>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 xl:gap-2">
        <QuickSearch documents={publishedDocs} />
        {inClassroom ? (
          <button
            type="button"
            onClick={() =>
              window.dispatchEvent(new CustomEvent('ai-trainer:open-tutor'))
            }
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border-2 border-[#E85A2A] bg-[#FFF1E9] px-2.5 text-xs font-bold text-[#B93812] transition hover:bg-[#E85A2A] hover:text-white dark:bg-[#E85A2A]/20 dark:text-[#FDBA9A] dark:hover:bg-[#E85A2A] dark:hover:text-white xl:px-3"
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden />
            <span className="hidden sm:inline 2xl:hidden">IA</span>
            <span className="hidden 2xl:inline">Asistente IA</span>
          </button>
        ) : (
          <Link
            to="/training/modules"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border-2 border-[#E85A2A] bg-[#FFF1E9] px-2.5 text-xs font-bold text-[#B93812] transition hover:bg-[#E85A2A] hover:text-white dark:bg-[#E85A2A]/20 dark:text-[#FDBA9A] dark:hover:bg-[#E85A2A] dark:hover:text-white xl:px-3"
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden />
            <span className="hidden sm:inline 2xl:hidden">IA</span>
            <span className="hidden 2xl:inline">Asistente IA</span>
          </Link>
        )}

        <button
          type="button"
          aria-label="Cambiar tema"
          title={
            theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'
          }
          onClick={toggleTheme}
          className="flex h-9 w-9 items-center justify-center rounded-lg border-2 border-atento-primary bg-white text-atento-secondary transition hover:bg-atento-accent/50 dark:bg-[#1E293B] dark:text-[#F8FAFC]"
        >
          {theme === 'dark' ? (
            <Sun className="h-4 w-4 text-[#FDBA9A]" aria-hidden />
          ) : (
            <Moon className="h-4 w-4" aria-hidden />
          )}
        </button>

        <NotificationsMenu
          notifications={notifications}
          count={notificationCount}
        />

        {email && roleLabel && onLogout && (
          <UserMenu email={email} roleLabel={roleLabel} onLogout={onLogout} />
        )}
      </div>
    </header>
  );
}
