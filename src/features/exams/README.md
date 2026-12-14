# Exámenes finales

Integración frontend con los contratos de `backend/docs/exam-checkpoints.md`
y `exam.schema.ts`, sin cambiar backend, SQL ni variables de despliegue.
Los fixtures ficticios están exclusivamente en `src/test/`.

## Disponible

- `/training/exams`: historial autorizado, paginado de 50 en 50 con `before`;
  notas, pendientes e `isBest` provienen del servidor.
- `/training/exams/attempts/:attemptId`: resolución de un intento propio activo,
  restauración de respuestas guardadas y consulta de resultados autorizados.
- Botón «Presentar examen» en la última lección, con confirmación explícita.
  Consulta `GET /documents/:id/preview`: solo permite iniciar con `ready:true`.
  Muestra `questionCount` y la duración del servidor, sin truncar cantidades,
  sustituir `null` por cero o sumar duraciones parciales.
  Solo los asesores asignados pueden iniciarlo. Navegar por lecciones no inicia
  un intento ni demuestra lectura verificada por el backend.
- Los checkpoints se retiraron del recorrido de estudio. El examen muestra
  todas las preguntas que devuelve el backend, sin incorporar respuestas ni
  soluciones del currículo al intento.
- Coordinación autenticada del intento propio en todos los cursos: recorre
  páginas y confirma el detalle antes de bloquear por un intento activo.
- Comprobación inicial, foco, visibilidad, reconexión y aviso entre pestañas.
  BroadcastChannel solo transporta `revalidate`, nunca respuestas o soluciones.
- El chat está disponible durante el estudio, incluso si el servicio de
  exámenes no está habilitado. Se desmonta al comenzar, confirmar un intento
  activo o recibir `EXAM_IN_PROGRESS`: cancela consultas, dictado y lectura.
  Una vez bloqueado, un error de red o 503 no lo libera. Solo una comprobación
  autoritativa de cierre/ausencia permite volver a usarlo.
- Cuatro tipos de respuesta accesibles, texto de hasta 8000 caracteres,
  autosave con debounce y cola por pregunta. Revisiones del servidor y versiones
  locales separadas impiden sobrescribir una edición nueva con respuestas viejas.
- La entrega manual espera los guardados. Los fallos impiden entregar y no se
  reintentan automáticamente. Conflictos y reconexión recargan el servidor con
  aviso explícito de que los borradores no confirmados pueden perderse.
- Duración total del intento: `expiresAt - startedAt`. El contador usa
  `expiresAt`; recargar no reinicia el plazo. Al vencer se detiene la edición y
  se consulta el intento: el backend materializa el cierre, sin inventar éxito
  ni intentar guardar borradores vencidos.
- Gestión de materiales: configuración del examen para propietario/formador o
  admin en documentos listos o publicados. Checkpoints consultados mediante
  `GET /documents/:id/checkpoints`; su contenido legacy se valida antes de
  renderizar. Un duplicado excluido no pide tiempo propio aunque `valid:false`.
- Tiempo del checkpoint: PUT `/lessons/:id/checkpoint` con solo
  `{durationSeconds}`. Tiempo entero elegido por el formador, 15–3600 segundos,
  sin valor predeterminado y sin usar los minutos de la lección. El contenido
  inválido se corrige en la edición de lecciones existente, no mediante este PUT.
- Banco: lectura autorizada desde el currículo y edición de los cuatro tipos.
  PUT `/questions/:id` envía la definición completa, no solo el tiempo. Los
  campos omitidos por el servidor se muestran vacíos; no se adivinan soluciones.
- Tras guardar se consultan nuevamente checkpoints, currículo y preview. Se
  distinguen guardado fallido y guardado confirmado cuyo refresco falla. Las
  soluciones no se guardan en localStorage ni se transmiten entre pestañas.
- `409 EXAM_IN_PROGRESS` al consultar el currículo muestra acceso al intento
  sin depender de volver a descargar el material.
- Formador → Calificaciones y `/training/exams/reviews`: bandeja de pendientes
  sobre el historial paginado autorizado. No hay filtros de servidor inventados:
  se filtran las páginas cargadas y el cursor siempre procede de la página
  original. Los intentos propios se excluyen, incluso para administradores.
- El detalle de intentos ajenos permite revisar abiertas contestadas pendientes
  cuando el backend entrega referencia y rúbrica. Decisión correcta/incorrecta,
  comentario obligatorio de 1–4000 caracteres y confirmación final separada.
  No se revisan intentos en curso ni se reabren revisiones finalizadas.
- Sugerencia de IA solo bajo petición explícita. No rellena la decisión ni el
  comentario, no confirma revisiones y se puede contradecir. Asociar una sugerencia
  a la decisión es opcional y exige que coincida `answerRevision`; las sugerencias
  antiguas solo se muestran como información.
- Las mutaciones de revisión se serializan por intento. No hay reintentos
  automáticos de POST ni llamadas facturables. Un conflicto o `REVIEW_CLOSED`
  consulta el estado actualizado; un fallo incierto bloquea nuevas mutaciones
  hasta un GET de reconciliación. Se respeta Retry-After, se cancelan peticiones
  al salir y se ignoran respuestas tardías.
- Cada confirmación usa `submissionId` y `expectedRevision`, y actualiza el
  intento completo devuelto por el backend. La última revisión puede cambiar
  la nota pendiente por la nota definitiva; nunca se calcula en el navegador.
- Se retiró de la pantalla del curso la entrega individual legacy. No hay
  respaldo legacy ni notas calculadas por el frontend.

## Pendiente

- Verificación end-to-end con cuentas de prueba y un entorno explícitamente
  autorizado. Las pruebas de este repositorio usan MSW, no sesiones reales.

La selección, deduplicación exacta de checkpoints, preparación, snapshot y suma
de tiempos pertenecen al backend. El preview no reserva preguntas ni duración;
el inicio vuelve a validar y prevalece el snapshot. El frontend no ejecuta
migraciones, regenera contenido ni modifica controles de activación.

El reloj local solo provoca una consulta al vencer: nunca confirma el cierre.
Las páginas y los permisos siguen siendo responsabilidad del servidor;
los directorios existentes únicamente enriquecen nombres cuando están autorizados.

## Verificación

`npm run check` ejecuta tipos, lint, formato, pruebas con MSW y build sin llamar al
backend real. Las pruebas cubren contratos, cursor, restauración de consulta,
bloqueo global, cancelación tardía, coordinación entre pestañas, errores,
Retry-After, colas, guardados fallidos, entrega incierta y recorrido de estudio
hasta el examen con los cuatro tipos, preview incompleto, límite de preguntas,
contenido legacy inválido, tiempos pendientes, duplicados y definición completa
del banco. La revisión se prueba con decisiones manuales, sugerencias
contradichas u omitidas, calificación parcial/final, ámbito autorizado,
autorrevisión impedida, revisiones cerradas, conflictos, errores HTTP,
resultado incierto, doble clic, paginación y respuestas tardías.
