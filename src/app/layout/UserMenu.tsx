import { useEffect, useRef, useState } from 'react';
import { ChevronDown, LogOut, ShieldCheck, User } from 'lucide-react';

type UserMenuProps = {
  email: string;
  roleLabel: string;
  onLogout: () => void;
};

export function UserMenu({ email, roleLabel, onLogout }: UserMenuProps) {
  const [open, setOpen] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [desktopProfileOpen, setDesktopProfileOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const initial = (email.split('@')[0] ?? 'U').charAt(0).toUpperCase();
  const shortRole = roleLabel === 'Administrador' ? 'Admin' : roleLabel;

  useEffect(() => {
    if (!open && !desktopProfileOpen) return;

    function handlePointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setShowProfile(false);
        setDesktopProfileOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
        setShowProfile(false);
        setDesktopProfileOpen(false);
      }
    }

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, desktopProfileOpen]);

  return (
    <div ref={containerRef} className="relative flex items-center gap-2">
      <div className="hidden items-center gap-1.5 lg:flex xl:gap-2">
        <div className="flex h-9 items-center gap-2 rounded-lg border border-atento-primary/25 bg-[#F4F7FB] px-2 dark:border-slate-700 dark:bg-slate-800">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-atento-primary bg-atento-secondary text-[11px] font-black text-white">
            {initial}
          </span>
          <span className="max-w-[130px] truncate text-xs font-bold text-slate-900 dark:text-slate-100 2xl:max-w-none">
            {email}
          </span>
          <span className="hidden rounded-full bg-atento-accent px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.04em] text-atento-secondary dark:bg-[#1E3A8A]/60 dark:text-[#BFDBFE] 2xl:inline-flex">
            {shortRole}
          </span>
        </div>

        <button
          type="button"
          aria-expanded={desktopProfileOpen}
          onClick={() => setDesktopProfileOpen((prev) => !prev)}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border-2 border-atento-primary bg-white px-2.5 text-xs font-bold text-slate-900 transition hover:bg-atento-accent/50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 xl:px-3"
        >
          <User className="h-3.5 w-3.5 text-atento-secondary dark:text-[#93C5FD]" aria-hidden />
          Mi Perfil
        </button>

        <button
          type="button"
          aria-label="Cerrar sesión"
          title="Cerrar sesión"
          onClick={onLogout}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border-2 border-[#B91C1C]/40 bg-[#FEE2E2]/40 px-2.5 text-xs font-bold text-[#B91C1C] transition hover:border-[#B91C1C] hover:bg-[#FEE2E2] dark:border-[#EF4444]/40 dark:bg-[#B91C1C]/20 dark:text-[#FCA5A5] xl:px-3"
        >
          <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden />
          <span className="hidden xl:inline">Cerrar sesión</span>
        </button>

        {desktopProfileOpen && (
          <div
            role="region"
            aria-label="Perfil de usuario"
            className="absolute right-0 top-11 z-50 w-64 rounded-xl border-2 border-atento-primary bg-white p-3 shadow-[4px_4px_0px_#0F172A] dark:bg-[#111827]"
          >
            <p className="flex items-center gap-1.5 text-xs font-bold text-atento-secondary">
              <ShieldCheck className="h-4 w-4" aria-hidden />
              Sesión verificada
            </p>
            <p className="mt-1.5 truncate text-xs font-bold text-atento-primary">
              {email}
            </p>
            <p className="mt-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-text-secondary">
              Rol: {roleLabel}
            </p>
          </div>
        )}
      </div>

      <div className="lg:hidden">
        <button
          type="button"
          aria-expanded={open}
          aria-haspopup="menu"
          aria-label={`Menú de usuario ${email}`}
          onClick={() => {
            setOpen((prev) => !prev);
            setShowProfile(false);
          }}
          className="inline-flex h-9 items-center gap-2 rounded-lg border-2 border-transparent px-1.5 text-left transition hover:border-atento-primary hover:bg-[#F4F7FB]"
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-atento-primary bg-atento-secondary text-xs font-black text-white">
            {initial}
          </span>
          <span className="hidden min-w-0 max-w-36 truncate text-xs font-bold text-atento-primary sm:inline">
            {email}
          </span>
          <ChevronDown
            className={`h-3.5 w-3.5 shrink-0 text-text-secondary transition-transform ${open ? 'rotate-180' : ''}`}
            aria-hidden
          />
        </button>

        {open && (
          <div
            role="menu"
            aria-label="Opciones de usuario"
            className="absolute right-0 top-11 z-50 w-64 rounded-xl border-2 border-atento-primary bg-white p-1.5 shadow-[4px_4px_0px_#0F172A] dark:bg-[#111827]"
          >
            <div className="border-b border-border px-3 py-2">
              <p className="truncate text-xs font-bold text-atento-primary">
                {email}
              </p>
              <p className="mt-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-text-secondary">
                Rol: {roleLabel}
              </p>
            </div>

            {showProfile && (
              <div className="mx-1.5 my-1.5 rounded-lg border border-border bg-[#F4F7FB] p-2.5 text-xs">
                <p className="flex items-center gap-1.5 font-bold text-atento-secondary">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
                  Sesión verificada
                </p>
                <p className="mt-1 truncate text-text-secondary">{email}</p>
              </div>
            )}

            <button
              type="button"
              role="menuitem"
              onClick={() => setShowProfile((prev) => !prev)}
              className="mt-1 flex min-h-9 w-full items-center gap-2.5 rounded-lg px-3 text-left text-sm font-semibold text-atento-primary transition hover:bg-atento-accent/60"
            >
              <User className="h-4 w-4 text-atento-secondary" aria-hidden />
              Mi Perfil
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onLogout();
              }}
              className="mt-0.5 flex min-h-9 w-full items-center gap-2.5 rounded-lg px-3 text-left text-sm font-semibold text-[#B91C1C] transition hover:bg-[#FEE2E2]"
            >
              <LogOut className="h-4 w-4" aria-hidden />
              Cerrar sesión
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
