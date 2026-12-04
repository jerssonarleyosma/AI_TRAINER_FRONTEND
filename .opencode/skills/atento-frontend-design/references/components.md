
# Atento UI Components

## Principios generales

- Consultar brand.md antes de diseñar.
- Reutilizar componentes existentes.
- Utilizar design tokens.
- Mantener consistencia visual y funcional.
- Utilizar Lucide React cuando esté disponible.
- Evitar dependencias innecesarias.

## Buttons

Variantes:
- Primary: acción principal.
- Secondary: acción complementaria.
- Outline: acción alternativa.
- Ghost: acción de baja prioridad.
- Destructive: acciones irreversibles.

Especificaciones:
- Altura estándar: 40px.
- Border radius: 8px.
- Padding horizontal: 16px.
- Font weight: 500.

Estados obligatorios:
- Default.
- Hover.
- Active.
- Focus-visible.
- Disabled.
- Loading.

## Cards

- Fondo: surface.
- Border radius: 12px.
- Padding: 16px o 24px.
- Borde: 1px utilizando el token border.
- Sombras discretas.
- Título claramente identificable.
- Contenido organizado jerárquicamente.
- No utilizar hover interactivo en tarjetas estáticas.

## Inputs

- Altura estándar: 40px.
- Border radius: 8px.
- Label visible.
- Placeholder descriptivo.
- Focus-visible claramente identificable.
- Mensajes de validación debajo del campo.
- No utilizar placeholder como reemplazo del label.

## Search

- Icono de búsqueda.
- Botón para limpiar el contenido.
- Resultados claramente identificables.
- Estado sin resultados.
- Navegación mediante teclado.
- Resaltar coincidencias cuando sea útil.
- Aplicar debounce cuando corresponda.

## Tables

- Encabezados claramente diferenciados.
- Filas con altura consistente.
- Alineación según el tipo de dato.
- Ordenamiento cuando sea necesario.
- Paginación para grandes volúmenes.
- Scroll horizontal en pantallas pequeñas.
- Estados de carga y ausencia de registros.
- Encabezado fijo cuando aporte utilidad.

## Sidebar

- Ancho expandido: 240px.
- Ancho contraído: 64px.
- Iconos consistentes.
- Indicador de navegación activa.
- Permitir colapsar cuando sea necesario.
- Mantener accesibilidad en modo contraído.

## Header

- Altura estándar: 64px.
- Logotipo oficial cuando corresponda.
- Título de la aplicación.
- Acciones relevantes.
- Perfil de usuario si existe autenticación.
- Evitar elementos innecesarios.

## Modal

- Fondo superpuesto.
- Título descriptivo.
- Acción de cierre visible.
- Botones de confirmación y cancelación.
- Gestionar correctamente el foco.
- Permitir cerrar con Escape cuando corresponda.
- Confirmar acciones destructivas.

## Alerts

Variantes:
- Success.
- Warning.
- Error.
- Information.

Utilizar iconos, texto y color.
No comunicar estados exclusivamente mediante color.

## Tooltips

- Mostrar información complementaria.
- Activarse mediante hover y focus.
- No contener información indispensable.
- No bloquear la interacción.

## Loading

- Skeleton para estructuras de contenido.
- Spinner para operaciones puntuales.
- Feedback durante solicitudes asíncronas.
- Evitar bloquear toda la interfaz innecesariamente.

## Empty States

- Explicar por qué no existen resultados.
- Proporcionar una acción cuando corresponda.
- Utilizar mensajes breves y comprensibles.

## Simulators

- Representar fielmente el sistema simulado.
- Permitir navegación mediante teclado.
- Respetar los flujos operativos.
- Mostrar instrucciones contextualizadas.
- Proporcionar feedback sobre errores.
- No alterar el funcionamiento real por decoración.

## Knowledge Base

- Priorizar el buscador.
- Organizar información mediante categorías.
- Incorporar filtros cuando aporten utilidad.
- Facilitar la lectura rápida de procedimientos.
- Reducir clics para acceder a información.
