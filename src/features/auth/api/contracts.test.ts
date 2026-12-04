import { describe, expect, it } from 'vitest';
import { currentUserResponseSchema } from './contracts';

const identity = {
  id: '6aa013c2-c9b4-48af-84f4-0011cc22dd33',
  email: 'test@example.com',
  emailConfirmedAt: '2026-12-04T10:00:00Z',
};

function response(user: unknown) {
  return {
    success: true,
    data: { user },
    message: 'Usuario autenticado',
  };
}

describe('Contrato de identidad /me', () => {
  it('valida UUID, correo y fecha de confirmación', () => {
    expect(
      currentUserResponseSchema.parse(response(identity)).data.user,
    ).toEqual(identity);
  });

  it('descarta roles y metadata que no forman parte del contrato', () => {
    const parsed = currentUserResponseSchema.parse(
      response({ ...identity, role: 'admin', metadata: { privileged: true } }),
    );
    expect(parsed.data.user).toEqual(identity);
    expect(parsed.data.user).not.toHaveProperty('role');
  });

  it.each([
    { ...identity, id: 'invalid' },
    { ...identity, email: 'invalid' },
    { ...identity, emailConfirmedAt: 'yesterday' },
    { ...identity, emailConfirmedAt: null },
    { email: identity.email },
    null,
  ])('rechaza identidad inesperada %#', (user) => {
    expect(currentUserResponseSchema.safeParse(response(user)).success).toBe(
      false,
    );
  });
});
