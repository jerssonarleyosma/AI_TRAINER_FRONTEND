import type { z } from 'zod';
import { waitForRetry } from './cancellation';
import { csrfResponseSchema } from './contracts';
import { createCsrfManager } from './csrf';
import { ApiError, throwIfAborted } from './errors';
import { requestEmpty, requestJson, type ApiPath, type JsonBody } from './http';

type ReadOptions = {
  signal?: AbortSignal;
  retryBusyOnce?: boolean;
  timeoutMs?: number;
  query?: URLSearchParams;
};

type WriteOptions = {
  signal?: AbortSignal;
  expectedStatus?: 200 | 201;
  timeoutMs?: number;
  // Solo activar cuando el contrato confirme rechazo ANTES de ejecutar la acción.
  retryCsrfOnce?: boolean;
};

const MAX_BUSY_WAIT_MS = 5000;

export function createApiClient() {
  let contextGeneration = 0;
  const csrf = createCsrfManager(async (signal) => {
    const response = await requestJson('/api/auth/csrf', csrfResponseSchema, {
      signal,
    });
    return response.data.csrfToken;
  });

  async function get<T>(
    path: ApiPath,
    schema: z.ZodType<T>,
    options: ReadOptions = {},
  ): Promise<T> {
    try {
      return await requestJson(path, schema, options);
    } catch (error) {
      if (
        !options.retryBusyOnce ||
        !(error instanceof ApiError) ||
        error.kind !== 'http' ||
        error.status !== 409 ||
        error.code !== 'SESSION_BUSY' ||
        error.retryAfterMs === null ||
        error.retryAfterMs > MAX_BUSY_WAIT_MS
      ) {
        throw error;
      }
      await waitForRetry(error.retryAfterMs, options.signal);
      // Una sola repetición; no se llama recursivamente a get.
      return requestJson(path, schema, options);
    }
  }

  async function write<T>(
    send: (token: string) => Promise<T>,
    options: WriteOptions,
  ): Promise<T> {
    const generation = contextGeneration;
    function checkContext() {
      throwIfAborted(options.signal);
      if (generation !== contextGeneration) throw new ApiError('csrf-reset');
    }
    const token = await csrf.getToken(options.signal);
    checkContext();
    try {
      return await send(token);
    } catch (error) {
      if (
        !(error instanceof ApiError) ||
        error.kind !== 'http' ||
        error.status !== 403 ||
        error.code !== 'CSRF_INVALID'
      ) {
        throw error;
      }
      checkContext();
      csrf.invalidate(token);
      if (!options.retryCsrfOnce) throw error;
      const renewedToken = await csrf.getToken(options.signal);
      checkContext();
      // Sin reintentos ante red/timeout ni un segundo rechazo CSRF.
      try {
        return await send(renewedToken);
      } catch (retryError) {
        if (
          retryError instanceof ApiError &&
          retryError.status === 403 &&
          retryError.code === 'CSRF_INVALID' &&
          generation === contextGeneration
        ) {
          csrf.invalidate(renewedToken);
        }
        throw retryError;
      }
    }
  }

  function clearCsrf() {
    contextGeneration += 1;
    csrf.clear();
  }

  function post<T>(
    path: ApiPath,
    schema: z.ZodType<T>,
    body: JsonBody,
    options: WriteOptions = {},
  ) {
    return write(
      (csrfToken) =>
        requestJson(path, schema, {
          method: 'POST',
          body,
          csrfToken,
          ...(options.signal ? { signal: options.signal } : {}),
          ...(options.timeoutMs ? { timeoutMs: options.timeoutMs } : {}),
          expectedStatus: options.expectedStatus ?? 200,
        }),
      options,
    );
  }

  function patch<T>(
    path: ApiPath,
    schema: z.ZodType<T>,
    body: JsonBody,
    options: WriteOptions = {},
  ) {
    return write(
      (csrfToken) =>
        requestJson(path, schema, {
          method: 'PATCH',
          body,
          csrfToken,
          ...(options.signal ? { signal: options.signal } : {}),
          ...(options.timeoutMs ? { timeoutMs: options.timeoutMs } : {}),
          expectedStatus: options.expectedStatus ?? 200,
        }),
      options,
    );
  }

  function postEmpty(
    path: ApiPath,
    body: JsonBody,
    options: Omit<WriteOptions, 'expectedStatus'> = {},
  ) {
    return write(
      (csrfToken) =>
        requestEmpty(path, {
          method: 'POST',
          body,
          csrfToken,
          ...(options.signal ? { signal: options.signal } : {}),
        }),
      options,
    );
  }

  function put<T>(
    path: ApiPath,
    schema: z.ZodType<T>,
    body: JsonBody,
    options: WriteOptions = {},
  ) {
    return write(
      (csrfToken) =>
        requestJson(path, schema, {
          method: 'PUT',
          body,
          csrfToken,
          ...(options.signal ? { signal: options.signal } : {}),
          ...(options.timeoutMs ? { timeoutMs: options.timeoutMs } : {}),
          expectedStatus: options.expectedStatus ?? 200,
        }),
      options,
    );
  }

  function del<T>(
    path: ApiPath,
    schema: z.ZodType<T>,
    options: WriteOptions = {},
  ) {
    return write(
      (csrfToken) =>
        requestJson(path, schema, {
          method: 'DELETE',
          csrfToken,
          ...(options.signal ? { signal: options.signal } : {}),
          ...(options.timeoutMs ? { timeoutMs: options.timeoutMs } : {}),
          expectedStatus: options.expectedStatus ?? 200,
        }),
      options,
    );
  }

  return {
    get,
    post,
    patch,
    put,
    del,
    postEmpty,
    prepareCsrf: csrf.getToken,
    clearCsrf,
  };
}
