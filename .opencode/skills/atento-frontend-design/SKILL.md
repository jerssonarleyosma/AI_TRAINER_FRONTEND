
---
name: atento-frontend-design
description: >
  Diseña, desarrolla y mejora interfaces frontend
  corporativas para Atento, orientadas a contact
  centers, Web Trainings, simuladores, dashboards
  y herramientas de gestión del conocimiento.
---

# Atento Frontend Design

## Objetivo

Crear interfaces modernas, profesionales,
funcionales y coherentes con la identidad
corporativa de Atento.

Priorizar la experiencia de usuario de asesores,
formadores, supervisores y administradores.

## Identidad visual

Utilizar los siguientes colores de referencia:

- Primary: #0A1734
- Secondary: #256296
- Accent: #88D2F8
- Complementary: #3B2447
- Surface: #FFFFFF
- Background: #F5F7FA
- Text: #0A1734

Centralizar los colores mediante design tokens.
No utilizar colores arbitrarios en los componentes.

## Estilo visual

- Diseño corporativo, moderno y minimalista.
- Jerarquía visual claramente definida.
- Espacios en blanco equilibrados.
- Bordes redondeados moderados.
- Sombras suaves y discretas.
- Iconografía consistente.
- Evitar gradientes excesivos.
- Evitar elementos puramente decorativos.
- Evitar interfaces genéricas de IA.

## Tipografía

- Utilizar Inter como tipografía propuesta.
- Mantener una jerarquía tipográfica consistente.
- Priorizar legibilidad sobre decoración.

## Tecnologías

Respetar el stack existente del proyecto.

Preferir, en proyectos nuevos:

- React.
- TypeScript.
- Tailwind CSS.
- Lucide React.
- Componentes reutilizables.
- HTML semántico.

No instalar dependencias innecesarias.

## Experiencia de usuario

Las interfaces están destinadas principalmente
a entornos operativos de contact center.

- Reducir la cantidad de clics.
- Facilitar el acceso rápido a información.
- Priorizar búsquedas y filtros eficientes.
- Evitar sobrecarga cognitiva.
- Proporcionar feedback visual inmediato.
- Permitir navegación mediante teclado.
- Diseñar estados de carga, error y vacío.
- Mantener consistencia entre pantallas.

## Responsive design

Priorizar entornos de escritorio utilizados
por asesores de contact center.

Garantizar compatibilidad con:

- 1366 x 768.
- 1920 x 1080.
- Tablets.
- Dispositivos móviles.

Utilizar CSS Grid, Flexbox y container queries
cuando resulte apropiado.

## Accesibilidad

- Cumplir WCAG 2.2 nivel AA.
- Mantener contraste suficiente.
- Implementar focus-visible.
- No depender exclusivamente del color.
- Utilizar etiquetas semánticas.
- Respetar prefers-reduced-motion.

## Arquitectura

- Separar presentación y lógica de negocio.
- Reutilizar componentes existentes.
- Respetar la arquitectura del proyecto.
- Evitar duplicación de código.
- Centralizar los design tokens.

## Restricciones

- No modificar la lógica de negocio sin autorización.
- No inventar información corporativa.
- No utilizar imágenes generadas por IA sin autorización.
- No modificar logotipos oficiales.
- No exponer información confidencial.
- Respetar la identidad del cliente cuando el
  proyecto pertenezca a una campaña específica.

## Validación

Antes de finalizar:

1. Verificar consistencia visual.
2. Verificar accesibilidad.
3. Verificar comportamiento responsive.
4. Revisar componentes reutilizables.
5. Ejecutar lint y build si están disponibles.
6. Informar cualquier error o limitación.
