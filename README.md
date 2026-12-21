# AI Trainer — Estado de Avance y Plan de Pruebas (QA)

**Última actualización:** 2026-12-19

---

## 1. Cambios implementados y verificados

### Aislamiento por rol y campañas
- **Rol `gerente` restringido a sus campañas asignadas:**
  - En SQL RLS (`can_manage_campaign`, `can_manage_cohort`, `campaigns`, `campaign_formadores`, `training_cohorts`, `campaign_list_members`), únicamente `admin` tiene vista y permisos globales de creación/eliminación de campañas.
  - En backend (`campaigns.routes.ts`), `POST /api/campaigns` y `DELETE /api/campaigns/:id` están restringidos a `admin`.
  - En frontend (`CampaignsPage.tsx`), se oculta el formulario de creación y el botón eliminar para `gerente`, mostrando solo sus campañas asignadas (o un aviso si aún no tiene asignaciones).
  - Se habilitó lectura de documentos publicados para `gerente` (`GET /api/training/documents` y política `training_documents_read_gerente`) para operar **Grupos de formación** (`/cohorts`).

- **Aislamiento estricto de `asesor`:**
  - En SQL RLS (`training_document_assigned_to_current_user`, `training_documents_read_assigned`, `training_lessons_read_assigned`, `training_asesor_dashboard_summary`), los asesores inscritos en `cohort_enrollments` solo ven cursos vinculados a sus cohortes activas (`cohort_day_items`) con `audience in ('training', 'all')`, ignorando asignaciones sueltas de otras campañas.
  - Triggers de limpieza automática en `cohort_enrollments` y `cohort_day_items` al retirar un asesor o quitar un curso de un día.
  - En frontend (`CourseCatalog.tsx`), se cargan todas las cohortes inscritas del asesor y se filtran únicamente sus cursos asignados.
  - Al crear usuarios (`AdminCreateUserForm.tsx` / `AdminUsersView.tsx`), la selección de campaña es obligatoria para `asesor`, `gerente` y `formador` (opcional solo para `admin` y `staff`).
  - Si un asesor aún no tiene grupo asignado, `AsesorDashboardPage` y `TrainingModulesPage` muestran *"Pendiente de asignación a campaña/grupo"* sin exponer cursos de otras campañas.

### Gestión de materiales, público objetivo y configuración de exámenes
- **Separación de vistas:**
  - **Material formativo (`/training/materials`):** enfocado en carga de archivos, generación de clase con IA y publicación, con enlace directo a configurar.
  - **Configurar material (`/training/configure`):** nueva entrada en el menú lateral (`AppSidebar`) con tarjetas de cursos y modal de pantalla completa (`MaterialConfigModal`) con pestañas **Lecciones y contenido** y **Configuración de examen**.
- **Público objetivo (`Capacitación (Grupos)` / `Staff Atento` / `Ambos`) exclusivo de `admin`:**
  - Restringido en `PATCH /api/training/documents/:id/audience`, `POST /api/training/documents/upload-url` y oculto para `formador` en frontend.
- **Configuración general del examen por curso:**
  - Nueva tabla y RPCs en Supabase (`exam_document_settings`, `training_exam_get_settings`, `training_exam_save_settings`).
  - Endpoints `GET /api/training/exams/documents/:id/settings` y `PUT /api/training/exams/documents/:id/settings`.
  - Desde `ExamConfiguration.tsx` se configura **Tiempo total (minutos)**, **Nota mínima (1.0 - 10.0)** y **Máximo de intentos**, distribuyendo automáticamente la duración entre todas las preguntas/checkpoints generados por la IA.
- **Evaluaciones `asesor` vs `staff`:**
  - `asesor` tiene examen habilitado en cursos `training` y `all` al revisar todas las lecciones; muestra avisos claros cuando faltan lecciones o falta configuración.
  - `staff` (**Staff Atento**) mantiene acceso libre a lecciones y tutor IA sin exámenes.

### Migraciones SQL asociadas (`AI_TRAINER_BACKEND/supabase/migrations/`)
- `20261219000000_role_campaign_isolation_and_exams.sql`
- `20261219010000_exam_general_settings.sql`

### Verificación técnica ejecutada
- `AI_TRAINER_BACKEND`: `npm run typecheck`, `npm run lint`, `npm run build` — **OK**
- `AI_TRAINER_FRONTEND`: `npm run typecheck`, `npm run lint`, `npm run build` — **OK**

---

## 2. Pendiente por probar (QA End-to-End)

- [ ] **Reprobación por nota mínima:** Que un `asesor` finalice el examen con una calificación menor a la `passingGrade` configurada (ej. `< 7.0`) y verificar que **no** marque el curso como aprobado, **no** emita certificado y **no** desbloquee el Día 2.
- [ ] **Límite de máximo de intentos (`maxAttempts`):** Configurar un límite (ej. `2` intentos), agotar los intentos con el `asesor` y confirmar que el sistema bloquee un intento adicional (`MAX_ATTEMPTS_REACHED`).
- [ ] **Aprobación completa y certificado:** Que el `asesor` apruebe el examen (`>= passingGrade`), verifique el cálculo correcto de la nota, el acceso al certificado (`/training/exams/attempts/:attemptId/certificate`) y el estado **Aprobado** en su catálogo y calendario.
- [ ] **Desbloqueo secuencial de días (Día 1 → Día 2):** Confirmar que al aprobar todos los cursos obligatorios del Día 1, se desbloquea automáticamente el acceso al Día 2 en el calendario y catálogo del `asesor`.
- [ ] **Calificación manual de preguntas abiertas:** Si el examen incluye preguntas `open_text`, verificar que quede en estado `pending_review`, que el `formador` pueda calificarlo en **Por calificar** (`/training/exams/reviews`) y que al aprobarlo se desbloquee el siguiente día.
- [ ] **Aislamiento de roles en runtime:**
  - `gerente` solo ve/gestiona sus campañas y grupos asignados.
  - `asesor` sin cohorte ve aviso de asignación pendiente y 0 cursos; `asesor` con cohorte solo ve los de su campaña.
  - `staff` solo accede a Biblioteca Staff sin opción de examen.
