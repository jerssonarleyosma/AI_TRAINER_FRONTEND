import { createApiClient } from '../../../shared/api/client';
import {
  adminDashboardSummaryResponseSchema,
  adminRoleCountsResponseSchema,
  adminRoleUsersResponseSchema,
  type AdminRole,
} from './contracts';

export function createAdminDashboardApi(client = createApiClient()) {
  return {
    async getSummary(signal?: AbortSignal) {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const end = new Date(start);
      end.setDate(end.getDate() + 1);
      const query = new URLSearchParams({
        start: start.toISOString(),
        end: end.toISOString(),
      });
      const response = await client.get(
        '/api/admin/summary',
        adminDashboardSummaryResponseSchema,
        { query, ...(signal ? { signal } : {}) },
      );
      return response.data;
    },
    async getRoleCounts(signal?: AbortSignal) {
      const response = await client.get(
        '/api/admin/roles',
        adminRoleCountsResponseSchema,
        { ...(signal ? { signal } : {}) },
      );
      return response.data.roles;
    },
    async getUsersForRole(role: AdminRole, signal?: AbortSignal) {
      const response = await client.get(
        `/api/admin/roles/${role}/users`,
        adminRoleUsersResponseSchema,
        { ...(signal ? { signal } : {}) },
      );
      return response.data.users;
    },
  };
}
