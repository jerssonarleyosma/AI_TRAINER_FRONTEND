import { useEffect } from 'react';
import { useLocation } from 'react-router';

export function RouteFocus() {
  const { pathname } = useLocation();

  useEffect(() => {
    const titles: Record<string, string> = {
      '/': 'AI Trainer',
      '/login': 'Iniciar sesión | AI Trainer',
      '/welcome': 'Bienvenida | AI Trainer',
    };
    document.title = titles[pathname] ?? 'Página no encontrada | AI Trainer';
    document.getElementById('main-content')?.focus();
  }, [pathname]);

  return null;
}
