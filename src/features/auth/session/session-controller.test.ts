// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../../shared/api/errors';
import { deferred } from '../../../test/deferred';
import { testUser } from '../../../test/mocks/auth';
import type { AuthApi } from '../api/auth-api';
import type { AuthUser } from '../api/contracts';
import { createSessionController } from './session-controller';

function mockApi() {
  return {
    getCurrentUser: vi
      .fn<AuthApi['getCurrentUser']>()
      .mockResolvedValue(testUser),
    login: vi.fn<AuthApi['login']>().mockResolvedValue(undefined),
    refresh: vi.fn<AuthApi['refresh']>().mockResolvedValue(undefined),
    logout: vi.fn<AuthApi['logout']>().mockResolvedValue(undefined),
    prepareCsrf: vi.fn<AuthApi['prepareCsrf']>().mockResolvedValue('test-csrf'),
    clearCsrf: vi.fn<AuthApi['clearCsrf']>(),
  };
}

const input = { email: 'test@example.com', password: 'short' };
const expired = () =>
  new ApiError('http', { status: 401, code: 'ACCESS_TOKEN_EXPIRED' });
const invalid = () =>
  new ApiError('http', { status: 401, code: 'SESSION_INVALID' });

describe('Coordinación de sesión en memoria', () => {
  it('empieza comprobando y autentica solo con identidad verificada', async () => {
    const api = mockApi();
    const controller = createSessionController(api);
    expect(controller.getSnapshot()).toEqual({
      status: 'checking',
      operation: 'check',
    });
    await controller.check();
    expect(controller.getSnapshot()).toEqual({
      status: 'authenticated',
      user: testUser,
      csrfError: null,
    });
  });

  it('interpreta exclusivamente SESSION_INVALID / 401 como ausencia confirmada', async () => {
    const api = mockApi();
    api.getCurrentUser.mockRejectedValue(invalid());
    const controller = createSessionController(api);
    await controller.check();
    expect(controller.getSnapshot()).toMatchObject({
      status: 'unauthenticated',
    });
    expect(api.refresh).not.toHaveBeenCalled();
  });

  it.each([
    new ApiError('network'),
    new ApiError('timeout'),
    new ApiError('contract'),
    new ApiError('http', { status: 503, code: 'SESSIONS_NOT_CONFIGURED' }),
    new ApiError('http', { status: 503, code: 'SESSIONS_UNAVAILABLE' }),
    new ApiError('http', { status: 503, code: 'AUTH_NOT_READY' }),
    new ApiError('http', { status: 401, code: 'UNKNOWN_ERROR' }),
    new ApiError('http', { status: 403, code: 'ORIGIN_FORBIDDEN' }),
    new ApiError('http', { status: 409, code: 'SESSION_BUSY' }),
    new ApiError('http', { status: 429, code: 'RATE_LIMITED' }),
  ])('no convierte un fallo de servicio en logout: %#', async (error) => {
    const api = mockApi();
    const controller = createSessionController(api);
    await controller.check();
    api.getCurrentUser.mockRejectedValueOnce(error);
    await controller.check();
    expect(controller.getSnapshot()).toMatchObject({
      status: 'unavailable',
      error,
    });
    expect(controller.getSnapshot()).not.toHaveProperty('user');
    expect(api.refresh).not.toHaveBeenCalled();
    expect(api.logout).not.toHaveBeenCalled();
  });

  it('hace refresh exclusivamente ante ACCESS_TOKEN_EXPIRED y repite /me una vez', async () => {
    const api = mockApi();
    api.getCurrentUser.mockRejectedValueOnce(expired());
    const controller = createSessionController(api);
    await controller.check();
    expect(api.refresh).toHaveBeenCalledTimes(1);
    expect(api.getCurrentUser).toHaveBeenCalledTimes(2);
    expect(controller.getSnapshot().status).toBe('authenticated');
  });

  it('comparte comprobación y refresh entre consumidores concurrentes', async () => {
    const api = mockApi();
    const refreshed = deferred<void>();
    api.getCurrentUser.mockRejectedValueOnce(expired());
    api.refresh.mockReturnValueOnce(refreshed.promise);
    const controller = createSessionController(api);
    const first = controller.check();
    const second = controller.check();
    expect(second).toBe(first);
    await vi.waitFor(() => expect(api.refresh).toHaveBeenCalledTimes(1));
    const third = controller.check();
    expect(third).toBe(first);
    refreshed.resolve();
    await Promise.all([first, second, third]);
    expect(api.refresh).toHaveBeenCalledTimes(1);
    expect(api.getCurrentUser).toHaveBeenCalledTimes(2);
    expect(controller.getSnapshot().status).toBe('authenticated');
  });

  it('no entra en bucle si /me sigue devolviendo token expirado', async () => {
    const api = mockApi();
    api.getCurrentUser.mockRejectedValue(expired());
    const controller = createSessionController(api);
    await controller.check();
    expect(api.refresh).toHaveBeenCalledTimes(1);
    expect(api.getCurrentUser).toHaveBeenCalledTimes(2);
    expect(controller.getSnapshot().status).toBe('unavailable');
  });

  it('termina como no autenticado si refresh confirma SESSION_INVALID', async () => {
    const api = mockApi();
    api.getCurrentUser.mockRejectedValueOnce(expired());
    api.refresh.mockRejectedValueOnce(invalid());
    const controller = createSessionController(api);
    await controller.check();
    expect(controller.getSnapshot().status).toBe('unauthenticated');
    expect(api.getCurrentUser).toHaveBeenCalledTimes(1);
  });

  it('no cierra sesión si refresh falla por indisponibilidad', async () => {
    const api = mockApi();
    api.getCurrentUser.mockRejectedValueOnce(expired());
    api.refresh.mockRejectedValueOnce(
      new ApiError('http', { status: 503, code: 'SESSIONS_UNAVAILABLE' }),
    );
    const controller = createSessionController(api);
    await controller.check();
    expect(controller.getSnapshot().status).toBe('unavailable');
    expect(api.getCurrentUser).toHaveBeenCalledTimes(1);
  });

  it('después de login renueva CSRF y consulta identidad, sin leer tokens', async () => {
    const api = mockApi();
    const controller = createSessionController(api);
    await controller.login(input);
    expect(api.login).toHaveBeenCalledTimes(1);
    expect(api.prepareCsrf).toHaveBeenCalledTimes(1);
    expect(api.getCurrentUser).toHaveBeenCalledTimes(1);
    expect(api.clearCsrf.mock.invocationCallOrder[1]).toBeGreaterThan(
      api.login.mock.invocationCallOrder[0] ?? 0,
    );
    expect(api.prepareCsrf.mock.invocationCallOrder[0]).toBeLessThan(
      api.getCurrentUser.mock.invocationCallOrder[0] ?? 0,
    );
    expect(controller.getSnapshot().status).toBe('authenticated');
  });

  it('no repite login correcto si falla renovar CSRF pero /me verifica identidad', async () => {
    const api = mockApi();
    const error = new ApiError('network');
    api.prepareCsrf.mockRejectedValueOnce(error);
    const controller = createSessionController(api);
    await controller.login(input);
    expect(controller.getSnapshot()).toMatchObject({
      status: 'authenticated',
      csrfError: error,
    });
    expect(api.login).toHaveBeenCalledTimes(1);
  });

  it('no refresca ni consulta /me tras credenciales incorrectas', async () => {
    const api = mockApi();
    api.login.mockRejectedValueOnce(
      new ApiError('http', { status: 401, code: 'INVALID_CREDENTIALS' }),
    );
    const controller = createSessionController(api);
    await controller.login(input);
    expect(controller.getSnapshot()).toMatchObject({
      status: 'unauthenticated',
      error: { code: 'INVALID_CREDENTIALS' },
    });
    expect(api.refresh).not.toHaveBeenCalled();
    expect(api.getCurrentUser).not.toHaveBeenCalled();
  });

  it.each([
    new ApiError('network'),
    new ApiError('timeout'),
    new ApiError('contract', { status: 200 }),
  ])('no repite login de resultado incierto %#', async (error) => {
    const api = mockApi();
    api.login.mockRejectedValueOnce(error);
    const controller = createSessionController(api);
    await controller.login(input);
    expect(controller.getSnapshot()).toMatchObject({
      status: 'unavailable',
      operation: 'login',
      resultUncertain: true,
    });
    expect(api.login).toHaveBeenCalledTimes(1);
    expect(api.getCurrentUser).not.toHaveBeenCalled();
  });

  it('mantiene el resultado incierto si login fue correcto pero /me devuelve 503', async () => {
    const api = mockApi();
    api.getCurrentUser.mockRejectedValueOnce(
      new ApiError('http', { status: 503 }),
    );
    const controller = createSessionController(api);
    await controller.login(input);
    expect(controller.getSnapshot()).toMatchObject({
      status: 'unavailable',
      operation: 'login',
      resultUncertain: true,
    });
    expect(api.login).toHaveBeenCalledTimes(1);
  });

  it('no duplica login por doble envío ni consulta /me mientras está pendiente', async () => {
    const api = mockApi();
    const login = deferred<void>();
    api.login.mockReturnValueOnce(login.promise);
    const controller = createSessionController(api);
    const first = controller.login(input);
    expect(controller.login(input)).toBe(first);
    expect(controller.check()).toBe(first);
    expect(api.getCurrentUser).not.toHaveBeenCalled();
    login.resolve();
    await first;
    expect(api.login).toHaveBeenCalledTimes(1);
  });

  it('logout confirmado limpia el estado y prepara un CSRF nuevo', async () => {
    const api = mockApi();
    const controller = createSessionController(api);
    await controller.check();
    await controller.logout();
    expect(controller.getSnapshot()).toMatchObject({
      status: 'unauthenticated',
      signedOut: true,
      csrfError: null,
    });
    expect(api.logout).toHaveBeenCalledTimes(1);
    expect(api.prepareCsrf).toHaveBeenCalledTimes(1);
  });

  it('no confunde el fallo de preparar CSRF con el resultado del logout 204', async () => {
    const api = mockApi();
    api.prepareCsrf.mockRejectedValueOnce(new ApiError('network'));
    const controller = createSessionController(api);
    await controller.logout();
    expect(controller.getSnapshot()).toMatchObject({
      status: 'unauthenticated',
      signedOut: true,
      csrfError: { kind: 'network' },
    });
  });

  it.each([
    new ApiError('network'),
    new ApiError('timeout'),
    new ApiError('http', { status: 503, code: 'SESSIONS_UNAVAILABLE' }),
  ])('no afirma que logout tuvo éxito cuando falla %#', async (error) => {
    const api = mockApi();
    const controller = createSessionController(api);
    await controller.check();
    api.logout.mockRejectedValueOnce(error);
    await controller.logout();
    expect(controller.getSnapshot()).toMatchObject({
      status: 'unavailable',
      operation: 'logout',
    });
    expect(api.logout).toHaveBeenCalledTimes(1);
  });

  it('no duplica logout ni deja que una comprobación se interponga', async () => {
    const api = mockApi();
    const logout = deferred<void>();
    api.logout.mockReturnValueOnce(logout.promise);
    const controller = createSessionController(api);
    const first = controller.logout();
    expect(controller.logout()).toBe(first);
    expect(controller.check()).toBe(first);
    logout.resolve();
    await first;
    expect(api.logout).toHaveBeenCalledTimes(1);
    expect(api.getCurrentUser).not.toHaveBeenCalled();
  });

  it('una respuesta tardía de /me no restaura al usuario después de logout', async () => {
    const api = mockApi();
    const late = deferred<AuthUser>();
    api.getCurrentUser.mockReturnValueOnce(late.promise);
    const controller = createSessionController(api);
    const pending = controller.check();
    await controller.logout();
    late.resolve(testUser);
    await pending;
    expect(controller.getSnapshot()).toMatchObject({
      status: 'unauthenticated',
      signedOut: true,
    });
    expect(api.getCurrentUser.mock.calls[0]?.[0].aborted).toBe(true);
  });

  it('un error tardío de /me no sobrescribe el logout confirmado', async () => {
    const api = mockApi();
    const late = deferred<AuthUser>();
    api.getCurrentUser.mockReturnValueOnce(late.promise);
    const controller = createSessionController(api);
    const pending = controller.check();
    await controller.logout();
    late.reject(expired());
    await pending;
    expect(api.refresh).not.toHaveBeenCalled();
    expect(controller.getSnapshot()).toMatchObject({
      status: 'unauthenticated',
      signedOut: true,
    });
  });

  it('un refresh tardío no vuelve a consultar /me después de logout', async () => {
    const api = mockApi();
    const late = deferred<void>();
    api.getCurrentUser.mockRejectedValueOnce(expired());
    api.refresh.mockReturnValueOnce(late.promise);
    const controller = createSessionController(api);
    const pending = controller.check();
    await vi.waitFor(() => expect(api.refresh).toHaveBeenCalledTimes(1));
    await controller.logout();
    late.resolve();
    await pending;
    expect(api.getCurrentUser).toHaveBeenCalledTimes(1);
    expect(controller.getSnapshot()).toMatchObject({
      status: 'unauthenticated',
      signedOut: true,
    });
  });

  it('un login tardío no restaura identidad después de logout', async () => {
    const api = mockApi();
    const late = deferred<void>();
    api.login.mockReturnValueOnce(late.promise);
    const controller = createSessionController(api);
    const pending = controller.login(input);
    await controller.logout();
    late.resolve();
    await pending;
    expect(api.getCurrentUser).not.toHaveBeenCalled();
    expect(controller.getSnapshot()).toMatchObject({
      status: 'unauthenticated',
      signedOut: true,
    });
  });

  it('publica snapshots estables y permite dejar de escuchar', async () => {
    const controller = createSessionController(mockApi());
    expect(controller.getSnapshot()).toBe(controller.getSnapshot());
    const listener = vi.fn();
    const unsubscribe = controller.subscribe(listener);
    await controller.check();
    expect(listener).toHaveBeenCalledTimes(2);
    unsubscribe();
    await controller.check();
    expect(listener).toHaveBeenCalledTimes(2);
  });
});
