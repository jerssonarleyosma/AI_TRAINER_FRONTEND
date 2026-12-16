import { useState, type ReactNode } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type { TrainingLesson } from '../api/contracts';

export function LessonStudyCard({
  lesson,
  index,
  total,
  onPrevious,
  onNext,
  examSlot,
}: {
  lesson: TrainingLesson;
  index: number;
  total: number;
  onPrevious: () => void;
  onNext: () => void;
  examSlot?: ReactNode;
}) {
  const [expandedScript, setExpandedScript] = useState(false);
  const isLongScript = lesson.mentorScript.length > 320;

  return (
    <article className="flex h-full min-h-0 flex-col justify-between overflow-hidden rounded-2xl border-2 border-atento-primary bg-white shadow-[5px_5px_0px_#0F172A] dark:bg-[#111827]">
      {/* Nivel 1: Cabecera visual compacta */}
      <header className="shrink-0 border-b-2 border-atento-primary bg-[#F4F7FB] px-4 py-2.5 dark:bg-[#1E293B]">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-atento-secondary">
            Lección {String(index + 1).padStart(2, '0')} /{' '}
            {String(total).padStart(2, '0')}
          </span>
          <span className="rounded-full border border-atento-primary bg-[#DBEAFE] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#0D448C] dark:bg-[#1E3A8A]/50 dark:text-[#BFDBFE]">
            {lesson.estimatedMinutes} min
          </span>
        </div>
        <h3 className="mt-1 truncate text-lg font-black text-atento-primary">
          {lesson.title}
        </h3>
        <p className="truncate text-xs text-text-secondary">{lesson.summary}</p>
      </header>

      {/* Nivel 2: Contenido visual escaneable con scroll interno */}
      <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto p-4 sm:p-5">
        <section className="rounded-xl border-2 border-atento-primary bg-[#F8FAFC] p-3.5 dark:bg-[#0F172A]">
          <div className="flex items-center justify-between gap-2">
            <h4 className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.06em] text-atento-secondary">
              <BookOpenCheck className="h-4 w-4" aria-hidden />
              Resumen clave
            </h4>
            {isLongScript && (
              <button
                type="button"
                onClick={() => setExpandedScript((prev) => !prev)}
                className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-atento-secondary hover:underline"
              >
                {expandedScript ? (
                  <>
                    Ver menos <ChevronUp className="h-3 w-3" aria-hidden />
                  </>
                ) : (
                  <>
                    Leer completo{' '}
                    <ChevronDown className="h-3 w-3" aria-hidden />
                  </>
                )}
              </button>
            )}
          </div>
          <div
            className={`mt-2 whitespace-pre-wrap text-xs leading-relaxed text-atento-primary sm:text-sm ${
              !expandedScript && isLongScript ? 'line-clamp-4' : ''
            }`}
          >
            {lesson.mentorScript}
          </div>
        </section>

        <div className="grid grid-cols-1 gap-3">
          <section className="rounded-xl border-2 border-atento-primary bg-[#ECFDF5] p-3.5 dark:bg-[#064E3B]/35">
            <h4 className="flex items-center gap-1.5 text-xs font-black uppercase tracking-[0.05em] text-[#166534] dark:text-[#86EFAC]">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden />
              Puntos clave
            </h4>
            <ul className="mt-2 space-y-1.5 text-xs leading-snug text-atento-primary">
              {lesson.keyPoints.map((point) => (
                <li key={point} className="flex items-start gap-1.5">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#166534] dark:bg-[#86EFAC]" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-xl border-2 border-atento-primary bg-[#FFF1E9] p-3.5 dark:bg-[#E85A2A]/15">
            <h4 className="flex items-center gap-1.5 text-xs font-black uppercase tracking-[0.05em] text-[#B93812] dark:text-[#FDBA9A]">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden />
              Alertas
            </h4>
            <ul className="mt-2 space-y-1.5 text-xs leading-snug text-atento-primary">
              {lesson.criticalErrors.map((criticalError) => (
                <li key={criticalError} className="flex items-start gap-1.5">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#E85A2A]" />
                  <span>{criticalError}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      {/* Nivel 3: Barra inferior fija con Container Queries */}
      <footer className="flex shrink-0 flex-nowrap items-center justify-between gap-1.5 overflow-hidden border-t-2 border-atento-primary bg-white px-3 py-2.5 @container dark:bg-[#111827]">
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onPrevious}
            disabled={index === 0}
            title="Lección anterior"
            aria-label="Lección anterior"
            className="inline-flex min-h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border-2 border-atento-primary bg-white px-2 py-1.5 text-xs font-bold text-atento-primary shadow-[2px_2px_0px_#0F172A] disabled:opacity-40 dark:bg-[#1E293B] @md:px-3"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
            <span className="@md:hidden">Ant.</span>
            <span className="hidden @md:inline">Anterior</span>
          </button>
          <button
            type="button"
            onClick={onNext}
            disabled={index === total - 1}
            className="inline-flex min-h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border-2 border-atento-primary bg-[#0D448C] px-2 py-1.5 text-xs font-bold text-white shadow-[2px_2px_0px_#0F172A] disabled:opacity-40 @md:px-3"
          >
            <span className="@md:hidden">Sig.</span>
            <span className="hidden @md:inline">Siguiente</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </button>
        </div>

        {examSlot}
      </footer>
    </article>
  );
}
