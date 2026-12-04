import { z } from 'zod';

export const loginInputSchema = z.object({
  email: z
    .email({ error: 'Introduce un correo electrónico válido.' })
    .max(254, 'El correo no puede superar los 254 caracteres.'),
  // Login no impone la política de nuevas contraseñas ni transforma el valor.
  password: z.string().min(1, 'Introduce tu contraseña.'),
});

export type LoginInput = z.infer<typeof loginInputSchema>;
