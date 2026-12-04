import { waitForResult } from './cancellation';
import { ApiError, throwIfAborted } from './errors';

export function createCsrfManager(
  loadToken: (signal: AbortSignal) => Promise<string>,
) {
  let token: string | undefined;
  let generation = 0;
  let pending:
    { promise: Promise<string>; controller: AbortController } | undefined;

  function clear() {
    token = undefined;
    generation += 1;
    pending?.controller.abort();
    pending = undefined;
  }

  async function getToken(signal?: AbortSignal): Promise<string> {
    throwIfAborted(signal);
    if (token !== undefined) return token;
    if (!pending) {
      const currentGeneration = generation;
      const controller = new AbortController();
      const promise = loadToken(controller.signal)
        .then((value) => {
          if (currentGeneration !== generation)
            throw new ApiError('csrf-reset');
          token = value;
          return value;
        })
        .finally(() => {
          if (pending?.promise === promise) pending = undefined;
        });
      pending = { promise, controller };
    }
    return waitForResult(pending.promise, signal);
  }

  // Solo invalida el token rechazado; otra solicitud podría haberlo renovado.
  function invalidate(rejectedToken: string) {
    if (token === rejectedToken) clear();
  }

  return { getToken, clear, invalidate };
}
