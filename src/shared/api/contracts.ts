import { z } from 'zod';

export function successSchema<T extends z.ZodType>(data: T) {
  return z.object({
    success: z.literal(true),
    data,
    message: z.string(),
  });
}

export const errorResponseSchema = z.object({
  success: z.literal(false),
  error: z.object({
    code: z.string().regex(/^[A-Z][A-Z0-9_]{0,63}$/),
    message: z.string(),
  }),
});

export const healthResponseSchema = successSchema(
  z.object({ status: z.literal('ok') }),
);

export const csrfResponseSchema = successSchema(
  z.object({ csrfToken: z.string().min(1).max(4096) }),
);

export const nullResponseSchema = successSchema(z.null());
