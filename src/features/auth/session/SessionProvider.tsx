import { useEffect, useState, type ReactNode } from 'react';
import {
  createSessionController,
  type SessionController,
} from './session-controller';
import { SessionContext } from './session-context';

export function SessionProvider({
  children,
  controller,
}: {
  children: ReactNode;
  controller?: SessionController;
}) {
  const [session] = useState(() => controller ?? createSessionController());

  useEffect(() => {
    void session.check();
    return session.cancel;
  }, [session]);

  return <SessionContext value={session}>{children}</SessionContext>;
}
