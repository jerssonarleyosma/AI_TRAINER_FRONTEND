// @vitest-environment node
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { currentUserResponseSchema } from '../../features/auth/api/contracts';
import { server } from '../../test/mocks/server';
import { healthResponseSchema, nullResponseSchema } from './contracts';
import { ApiError } from './errors';
import {
  parseRetryAfter,
  requestEmpty,
  requestJson,
  REQUEST_TIMEOUT_MS,
} from './http';

const origin = 'http://localhost:5173';
const health = {
  success: true,
  data: { status: 'ok' },
  message: 'Backend operativo',
};

describe('Transporte Fetch y contratos', () => {
  it('usa ruta relativa, cookies incluidas y no añade Bearer ni Origin', async () => {
    let headers: Headers | undefined;
    server.use(
      http.get(`${origin}/api/health`, ({ request }) => {
        headers = request.headers;
        return HttpResponse.json(health);
      }),
    );
    await expect(
      requestJson('/api/health', healthResponseSchema),
    ).resolves.toEqual(health);
    expect(fetch).toHaveBeenCalledWith(
      '/api/health',
      expect.objectContaining({
        credentials: 'include',
        cache: 'no-store',
        redirect: 'error',
      }),
    );
    expect(headers?.has('authorization')).toBe(false);
    expect(headers?.has('origin')).toBe(false);
    expect(headers?.get('accept')).toBe('application/json');
  });

  it('acepta data null sin inventar tokens de sesión', async () => {
    server.use(
      http.post(`${origin}/api/auth/login`, () =>
        HttpResponse.json({
          success: true,
          data: null,
          message: 'Operación exitosa',
        }),
      ),
    );
    const response = await requestJson('/api/auth/login', nullResponseSchema, {
      method: 'POST',
      csrfToken: 'test-csrf',
      body: {},
    });
    expect(response.data).toBeNull();
  });

  it('resuelve 204 sin leer JSON', async () => {
    server.use(
      http.post(
        `${origin}/api/auth/logout`,
        () => new HttpResponse(null, { status: 204 }),
      ),
    );
    const json = vi.spyOn(Response.prototype, 'json');
    await expect(
      requestEmpty('/api/auth/logout', {
        method: 'POST',
        csrfToken: 'test-csrf',
        body: {},
      }),
    ).resolves.toBeUndefined();
    expect(json).not.toHaveBeenCalled();
  });

  it.each([
    ['campos ausentes', { success: true, data: {} }],
    ['success incorrecto', { ...health, success: false }],
    ['dato incorrecto', { ...health, data: { status: 'down' } }],
    ['null no permitido', { ...health, data: null }],
  ])('rechaza un contrato inesperado: %s', async (_label, body) => {
    server.use(http.get(`${origin}/api/health`, () => HttpResponse.json(body)));
    await expect(
      requestJson('/api/health', healthResponseSchema),
    ).rejects.toMatchObject({ kind: 'contract', status: 200 });
  });

  it.each([
    [200, 'text/html', '<html>Error de proxy</html>'],
    [200, 'application/json', '{no-json'],
    [200, 'application/json', ''],
    [201, 'application/json', JSON.stringify(health)],
    [204, null, null],
  ])('rechaza respuesta inesperada %s / %s', async (status, type, body) => {
    server.use(
      http.get(
        `${origin}/api/health`,
        () =>
          new HttpResponse(body, {
            status,
            headers: type ? { 'Content-Type': type } : {},
          }),
      ),
    );
    await expect(
      requestJson('/api/health', healthResponseSchema),
    ).rejects.toMatchObject({ kind: 'contract', status });
  });

  it('verifica explícitamente HTTP 201 cuando se solicita', async () => {
    server.use(
      http.post(`${origin}/api/auth/register`, () =>
        HttpResponse.json(
          { success: true, data: null, message: 'Solicitud recibida' },
          { status: 201 },
        ),
      ),
    );
    await expect(
      requestJson('/api/auth/register', nullResponseSchema, {
        method: 'POST',
        csrfToken: 'test-csrf',
        expectedStatus: 201,
      }),
    ).resolves.toMatchObject({ data: null });
  });

  it.each([
    [401, 'INVALID_CREDENTIALS'],
    [401, 'ACCESS_TOKEN_EXPIRED'],
    [401, 'SESSION_INVALID'],
    [403, 'ORIGIN_FORBIDDEN'],
    [403, 'CSRF_INVALID'],
    [409, 'SESSION_BUSY'],
    [422, 'VALIDATION_ERROR'],
    [429, 'RATE_LIMITED'],
    [503, 'SESSIONS_NOT_CONFIGURED'],
    [503, 'SESSIONS_UNAVAILABLE'],
    [503, 'AUTH_NOT_READY'],
  ])('conserva HTTP %s / %s sin renovar sesión', async (status, code) => {
    server.use(
      http.get(`${origin}/api/auth/me`, () =>
        HttpResponse.json(
          {
            success: false,
            error: { code, message: 'Mensaje remoto que no se conserva' },
          },
          { status, headers: { 'Retry-After': '2' } },
        ),
      ),
    );
    await expect(
      requestJson('/api/auth/me', currentUserResponseSchema),
    ).rejects.toMatchObject({
      kind: 'http',
      status,
      code,
      retryAfterMs: 2000,
    });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('conserva HTTP 503 aunque el proxy devuelva HTML', async () => {
    server.use(
      http.get(
        `${origin}/api/health`,
        () =>
          new HttpResponse('<html>Servicio no disponible</html>', {
            status: 503,
            headers: { 'Content-Type': 'text/html' },
          }),
      ),
    );
    await expect(
      requestJson('/api/health', healthResponseSchema),
    ).rejects.toMatchObject({ kind: 'http', status: 503, code: null });
  });

  it('no conserva mensajes remotos, body, tokens ni URLs en ApiError', async () => {
    server.use(
      http.get(`${origin}/api/health`, () =>
        HttpResponse.json(
          {
            success: false,
            error: {
              code: 'UNEXPECTED_ERROR',
              message: 'SECRET_PASSWORD_AND_TOKEN',
            },
            secret: 'SECRET_PASSWORD_AND_TOKEN',
          },
          { status: 500 },
        ),
      ),
    );
    const error: unknown = await requestJson(
      '/api/health',
      healthResponseSchema,
    ).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect(String(error)).not.toContain('SECRET');
    expect(JSON.stringify(error)).not.toContain('SECRET');
    expect(error).not.toHaveProperty('cause');
    expect(error).not.toHaveProperty('response');
  });

  it('no acepta códigos de error que puedan contener datos arbitrarios', async () => {
    server.use(
      http.get(`${origin}/api/health`, () =>
        HttpResponse.json(
          {
            success: false,
            error: { code: 'secret@email.example', message: 'detalle' },
          },
          { status: 500 },
        ),
      ),
    );
    await expect(
      requestJson('/api/health', healthResponseSchema),
    ).rejects.toMatchObject({ kind: 'http', code: null });
  });

  it('muestra ayuda local para errores de configuración de IA', () => {
    const error = new ApiError('http', {
      status: 503,
      code: 'AI_NOT_CONFIGURED',
    });

    expect(error.message).toContain('AI_PROVIDER, AI_API_KEY y AI_MODEL');
    expect(error.status).toBe(503);
  });

  it('muestra ayuda local para errores de permisos del proveedor de IA', () => {
    const error = new ApiError('http', {
      status: 502,
      code: 'AI_ACCESS_DENIED',
    });

    expect(error.message).toContain('Chat Completions y Embeddings');
  });

  it('distingue un error de red sin conservar su causa', async () => {
    server.use(http.get(`${origin}/api/health`, () => HttpResponse.error()));
    await expect(
      requestJson('/api/health', healthResponseSchema),
    ).rejects.toMatchObject({
      kind: 'network',
      status: null,
      code: null,
    });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('no envía solicitudes ya canceladas', async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      requestJson('/api/health', healthResponseSchema, {
        signal: controller.signal,
      }),
    ).rejects.toMatchObject({ kind: 'aborted' });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('distingue cancelación durante una solicitud en curso', async () => {
    const controller = new AbortController();
    vi.mocked(fetch).mockImplementation(
      (_input, options) =>
        new Promise((_resolve, reject) => {
          options?.signal?.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'));
          });
        }),
    );
    const pending = requestJson('/api/health', healthResponseSchema, {
      signal: controller.signal,
    });
    const assertion = expect(pending).rejects.toMatchObject({
      kind: 'aborted',
    });
    controller.abort();
    await assertion;
  });

  it('distingue el timeout sin repetir la petición', async () => {
    vi.useFakeTimers();
    // AbortSignal.timeout usa temporizadores nativos de Node; se sustituye solo
    // esa fábrica para controlar el tiempo de esta prueba de forma determinista.
    vi.spyOn(AbortSignal, 'timeout').mockImplementation((milliseconds) => {
      const controller = new AbortController();
      setTimeout(() => controller.abort(), milliseconds);
      return controller.signal;
    });
    vi.mocked(fetch).mockImplementation(
      (_input, options) =>
        new Promise((_resolve, reject) => {
          options?.signal?.addEventListener('abort', () => reject(new Error()));
        }),
    );
    const pending = requestJson('/api/health', healthResponseSchema);
    const assertion = expect(pending).rejects.toMatchObject({
      kind: 'timeout',
    });
    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS);
    await assertion;
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('bloquea POST sin CSRF y rutas con parámetros sensibles', async () => {
    await expect(
      requestJson('/api/auth/login', nullResponseSchema, { method: 'POST' }),
    ).rejects.toMatchObject({ kind: 'contract' });
    await expect(
      requestJson('/api/auth/confirm?token_hash=test', nullResponseSchema),
    ).rejects.toMatchObject({ kind: 'contract' });
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('Retry-After', () => {
  it.each([
    [null, null],
    ['0', 0],
    ['2', 2000],
    [' 3 ', 3000],
    ['-1', null],
    ['0.5', null],
    ['invalid', null],
    ['999999999999999999999999', null],
  ])('interpreta %s como %s', (value, expected) => {
    expect(parseRetryAfter(value)).toBe(expected);
  });

  it('acepta fecha HTTP y limita fechas pasadas a cero', () => {
    const now = Date.parse('Fri, 04 Dec 2026 10:00:00 GMT');
    expect(parseRetryAfter('Fri, 04 Dec 2026 10:00:03 GMT', now)).toBe(3000);
    expect(parseRetryAfter('Fri, 04 Dec 2026 09:59:59 GMT', now)).toBe(0);
  });
});
