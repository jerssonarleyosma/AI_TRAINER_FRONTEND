import {
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  ShieldCheck,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Link } from 'react-router';
import type { AppRole } from '../../../app/layout/AppSidebar';

export type DashboardMetric = {
  label: string;
  value: string;
  caption: string;
  icon: LucideIcon;
};

export type DashboardActivityRow = {
  name: string;
  detail: string;
  status: string;
  to?: string;
};

export function DashboardOverview({
  role,
  metrics,
  activityTitle,
  activityRows,
}: {
  role: AppRole;
  metrics: DashboardMetric[];
  activityTitle: string;
  activityRows: DashboardActivityRow[];
}) {
  return (
    <div className="mt-2">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {metrics.map(({ label, value, caption, icon: Icon }) => (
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
            <p className="mt-3 text-4xl font-black tracking-[-0.04em] dark:text-white">
              {value}
            </p>
            <p className="mt-1 text-xs font-semibold text-text-secondary">
              {caption}
            </p>
          </article>
        ))}
      </div>

      <section className="mt-4 overflow-hidden rounded-xl border-2 border-atento-primary bg-white shadow-[3px_3px_0px_#0F172A]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-atento-primary bg-[#c9d8ed] px-4 py-3">
          <div>
            <h2 className="font-black tracking-[-0.02em] text-atento-secondary">
              {activityTitle}
            </h2>
            <p className="mt-0.5 text-xs text-text-secondary">
              Resumen de funcionalidades para este perfil
            </p>
          </div>
          <ArrowUpRight className="h-5 w-5 text-atento-secondary" aria-hidden />
        </div>
        <ul className="divide-y-2 divide-dashed divide-[#E2E8F0] px-4">
          {activityRows.map((row) => {
            const inner = (
              <>
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-2 border-atento-primary bg-[#FFF1E9] text-[#F26430]">
                    {role === 'admin' ? (
                      <ShieldCheck className="h-4 w-4" aria-hidden />
                    ) : role === 'asesor' ? (
                      <CalendarDays className="h-4 w-4" aria-hidden />
                    ) : (
                      <BookOpen className="h-4 w-4" aria-hidden />
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-bold dark:text-white">
                      {row.name}
                    </span>
                    <span className="block truncate text-xs text-text-secondary">
                      {row.detail}
                    </span>
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full border-2 border-atento-primary bg-white px-2.5 py-1 font-mono text-[9px] font-bold tracking-[0.06em] shadow-[1px_1px_0px_#0F172A] dark:bg-slate-800 dark:text-white">
                  <span>{row.status}</span>
                  {row.to && <ArrowUpRight className="h-3 w-3" aria-hidden />}
                </span>
              </>
            );
            return (
              <li key={row.name}>
                {row.to ? (
                  <Link
                    to={row.to}
                    className="-mx-2 flex flex-wrap items-center justify-between gap-3 rounded-lg px-2 py-3.5 transition hover:bg-slate-50 dark:hover:bg-slate-800/60"
                  >
                    {inner}
                  </Link>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                    {inner}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
