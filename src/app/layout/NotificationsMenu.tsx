import { useEffect, useRef, useState } from 'react';
import { Bell, ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import type { NavbarNotification } from './use-navbar-data';

type NotificationsMenuProps = {
  notifications: NavbarNotification[];
  count: number;
};

export function NotificationsMenu({
  notifications,
  count,
}: NotificationsMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handlePointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label={
          count > 0 ? `Notificaciones (${count} pendientes)` : 'Notificaciones'
        }
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="relative flex h-9 w-9 items-center justify-center rounded-lg border-2 border-atento-primary bg-white text-atento-secondary transition hover:bg-atento-accent/50"
      >
        <Bell className="h-4 w-4" aria-hidden />
        {count > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full border border-atento-primary bg-[#F26430] px-1 font-mono text-[10px] font-bold leading-none text-white">
            {count > 99 ? '99+' : count}
          </span>
        )}
      </button>

      {open && (
        <div
          role="region"
          aria-label="Centro de notificaciones"
          className="absolute right-0 top-11 z-50 w-72 rounded-xl border-2 border-atento-primary bg-white p-2 shadow-[4px_4px_0px_#0F172A] dark:bg-[#111827]"
        >
          <p className="border-b border-border px-2 pb-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-text-secondary">
            Notificaciones
          </p>
          {notifications.length === 0 ? (
            <p className="px-2 py-3 text-xs text-text-secondary">
              No tienes pendientes nuevos por ahora.
            </p>
          ) : (
            <ul className="mt-1 space-y-1">
              {notifications.map((item) => (
                <li key={item.id}>
                  <Link
                    to={item.to}
                    onClick={() => setOpen(false)}
                    className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 transition hover:bg-atento-accent/60"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-bold text-atento-primary">
                        {item.title}
                      </span>
                      <span className="block truncate text-[11px] text-text-secondary">
                        {item.detail}
                      </span>
                    </span>
                    <ChevronRight
                      className="h-3.5 w-3.5 shrink-0 text-atento-secondary"
                      aria-hidden
                    />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
