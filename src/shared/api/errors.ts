export type ApiErrorKind =
  | 'http'
  | 'network'
  | 'aborted'
  | 'timeout'
  | 'contract'
  | 'csrf-reset'
  | 'validation';

const codeMessages: Record<string, string> = {
  INVALID_CREDENTIALS: 'El correo o la contraseña no son correctos.',
  ACCESS_TOKEN_EXPIRED: 'Es necesario renovar la sesión.',
  SESSION_INVALID: 'La sesión no es válida.',
  SESSION_BUSY: 'La sesión está ocupada. Inténtalo de nuevo en unos instantes.',
  CSRF_INVALID: 'No se pudo verificar la seguridad de la solicitud.',
  ORIGIN_FORBIDDEN: 'El origen del frontend no está autorizado por el backend.',
  SESSIONS_NOT_CONFIGURED:
    'El backend todavía no tiene configuradas las sesiones.',
  SESSIONS_UNAVAILABLE:
    'El servicio de sesiones no está disponible temporalmente.',
  AUTH_NOT_READY: 'La autenticación no está habilitada en este entorno.',
  VALIDATION_ERROR: 'Revisa los datos introducidos.',
  RATE_LIMITED: 'Se han realizado demasiadas solicitudes. Inténtalo más tarde.',
};

const kindMessages: Record<ApiErrorKind, string> = {
  http: 'No se pudo completar la solicitud.',
  network:
    'No se pudo contactar con el servicio. No se puede confirmar el resultado de la operación.',
  aborted: 'La solicitud se ha cancelado.',
  timeout:
    'El servicio no respondió a tiempo. No se puede confirmar el resultado de la operación.',
  contract: 'La respuesta del servicio no coincide con el contrato esperado.',
  'csrf-reset': 'El contexto de seguridad cambió durante la solicitud.',
  validation: 'Revisa los datos introducidos.',
};

// No conserva Response, URL, body, mensajes remotos, causas ni errores Zod.
export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status: number | null;
  readonly code: string | null;
  readonly retryAfterMs: number | null;

  constructor(
    kind: ApiErrorKind,
    details: {
      status?: number;
      code?: string;
      retryAfterMs?: number | null;
    } = {},
  ) {
    const knownMessage = details.code ? codeMessages[details.code] : undefined;
    super(knownMessage ?? kindMessages[kind]);
    this.name = 'ApiError';
    this.kind = kind;
    this.status = details.status ?? null;
    this.code = details.code ?? null;
    this.retryAfterMs = details.retryAfterMs ?? null;
  }
}

export function throwIfAborted(signal?: AbortSignal) {
  if (signal?.aborted) throw new ApiError('aborted');
}
