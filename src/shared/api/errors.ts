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
  AI_NOT_CONFIGURED:
    'Falta configurar AI_PROVIDER, AI_API_KEY y AI_MODEL en el .env del backend.',
  AI_PROVIDER_UNAVAILABLE:
    'No se pudo contactar con el proveedor de IA. Revisa la conexión e inténtalo de nuevo.',
  AI_PROVIDER_ERROR:
    'El proveedor de IA rechazó el procesamiento. Verifica la clave, el acceso al modelo y la cuota.',
  AI_ACCESS_DENIED:
    'OpenAI rechazó la clave o sus permisos. Confirma que la clave sea del proyecto correcto y tenga permisos para Chat Completions y Embeddings.',
  AI_QUOTA_OR_RATE_LIMIT:
    'OpenAI alcanzó la cuota o el límite de solicitudes. Revisa créditos, facturación, límite de gasto y uso del proyecto.',
  AI_REQUEST_REJECTED:
    'OpenAI rechazó la solicitud. Verifica que el modelo admita salida JSON estructurada y que el documento no sea demasiado largo.',
  AI_MODEL_UNAVAILABLE:
    'El modelo configurado no está disponible para este proyecto. Revisa AI_MODEL y el acceso del proyecto.',
  TRAINING_STORAGE_UNAVAILABLE:
    'No se pudo descargar el archivo desde Storage. Verifica la configuración y los permisos del bucket.',
  TRAINING_DATABASE_UNAVAILABLE:
    'No se pudo guardar la ingesta en la base de datos. Revisa la migración y los permisos.',
  TRAINING_FILE_UNAVAILABLE:
    'No se encontró el archivo en Storage. Comprueba que la carga haya terminado correctamente.',
  TRAINING_FILE_INVALID:
    'El archivo almacenado no coincide con los datos de carga. Vuelve a cargarlo.',
  DOCUMENT_EXTRACTION_FAILED:
    'No se pudo leer el documento. Verifica que el archivo no esté dañado y vuelve a cargarlo.',
  DOCUMENT_TEXT_UNREADABLE:
    'No se encontró suficiente texto legible. Si es un PDF escaneado, necesita OCR antes de procesarlo.',
  DOCUMENT_TEXT_TOO_LARGE:
    'El texto del documento excede el límite de procesamiento. Divide el manual en archivos más pequeños.',
  TRAINING_TEXT_UNSUPPORTED:
    'El documento produjo demasiados fragmentos para procesarse. Divídelo en archivos más pequeños.',
  TRAINING_PROCESS_FAILED:
    'Falló la ingesta del documento. Inténtalo nuevamente y revisa la configuración del backend.',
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
