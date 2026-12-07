import { HttpResponse } from 'msw';

export const testOrigin = 'http://localhost:5173';
export const testUser = {
  id: '6aa013c2-c9b4-48af-84f4-0011cc22dd33',
  email: 'test@example.com',
  emailConfirmedAt: '2026-12-04T10:00:00Z',
  roles: ['admin'],
};

export const testUserResponse = {
  success: true,
  data: { user: testUser },
  message: 'Usuario autenticado',
};

export const testNullResponse = {
  success: true,
  data: null,
  message: 'Operación exitosa',
};

export function authError(
  code = 'SESSION_INVALID',
  status = 401,
  retryAfter?: string,
) {
  return HttpResponse.json(
    { success: false, error: { code, message: 'Respuesta de prueba' } },
    {
      status,
      ...(retryAfter === undefined
        ? {}
        : { headers: { 'Retry-After': retryAfter } }),
    },
  );
}

export function csrfResponse() {
  return HttpResponse.json({
    success: true,
    data: { csrfToken: 'csrf-test-only' },
    message: 'Protección CSRF preparada',
  });
}
