// @vitest-environment node
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { currentUserResponseSchema } from '../../features/auth/api/contracts';
import { server } from '../../test/mocks/server';
import { createApiClient } from './client';
import { nullResponseSchema } from './contracts';

const origin = 'http://localhost:5173';
const success = {
  success: true,
  data: null,
  message: 'Operación exitosa',
};
const userResponse = {
  success: true,
  data: {
    user: {
      id: '6aa013c2-c9b4-48af-84f4-0011cc22dd33',
      email: 'test@example.com',
      emailConfirmedAt: '2026-12-04T10:00:00Z',
      roles: ['admin'],
    },
  },
  message: 'Usuario autenticado',
};

function rejectWith(code: string, status: number, retryAfter?: string) {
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

function mockCsrf() {
  let calls = 0;
  server.use(
    http.get(`${origin}/api/auth/csrf`, () => {
      calls += 1;
      return HttpResponse.json({
        success: true,
        data: { csrfToken: `test-token-${calls}` },
        message: 'Protección CSRF preparada',
      });
    }),
  );
  return () => calls;
}

describe('Cliente API y CSRF', () => {
  it('prepara CSRF antes del primer POST y envía JSON exacto con cookies', async () => {
    const csrfCalls = mockCsrf();
    let body: unknown;
    let token: string | null = null;
    let contentType: string | null = null;
    server.use(
      http.post(`${origin}/api/auth/login`, async ({ request }) => {
        body = await request.json();
        token = request.headers.get('x-csrf-token');
        contentType = request.headers.get('content-type');
        return HttpResponse.json(success);
      }),
    );
    const client = createApiClient();
    const input = { email: 'test@example.com', password: ' test-password ' };
    await expect(
      client.post('/api/auth/login', nullResponseSchema, input),
    ).resolves.toEqual(success);
    expect(csrfCalls()).toBe(1);
    expect(token).toBe('test-token-1');
    expect(contentType).toBe('application/json');
    expect(body).toEqual(input);
    expect(fetch).toHaveBeenNthCalledWith(
      1,
      '/api/auth/csrf',
      expect.objectContaining({ credentials: 'include' }),
    );
    expect(fetch).toHaveBeenNthCalledWith(
      2,
      '/api/auth/login',
      expect.objectContaining({ credentials: 'include' }),
    );
  });

  it('comparte CSRF entre POST concurrentes y no usa almacenamiento persistente', async () => {
    const csrfCalls = mockCsrf();
    const tokens: (string | null)[] = [];
    server.use(
      http.post(`${origin}/api/auth/refresh`, ({ request }) => {
        tokens.push(request.headers.get('x-csrf-token'));
        return HttpResponse.json(success);
      }),
    );
    const client = createApiClient();
    await Promise.all([
      client.post('/api/auth/refresh', nullResponseSchema, {}),
      client.post('/api/auth/refresh', nullResponseSchema, {}),
    ]);
    expect(csrfCalls()).toBe(1);
    expect(tokens).toEqual(['test-token-1', 'test-token-1']);
    // En Node no hay localStorage ni sessionStorage; el cliente funciona sin ellos.
    expect('localStorage' in globalThis).toBe(false);
    expect('sessionStorage' in globalThis).toBe(false);
  });

  it('renueva CSRF una vez solo ante rechazo explícito y opt-in de seguridad', async () => {
    const csrfCalls = mockCsrf();
    const tokens: (string | null)[] = [];
    server.use(
      http.post(`${origin}/api/auth/login`, ({ request }) => {
        tokens.push(request.headers.get('x-csrf-token'));
        return tokens.length === 1
          ? rejectWith('CSRF_INVALID', 403)
          : HttpResponse.json(success);
      }),
    );
    const client = createApiClient();
    await client.post(
      '/api/auth/login',
      nullResponseSchema,
      {},
      { retryCsrfOnce: true },
    );
    expect(tokens).toEqual(['test-token-1', 'test-token-2']);
    expect(csrfCalls()).toBe(2);
  });

  it('no repite por defecto un POST rechazado por CSRF', async () => {
    const csrfCalls = mockCsrf();
    let posts = 0;
    server.use(
      http.post(`${origin}/api/auth/login`, () => {
        posts += 1;
        return rejectWith('CSRF_INVALID', 403);
      }),
    );
    const client = createApiClient();
    await expect(
      client.post('/api/auth/login', nullResponseSchema, {}),
    ).rejects.toMatchObject({ code: 'CSRF_INVALID' });
    expect(posts).toBe(1);
    expect(csrfCalls()).toBe(1);
    await client.prepareCsrf();
    expect(csrfCalls()).toBe(2);
  });

  it('no entra en bucle tras un segundo CSRF_INVALID', async () => {
    const csrfCalls = mockCsrf();
    let posts = 0;
    server.use(
      http.post(`${origin}/api/auth/login`, () => {
        posts += 1;
        return rejectWith('CSRF_INVALID', 403);
      }),
    );
    const client = createApiClient();
    await expect(
      client.post(
        '/api/auth/login',
        nullResponseSchema,
        {},
        { retryCsrfOnce: true },
      ),
    ).rejects.toMatchObject({ code: 'CSRF_INVALID' });
    expect(posts).toBe(2);
    expect(csrfCalls()).toBe(2);
    await client.prepareCsrf();
    expect(csrfCalls()).toBe(3);
  });

  it('comparte la renovación entre rechazos CSRF concurrentes', async () => {
    const csrfCalls = mockCsrf();
    let posts = 0;
    server.use(
      http.post(`${origin}/api/auth/refresh`, ({ request }) => {
        posts += 1;
        return request.headers.get('x-csrf-token') === 'test-token-1'
          ? rejectWith('CSRF_INVALID', 403)
          : HttpResponse.json(success);
      }),
    );
    const client = createApiClient();
    await client.prepareCsrf();
    await Promise.all([
      client.post(
        '/api/auth/refresh',
        nullResponseSchema,
        {},
        { retryCsrfOnce: true },
      ),
      client.post(
        '/api/auth/refresh',
        nullResponseSchema,
        {},
        { retryCsrfOnce: true },
      ),
    ]);
    expect(csrfCalls()).toBe(2);
    expect(posts).toBe(4);
  });

  it('no envía un POST pendiente si se ha limpiado su contexto CSRF', async () => {
    mockCsrf();
    const client = createApiClient();
    await client.prepareCsrf();
    const pending = client.post('/api/auth/refresh', nullResponseSchema, {});
    const assertion = expect(pending).rejects.toMatchObject({
      kind: 'csrf-reset',
    });
    client.clearCsrf();
    await assertion;
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it.each([
    [401, 'INVALID_CREDENTIALS'],
    [401, 'ACCESS_TOKEN_EXPIRED'],
    [403, 'ORIGIN_FORBIDDEN'],
    [409, 'SESSION_BUSY'],
    [422, 'VALIDATION_ERROR'],
    [429, 'RATE_LIMITED'],
    [503, 'SESSIONS_NOT_CONFIGURED'],
    [503, 'SESSIONS_UNAVAILABLE'],
    [503, 'AUTH_NOT_READY'],
  ])('no renueva ni repite POST ante %s / %s', async (status, code) => {
    const csrfCalls = mockCsrf();
    let posts = 0;
    server.use(
      http.post(`${origin}/api/auth/login`, () => {
        posts += 1;
        return rejectWith(code, status, '0');
      }),
    );
    const client = createApiClient();
    await expect(
      client.post(
        '/api/auth/login',
        nullResponseSchema,
        {},
        { retryCsrfOnce: true },
      ),
    ).rejects.toMatchObject({ kind: 'http', status, code });
    expect(posts).toBe(1);
    expect(csrfCalls()).toBe(1);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('no repite una operación sensible tras un fallo de red incierto', async () => {
    mockCsrf();
    let posts = 0;
    server.use(
      http.post(`${origin}/api/auth/reset-password`, () => {
        posts += 1;
        return HttpResponse.error();
      }),
    );
    const client = createApiClient();
    await expect(
      client.post(
        '/api/auth/reset-password',
        nullResponseSchema,
        { password: 'test-password-only' },
        { retryCsrfOnce: true },
      ),
    ).rejects.toMatchObject({ kind: 'network' });
    expect(posts).toBe(1);
  });

  it('no envía POST si falla la preparación CSRF', async () => {
    server.use(
      http.get(`${origin}/api/auth/csrf`, () =>
        rejectWith('SESSIONS_UNAVAILABLE', 503),
      ),
    );
    const client = createApiClient();
    await expect(
      client.post('/api/auth/login', nullResponseSchema, {}),
    ).rejects.toMatchObject({ kind: 'http', status: 503 });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('no acepta un token CSRF vacío', async () => {
    server.use(
      http.get(`${origin}/api/auth/csrf`, () =>
        HttpResponse.json({
          success: true,
          data: { csrfToken: '' },
          message: 'Respuesta inválida',
        }),
      ),
    );
    const client = createApiClient();
    await expect(client.prepareCsrf()).rejects.toMatchObject({
      kind: 'contract',
    });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('permite limpiar el contexto y prepararlo tras transiciones de sesión', async () => {
    const csrfCalls = mockCsrf();
    const client = createApiClient();
    await client.prepareCsrf();
    client.clearCsrf();
    await client.prepareCsrf();
    expect(csrfCalls()).toBe(2);
  });

  it('gestiona POST 204 mediante el mismo protocolo CSRF', async () => {
    mockCsrf();
    let body: unknown;
    server.use(
      http.post(`${origin}/api/auth/logout`, async ({ request }) => {
        body = await request.json();
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const client = createApiClient();
    await expect(
      client.postEmpty('/api/auth/logout', {}),
    ).resolves.toBeUndefined();
    expect(body).toEqual({});
  });

  it('no inicia HTTP si el consumidor ya canceló', async () => {
    const client = createApiClient();
    const controller = new AbortController();
    controller.abort();
    await expect(
      client.post(
        '/api/auth/login',
        nullResponseSchema,
        {},
        { signal: controller.signal },
      ),
    ).rejects.toMatchObject({ kind: 'aborted' });
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('SESSION_BUSY solo para lecturas con opt-in', () => {
  it('repite una vez GET /me con Retry-After y sin refresh', async () => {
    let calls = 0;
    server.use(
      http.get(`${origin}/api/auth/me`, () => {
        calls += 1;
        return calls === 1
          ? rejectWith('SESSION_BUSY', 409, '0')
          : HttpResponse.json(userResponse);
      }),
    );
    const client = createApiClient();
    await expect(
      client.get('/api/auth/me', currentUserResponseSchema, {
        retryBusyOnce: true,
      }),
    ).resolves.toEqual(userResponse);
    expect(calls).toBe(2);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('no repite más de una vez si la sesión sigue ocupada', async () => {
    let calls = 0;
    server.use(
      http.get(`${origin}/api/auth/me`, () => {
        calls += 1;
        return rejectWith('SESSION_BUSY', 409, '0');
      }),
    );
    const client = createApiClient();
    await expect(
      client.get('/api/auth/me', currentUserResponseSchema, {
        retryBusyOnce: true,
      }),
    ).rejects.toMatchObject({ code: 'SESSION_BUSY' });
    expect(calls).toBe(2);
  });

  it.each([undefined, 'invalid', '6', '3600'])(
    'no repite sin un Retry-After válido y acotado: %s',
    async (retryAfter) => {
      let calls = 0;
      server.use(
        http.get(`${origin}/api/auth/me`, () => {
          calls += 1;
          return rejectWith('SESSION_BUSY', 409, retryAfter);
        }),
      );
      const client = createApiClient();
      await expect(
        client.get('/api/auth/me', currentUserResponseSchema, {
          retryBusyOnce: true,
        }),
      ).rejects.toMatchObject({ code: 'SESSION_BUSY' });
      expect(calls).toBe(1);
    },
  );

  it('no repite lecturas si no se solicita expresamente', async () => {
    server.use(
      http.get(`${origin}/api/auth/me`, () =>
        rejectWith('SESSION_BUSY', 409, '0'),
      ),
    );
    const client = createApiClient();
    await expect(
      client.get('/api/auth/me', currentUserResponseSchema),
    ).rejects.toMatchObject({ code: 'SESSION_BUSY' });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('respeta la espera indicada por Retry-After', async () => {
    vi.useFakeTimers();
    vi.mocked(fetch)
      .mockResolvedValueOnce(rejectWith('SESSION_BUSY', 409, '2'))
      .mockResolvedValueOnce(HttpResponse.json(userResponse));
    const client = createApiClient();
    const pending = client.get('/api/auth/me', currentUserResponseSchema, {
      retryBusyOnce: true,
    });
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(1999);
    expect(fetch).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    await expect(pending).resolves.toEqual(userResponse);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('cancela la espera sin enviar una segunda petición', async () => {
    vi.useFakeTimers();
    vi.mocked(fetch).mockResolvedValue(rejectWith('SESSION_BUSY', 409, '2'));
    const controller = new AbortController();
    const client = createApiClient();
    const pending = client.get('/api/auth/me', currentUserResponseSchema, {
      retryBusyOnce: true,
      signal: controller.signal,
    });
    const assertion = expect(pending).rejects.toMatchObject({
      kind: 'aborted',
    });
    await vi.advanceTimersByTimeAsync(0);
    controller.abort();
    await assertion;
    await vi.advanceTimersByTimeAsync(2000);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
