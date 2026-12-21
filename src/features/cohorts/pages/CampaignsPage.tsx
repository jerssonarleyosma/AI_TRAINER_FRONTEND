import { useCallback, useEffect, useState } from 'react';
import { Briefcase, Pencil, Plus, Trash2, UserMinus, UserPlus } from 'lucide-react';
import { PageHeader } from '../../../shared/ui/PageHeader';
import { StatusNotice } from '../../../shared/ui/StatusNotice';
import { StyledSelect } from '../../../shared/ui/StyledSelect';
import { useSession } from '../../auth/session/use-session';
import { createCohortsApi } from '../api/cohorts-api';
import type { Campaign, DirectoryUser } from '../api/contracts';

const cohortsApi = createCohortsApi();

function formatUserName(user: DirectoryUser): string {
  const full = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
  return full || user.id.slice(0, 8);
}

export function CampaignsPage() {
  const { state: session } = useSession();
  const isAdmin =
    session.status === 'authenticated' && session.user.roles.includes('admin');
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [formadores, setFormadores] = useState<DirectoryUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [selectedFormadorByCampaign, setSelectedFormadorByCampaign] = useState<
    Record<string, string>
  >({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [campaignsRes, formadoresRes] = await Promise.all([
        cohortsApi.listCampaigns(),
        cohortsApi.listFormadores(),
      ]);
      setCampaigns(campaignsRes.data.campaigns);
      setFormadores(formadoresRes.data.users);
      setError(null);
    } catch {
      setError('No se pudieron cargar las campañas ni el directorio de formadores.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.all([
      cohortsApi.listCampaigns(controller.signal),
      cohortsApi.listFormadores(controller.signal),
    ])
      .then(([campaignsRes, formadoresRes]) => {
        setCampaigns(campaignsRes.data.campaigns);
        setFormadores(formadoresRes.data.users);
        setError(null);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setError('No se pudieron cargar las campañas ni el directorio de formadores.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  async function handleCreateCampaign(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setError(null);
    try {
      await cohortsApi.createCampaign({
        name: name.trim(),
        description: description.trim() || null,
      });
      setName('');
      setDescription('');
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo crear la campaña. Verifica que el nombre no esté repetido.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(campaign: Campaign) {
    try {
      await cohortsApi.updateCampaign(campaign.id, { isActive: !campaign.isActive });
      await loadData();
    } catch {
      setError('No se pudo actualizar el estado de la campaña.');
    }
  }

  async function handleAssignFormador(campaignId: string) {
    const formadorId = selectedFormadorByCampaign[campaignId];
    if (!formadorId) return;
    try {
      await cohortsApi.assignFormador(campaignId, formadorId);
      setSelectedFormadorByCampaign((prev) => ({ ...prev, [campaignId]: '' }));
      await loadData();
    } catch {
      setError('No se pudo asignar el formador a la campaña.');
    }
  }

  async function handleRemoveFormador(campaignId: string, formadorId: string) {
    try {
      await cohortsApi.removeFormador(campaignId, formadorId);
      await loadData();
    } catch {
      setError('No se pudo quitar el formador de la campaña.');
    }
  }

  async function handleSaveEdit(campaignId: string) {
    if (!editName.trim()) return;
    try {
      await cohortsApi.updateCampaign(campaignId, {
        name: editName.trim(),
        description: editDescription.trim() || null,
      });
      setEditingId(null);
      await loadData();
    } catch {
      setError('No se pudo actualizar la campaña.');
    }
  }

  async function handleDeleteCampaign(campaign: Campaign) {
    if (
      !window.confirm(
        `¿Eliminar la campaña "${campaign.name}" y sus grupos asociados?`,
      )
    ) {
      return;
    }
    try {
      await cohortsApi.deleteCampaign(campaign.id);
      await loadData();
    } catch {
      setError('No se pudo eliminar la campaña.');
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        icon={Briefcase}
        title="Gestión de Campañas"
        subtitle={
          isAdmin
            ? 'Crea campañas operativas y asigna gerentes y formadores responsables.'
            : 'Gestiona formadores y grupos dentro de tus campañas asignadas.'
        }
      />

      {error && (
        <StatusNotice title="Atención" tone="error">
          {error}
        </StatusNotice>
      )}

      {isAdmin && (
        <form
          onSubmit={(e) => void handleCreateCampaign(e)}
          className="rounded-2xl border-2 border-atento-primary bg-white p-4 shadow-[4px_4px_0px_#0F172A] dark:border-slate-700 dark:bg-slate-900"
        >
          <h2 className="text-sm font-black uppercase tracking-wider text-slate-800 dark:text-slate-100">
            Nueva campaña
          </h2>
          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-12">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nombre de la campaña (ej. Soporte N1)"
              required
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 md:col-span-4"
            />
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Descripción breve (opcional)"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 md:col-span-6"
            />
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 rounded-lg border-2 border-atento-primary bg-[#E85A2A] px-4 py-2 text-sm font-bold text-white shadow-[2px_2px_0px_#0F172A] transition hover:-translate-y-0.5 disabled:opacity-60 md:col-span-2"
            >
              <Plus className="h-4 w-4" aria-hidden />
              <span>{saving ? 'Creando...' : 'Crear'}</span>
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="rounded-2xl border-2 border-slate-200 bg-white p-6 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
          Cargando campañas...
        </div>
      ) : campaigns.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
          {isAdmin
            ? 'No hay campañas creadas todavía.'
            : 'Aún no tienes campañas asignadas. Solicita a un administrador que te asigne a una campaña para gestionarla.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {campaigns.map((campaign) => {
            const availableFormadores = formadores.filter(
              (f) => !campaign.formadores.some((assigned) => assigned.id === f.id),
            );
            return (
              <article
                key={campaign.id}
                className="flex flex-col justify-between rounded-2xl border-2 border-atento-primary bg-white p-4 shadow-[4px_4px_0px_#0F172A] dark:border-slate-700 dark:bg-slate-900"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    {editingId === campaign.id ? (
                      <div className="flex flex-1 flex-col gap-1.5 pr-2">
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-bold text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                        />
                        <input
                          type="text"
                          value={editDescription}
                          onChange={(e) => setEditDescription(e.target.value)}
                          placeholder="Descripción"
                          className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                        />
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleSaveEdit(campaign.id)}
                            className="rounded-md bg-[#0D448C] px-2.5 py-1 text-[11px] font-bold text-white"
                          >
                            Guardar
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="rounded-md border border-slate-300 px-2.5 py-1 text-[11px] font-bold text-slate-600 dark:border-slate-600 dark:text-slate-300"
                          >
                            Cancelar
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div>
                        <h3 className="text-base font-black text-slate-900 dark:text-slate-100">
                          {campaign.name}
                        </h3>
                        {campaign.description && (
                          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                            {campaign.description}
                          </p>
                        )}
                      </div>
                    )}
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleToggleActive(campaign)}
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${campaign.isActive
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                      >
                        {campaign.isActive ? 'Activa' : 'Inactiva'}
                      </button>
                      <button
                        type="button"
                        title="Editar campaña"
                        aria-label={`Editar ${campaign.name}`}
                        onClick={() => {
                          setEditingId(campaign.id);
                          setEditName(campaign.name);
                          setEditDescription(campaign.description ?? '');
                        }}
                        className="rounded-lg border border-slate-300 p-1 text-slate-600 hover:bg-slate-100 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden />
                      </button>
                      {isAdmin && (
                        <button
                          type="button"
                          title="Eliminar campaña"
                          aria-label={`Eliminar ${campaign.name}`}
                          onClick={() => void handleDeleteCampaign(campaign)}
                          className="rounded-lg border border-red-200 bg-red-50 p-1 text-red-600 hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-400 dark:hover:bg-red-900/60"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-4">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Equipo asignado ({campaign.formadores.length})
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {campaign.formadores.length === 0 ? (
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          Sin responsables asignados
                        </span>
                      ) : (
                        campaign.formadores.map((f) => (
                          <span
                            key={f.id}
                            className="inline-flex items-center gap-1.5 rounded-full border border-[#0D448C]/30 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-slate-800 dark:border-blue-500/40 dark:bg-blue-950/50 dark:text-slate-200"
                          >
                            <span>{formatUserName(f)}</span>
                            {f.roleName && (
                              <span className="rounded bg-white/90 px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#0D448C] dark:bg-slate-900 dark:text-blue-300">
                                {f.roleName}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => void handleRemoveFormador(campaign.id, f.id)}
                              aria-label={`Quitar a ${formatUserName(f)}`}
                              className="text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400"
                            >
                              <UserMinus className="h-3.5 w-3.5" aria-hidden />
                            </button>
                          </span>
                        ))
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-2 border-t border-slate-200 pt-3 dark:border-slate-700">
                  <StyledSelect
                    aria-label={`Asignar responsable a ${campaign.name}`}
                    value={selectedFormadorByCampaign[campaign.id] ?? ''}
                    onChange={(e) =>
                      setSelectedFormadorByCampaign((prev) => ({
                        ...prev,
                        [campaign.id]: e.target.value,
                      }))
                    }
                    wrapperClassName="min-w-0 flex-1"
                  >
                    <option value="">Asignar formador...</option>
                    {availableFormadores.map((f) => (
                      <option key={f.id} value={f.id}>
                        {formatUserName(f)}
                      </option>
                    ))}
                  </StyledSelect>
                  <button
                    type="button"
                    disabled={!selectedFormadorByCampaign[campaign.id]}
                    onClick={() => void handleAssignFormador(campaign.id)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-atento-primary bg-[#0D448C] px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50"
                  >
                    <UserPlus className="h-3.5 w-3.5" aria-hidden />
                    <span>Asignar</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
