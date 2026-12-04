import { ApiError } from '../../../shared/api/errors';
import { createAuthApi, type AuthApi } from '../api/auth-api';
import type { AuthUser } from '../api/contracts';
import type { LoginInput } from '../schemas/login';

type Operation = 'check' | 'login' | 'logout';

export type SessionState =
  | { status: 'checking'; operation: Operation }
  | {
      status: 'authenticated';
      user: AuthUser;
      csrfError: ApiError | null;
    }
  | {
      status: 'unauthenticated';
      error: ApiError | null;
      signedOut: boolean;
      csrfError: ApiError | null;
    }
  | {
      status: 'unavailable';
      operation: Operation;
      error: ApiError;
      resultUncertain: boolean;
    };

function asApiError(error: unknown) {
  return error instanceof ApiError ? error : new ApiError('network');
}

function isInvalidSession(error: ApiError) {
  return (
    error.kind === 'http' &&
    error.status === 401 &&
    error.code === 'SESSION_INVALID'
  );
}

function isUncertain(error: ApiError) {
  return (
    error.kind === 'network' ||
    error.kind === 'timeout' ||
    error.kind === 'aborted' ||
    error.kind === 'contract'
  );
}

// Coordinador en memoria, independiente de React para probar carreras y límites.
export function createSessionController(api: AuthApi = createAuthApi()) {
  let state: SessionState = { status: 'checking', operation: 'check' };
  const listeners = new Set<() => void>();
  const requests = new Set<AbortController>();
  let generation = 0;
  let checkFlight: Promise<void> | undefined;
  let refreshFlight: { generation: number; promise: Promise<void> } | undefined;
  let mutation:
    { operation: 'login' | 'logout'; promise: Promise<void> } | undefined;

  function publish(next: SessionState) {
    state = next;
    listeners.forEach((listener) => listener());
  }

  function cancel() {
    generation += 1;
    requests.forEach((request) => request.abort());
    requests.clear();
    checkFlight = undefined;
    refreshFlight = undefined;
    mutation = undefined;
    api.clearCsrf();
  }

  function context() {
    const controller = new AbortController();
    requests.add(controller);
    return { generation, controller, signal: controller.signal };
  }

  type Context = ReturnType<typeof context>;

  function isCurrent(run: Context) {
    return run.generation === generation && !run.signal.aborted;
  }

  function assertCurrent(run: Context) {
    if (!isCurrent(run)) throw new ApiError('aborted');
  }

  function refreshOnce(run: Context) {
    assertCurrent(run);
    if (refreshFlight?.generation === run.generation)
      return refreshFlight.promise;
    const promise = api.refresh(run.signal).finally(() => {
      if (refreshFlight?.promise === promise) refreshFlight = undefined;
    });
    refreshFlight = { generation: run.generation, promise };
    return promise;
  }

  async function readUser(run: Context) {
    try {
      return await api.getCurrentUser(run.signal);
    } catch (error) {
      const failure = asApiError(error);
      if (
        failure.kind !== 'http' ||
        failure.status !== 401 ||
        failure.code !== 'ACCESS_TOKEN_EXPIRED'
      ) {
        throw failure;
      }
      await refreshOnce(run);
      assertCurrent(run);
      // Segunda lectura sin recursión: otro 401 no provoca otro refresh.
      return api.getCurrentUser(run.signal);
    }
  }

  function unauthenticated(error: ApiError | null = null) {
    // Una sesión inválida puede implicar cookies eliminadas por el backend.
    api.clearCsrf();
    publish({
      status: 'unauthenticated',
      error,
      signedOut: false,
      csrfError: null,
    });
  }

  function check(): Promise<void> {
    // No consultar /me mientras una mutación puede estar cambiando las cookies.
    if (mutation) return mutation.promise;
    if (checkFlight) return checkFlight;
    const run = context();
    publish({ status: 'checking', operation: 'check' });
    const promise = (async () => {
      try {
        const user = await readUser(run);
        if (isCurrent(run))
          publish({ status: 'authenticated', user, csrfError: null });
      } catch (error) {
        if (!isCurrent(run)) return;
        const failure = asApiError(error);
        if (isInvalidSession(failure)) unauthenticated();
        else
          publish({
            status: 'unavailable',
            operation: 'check',
            error: failure,
            resultUncertain: false,
          });
      } finally {
        requests.delete(run.controller);
        if (run.generation === generation) checkFlight = undefined;
      }
    })();
    checkFlight = promise;
    return promise;
  }

  function login(input: LoginInput): Promise<void> {
    if (mutation) return mutation.promise;
    if (state.status === 'authenticated') return Promise.resolve();
    cancel();
    const run = context();
    publish({ status: 'checking', operation: 'login' });
    const promise = (async () => {
      let committed = false;
      try {
        await api.login(input, run.signal);
        committed = true;
        assertCurrent(run);
        api.clearCsrf();
        let csrfError: ApiError | null = null;
        try {
          await api.prepareCsrf(run.signal);
        } catch (error) {
          csrfError = asApiError(error);
        }
        assertCurrent(run);
        const user = await readUser(run);
        if (isCurrent(run))
          publish({ status: 'authenticated', user, csrfError });
      } catch (error) {
        if (!isCurrent(run)) return;
        const failure = asApiError(error);
        const rejected =
          failure.kind === 'validation' ||
          (failure.kind === 'http' &&
            ((failure.status === 401 &&
              failure.code === 'INVALID_CREDENTIALS') ||
              failure.status === 422 ||
              failure.status === 429 ||
              (failure.status === 403 && failure.code === 'CSRF_INVALID')));
        if ((rejected && !committed) || isInvalidSession(failure)) {
          unauthenticated(failure);
        } else {
          publish({
            status: 'unavailable',
            operation: 'login',
            error: failure,
            resultUncertain: committed || isUncertain(failure),
          });
        }
      } finally {
        requests.delete(run.controller);
        if (run.generation === generation) mutation = undefined;
      }
    })();
    mutation = { operation: 'login', promise };
    return promise;
  }

  function logout(): Promise<void> {
    if (mutation?.operation === 'logout') return mutation.promise;
    // Invalida inmediatamente /me, refresh y cualquier respuesta de login anterior.
    cancel();
    const run = context();
    publish({ status: 'checking', operation: 'logout' });
    const promise = (async () => {
      try {
        await api.logout(run.signal);
        assertCurrent(run);
        // El 204 confirma el cierre aunque después falle la preparación CSRF.
        api.clearCsrf();
        let csrfError: ApiError | null = null;
        try {
          await api.prepareCsrf(run.signal);
        } catch (error) {
          csrfError = asApiError(error);
        }
        if (isCurrent(run))
          publish({
            status: 'unauthenticated',
            error: null,
            signedOut: true,
            csrfError,
          });
      } catch (error) {
        if (!isCurrent(run)) return;
        const failure = asApiError(error);
        publish({
          status: 'unavailable',
          operation: 'logout',
          error: failure,
          resultUncertain: isUncertain(failure),
        });
      } finally {
        requests.delete(run.controller);
        if (run.generation === generation) mutation = undefined;
      }
    })();
    mutation = { operation: 'logout', promise };
    return promise;
  }

  return {
    getSnapshot: () => state,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    check,
    login,
    logout,
    cancel,
  };
}

export type SessionController = ReturnType<typeof createSessionController>;
