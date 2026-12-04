import { createApiClient } from '../../../shared/api/client';
import { nullResponseSchema } from '../../../shared/api/contracts';
import { ApiError } from '../../../shared/api/errors';
import { loginInputSchema, type LoginInput } from '../schemas/login';
import { currentUserResponseSchema } from './contracts';

export function createAuthApi(client = createApiClient()) {
  async function getCurrentUser(signal: AbortSignal) {
    const response = await client.get(
      '/api/auth/me',
      currentUserResponseSchema,
      {
        signal,
        retryBusyOnce: true,
      },
    );
    return response.data.user;
  }

  async function login(input: LoginInput, signal: AbortSignal) {
    const parsed = loginInputSchema.safeParse(input);
    if (!parsed.success) throw new ApiError('validation');
    await client.post('/api/auth/login', nullResponseSchema, parsed.data, {
      signal,
      // Solo el rechazo CSRF explícito previo al handler permite una repetición.
      retryCsrfOnce: true,
    });
  }

  async function refresh(signal: AbortSignal) {
    await client.post(
      '/api/auth/refresh',
      nullResponseSchema,
      {},
      {
        signal,
        retryCsrfOnce: true,
      },
    );
  }

  async function logout(signal: AbortSignal) {
    await client.postEmpty(
      '/api/auth/logout',
      {},
      {
        signal,
        retryCsrfOnce: true,
      },
    );
  }

  return {
    getCurrentUser,
    login,
    refresh,
    logout,
    clearCsrf: client.clearCsrf,
    prepareCsrf: client.prepareCsrf,
  };
}

export type AuthApi = ReturnType<typeof createAuthApi>;
