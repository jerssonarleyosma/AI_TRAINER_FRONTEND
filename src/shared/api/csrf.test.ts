// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { createCsrfManager } from './csrf';

function deferredToken() {
  let finish: (value: string) => void = () => {
    throw new Error('Promesa aún no preparada.');
  };
  const promise = new Promise<string>((resolve) => {
    finish = resolve;
  });
  return { promise, finish };
}

describe('CSRF exclusivamente en memoria', () => {
  it('comparte la carga entre consumidores y reutiliza el token', async () => {
    const load = vi.fn(() => Promise.resolve('test-token'));
    const csrf = createCsrfManager(load);
    await expect(
      Promise.all([csrf.getToken(), csrf.getToken(), csrf.getToken()]),
    ).resolves.toEqual(['test-token', 'test-token', 'test-token']);
    expect(await csrf.getToken()).toBe('test-token');
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('obtiene un token nuevo después de limpiar el contexto', async () => {
    const load = vi
      .fn<() => Promise<string>>()
      .mockResolvedValueOnce('test-old')
      .mockResolvedValueOnce('test-new');
    const csrf = createCsrfManager(load);
    expect(await csrf.getToken()).toBe('test-old');
    csrf.clear();
    expect(await csrf.getToken()).toBe('test-new');
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('no conserva una carga fallida ni la reintenta automáticamente', async () => {
    const load = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error('Error de prueba'))
      .mockResolvedValueOnce('test-token');
    const csrf = createCsrfManager(load);
    await expect(csrf.getToken()).rejects.toThrow('Error de prueba');
    expect(load).toHaveBeenCalledTimes(1);
    expect(await csrf.getToken()).toBe('test-token');
  });

  it('descarta respuestas tardías aunque el loader ignore abort', async () => {
    const old = deferredToken();
    const load = vi
      .fn<() => Promise<string>>()
      .mockReturnValueOnce(old.promise)
      .mockResolvedValueOnce('test-new');
    const csrf = createCsrfManager(load);
    const obsolete = csrf.getToken();
    const assertion = expect(obsolete).rejects.toMatchObject({
      kind: 'csrf-reset',
    });
    csrf.clear();
    expect(await csrf.getToken()).toBe('test-new');
    old.finish('test-old');
    await assertion;
    expect(await csrf.getToken()).toBe('test-new');
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('aborta la carga compartida al limpiar el contexto', async () => {
    const old = deferredToken();
    let loadingSignal: AbortSignal | undefined;
    const csrf = createCsrfManager((signal) => {
      loadingSignal = signal;
      return old.promise;
    });
    const pending = csrf.getToken();
    const assertion = expect(pending).rejects.toMatchObject({
      kind: 'csrf-reset',
    });
    csrf.clear();
    expect(loadingSignal?.aborted).toBe(true);
    old.finish('test-old');
    await assertion;
  });

  it('cancelar un consumidor no cancela el token de los demás', async () => {
    const load = deferredToken();
    const loader = vi.fn((signal: AbortSignal) => {
      expect(signal.aborted).toBe(false);
      return load.promise;
    });
    const csrf = createCsrfManager(loader);
    const controller = new AbortController();
    const canceled = csrf.getToken(controller.signal);
    const assertion = expect(canceled).rejects.toMatchObject({
      kind: 'aborted',
    });
    const other = csrf.getToken();
    controller.abort();
    await assertion;
    expect(loader.mock.calls[0]?.[0].aborted).toBe(false);
    load.finish('test-shared');
    expect(await other).toBe('test-shared');
    expect(await csrf.getToken()).toBe('test-shared');
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it('no inicia una carga para un consumidor ya cancelado', async () => {
    const load = vi.fn(() => Promise.resolve('test-token'));
    const csrf = createCsrfManager(load);
    const controller = new AbortController();
    controller.abort();
    await expect(csrf.getToken(controller.signal)).rejects.toMatchObject({
      kind: 'aborted',
    });
    expect(load).not.toHaveBeenCalled();
  });

  it('no invalida un token nuevo por un rechazo tardío de uno anterior', async () => {
    const load = vi
      .fn<() => Promise<string>>()
      .mockResolvedValueOnce('test-old')
      .mockResolvedValueOnce('test-new');
    const csrf = createCsrfManager(load);
    await csrf.getToken();
    csrf.invalidate('test-old');
    expect(await csrf.getToken()).toBe('test-new');
    csrf.invalidate('test-old');
    expect(await csrf.getToken()).toBe('test-new');
    expect(load).toHaveBeenCalledTimes(2);
  });
});
