import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, CalendarRange, Plus, Users } from 'lucide-react';
import { ActionToast, type ToastFeedback } from '../../../shared/ui/ActionToast';
import { PageHeader } from '../../../shared/ui/PageHeader';
import { StatusNotice } from '../../../shared/ui/StatusNotice';
import { StyledSelect } from '../../../shared/ui/StyledSelect';
import { createTrainingApi } from '../../training/api/training-api';
import type { TrainingDocument } from '../../training/api/contracts';
import { createCohortsApi } from '../api/cohorts-api';
import type {
  AdvisorProgressSummary,
  Campaign,
  Cohort,
  ComputedCalendarDay,
  DirectoryUser,
} from '../api/contracts';
import { CohortAdvisorsPanel } from '../components/CohortAdvisorsPanel';
import { CohortDayEditorCard } from '../components/CohortDayEditorCard';

const cohortsApi = createCohortsApi();
const trainingApi = createTrainingApi();

export function CohortManagerPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [asesores, setAsesores] = useState<DirectoryUser[]>([]);
  const [docs, setDocs] = useState<TrainingDocument[]>([]);
  const [selectedCohortId, setSelectedCohortId] = useState('');
  const [days, setDays] = useState<ComputedCalendarDay[]>([]);
  const [selectedDayId, setSelectedDayId] = useState('');
  const [advisors, setAdvisors] = useState<AdvisorProgressSummary[]>([]);
  const [activeTab, setActiveTab] = useState<'schedule' | 'advisors'>('schedule');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastFeedback | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const [campaignId, setCampaignId] = useState('');
  const [cohortName, setCohortName] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [defaultStartTime, setDefaultStartTime] = useState('08:00');
  const [defaultEndTime, setDefaultEndTime] = useState('17:00');
  const [includeWeekends, setIncludeWeekends] = useState(false);

  function notify(tone: 'success' | 'error', text: string) {
    setToast({ id: Date.now(), tone, text });
  }

  const loadBase = useCallback(async (targetCampaignId?: string) => {
    try {
      const [campRes, cohRes, docsRes, asesRes] = await Promise.all([
        cohortsApi.listCampaigns(),
        cohortsApi.listCohorts(),
        trainingApi.listDocuments(),
        targetCampaignId
          ? cohortsApi.listAsesores(undefined, targetCampaignId)
          : Promise.resolve(null),
      ]);
      setCampaigns(campRes.data.campaigns);
      setCohorts(cohRes.data.cohorts);
      setDocs(docsRes.data.documents);
      if (asesRes) setAsesores(asesRes.data.users);
      setSelectedCohortId((prev) => prev || cohRes.data.cohorts[0]?.id || '');
      setCampaignId((prev) => prev || campRes.data.campaigns[0]?.id || '');
      setError(null);
    } catch {
      setError('No se pudo cargar la información de grupos y campañas.');
    }
  }, []);

  const loadCohortDetails = useCallback(async (id: string) => {
    if (!id) return;
    try {
      const [calRes, progRes] = await Promise.all([
        cohortsApi.getCalendar(id),
        cohortsApi.getProgress(id),
      ]);
      setDays(calRes.data.days);
      setSelectedDayId((prev) =>
        calRes.data.days.some((d) => d.id === prev)
          ? prev
          : calRes.data.days[0]?.id || '',
      );
      setAdvisors(progRes.data.advisors);
      setError(null);
    } catch {
      setError('No se pudo cargar el cronograma del grupo seleccionado.');
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.all([
      cohortsApi.listCampaigns(controller.signal),
      cohortsApi.listCohorts(controller.signal),
      trainingApi.listDocuments(controller.signal),
    ])
      .then(([campRes, cohRes, docsRes]) => {
        setCampaigns(campRes.data.campaigns);
        setCohorts(cohRes.data.cohorts);
        setDocs(docsRes.data.documents);
        setSelectedCohortId((prev) => prev || cohRes.data.cohorts[0]?.id || '');
        setCampaignId((prev) => prev || campRes.data.campaigns[0]?.id || '');
        setError(null);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setError('No se pudo cargar la información de grupos y campañas.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!selectedCohortId) return;
    const controller = new AbortController();
    void Promise.all([
      cohortsApi.getCalendar(selectedCohortId, controller.signal),
      cohortsApi.getProgress(selectedCohortId, controller.signal),
    ])
      .then(([calRes, progRes]) => {
        setDays(calRes.data.days);
        setSelectedDayId((prev) =>
          calRes.data.days.some((d) => d.id === prev)
            ? prev
            : calRes.data.days[0]?.id || '',
        );
        setAdvisors(progRes.data.advisors);
        setError(null);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setError('No se pudo cargar el cronograma del grupo seleccionado.');
        }
      });
    return () => controller.abort();
  }, [selectedCohortId]);

  const activeCampaignId =
    cohorts.find((c) => c.id === selectedCohortId)?.campaignId ?? '';

  useEffect(() => {
    if (!activeCampaignId) return;
    const controller = new AbortController();
    void cohortsApi
      .listAsesores(controller.signal, activeCampaignId)
      .then((asesRes) => {
        setAsesores(asesRes.data.users);
      })
      .catch(() => {
        // Mantiene la lista previa si falla o se cancela la recarga
      });
    return () => controller.abort();
  }, [activeCampaignId]);

  async function handleCreateCohort(event: React.FormEvent) {
    event.preventDefault();
    if (!campaignId || !cohortName.trim() || !startDate || !endDate) return;
    setError(null);
    try {
      const res = await cohortsApi.createCohort({
        campaignId,
        name: cohortName.trim(),
        startDate,
        endDate,
        defaultStartTime,
        defaultEndTime,
        includeWeekends,
        status: 'active',
      });
      setCohortName('');
      setShowCreate(false);
      await loadBase();
      setSelectedCohortId(res.data.cohort.id);
      notify('success', 'Grupo de formación y cronograma creados.');
    } catch {
      notify('error', 'No se pudo crear el grupo. Revisa el rango de fechas (máx. 90 días).');
    }
  }

  const activeDay = days.find((d) => d.id === selectedDayId) ?? days[0] ?? null;
  const activeCohort = cohorts.find((c) => c.id === selectedCohortId) ?? null;

  return (
    <div className="space-y-4">
      <PageHeader
        icon={CalendarRange}
        title="Grupos de formación"
        subtitle="Crea grupos por campaña, configura horarios día a día e inscribe asesores."
        actions={
          <button
            type="button"
            onClick={() => setShowCreate((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg border-2 border-atento-primary bg-[#E85A2A] px-3.5 py-2 text-xs font-bold text-white shadow-[2px_2px_0px_#0F172A]"
          >
            <Plus className="h-4 w-4" aria-hidden />
            <span>Nuevo Grupo</span>
          </button>
        }
      />

      {error && (
        <StatusNotice title="Error" tone="error">
          {error}
        </StatusNotice>
      )}

      {showCreate && (
        <form
          onSubmit={(e) => void handleCreateCohort(e)}
          className="grid grid-cols-1 gap-3 rounded-2xl border-2 border-atento-primary bg-white p-4 shadow-[4px_4px_0px_#0F172A] dark:border-slate-700 dark:bg-slate-900 md:grid-cols-12"
        >
          <label className="flex flex-col gap-1 md:col-span-3">
            <span className="text-[11px] font-bold text-slate-500">Campaña</span>
            <StyledSelect
              aria-label="Campaña del grupo"
              value={campaignId}
              onChange={(e) => setCampaignId(e.target.value)}
              required
            >
              <option value="">Campaña...</option>
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </StyledSelect>
          </label>
          <label className="flex flex-col gap-1 md:col-span-3">
            <span className="text-[11px] font-bold text-slate-500">Nombre del grupo</span>
            <input
              type="text"
              value={cohortName}
              onChange={(e) => setCohortName(e.target.value)}
              placeholder="Ej. Grupo 12 - Diciembre 2026"
              required
              className="rounded-lg border-2 border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            />
          </label>
          <label className="flex flex-col gap-1 md:col-span-2">
            <span className="text-[11px] font-bold text-slate-500">Fecha inicio</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              required
              className="rounded-lg border-2 border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            />
          </label>
          <label className="flex flex-col gap-1 md:col-span-2">
            <span className="text-[11px] font-bold text-slate-500">Fecha fin</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              required
              className="rounded-lg border-2 border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            />
          </label>
          <label className="flex flex-col gap-1 md:col-span-1">
            <span className="text-[11px] font-bold text-slate-500">Hora inicio</span>
            <input
              type="time"
              value={defaultStartTime}
              onChange={(e) => setDefaultStartTime(e.target.value)}
              className="rounded-lg border-2 border-slate-300 bg-white px-2 py-1.5 text-xs font-bold text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            />
          </label>
          <label className="flex flex-col gap-1 md:col-span-1">
            <span className="text-[11px] font-bold text-slate-500">Hora fin</span>
            <input
              type="time"
              value={defaultEndTime}
              onChange={(e) => setDefaultEndTime(e.target.value)}
              className="rounded-lg border-2 border-slate-300 bg-white px-2 py-1.5 text-xs font-bold text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            />
          </label>
          <div className="flex flex-wrap items-center justify-between gap-2 md:col-span-12">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={includeWeekends}
                onChange={(e) => setIncludeWeekends(e.target.checked)}
                className="h-4 w-4 accent-[#E85A2A]"
              />
              Incluir fines de semana (sábado y domingo)
            </label>
            <button
              type="submit"
              className="rounded-lg border-2 border-atento-primary bg-[#0D448C] px-4 py-1.5 text-xs font-bold text-white shadow-[2px_2px_0px_#0F172A]"
            >
              Crear grupo y generar días
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-atento-primary bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
        <div className="flex min-w-[260px] flex-1 items-center gap-2">
          <span className="text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
            Grupo:
          </span>
          <StyledSelect
            aria-label="Grupo activo"
            value={selectedCohortId}
            onChange={(e) => setSelectedCohortId(e.target.value)}
            wrapperClassName="min-w-[220px] flex-1"
            className="text-sm"
          >
            {loading && cohorts.length === 0 && (
              <option value="">Cargando grupos...</option>
            )}
            {!loading && cohorts.length === 0 && (
              <option value="">Sin grupos disponibles</option>
            )}
            {cohorts.map((cohort) => (
              <option key={cohort.id} value={cohort.id}>
                {cohort.name} · {cohort.campaignName} ({cohort.startDate} → {cohort.endDate})
              </option>
            ))}
          </StyledSelect>
        </div>

        {selectedCohortId && (
          <div className="inline-flex rounded-lg border-2 border-atento-primary bg-slate-100 p-0.5 dark:border-slate-600 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setActiveTab('schedule')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-bold ${activeTab === 'schedule'
                ? 'bg-[#0D448C] text-white'
                : 'text-slate-700 dark:text-slate-300'
                }`}
            >
              <CalendarDays className="h-3.5 w-3.5" aria-hidden />
              <span>Cronograma ({days.length} días)</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('advisors')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-bold ${activeTab === 'advisors'
                ? 'bg-[#0D448C] text-white'
                : 'text-slate-700 dark:text-slate-300'
                }`}
            >
              <Users className="h-3.5 w-3.5" aria-hidden />
              <span>Asesores ({advisors.length})</span>
            </button>
          </div>
        )}
      </div>

      {selectedCohortId && activeTab === 'schedule' && (
        <div className="space-y-3">
          <div className="flex gap-2 overflow-x-auto pb-1">
            {days.map((day) => {
              const isSelected = activeDay?.id === day.id;
              return (
                <button
                  key={day.id}
                  type="button"
                  onClick={() => setSelectedDayId(day.id)}
                  className={`flex shrink-0 flex-col items-start rounded-xl border-2 px-3 py-2 text-left transition ${isSelected
                    ? 'border-atento-primary bg-[#E85A2A] text-white shadow-[2px_2px_0px_#0F172A]'
                    : 'border-slate-300 bg-white text-slate-800 hover:border-[#0D448C] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                    }`}
                >
                  <span className="font-mono text-xs font-black">
                    Día {day.dayNumber}
                  </span>
                  <span className="text-[10px] opacity-85">
                    {day.scheduledDate.slice(5)} · {day.items.length} curso{day.items.length === 1 ? '' : 's'}
                  </span>
                </button>
              );
            })}
          </div>

          {activeDay && (
            <CohortDayEditorCard
              key={activeDay.id}
              day={activeDay}
              publishedDocs={docs}
              onToggleAi={async (dayId, nextValue) => {
                await cohortsApi.updateDay(selectedCohortId, dayId, {
                  isAiEnabled: nextValue,
                });
                await loadCohortDetails(selectedCohortId);
                notify(
                  'success',
                  nextValue
                    ? 'Modo Autónomo IA habilitado para este día.'
                    : 'Modo Autónomo IA desactivado.',
                );
              }}
              onToggleFuture={async (dayId, nextValue) => {
                await cohortsApi.updateDay(selectedCohortId, dayId, {
                  isFutureUnlocked: nextValue,
                });
                await loadCohortDetails(selectedCohortId);
                notify(
                  'success',
                  nextValue
                    ? 'Acceso anticipado activado.'
                    : 'Acceso anticipado desactivado.',
                );
              }}
              onUpdateMeta={async (dayId, patch) => {
                await cohortsApi.updateDay(selectedCohortId, dayId, patch);
                await loadCohortDetails(selectedCohortId);
                notify('success', 'Día y horario actualizados.');
              }}
              onAddItem={async (dayId, documentId, order) => {
                await cohortsApi.addDayItem(selectedCohortId, dayId, {
                  documentId,
                  itemOrder: order,
                  isRequired: true,
                });
                await loadCohortDetails(selectedCohortId);
                notify('success', 'Curso vinculado al día.');
              }}
              onRemoveItem={async (dayId, itemId) => {
                await cohortsApi.removeDayItem(selectedCohortId, dayId, itemId);
                await loadCohortDetails(selectedCohortId);
                notify('success', 'Curso desvinculado del día.');
              }}
            />
          )}
        </div>
      )}

      {selectedCohortId && activeTab === 'advisors' && activeCohort && (
        <CohortAdvisorsPanel
          cohort={activeCohort}
          allAdvisors={asesores}
          enrolledAdvisors={advisors}
          onBulkEnroll={async (asesorIds, entryDate) => {
            try {
              await cohortsApi.bulkEnrollAdvisors(selectedCohortId, {
                asesorIds,
                ...(entryDate ? { entryDate } : {}),
              });
              await loadCohortDetails(selectedCohortId);
              notify('success', `${asesorIds.length} asesor(es) inscritos en el grupo.`);
            } catch (err) {
              notify('error', 'No se pudo inscribir a los asesores.');
              throw err;
            }
          }}
          onCreateAdvisor={async (input) => {
            try {
              const res = await cohortsApi.createAdvisor({
                ...input,
                campaignId: activeCohort.campaignId,
              });
              setAsesores((prev) =>
                prev.some((u) => u.id === res.data.user.id) ? prev : [...prev, res.data.user],
              );
              await cohortsApi.enrollAdvisor(selectedCohortId, {
                asesorId: res.data.user.id,
              });
              await Promise.all([
                loadBase(activeCohort.campaignId),
                loadCohortDetails(selectedCohortId),
              ]);
              notify('success', `Asesor ${input.email} creado e inscrito en el grupo.`);
            } catch (err) {
              notify(
                'error',
                err instanceof Error ? err.message : 'No se pudo crear el asesor.',
              );
            }
          }}
        />
      )}

      <ActionToast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
