import { useContext, useSyncExternalStore } from 'react';
import { SessionContext } from './session-context';

export function useSession() {
  const controller = useContext(SessionContext);
  if (!controller) throw new Error('La sesión requiere SessionProvider.');
  const state = useSyncExternalStore(
    controller.subscribe,
    controller.getSnapshot,
  );
  return { state, actions: controller };
}
