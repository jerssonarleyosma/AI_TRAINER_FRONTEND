import { ApiError } from '../../shared/api/errors';

export function questionErrorMessage(error: ApiError) {
  if (error.kind === 'http') {
    if (error.status === 409 && error.code === 'EXAM_IN_PROGRESS')
      return 'Chat bloqueado durante el examen.';
    if (error.status === 401)
      return 'Comprueba tu sesión antes de continuar. La pregunta no se reenviará automáticamente.';
    if (error.status === 403)
      return error.code === 'CSRF_INVALID'
        ? 'No se pudo verificar la protección CSRF. Se preparará una nueva antes de tu próximo envío manual; esta pregunta no se ha reenviado.'
        : error.code === 'ORIGIN_FORBIDDEN'
          ? 'El origen de la aplicación no está autorizado. Es necesario revisar la integración.'
          : 'No tienes permiso para consultar este material.';
    if (error.status === 404) return 'El material ya no está disponible.';
    if (error.status === 409)
      return 'El material todavía no está listo para consultas.';
    if (error.status === 422)
      return 'Revisa la pregunta: debe tener entre 3 y 2000 caracteres.';
    if (error.status === 429)
      return 'Se alcanzó el límite de consultas. Espera antes de enviar otra pregunta.';
    if (error.status === 503 && error.code === 'RAG_NOT_READY')
      return 'El asistente todavía no está habilitado.';
    if (error.status === 502 || error.status === 503)
      return 'El asistente no está disponible temporalmente.';
  }
  if (
    error.kind === 'network' ||
    error.kind === 'timeout' ||
    error.kind === 'aborted'
  )
    return 'No se puede confirmar el resultado de la consulta. Puede haberse procesado; no se reenviará automáticamente.';
  return 'No se pudo obtener una respuesta válida. La consulta no se reenviará automáticamente.';
}
