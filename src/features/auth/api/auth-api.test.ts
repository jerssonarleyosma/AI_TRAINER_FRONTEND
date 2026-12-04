// @vitest-environment node
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import {
  csrfResponse,
  testNullResponse,
  testOrigin,
  testUser,
  testUserResponse,
} from '../../../test/mocks/auth';
import { server } from '../../../test/mocks/server';
import { createAuthApi } from './auth-api';

describe('Servicios de autenticación', () => {
  it('login solo envía email y password, sin transformar la contraseña', async () => {
    let body: unknown;
    server.use(
      http.get(`${testOrigin}/api/auth/csrf`, csrfResponse),
      http.post(`${testOrigin}/api/auth/login`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(testNullResponse);
      }),
    );
    const input = {
      email: 'test@example.com',
      password: ' a ',
      role: 'admin',
      metadata: {},
      redirectTo: 'https://example.com',
    };
    await createAuthApi().login(input, new AbortController().signal);
    expect(body).toEqual({ email: 'test@example.com', password: ' a ' });
  });

  it('valida el input antes de cualquier solicitud HTTP', async () => {
    await expect(
      createAuthApi().login(
        { email: 'invalid', password: 'secret' },
        new AbortController().signal,
      ),
    ).rejects.toMatchObject({ kind: 'validation' });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('lee /me sin enviar credenciales adicionales', async () => {
    server.use(
      http.get(`${testOrigin}/api/auth/me`, () =>
        HttpResponse.json(testUserResponse),
      ),
    );
    expect(
      await createAuthApi().getCurrentUser(new AbortController().signal),
    ).toEqual(testUser);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('refresh envía {} y acepta null sin devolver tokens', async () => {
    let body: unknown;
    server.use(
      http.get(`${testOrigin}/api/auth/csrf`, csrfResponse),
      http.post(`${testOrigin}/api/auth/refresh`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(testNullResponse);
      }),
    );
    await expect(
      createAuthApi().refresh(new AbortController().signal),
    ).resolves.toBeUndefined();
    expect(body).toEqual({});
  });

  it('logout envía {} y acepta 204 sin JSON', async () => {
    let body: unknown;
    server.use(
      http.get(`${testOrigin}/api/auth/csrf`, csrfResponse),
      http.post(`${testOrigin}/api/auth/logout`, async ({ request }) => {
        body = await request.json();
        return new HttpResponse(null, { status: 204 });
      }),
    );
    await expect(
      createAuthApi().logout(new AbortController().signal),
    ).resolves.toBeUndefined();
    expect(body).toEqual({});
  });
});
