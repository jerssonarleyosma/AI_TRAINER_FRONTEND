import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Lock,
  Play,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ComputedCalendarDay } from '../api/contracts';

interface TeamsCalendarGridProps {
  days: ComputedCalendarDay[];
  onSelectDay: (day: ComputedCalendarDay) => void;
}

const HOUR_START = 7;
const HOUR_END = 18;
const HOUR_HEIGHT = 28;
const weekdayNames = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

const blockColors: Record<ComputedCalendarDay['visualStatus'], string> = {
  completed:
    'border-l-4 border-l-emerald-500 border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-100',
  live_formador:
    'border-l-4 border-l-[#0D448C] border-blue-300 bg-blue-50 text-slate-900 dark:border-blue-600 dark:bg-blue-950/60 dark:text-blue-100',
  ai_autonomous:
    'border-l-4 border-l-[#E85A2A] border-orange-300 bg-orange-50 text-orange-950 dark:border-orange-600 dark:bg-orange-950/60 dark:text-orange-100',
  catch_up:
    'border-l-4 border-l-amber-500 border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-600 dark:bg-amber-950/60 dark:text-amber-100',
  locked_previous_day:
    'border-l-4 border-l-slate-400 border-slate-300 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300',
  locked_future:
    'border-l-4 border-l-slate-400 border-slate-300 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300',
};

function parseIsoDate(iso: string): Date {
  return new Date(`${iso}T12:00:00Z`);
}

function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function startOfWeekMonday(date: Date): Date {
  const day = date.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  return new Date(date.getTime() + diff * 86_400_000);
}

function timeToHours(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) + (m || 0) / 60;
}

export function TeamsCalendarGrid({ days, onSelectDay }: TeamsCalendarGridProps) {
  const initialAnchor = days[0]?.scheduledDate ?? toIsoDate(new Date());
  const [viewMode, setViewMode] = useState<'week' | 'month'>('month');
  const [anchorDate, setAnchorDate] = useState<string>(initialAnchor);

  const dayByDate = useMemo(() => {
    const map = new Map<string, ComputedCalendarDay>();
    for (const d of days) map.set(d.scheduledDate, d);
    return map;
  }, [days]);

  const todayIso = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
  }).format(new Date());

  const anchor = parseIsoDate(anchorDate);
  const weekStart = startOfWeekMonday(anchor);
  const weekDates = Array.from({ length: 7 }, (_, idx) =>
    new Date(weekStart.getTime() + idx * 86_400_000),
  );

  const monthStart = new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth(), 1, 12));
  const monthGridStart = startOfWeekMonday(monthStart);
  const monthCells = Array.from({ length: 35 }, (_, idx) =>
    new Date(monthGridStart.getTime() + idx * 86_400_000),
  );

  function shiftRange(direction: -1 | 1) {
    if (viewMode === 'week') {
      const next = new Date(anchor.getTime() + direction * 7 * 86_400_000);
      setAnchorDate(toIsoDate(next));
    } else {
      const next = new Date(
        Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth() + direction, 1, 12),
      );
      setAnchorDate(toIsoDate(next));
    }
  }

  const headerLabel =
    viewMode === 'week'
      ? `${toIsoDate(weekDates[0]!)}  —  ${toIsoDate(weekDates[6]!)}`
      : new Intl.DateTimeFormat('es-CO', {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(monthStart);

  const hours = Array.from(
    { length: HOUR_END - HOUR_START + 1 },
    (_, i) => HOUR_START + i,
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border-2 border-atento-primary bg-white shadow-[4px_4px_0px_#0F172A] dark:border-slate-700 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-atento-primary bg-slate-50 px-4 py-2.5 dark:border-slate-700 dark:bg-slate-800/80">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAnchorDate(todayIso)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-800 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
          >
            Hoy
          </button>
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              aria-label="Anterior"
              onClick={() => shiftRange(-1)}
              className="rounded-lg border border-slate-300 bg-white p-1 text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden />
            </button>
            <button
              type="button"
              aria-label="Siguiente"
              onClick={() => shiftRange(1)}
              className="rounded-lg border border-slate-300 bg-white p-1 text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
            >
              <ChevronRight className="h-4 w-4" aria-hidden />
            </button>
          </div>
          <span className="ml-1 font-mono text-xs font-black capitalize text-slate-800 dark:text-slate-100">
            {headerLabel}
          </span>
        </div>

        <div className="inline-flex rounded-lg border-2 border-atento-primary bg-white p-0.5 dark:border-slate-600 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setViewMode('week')}
            className={`rounded-md px-3 py-1 text-xs font-bold ${viewMode === 'week'
              ? 'bg-[#0D448C] text-white'
              : 'text-slate-700 dark:text-slate-300'
              }`}
          >
            Semana
          </button>
          <button
            type="button"
            onClick={() => setViewMode('month')}
            className={`rounded-md px-3 py-1 text-xs font-bold ${viewMode === 'month'
              ? 'bg-[#0D448C] text-white'
              : 'text-slate-700 dark:text-slate-300'
              }`}
          >
            Mes
          </button>
        </div>
      </div>

      {viewMode === 'week' ? (
        <div className="min-h-0 flex-1 overflow-auto">
          <div className="min-w-[780px]">
            <div className="grid grid-cols-[56px_repeat(7,minmax(0,1fr))] border-b border-slate-200 bg-slate-50/70 dark:border-slate-700 dark:bg-slate-900">
              <div className="border-r border-slate-200 p-2 text-[10px] font-bold text-slate-400 dark:border-slate-700">
                Hora
              </div>
              {weekDates.map((d, idx) => {
                const iso = toIsoDate(d);
                const isToday = iso === todayIso;
                return (
                  <div
                    key={iso}
                    className={`border-r border-slate-200 px-2 py-2 last:border-r-0 dark:border-slate-700 ${isToday ? 'bg-[#0D448C]/10 dark:bg-blue-950/40' : ''
                      }`}
                  >
                    <span
                      className={`block text-base font-black leading-none ${isToday
                        ? 'text-[#E85A2A]'
                        : 'text-slate-800 dark:text-slate-100'
                        }`}
                    >
                      {d.getUTCDate()}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {weekdayNames[idx]}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="relative grid grid-cols-[56px_repeat(7,minmax(0,1fr))]">
              <div className="border-r border-slate-200 dark:border-slate-700">
                {hours.map((h) => (
                  <div
                    key={h}
                    style={{ height: HOUR_HEIGHT }}
                    className="border-b border-slate-100 pr-1.5 pt-1 text-right font-mono text-[10px] font-semibold text-slate-400 dark:border-slate-800"
                  >
                    {String(h).padStart(2, '0')}:00
                  </div>
                ))}
              </div>

              {weekDates.map((d) => {
                const iso = toIsoDate(d);
                const dayEvent = dayByDate.get(iso);
                const startH = dayEvent
                  ? Math.max(HOUR_START, timeToHours(dayEvent.startTime))
                  : 0;
                const endH = dayEvent
                  ? Math.min(HOUR_END + 1, Math.max(startH + 1, timeToHours(dayEvent.endTime)))
                  : 0;
                const topPx = (startH - HOUR_START) * HOUR_HEIGHT + 2;
                const heightPx = Math.max(46, (endH - startH) * HOUR_HEIGHT - 4);

                return (
                  <div
                    key={iso}
                    className="relative border-r border-slate-200 last:border-r-0 dark:border-slate-700"
                  >
                    {hours.map((h) => (
                      <div
                        key={h}
                        style={{ height: HOUR_HEIGHT }}
                        className="border-b border-slate-100 dark:border-slate-800"
                      />
                    ))}

                    {dayEvent && (
                      <button
                        type="button"
                        onClick={() => onSelectDay(dayEvent)}
                        style={{ top: topPx, height: heightPx }}
                        className={`absolute right-1 left-1 flex flex-col justify-between overflow-hidden rounded-lg border p-2 text-left shadow-xs transition hover:brightness-95 ${blockColors[dayEvent.visualStatus]}`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-mono text-[10px] font-black uppercase">
                              Día {dayEvent.dayNumber}
                            </span>
                            {dayEvent.visualStatus === 'completed' && (
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                            )}
                            {dayEvent.visualStatus === 'ai_autonomous' && (
                              <Bot className="h-3.5 w-3.5 shrink-0" />
                            )}
                            {dayEvent.visualStatus === 'live_formador' && (
                              <Play className="h-3.5 w-3.5 shrink-0 fill-current text-[#0D448C] dark:text-blue-400" />
                            )}
                            {dayEvent.visualStatus === 'catch_up' && (
                              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                            )}
                            {!dayEvent.isUnlocked && (
                              <Lock className="h-3.5 w-3.5 shrink-0 text-red-600 dark:text-red-400" />
                            )}
                          </div>
                          <p className="mt-0.5 line-clamp-2 text-xs font-black leading-tight">
                            {dayEvent.title}
                          </p>
                          <p className="mt-0.5 font-mono text-[10px] opacity-80">
                            {dayEvent.startTime.slice(0, 5)}–{dayEvent.endTime.slice(0, 5)}
                          </p>
                        </div>
                        <span className="text-[10px] font-bold opacity-85">
                          {dayEvent.items.length === 0
                            ? 'Sin cursos'
                            : `${dayEvent.items.length} curso${dayEvent.items.length === 1 ? '' : 's'}`}
                        </span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid min-h-0 flex-1 grid-cols-7 grid-rows-[auto_repeat(5,minmax(0,1fr))] border-t border-slate-200 dark:border-slate-700">
          {weekdayNames.map((wd) => (
            <div
              key={wd}
              className="border-r border-b border-slate-200 bg-slate-50 px-2 py-1.5 text-center text-[11px] font-bold text-slate-600 last:border-r-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
            >
              {wd}
            </div>
          ))}
          {monthCells.map((cell) => {
            const iso = toIsoDate(cell);
            const dayEvent = dayByDate.get(iso);
            const isCurrentMonth = cell.getUTCMonth() === anchor.getUTCMonth();
            const isToday = iso === todayIso;
            const isLocked = dayEvent ? !dayEvent.isUnlocked : false;
            return (
              <div
                key={iso}
                className={`flex min-h-[82px] flex-col border-r border-b border-slate-200 p-1.5 last:border-r-0 dark:border-slate-700 ${
                  isToday
                    ? 'bg-orange-50/70 ring-2 ring-inset ring-[#E85A2A] dark:bg-orange-950/25'
                    : isCurrentMonth
                      ? 'bg-white dark:bg-slate-900'
                      : 'bg-slate-50/70 opacity-60 dark:bg-slate-950/60'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 font-mono text-[11px] font-black ${
                      isToday
                        ? 'bg-[#E85A2A] text-white'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {cell.getUTCDate()}
                  </span>
                  {isToday && (
                    <span className="rounded bg-[#E85A2A]/15 px-1.5 py-0.5 font-mono text-[9px] font-black uppercase text-[#E85A2A]">
                      Hoy
                    </span>
                  )}
                </div>
                {dayEvent && (
                  <button
                    type="button"
                    onClick={() => onSelectDay(dayEvent)}
                    className={`mt-1 flex flex-1 flex-col justify-between rounded-md border px-2 py-1.5 text-left transition hover:brightness-95 ${blockColors[dayEvent.visualStatus]}`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono text-[10px] font-black">
                          Día {dayEvent.dayNumber} · {dayEvent.startTime.slice(0, 5)}–{dayEvent.endTime.slice(0, 5)}
                        </span>
                        {isLocked ? (
                          <Lock
                            className="h-3.5 w-3.5 shrink-0 text-red-600 dark:text-red-400"
                            aria-hidden
                          />
                        ) : dayEvent.visualStatus === 'completed' ? (
                          <CheckCircle2
                            className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                            aria-hidden
                          />
                        ) : dayEvent.visualStatus === 'ai_autonomous' ? (
                          <Bot
                            className="h-3.5 w-3.5 shrink-0 text-[#E85A2A]"
                            aria-hidden
                          />
                        ) : (
                          <Play
                            className="h-3.5 w-3.5 shrink-0 fill-current text-[#0D448C] dark:text-blue-400"
                            aria-hidden
                          />
                        )}
                      </div>
                      {dayEvent.items.length > 0 ? (
                        <ul className="mt-1 space-y-0.5">
                          {dayEvent.items.slice(0, 2).map((item) => (
                            <li
                              key={item.id}
                              className="truncate text-[11px] font-bold leading-tight"
                            >
                              • {item.documentTitle}
                            </li>
                          ))}
                          {dayEvent.items.length > 2 && (
                            <li className="text-[10px] font-semibold opacity-80">
                              +{dayEvent.items.length - 2} más
                            </li>
                          )}
                        </ul>
                      ) : (
                        <span className="mt-1 block text-[10px] font-semibold opacity-75">
                          {isLocked ? 'Bloqueado' : 'Sin cursos'}
                        </span>
                      )}
                    </div>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
