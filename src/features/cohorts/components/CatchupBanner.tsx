import { AlertTriangle, ArrowRight } from 'lucide-react';
import { Link } from 'react-router';
import type { AdvisorProgressSummary } from '../api/contracts';

interface CatchupBannerProps {
  summary: AdvisorProgressSummary | null;
  cohortName?: string | undefined;
}

export function CatchupBanner({ summary, cohortName }: CatchupBannerProps) {
  if (!summary || summary.pendingCatchupDays <= 0) {
    return null;
  }

  const targetHref = summary.nextRequiredDocumentId
    ? `/training/modules?documentId=${summary.nextRequiredDocumentId}`
    : '/training/calendar';

  return (
    <div className="mb-4 flex flex-col gap-3 rounded-xl border-2 border-[#D97706] bg-amber-50 p-4 text-amber-950 shadow-[4px_4px_0px_#0F172A] dark:border-amber-500/70 dark:bg-amber-950/40 dark:text-amber-100 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-2 border-[#D97706] bg-amber-200 text-amber-900 dark:border-amber-400 dark:bg-amber-900/60 dark:text-amber-200">
          <AlertTriangle className="h-5 w-5" aria-hidden />
        </span>
        <div>
          <p className="text-sm font-black uppercase tracking-wide">
            Modo Nivelación Activo {cohortName ? `· ${cohortName}` : ''}
          </p>
          <p className="mt-0.5 text-sm text-amber-900 dark:text-amber-200">
            Tienes <strong>{summary.pendingCatchupDays}</strong>{' '}
            {summary.pendingCatchupDays === 1 ? 'día pendiente' : 'días pendientes'} por nivelar.
            {summary.nextRequiredDayNumber
              ? ` Completa y aprueba el Día ${summary.nextRequiredDayNumber} para desbloquear el siguiente.`
              : ''}
          </p>
        </div>
      </div>

      <Link
        to={targetHref}
        className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border-2 border-atento-primary bg-[#E85A2A] px-4 py-2 text-xs font-black text-white shadow-[3px_3px_0px_#0F172A] transition hover:-translate-y-0.5"
      >
        <span>Continuar nivelación</span>
        <ArrowRight className="h-4 w-4" aria-hidden />
      </Link>
    </div>
  );
}
