
# Atento Design System

## Objetivo

Mantener una experiencia visual consistente,
escalable, accesible y reutilizable en todas
las aplicaciones frontend.

## Design Tokens

Centralizar las siguientes propiedades:

- Colors.
- Typography.
- Spacing.
- Border radius.
- Shadows.
- Breakpoints.
- Z-index.
- Transitions.

No duplicar valores definidos en brand.md.
Implementarlos mediante variables CSS o Tailwind.

## Spacing

Utilizar un sistema basado en múltiplos de 4px.

| Token | Valor |
|---|---|
| xs | 4px |
| sm | 8px |
| md | 12px |
| lg | 16px |
| xl | 24px |
| 2xl | 32px |
| 3xl | 48px |
| 4xl | 64px |

Evitar valores arbitrarios sin justificación.

## Typography Scale

| Elemento | Tamaño | Peso |
|---|---|---|
| H1 | 32px | 700 |
| H2 | 24px | 600 |
| H3 | 20px | 600 |
| H4 | 18px | 600 |
| Body | 16px | 400 |
| Small | 14px | 400 |
| Caption | 12px | 400 |

Line-height:
- Headings: 1.25.
- Body: 1.5.

Utilizar rem y clamp() cuando corresponda.

## Border Radius

| Token | Valor |
|---|---|
| none | 0px |
| sm | 4px |
| md | 8px |
| lg | 12px |
| xl | 16px |
| full | 9999px |

Evitar redondear excesivamente los contenedores.

## Shadows

- None: elementos planos.
- Small: tarjetas.
- Medium: dropdowns.
- Large: modales.

Las sombras deben ser discretas y funcionales.

## Layout

- Utilizar CSS Grid para estructuras generales.
- Utilizar Flexbox para alineaciones internas.
- Utilizar container queries cuando corresponda.
- Evitar posicionamiento absoluto innecesario.
- Mantener alineaciones consistentes.
- Priorizar contenido sobre decoración.

## Responsive Design

Breakpoints de referencia:

| Token | Ancho mínimo |
|---|---|
| sm | 640px |
| md | 768px |
| lg | 1024px |
| xl | 1280px |
| 2xl | 1536px |

Priorizar la experiencia operativa de escritorio.

Validar especialmente:
- 1366 x 768.
- 1920 x 1080.

Adaptar la interfaz a tablets y móviles.

## Z-index

| Elemento | Valor |
|---|---|
| Base | 0 |
| Dropdown | 10 |
| Sticky | 20 |
| Header | 30 |
| Overlay | 40 |
| Modal | 50 |
| Tooltip | 60 |
| Toast | 70 |

Evitar valores arbitrarios como z-index: 99999.

## Animations

- Fast: 150ms.
- Normal: 200ms.
- Slow: 300ms.

Priorizar animaciones funcionales.
Evitar animaciones decorativas continuas.
Respetar prefers-reduced-motion.

## Iconography

- Utilizar una única biblioteca de iconos.
- Preferir Lucide React.
- Tamaños estándar: 16px, 20px y 24px.
- Mantener grosor consistente.
- Incorporar nombres accesibles cuando corresponda.

## Accessibility

Objetivo: WCAG 2.2 AA.

- Contraste de texto normal: mínimo 4.5:1.
- Contraste de texto grande: mínimo 3:1.
- Contraste de controles relevantes: mínimo 3:1.
- Navegación mediante teclado.
- Focus-visible.
- HTML semántico.
- Labels accesibles.
- No depender exclusivamente del color.
- Evitar ARIA innecesario.

## UX para Contact Center

- Reducir carga cognitiva.
- Minimizar desplazamientos innecesarios.
- Facilitar búsquedas rápidas.
- Priorizar información relevante.
- Evitar animaciones que distraigan al asesor.
- Mantener visibles las acciones principales.
- Preservar filtros y contexto cuando corresponda.
- Evitar pérdida accidental de información.

## Arquitectura Frontend

- Respetar la arquitectura existente.
- Separar lógica y presentación.
- Reutilizar componentes.
- Aplicar composición de componentes.
- Evitar duplicación de estilos.
- Utilizar TypeScript cuando el proyecto lo permita.
- No modificar lógica de negocio sin autorización.

## Dark Mode

Implementar únicamente cuando sea requerido.

- Utilizar tokens semánticos.
- No invertir colores automáticamente.
- Mantener contraste y jerarquía.
- Respetar preferencias del sistema cuando aplique.

## Quality Assurance

Validar antes de finalizar:

- Consistencia visual.
- Responsive design.
- Accesibilidad.
- Estados interactivos.
- Rendimiento.
- Reutilización de componentes.
- Ausencia de errores de consola.
- Lint y build cuando estén disponibles.
