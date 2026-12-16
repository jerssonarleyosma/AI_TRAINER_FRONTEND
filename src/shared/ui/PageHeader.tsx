import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

type PageHeaderProps = {
  icon: LucideIcon;
  title: string;
  subtitle?: string | undefined;
  titleId?: string | undefined;
  actions?: ReactNode | undefined;
};

export function PageHeader({
  icon: Icon,
  title,
  subtitle,
  titleId,
  actions,
}: PageHeaderProps) {
  return (
    <header className="mb-4 flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border-2 border-atento-primary bg-[#F26430] text-white shadow-[2px_2px_0px_#0F172A]">
          <Icon className="h-5 w-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <h1
            id={titleId}
            className="truncate text-xl font-bold tracking-[-0.02em] text-atento-primary"
          >
            {title}
          </h1>
          {subtitle && (
            <p className="truncate text-sm text-text-secondary">{subtitle}</p>
          )}
        </div>
      </div>
      {actions && (
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {actions}
        </div>
      )}
    </header>
  );
}
