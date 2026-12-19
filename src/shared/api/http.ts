import type { z } from 'zod';
import { errorResponseSchema } from './contracts';
import { ApiError } from './errors';

export type ApiPath = `/api/${string}`;
export type JsonBody = Record<string, unknown>;

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: JsonBody;
  csrfToken?: string;
  signal?: AbortSignal;
  timeoutMs?: number;
  query?: URLSearchParams;
};

export const REQUEST_TIMEOUT_MS = 15_000;

export function parseRetryAfter(value: string | null, now = Date.now()) {
  if (value === null) return null;
  const trimmed = value.trim();
  if (/^\d+$/.test(trimmed)) {
    const milliseconds = Number(trimmed) * 1000;
    return Number.isSafeInteger(milliseconds) ? milliseconds : null;
  }
  // Fecha HTTP estándar; no interpretar números negativos/decimales como fechas.
  if (
    !/^[A-Za-z]{3}, \d{2} [A-Za-z]{3} \d{4} \d{2}:\d{2}:\d{2} GMT$/.test(
      trimmed,
    )
  ) {
    return null;
  }
  const date = Date.parse(trimmed);
  return Number.isFinite(date) ? Math.max(0, date - now) : null;
}

function hasJsonContentType(response: Response) {
  const mediaType = response.headers
    .get('content-type')
    ?.split(';')[0]
    ?.trim()
    .toLowerCase();
  return (
    mediaType === 'application/json' ||
    /^application\/[\w.+-]+\+json$/.test(mediaType ?? '')
  );
}

async function httpError(response: Response) {
  let code: string | undefined;
  if (hasJsonContentType(response)) {
    try {
      const body: unknown = await response.json();
      const parsed = errorResponseSchema.safeParse(body);
      if (parsed.success) code = parsed.data.error.code;
    } catch {
      // Conserva el estado HTTP aunque el body no pueda leerse o no sea JSON.
    }
  }
  return new ApiError('http', {
    status: response.status,
    ...(code ? { code } : {}),
    retryAfterMs: parseRetryAfter(response.headers.get('retry-after')),
  });
}

async function request<T>(
  path: ApiPath,
  expectedStatus: number,
  options: RequestOptions,
  decode: (response: Response) => Promise<T>,
): Promise<T> {
  // Solo rutas locales sin queries: el callback de correo no se implementa aquí.
  if (!/^\/api\/[a-z0-9/-]+$/i.test(path)) {
    throw new ApiError('contract');
  }
  const query = options.query?.toString();
  const requestPath = query ? `${path}?${query}` : path;
  const method = options.method ?? 'GET';
  if (method !== 'GET' && !options.csrfToken) {
    throw new ApiError('contract');
  }
  const timeout = AbortSignal.timeout(options.timeoutMs ?? REQUEST_TIMEOUT_MS);
  const signal = options.signal
    ? AbortSignal.any([options.signal, timeout])
    : timeout;
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (method !== 'GET') {
    headers['Content-Type'] = 'application/json';
    headers['X-CSRF-Token'] = options.csrfToken ?? '';
  }

  try {
    signal.throwIfAborted();
    const response = await fetch(requestPath, {
      method,
      credentials: 'include',
      cache: 'no-store',
      redirect: 'error',
      headers,
      signal,
      ...(method !== 'GET' ? { body: JSON.stringify(options.body ?? {}) } : {}),
    });
    if (!response.ok) {
      const error = await httpError(response);
      signal.throwIfAborted();
      throw error;
    }
    if (response.status !== expectedStatus) {
      throw new ApiError('contract', { status: response.status });
    }
    return await decode(response);
  } catch (error) {
    if (signal.aborted) {
      throw new ApiError(
        timeout.aborted && !options.signal?.aborted ? 'timeout' : 'aborted',
      );
    }
    if (error instanceof ApiError) throw error;
    throw new ApiError('network');
  }
}

export function requestJson<T>(
  path: ApiPath,
  schema: z.ZodType<T>,
  options: RequestOptions & { expectedStatus?: number } = {},
): Promise<T> {
  return request(
    path,
    options.expectedStatus ?? 200,
    options,
    async (response) => {
      if (response.status === 204 || !hasJsonContentType(response)) {
        throw new ApiError('contract', { status: response.status });
      }
      let body: unknown;
      try {
        body = await response.json();
      } catch (error) {
        if (error instanceof SyntaxError) {
          throw new ApiError('contract', { status: response.status });
        }
        throw error;
      }
      const parsed = schema.safeParse(body);
      if (!parsed.success) {
        throw new ApiError('contract', { status: response.status });
      }
      return parsed.data;
    },
  );
}

export function requestEmpty(
  path: ApiPath,
  options: RequestOptions,
): Promise<void> {
  return request(path, 204, options, () => Promise.resolve());
}
