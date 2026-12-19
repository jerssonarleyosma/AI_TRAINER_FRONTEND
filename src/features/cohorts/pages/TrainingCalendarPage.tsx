import { useEffect, useState } from 'react';
import { CalendarDays, Lock } from 'lucide-react';
import { PageHeader } from '../../../shared/ui/PageHeader';
import { StatusNotice } from '../../../shared/ui/StatusNotice';
import { StyledSelect } from '../../../shared/ui/StyledSelect';
import { createCohortsApi } from '../api/cohorts-api';
import type {
  AdvisorProgressSummary,
  Cohort,
  ComputedCalendarDay,
} from '../api/contracts';
import { CatchupBanner } from '../components/CatchupBanner';
import { CohortDayDetailModal } from '../components/CohortDayDetailModal';
import { TeamsCalendarGrid } from '../components/TeamsCalendarGrid';

const cohortsApi = createCohortsApi();

export function TrainingCalendarPage() {
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [selectedCohortId, setSelectedCohortId] = useState('');
  const [days, setDays] = useState<ComputedCalendarDay[]>([]);
  const [summary, setSummary] = useState<AdvisorProgressSummary | null>(null);
  const [activeDay, setActiveDay] = useState<ComputedCalendarDay | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void cohortsApi
      .listCohorts(controller.signal)
      .then((res) => {
        setCohorts(res.data.cohorts);
        if (res.data.cohorts[0]) {
          setSelectedCohortId(res.data.cohorts[0].id);
        } else {
          setLoading(false);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setError('No se pudieron cargar tus grupos de capacitación.');
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!selectedCohortId) return;
    const controller = new AbortController();
    void cohortsApi
      .getCalendar(selectedCohortId, controller.signal)
      .then((res) => {
        setDays(res.data.days);
        setSummary(res.data.summary);
        setError(null);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setError('No se pudo cargar el calendario del grupo.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [selectedCohortId]);

  const currentCohort = cohorts.find((c) => c.id === selectedCohortId);

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <PageHeader
        icon={CalendarDays}
        title="Calendario de Capacitación"
        subtitle="Agenda semanal y mensual de jornadas en vivo y sesiones autónomas con AI Trainer."
      />

      {error && (
        <StatusNotice title="Atención" tone="error">
          {error}
        </StatusNotice>
      )}

      <CatchupBanner summary={summary} cohortName={currentCohort?.name} />

      {cohorts.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-atento-primary bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
          <StyledSelect
            aria-label="Seleccionar grupo de capacitación"
            value={selectedCohortId}
            onChange={(e) => setSelectedCohortId(e.target.value)}
            wrapperClassName="min-w-[240px] flex-1"
            className="text-sm"
          >
            {cohorts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} · {c.campaignName}
              </option>
            ))}
          </StyledSelect>

          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Completado
            </span>
            <span className="inline-flex items-center gap-1 text-[#0D448C] dark:text-blue-400">
              <span className="h-2.5 w-2.5 rounded-full bg-[#0D448C]" /> En vivo
            </span>
            <span className="inline-flex items-center gap-1 text-[#E85A2A]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#E85A2A]" /> AI Trainer
            </span>
            <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Catch-up
            </span>
            <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400">
              <Lock className="h-3 w-3" /> Bloqueado
            </span>
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex flex-1 items-center justify-center rounded-2xl border-2 border-slate-200 bg-white p-8 text-sm font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
          Cargando calendario de capacitación...
        </div>
      ) : days.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
          No tienes días programados en un grupo activo todavía.
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">
          <TeamsCalendarGrid
            key={selectedCohortId}
            days={days}
            onSelectDay={setActiveDay}
          />
        </div>
      )}

      <CohortDayDetailModal day={activeDay} onClose={() => setActiveDay(null)} />
    </div>
  );
}
