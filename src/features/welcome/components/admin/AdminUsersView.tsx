import { useEffect, useRef, useState } from 'react';
import { Search, Trash2, UsersRound, X } from 'lucide-react';
import { ActionToast, type ToastFeedback } from '../../../../shared/ui/ActionToast';
import { StatusNotice } from '../../../../shared/ui/StatusNotice';
import { StyledSelect } from '../../../../shared/ui/StyledSelect';
import { createCohortsApi } from '../../../cohorts/api/cohorts-api';
import type { Campaign } from '../../../cohorts/api/contracts';
import { AdminCreateUserForm } from './AdminCreateUserForm';
import { createAdminDashboardApi } from '../../api/admin-dashboard-api';
import type {
  AdminRole,
  AdminRoleCount,
  AdminRoleUser,
} from '../../api/contracts';

const adminRoleCards: {
  role: AdminRole;
  title: string;
  description: string;
}[] = [
    {
      role: 'admin',
      title: 'Administrador',
      description: 'Administra usuarios, roles y contenidos de la plataforma.',
    },
    {
      role: 'gerente',
      title: 'Gerente',
      description: 'Gestiona sus campañas asignadas, asigna formadores y supervisa el avance de grupos.',
    },
    {
      role: 'formador',
      title: 'Formador',
      description: 'Gestiona materiales y acompaña el aprendizaje.',
    },
    {
      role: 'asesor',
      title: 'Asesor',
      description:
        'Rol básico de consulta: accede únicamente a materiales y contenidos publicados.',
    },
    {
      role: 'staff',
      title: 'Staff Atento',
      description:
        'Personal de operación: accede libremente a manuales publicados y tutor IA sin exámenes.',
    },
  ];

export function AdminUsersView() {
  const [roleCounts, setRoleCounts] = useState<AdminRoleCount[] | null>(null);
  const [roleCountsError, setRoleCountsError] = useState(false);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [selectedRole, setSelectedRole] = useState<AdminRole | null>('gerente');
  const [searchQuery, setSearchQuery] = useState('');
  const [campaignFilter, setCampaignFilter] = useState<string>('all');
  const [roleUsers, setRoleUsers] = useState<{
    role: AdminRole;
    users: AdminRoleUser[];
  } | null>(null);
  const [usersLoading, setUsersLoading] = useState<AdminRole | null>(null);
  const [usersError, setUsersError] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<ToastFeedback | null>(null);
  const usersRequest = useRef<AbortController | null>(null);

  function showToast(tone: 'success' | 'error', text: string) {
    setActionFeedback({ id: Date.now(), tone, text });
  }

  async function refreshAll(roleToLoad: AdminRole | null = selectedRole) {
    const counts = await createAdminDashboardApi().getRoleCounts();
    setRoleCounts(counts);
    if (roleToLoad) {
      const users = await createAdminDashboardApi().getUsersForRole(roleToLoad);
      setRoleUsers({ role: roleToLoad, users });
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    void createAdminDashboardApi()
      .getRoleCounts(controller.signal)
      .then(setRoleCounts)
      .catch(() => {
        if (!controller.signal.aborted) setRoleCountsError(true);
      });

    void createCohortsApi()
      .listCampaigns(controller.signal)
      .then((res) => setCampaigns(res.data.campaigns))
      .catch(() => {
        // Campañas opcionales para filtro
      });

    void createAdminDashboardApi()
      .getUsersForRole('gerente', controller.signal)
      .then((users) => {
        if (!controller.signal.aborted) setRoleUsers({ role: 'gerente', users });
      })
      .catch(() => {
        // Silencioso en carga inicial
      });

    return () => {
      controller.abort();
      usersRequest.current?.abort();
    };
  }, []);

  function selectRole(role: AdminRole) {
    if (selectedRole === role) {
      usersRequest.current?.abort();
      setSelectedRole(null);
      setUsersLoading(null);
      return;
    }

    usersRequest.current?.abort();
    const controller = new AbortController();
    usersRequest.current = controller;
    setSelectedRole(role);
    setRoleUsers(null);
    setUsersLoading(role);
    setUsersError(false);

    void createAdminDashboardApi()
      .getUsersForRole(role, controller.signal)
      .then((users) => {
        if (!controller.signal.aborted) setRoleUsers({ role, users });
      })
      .catch(() => {
        if (!controller.signal.aborted) setUsersError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setUsersLoading(null);
      });
  }

  const selectedCard = adminRoleCards.find(
    (card) => card.role === selectedRole,
  );
  const rawUsers =
    roleUsers?.role === selectedRole ? roleUsers.users : null;

  const userCampaignsMap = new Map<string, { id: string; name: string }[]>();
  for (const camp of campaigns) {
    for (const f of camp.formadores) {
      const list = userCampaignsMap.get(f.id) ?? [];
      list.push({ id: camp.id, name: camp.name });
      userCampaignsMap.set(f.id, list);
    }
  }

  const displayedUsers = rawUsers
    ? rawUsers.filter((user) => {
      const fullName = [user.firstName, user.lastName]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      const matchesQuery =
        !searchQuery.trim() ||
        fullName.includes(searchQuery.trim().toLowerCase());
      if (!matchesQuery) return false;
      if (campaignFilter === 'all') return true;
      if (campaignFilter === 'none') {
        return (userCampaignsMap.get(user.id)?.length ?? 0) === 0;
      }
      const targetCamp = campaigns.find((c) => c.id === campaignFilter);
      return targetCamp
        ? targetCamp.formadores.some((f) => f.id === user.id)
        : true;
    })
    : null;

  return (
    <section aria-label="Usuarios y roles" className="mt-4">
      <AdminCreateUserForm
        campaigns={campaigns}
        onCreate={async (input) => {
          setActionFeedback(null);
          if (
            input.role !== 'admin' &&
            input.role !== 'staff' &&
            !input.campaignId
          ) {
            showToast(
              'error',
              'Debes seleccionar una campaña obligatoria para este rol.',
            );
            return;
          }
          try {
            const created = await createAdminDashboardApi().createUser({
              firstName: input.firstName,
              lastName: input.lastName,
              email: input.email,
              password: input.password,
              role: input.role,
            });
            if (input.campaignId) {
              await createCohortsApi().assignFormador(
                input.campaignId,
                created.id,
              );
              const campRes = await createCohortsApi().listCampaigns();
              setCampaigns(campRes.data.campaigns);
            }
            setSelectedRole(input.role);
            await refreshAll(input.role);
            showToast(
              'success',
              `Usuario ${input.email} creado con rol ${input.role}.`,
            );
          } catch (err) {
            showToast(
              'error',
              err instanceof Error
                ? err.message
                : 'No se pudo crear el usuario.',
            );
          }
        }}
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {adminRoleCards.map(({ role, title }) => {
          const userCount = roleCounts?.find(
            (item) => item.role === role,
          )?.userCount;
          const isSelected = selectedRole === role;
          const cardStyle = isSelected
            ? 'border-[#F26430] bg-[#FFF1E9] text-red-700 ring-2 ring-[#F26430] dark:bg-orange-950/50 dark:text-orange-200'
            : 'border-atento-primary bg-white text-atento-primary hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800';

          return (
            <button
              key={role}
              type="button"
              aria-expanded={isSelected}
              aria-controls={isSelected ? `role-users-${role}` : undefined}
              onClick={() => selectRole(role)}
              className={`flex items-center justify-between gap-3 rounded-xl border-2 px-3.5 py-2.5 text-left shadow-[2px_2px_0px_#0F172A] transition hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-atento-secondary ${cardStyle}`}
            >
              <div className="min-w-0">
                <span className="block truncate text-sm font-black">{title}</span>
                <span className="text-[11px] font-semibold opacity-75">
                  {userCount === undefined
                    ? roleCountsError
                      ? '—'
                      : 'Cargando…'
                    : userCount === 1
                      ? '1 usuario'
                      : `${new Intl.NumberFormat('es-CO').format(userCount)} usuarios`}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-xl font-black">
                  {userCount === undefined
                    ? roleCountsError
                      ? '—'
                      : '…'
                    : new Intl.NumberFormat('es-CO').format(userCount)}
                </span>
                <UsersRound
                  className={`h-4 w-4 shrink-0 ${isSelected ? 'text-[#E85A2A]' : 'text-amber-500'
                    }`}
                  aria-hidden
                />
              </div>
            </button>
          );
        })}
      </div>

      {roleCountsError && (
        <div className="mt-4">
          <StatusNotice
            title="No se pudieron cargar las cantidades"
            tone="error"
          >
            Actualiza la página para volver a consultar los roles.
          </StatusNotice>
        </div>
      )}

      {selectedRole && selectedCard && (
        <section
          id={`role-users-${selectedRole}`}
          aria-labelledby="selected-role-users-title"
          className="mt-4 overflow-hidden rounded-xl border-2 border-atento-primary bg-white shadow-[3px_3px_0px_#0F172A] dark:border-slate-700 dark:bg-slate-900"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-atento-primary bg-[#c9d8ed] px-4 py-2.5 dark:border-slate-700 dark:bg-slate-800">
            <div>
              <h2
                id="selected-role-users-title"
                className="text-sm font-black text-atento-secondary dark:text-slate-100"
              >
                {selectedCard.title} ({displayedUsers?.length ?? 0})
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar por nombre..."
                  className="w-44 rounded-lg border border-slate-300 bg-white py-1 pr-2.5 pl-8 text-xs text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
              <StyledSelect
                aria-label="Filtrar por campaña"
                value={campaignFilter}
                onChange={(e) => setCampaignFilter(e.target.value)}
              >
                <option value="all">Todas las campañas</option>
                <option value="none">Sin campaña asignada</option>
                {campaigns.map((camp) => (
                  <option key={camp.id} value={camp.id}>
                    Campaña: {camp.name}
                  </option>
                ))}
              </StyledSelect>
            </div>
          </div>

          {usersLoading === selectedRole ? (
            <p role="status" className="p-4 text-xs text-text-secondary">
              Cargando usuarios…
            </p>
          ) : usersError ? (
            <div className="p-4">
              <StatusNotice title="No se pudo cargar la lista" tone="error">
                Vuelve a seleccionar el rol para intentarlo de nuevo.
              </StatusNotice>
            </div>
          ) : displayedUsers?.length ? (
            <ul className="max-h-[380px] divide-y divide-dashed divide-[#CBD5E1] overflow-y-auto px-4 dark:divide-slate-700">
              {displayedUsers.map((user) => {
                const fullName = [user.firstName, user.lastName]
                  .filter(Boolean)
                  .join(' ')
                  .trim();
                const assignedCamps = userCampaignsMap.get(user.id) ?? [];
                const unassignedCamps = campaigns.filter(
                  (c) => !assignedCamps.some((a) => a.id === c.id),
                );

                return (
                  <li
                    key={user.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-2.5 dark:text-white"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <UserAvatar user={user} name={fullName} />
                      <div className="min-w-0">
                        <span className="block truncate text-sm font-bold">
                          {fullName || 'Nombre no disponible'}
                        </span>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                            Campañas:
                          </span>
                          {assignedCamps.length === 0 ? (
                            <span className="text-[11px] text-slate-400 dark:text-slate-500">
                              Ninguna
                            </span>
                          ) : (
                            assignedCamps.map((camp) => (
                              <span
                                key={camp.id}
                                className="inline-flex items-center gap-1 rounded-full border border-[#0D448C]/30 bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-[#0D448C] dark:border-blue-500/40 dark:bg-blue-950/60 dark:text-blue-200"
                              >
                                <span>{camp.name}</span>
                                <button
                                  type="button"
                                  title={`Quitar de ${camp.name}`}
                                  aria-label={`Quitar de ${camp.name}`}
                                  onClick={() => {
                                    setActionFeedback(null);
                                    void createCohortsApi()
                                      .removeFormador(camp.id, user.id)
                                      .then(async () => {
                                        const campRes =
                                          await createCohortsApi().listCampaigns();
                                        setCampaigns(campRes.data.campaigns);
                                        showToast(
                                          'success',
                                          `Campaña ${camp.name} removida.`,
                                        );
                                      })
                                      .catch(() => {
                                        showToast(
                                          'error',
                                          'No se pudo quitar la campaña.',
                                        );
                                      });
                                  }}
                                  className="rounded-full p-0.5 hover:bg-blue-200/70 dark:hover:bg-blue-900"
                                >
                                  <X className="h-3 w-3" aria-hidden />
                                </button>
                              </span>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {unassignedCamps.length > 0 && (
                        <StyledSelect
                          aria-label={`Asignar campaña a ${fullName || 'usuario'}`}
                          value=""
                          onChange={(e) => {
                            const campId = e.target.value;
                            if (!campId) return;
                            setActionFeedback(null);
                            void createCohortsApi()
                              .assignFormador(campId, user.id)
                              .then(async () => {
                                const campRes =
                                  await createCohortsApi().listCampaigns();
                                setCampaigns(campRes.data.campaigns);
                                showToast(
                                  'success',
                                  'Campaña asignada al usuario.',
                                );
                              })
                              .catch(() => {
                                showToast(
                                  'error',
                                  'No se pudo asignar la campaña.',
                                );
                              });
                          }}
                          className="border-[#0D448C]/40 bg-blue-50/70 text-[#0D448C] dark:border-blue-500/40 dark:bg-blue-950/40 dark:text-blue-200"
                        >
                          <option value="">+ Asignar campaña</option>
                          {unassignedCamps.map((camp) => (
                            <option key={camp.id} value={camp.id}>
                              {camp.name}
                            </option>
                          ))}
                        </StyledSelect>
                      )}
                      <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                        <span>Rol:</span>
                        <StyledSelect
                          value={selectedRole}
                          onChange={(e) => {
                            const nextRole = e.target.value as AdminRole;
                            setActionFeedback(null);
                            void createAdminDashboardApi()
                              .updateUserRole(user.id, nextRole)
                              .then(async () => {
                                await refreshAll(selectedRole);
                                showToast(
                                  'success',
                                  `Rol actualizado a ${nextRole}.`,
                                );
                              })
                              .catch(() => {
                                showToast(
                                  'error',
                                  'No se pudo actualizar el rol.',
                                );
                              });
                          }}
                        >
                          <option value="admin">Administrador</option>
                          <option value="gerente">Gerente</option>
                          <option value="formador">Formador</option>
                          <option value="asesor">Asesor</option>
                          <option value="staff">Staff Atento</option>
                        </StyledSelect>
                      </label>
                      <button
                        type="button"
                        title="Eliminar usuario"
                        aria-label={`Eliminar a ${fullName || 'usuario'}`}
                        onClick={() => {
                          if (
                            !window.confirm(
                              `¿Eliminar permanentemente a "${fullName || 'este usuario'}"?`,
                            )
                          ) {
                            return;
                          }
                          setActionFeedback(null);
                          void createAdminDashboardApi()
                            .deleteUser(user.id)
                            .then(async () => {
                              await refreshAll(selectedRole);
                              showToast(
                                'success',
                                'Usuario eliminado correctamente.',
                              );
                            })
                            .catch((err) => {
                              showToast(
                                'error',
                                err instanceof Error
                                  ? err.message
                                  : 'No se pudo eliminar el usuario.',
                              );
                            });
                        }}
                        className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-600 transition hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-400 dark:hover:bg-red-900/60"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="p-5 text-sm text-text-secondary">
              Este rol no tiene usuarios asignados.
            </p>
          )}
        </section>
      )}
      <ActionToast
        toast={actionFeedback}
        onDismiss={() => setActionFeedback(null)}
      />
    </section>
  );
}

function UserAvatar({ user, name }: { user: AdminRoleUser; name: string }) {
  const [imageFailed, setImageFailed] = useState(false);
  const initial = name.charAt(0).toLocaleUpperCase('es-CO') || '?';

  return (
    <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-atento-primary bg-[#DBEAFE] font-black text-atento-secondary">
      {user.avatarUrl && !imageFailed ? (
        <img
          src={user.avatarUrl}
          alt={`Avatar de ${name}`}
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
          onError={() => setImageFailed(true)}
        />
      ) : (
        initial
      )}
    </span>
  );
}
