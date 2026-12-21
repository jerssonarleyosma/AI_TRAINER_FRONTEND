import { useEffect } from 'react';
import { useLocation } from 'react-router';

export function RouteFocus() {
  const { pathname } = useLocation();

  useEffect(() => {
    const titles: Record<string, string> = {
      '/': 'AI Trainer',
      '/login': 'Iniciar sesión | AI Trainer',
      '/welcome': 'Bienvenida | AI Trainer',
      '/campaigns': 'Campañas | AI Trainer',
      '/cohorts': 'Grupos de formación | AI Trainer',
      '/training/calendar': 'Calendario de Capacitación | AI Trainer',
      '/training/materials': 'Gestión de Material Formativo | AI Trainer',
      '/training/configure': 'Configurar material | AI Trainer',
      '/training/modules': 'Módulos de formación | AI Trainer',
    };
    document.title =
      pathname === '/training/exams'
        ? 'Historial de exámenes | AI Trainer'
        : pathname === '/training/exams/reviews'
          ? 'Calificaciones pendientes | AI Trainer'
          : /^\/training\/exams\/attempts\/[^/]+\/certificate$/.test(pathname)
            ? 'Certificado de aprobación | AI Trainer'
            : pathname.startsWith('/training/exams/attempts/')
              ? 'Intento de examen | AI Trainer'
              : (titles[pathname] ?? 'Página no encontrada | AI Trainer');
    document.getElementById('main-content')?.focus();
  }, [pathname]);

  return null;
}
