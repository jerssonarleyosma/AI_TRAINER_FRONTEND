import { ApiError } from '../../shared/api/errors';

export function examErrorMessage(error: ApiError) {
  switch (error.code) {
    case 'EXAMS_NOT_READY':
      return 'Los exámenes todavía no están habilitados.';
    case 'EXAMS_UNAVAILABLE':
      return 'El servicio de exámenes no está disponible temporalmente.';
    case 'EXAM_NOT_CONFIGURED':
      return 'El formador debe configurar las preguntas y su duración.';
    case 'EXAM_IN_PROGRESS':
      return 'Ya hay un examen en curso. Chat bloqueado durante el examen.';
    case 'EXAM_REVISION_CONFLICT':
      return 'Otra pestaña cambió la respuesta. Actualiza antes de continuar; no se sobrescribirá automáticamente.';
    case 'REVIEW_CLOSED':
      return 'La revisión ya está finalizada y no se puede modificar.';
    case 'FINAL_EXAM_REQUIRED':
      return 'Este curso requiere el examen final; no se permite entregar preguntas individualmente.';
    case 'EXAM_AI_RATE_LIMITED':
      return 'Se alcanzó el límite de sugerencias de IA. Espera antes de solicitar otra.';
  }
  if (error.kind === 'http') {
    switch (error.status) {
      case 401:
        return 'Es necesario comprobar la sesión.';
      case 403:
        return 'No tienes acceso o no se pudo verificar la seguridad de la solicitud.';
      case 404:
        return 'El curso, intento o revisión no está disponible para tu usuario.';
      case 409:
        return 'El estado del examen cambió. Actualiza la vista antes de continuar.';
      case 422:
        return 'Revisa los datos de la operación.';
      case 429:
        return 'Hay demasiadas solicitudes. Respeta la espera indicada por el servidor.';
      case 503:
        return 'El servicio de exámenes no está disponible.';
    }
  }
  return 'No se pudo confirmar el estado del examen. No se ha supuesto un resultado exitoso.';
}
