import { useEffect, useState } from 'react';
import { useSession } from '../../auth/session/use-session';
import { createTrainingApi } from '../../training/api/training-api';
import { createAdminDashboardApi } from '../../welcome/api/admin-dashboard-api';

export function useAdvisorNames() {
  const { state } = useSession();
  const userId = state.status === 'authenticated' ? state.user.id : null;
  const email = state.status === 'authenticated' ? state.user.email : null;
  const directory =
    state.status !== 'authenticated'
      ? null
      : state.user.roles.includes('admin')
        ? 'admin'
        : state.user.roles.includes('formador')
          ? 'formador'
          : null;
  const [names, setNames] = useState<Map<string, string>>(new Map());
  useEffect(() => {
    if (!userId || !email) return;
    const abort = new AbortController();
    const load = async () => {
      const result = new Map<string, string>([[userId, email]]);
      const users =
        directory === 'admin'
          ? await createAdminDashboardApi().getUsersForRole(
              'asesor',
              abort.signal,
            )
          : directory === 'formador'
            ? (
                await createTrainingApi().getFormadorAssignments(abort.signal)
              ).data.assignments.map((row) => ({
                id: row.advisorId,
                firstName: row.firstName,
                lastName: row.lastName,
              }))
            : [];
      for (const user of users) {
        const name = [user.firstName, user.lastName]
          .filter(Boolean)
          .join(' ')
          .trim();
        if (name) result.set(user.id, name);
      }
      if (!abort.signal.aborted) setNames(result);
    };
    void load().catch(() => {
      // Fallo del directorio no cambia el permiso ni el resultado del historial.
      if (!abort.signal.aborted) setNames(new Map([[userId, email]]));
    });
    return () => abort.abort();
  }, [directory, userId, email]);
  return names;
}
