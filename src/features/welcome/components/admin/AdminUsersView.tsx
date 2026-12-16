import { useEffect, useRef, useState } from 'react';
import { UsersRound } from 'lucide-react';
import { StatusNotice } from '../../../../shared/ui/StatusNotice';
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
];

export function AdminUsersView() {
  const [roleCounts, setRoleCounts] = useState<AdminRoleCount[] | null>(null);
  const [roleCountsError, setRoleCountsError] = useState(false);
  const [selectedRole, setSelectedRole] = useState<AdminRole | null>(null);
  const [roleUsers, setRoleUsers] = useState<{
    role: AdminRole;
    users: AdminRoleUser[];
  } | null>(null);
  const [usersLoading, setUsersLoading] = useState<AdminRole | null>(null);
  const [usersError, setUsersError] = useState(false);
  const usersRequest = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void createAdminDashboardApi()
      .getRoleCounts(controller.signal)
      .then(setRoleCounts)
      .catch(() => {
        if (!controller.signal.aborted) setRoleCountsError(true);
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
  const displayedUsers =
    roleUsers?.role === selectedRole ? roleUsers.users : null;

  return (
    <section aria-label="Usuarios y roles" className="mt-6">
      <div className="grid gap-4 md:grid-cols-3">
        {adminRoleCards.map(({ role, title, description }, index) => {
          const userCount = roleCounts?.find(
            (item) => item.role === role,
          )?.userCount;
          const isSelected = selectedRole === role;
          const isEvenCard = index % 2 === 1;
          const cardStyle = isEvenCard
            ? `border-[#F26430] bg-[#F26430]/30 text-slate-900 ${
                isSelected ? 'ring-2 ring-[#F26430]' : 'hover:bg-[#F26430]/40'
              }`
            : isSelected
              ? 'border-[#F26430] bg-[#FFF1E9] text-red-700 ring-2 ring-[#F26430]'
              : 'border-atento-primary bg-white text-atento-primary';

          return (
            <button
              key={role}
              type="button"
              aria-expanded={isSelected}
              aria-controls={isSelected ? `role-users-${role}` : undefined}
              onClick={() => selectRole(role)}
              className={`rounded-xl border-2 p-4 text-left shadow-[3px_3px_0px_#0F172A] transition hover:-translate-y-0.5 hover:shadow-[4px_4px_0px_#0F172A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-atento-secondary ${cardStyle}`}
            >
              <span className="flex items-start justify-between gap-3">
                <span className="text-lg font-black">{title}</span>
                <UsersRound
                  className={`h-5 w-5 shrink-0 ${
                    isEvenCard ? 'text-orange-800' : 'text-amber-500'
                  }`}
                  aria-hidden
                />
              </span>
              <span className="mt-2 block min-h-10 text-sm leading-relaxed text-text-secondary">
                {description}
              </span>
              <span className="mt-4 block text-3xl font-black">
                {userCount === undefined
                  ? roleCountsError
                    ? '—'
                    : '…'
                  : new Intl.NumberFormat('es-CO').format(userCount)}
              </span>
              <span className="text-xs font-semibold text-text-secondary">
                {userCount === undefined
                  ? roleCountsError
                    ? 'Cantidad no disponible'
                    : 'Cargando usuarios…'
                  : userCount === 1
                    ? 'usuario'
                    : 'usuarios'}
              </span>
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
          className="mt-6 overflow-hidden rounded-xl border-2 border-atento-primary bg-white shadow-[3px_3px_0px_#0F172A]"
        >
          <div className="border-b-2 border-atento-primary bg-[#c9d8ed] px-4 py-3 sm:px-5">
            <h2
              id="selected-role-users-title"
              className="font-black text-atento-secondary"
            >
              Usuarios con rol {selectedCard.title}
            </h2>
            <p className="mt-1 text-xs text-text-secondary">
              Nombres e imágenes de perfil disponibles.
            </p>
          </div>

          {usersLoading === selectedRole ? (
            <p role="status" className="p-5 text-sm text-text-secondary">
              Cargando usuarios…
            </p>
          ) : usersError ? (
            <div className="p-4">
              <StatusNotice title="No se pudo cargar la lista" tone="error">
                Vuelve a seleccionar el rol para intentarlo de nuevo.
              </StatusNotice>
            </div>
          ) : displayedUsers?.length ? (
            <ul className="divide-y divide-dashed divide-[#CBD5E1] px-4">
              {displayedUsers.map((user) => {
                const fullName = [user.firstName, user.lastName]
                  .filter(Boolean)
                  .join(' ')
                  .trim();

                return (
                  <li key={user.id} className="flex items-center gap-3 py-3 dark:text-white">
                    <UserAvatar user={user} name={fullName} />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-bold">
                        {fullName || 'Nombre no disponible'}
                      </span>
                    </span>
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
