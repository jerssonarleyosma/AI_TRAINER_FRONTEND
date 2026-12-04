import { describe, expect, it } from 'vitest';
import { loginInputSchema } from './login';

describe('Validación de login', () => {
  it.each(['a', ' password ', '😀', 'a'.repeat(100)])(
    'no impone la política de nuevas contraseñas %#',
    (password) => {
      expect(
        loginInputSchema.parse({ email: 'test@example.com', password })
          .password,
      ).toBe(password);
    },
  );

  it.each([
    { email: '', password: 'secret' },
    { email: 'invalid', password: 'secret' },
    { email: 'test@example.com', password: '' },
    { email: `${'a'.repeat(245)}@example.com`, password: 'secret' },
  ])('rechaza campos inválidos %#', (input) => {
    expect(loginInputSchema.safeParse(input).success).toBe(false);
  });
});
