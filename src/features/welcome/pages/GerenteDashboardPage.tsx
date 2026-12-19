import { useEffect, useState } from 'react';
import { Briefcase, CalendarRange, Layers, TrendingUp } from 'lucide-react';
import { Link } from 'react-router';
import { PageHeader } from '../../../shared/ui/PageHeader';
import { StatusNotice } from '../../../shared/ui/StatusNotice';
import { createCohortsApi } from '../../cohorts/api/cohorts-api';
import type { Campaign, Cohort } from '../../cohorts/api/contracts';
import {
  DashboardOverview,
  type DashboardActivityRow,
  type DashboardMetric,
} from '../components/DashboardOverview';

const cohortsApi = createCohortsApi();

export function GerenteDashboardPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.all([
      cohortsApi.listCampaigns(controller.signal),
      cohortsApi.listCohorts(controller.signal),
    ])
      .then(([campRes, cohRes]) => {
        setCampaigns(campRes.data.campaigns);
        setCohorts(cohRes.data.cohorts);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, []);

  const activeCampaigns = campaigns.filter((c) => c.isActive).length;
  const activeCohorts = cohorts.filter((c) => c.status === 'active').length;
  const completedCohorts = cohorts.filter((c) => c.status === 'completed').length;
  const completionRate =
    cohorts.length > 0 ? `${Math.round((completedCohorts / cohorts.length) * 100)}%` : '0%';

  const metrics: DashboardMetric[] = [
    {
      label: 'Campañas activas',
      value: loading ? '…' : String(activeCampaigns),
      caption: `${campaigns.length} campañas registradas en total`,
      icon: Briefcase,
    },
    {
      label: 'Grupos en curso',
      value: loading ? '…' : String(activeCohorts),
      caption: `${cohorts.length} líneas de tiempo creadas`,
      icon: Layers,
    },
    {
      label: 'Tasa de cierre',
      value: loading ? '…' : completionRate,
      caption: `${completedCohorts} grupos finalizados`,
      icon: TrendingUp,
    },
  ];

  const activityRows: DashboardActivityRow[] = cohorts.slice(0, 5).map((cohort) => ({
    name: `${cohort.name} (${cohort.campaignName})`,
    detail: `${cohort.startDate} → ${cohort.endDate}`,
    status: cohort.status === 'active' ? 'EN CURSO' : cohort.status === 'completed' ? 'COMPLETADA' : 'BORRADOR',
  }));

  return (
    <>
      <PageHeader
        icon={Briefcase}
        title="Panel de Gerencia"
        subtitle="Supervisa campañas activas, asignación de formadores y avance de grupos."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link
              to="/campaigns"
              className="inline-flex items-center gap-1.5 rounded-lg border-2 border-atento-primary bg-[#0D448C] px-3 py-1.5 text-xs font-bold text-white shadow-[2px_2px_0px_#0F172A]"
            >
              <Briefcase className="h-3.5 w-3.5" aria-hidden />
              Campañas
            </Link>
            <Link
              to="/cohorts"
              className="inline-flex items-center gap-1.5 rounded-lg border-2 border-atento-primary bg-[#E85A2A] px-3 py-1.5 text-xs font-bold text-white shadow-[2px_2px_0px_#0F172A]"
            >
              <CalendarRange className="h-3.5 w-3.5" aria-hidden />
              Grupos de formación
            </Link>
          </div>
        }
      />

      {error && (
        <div className="mb-4">
          <StatusNotice title="No se pudo cargar el resumen de gerencia" tone="error">
            Verifica tu conexión o recarga la página.
          </StatusNotice>
        </div>
      )}

      <DashboardOverview
        role="gerente"
        metrics={metrics}
        activityTitle="Grupos recientes"
        activityRows={
          activityRows.length > 0
            ? activityRows
            : [
              {
                name: 'Sin grupos registrados',
                detail: 'Crea una campaña y asigna un formador para iniciar un grupo.',
                status: 'PENDIENTE',
              },
            ]
        }
      />
    </>
  );
}
