import type { ApiError } from '../../../shared/api/errors';

// Exclusión mutua por intento y enfriamiento de servidor. No reintenta POST.
// Vive fuera de React: el reloj solo se consulta al ejecutar una acción.
export function createReviewOperations() {
  let flight: AbortController | null = null;
  let retryAt = 0;
  let blocked = false;
  let disposed = false;
  return {
    begin(reload: boolean) {
      if (disposed || flight || Date.now() < retryAt || (!reload && blocked))
        return null;
      flight = new AbortController();
      return flight;
    },
    isCurrent: (abort: AbortController) =>
      !disposed && flight === abort && !abort.signal.aborted,
    fail(error: ApiError) {
      blocked = true;
      retryAt = Date.now() + (error.retryAfterMs ?? 0);
    },
    accept() {
      blocked = false;
      retryAt = 0;
    },
    finish(abort: AbortController) {
      if (flight !== abort) return false;
      flight = null;
      return !disposed && !abort.signal.aborted;
    },
    activate() {
      disposed = false;
    },
    dispose() {
      disposed = true;
      flight?.abort();
      flight = null;
    },
  };
}
