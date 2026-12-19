import { z } from 'zod';
import { successSchema } from '../../../shared/api/contracts';

export const adminDashboardSummarySchema = z.object({
  userCount: z.number().int().nonnegative(),
  documentCount: z.number().int().nonnegative(),
  sessionsToday: z.number().int().nonnegative(),
});

export const adminRoleSchema = z.enum(['admin', 'gerente', 'formador', 'asesor', 'staff']);

export const adminRoleCountSchema = z.object({
  role: adminRoleSchema,
  userCount: z.number().int().nonnegative(),
});

export const adminRoleUserSchema = z.object({
  id: z.uuid(),
  firstName: z.string().nullable(),
  lastName: z.string().nullable(),
  avatarUrl: z
    .url()
    .refine((value) => new URL(value).protocol === 'https:')
    .nullable(),
});

export const adminDashboardSummaryResponseSchema = successSchema(
  adminDashboardSummarySchema,
);

export const adminRoleCountsResponseSchema = successSchema(
  z.object({ roles: z.array(adminRoleCountSchema) }),
);

export const adminRoleUsersResponseSchema = successSchema(
  z.object({ users: z.array(adminRoleUserSchema) }),
);

export const adminCreateUserResponseSchema = successSchema(
  z.object({ user: adminRoleUserSchema }),
);

export const adminRoleUpdatedResponseSchema = successSchema(
  z.object({ updated: z.boolean() }),
);

export const adminUserDeletedResponseSchema = successSchema(
  z.object({ deleted: z.boolean() }),
);

export type AdminDashboardSummary = z.infer<typeof adminDashboardSummarySchema>;
export type AdminRole = z.infer<typeof adminRoleSchema>;
export type AdminRoleCount = z.infer<typeof adminRoleCountSchema>;
export type AdminRoleUser = z.infer<typeof adminRoleUserSchema>;
