import {
  Bot,
  CalendarDays,
  CheckCircle2,
  Clock,
  ExternalLink,
  Lock,
  Radio,
  X,
} from 'lucide-react';
import { Link } from 'react-router';
import type { ComputedCalendarDay } from '../api/contracts';

interface CohortDayDetailModalProps {
  day: ComputedCalendarDay | null;
  onClose: () => void;
}

export function CohortDayDetailModal({ day, onClose }: CohortDayDetailModalProps) {
  if (!day) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`Detalle del Día ${day.dayNumber}`}
    >
      <div className="w-full max-w-xl rounded-2xl border-2 border-atento-primary bg-white p-5 shadow-[6px_6px_0px_#0F172A] dark:border-slate-600 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-700">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-[#0D448C] px-2.5 py-0.5 font-mono text-xs font-bold text-white">
                Día {day.dayNumber}
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <CalendarDays className="h-3.5 w-3.5" aria-hidden />
                {day.scheduledDate}
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <Clock className="h-3.5 w-3.5" aria-hidden />
                {day.startTime.slice(0, 5)} – {day.endTime.slice(0, 5)}
              </span>
            </div>
            <h2 className="mt-2 text-lg font-black text-slate-900 dark:text-slate-100">
              {day.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar detalle del día"
            className="rounded-lg border border-slate-300 p-1.5 text-slate-600 hover:bg-slate-100 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {day.isAiEnabled ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-100 px-3 py-1 text-xs font-bold text-orange-800 dark:bg-orange-950/60 dark:text-orange-300">
              <Bot className="h-3.5 w-3.5" aria-hidden />
              Modo Autónomo AI Trainer habilitado
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 px-3 py-1 text-xs font-bold text-blue-900 dark:bg-blue-950/60 dark:text-blue-200">
              <Radio className="h-3.5 w-3.5" aria-hidden />
              Jornada con Formador en vivo
            </span>
          )}
          {!day.isUnlocked && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-200 px-3 py-1 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              <Lock className="h-3.5 w-3.5" aria-hidden />
              {day.blockingDayNumber
                ? `Bloqueado: aprueba el Día ${day.blockingDayNumber}`
                : 'Día futuro bloqueado'}
            </span>
          )}
        </div>

        {day.notes && (
          <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Notas del formador
            </p>
            <p className="mt-1 whitespace-pre-line">{day.notes}</p>
          </div>
        )}

        <div className="mt-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Cursos y evaluaciones del día ({day.items.length})
          </h3>
          {day.items.length === 0 ? (
            <p className="mt-2 rounded-lg border border-dashed border-slate-300 p-3 text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
              Aún no hay cursos asignados a este día.
            </p>
          ) : (
            <ul className="mt-2 space-y-2">
              {day.items.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      {item.passed ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#E85A2A]" />
                      )}
                      <p className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                        {item.documentTitle}
                      </p>
                    </div>
                    <p className="mt-0.5 pl-6 text-xs text-slate-500 dark:text-slate-400">
                      {item.passed
                        ? `Aprobado (nota: ${item.bestGrade ?? '—'}/10)`
                        : item.latestExamStatus === 'pending_review'
                          ? 'En revisión por tu formador'
                          : `Requiere examen aprobado (≥ ${item.passingGrade}/10)`}
                    </p>
                  </div>

                  {item.canAccess ? (
                    <Link
                      to={`/training/modules?documentId=${item.documentId}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border-2 border-atento-primary bg-[#0D448C] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#0B3875]"
                    >
                      <span>Abrir curso</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                    </Link>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-500 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-400">
                      <Lock className="h-3.5 w-3.5" aria-hidden />
                      Bloqueado
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
