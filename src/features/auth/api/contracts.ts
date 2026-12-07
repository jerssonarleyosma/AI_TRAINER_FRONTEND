import { z } from 'zod';
import { successSchema } from '../../../shared/api/contracts';

export const currentUserResponseSchema = successSchema(
  z.object({
    user: z.object({
      id: z.uuid(),
      email: z.email().max(254),
      emailConfirmedAt: z.iso.datetime({ offset: true }),
      roles: z.array(z.string().min(1).max(50)),
    }),
  }),
);

// Solo identidad: no se infieren roles ni un perfil a partir de /me.
export type AuthUser = z.infer<
  typeof currentUserResponseSchema
>['data']['user'];
