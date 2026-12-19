import { createApiClient } from '../../../shared/api/client';
import {
  adminCreateUserResponseSchema,
  adminDashboardSummaryResponseSchema,
  adminRoleCountsResponseSchema,
  adminRoleUpdatedResponseSchema,
  adminRoleUsersResponseSchema,
  adminUserDeletedResponseSchema,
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
    async createUser(input: {
      email: string;
      password: string;
      firstName: string;
      lastName: string;
      role: AdminRole;
    }) {
      const response = await client.post(
        '/api/admin/users',
        adminCreateUserResponseSchema,
        input,
        { expectedStatus: 201 },
      );
      return response.data.user;
    },
    async updateUserRole(userId: string, role: AdminRole) {
      const response = await client.patch(
        `/api/admin/users/${userId}/role`,
        adminRoleUpdatedResponseSchema,
        { role },
      );
      return response.data;
    },
    async deleteUser(userId: string) {
      const response = await client.del(
        `/api/admin/users/${userId}`,
        adminUserDeletedResponseSchema,
      );
      return response.data;
    },
  };
}
