import { Navigate, Outlet } from 'react-router';
import { useSession } from '../session/use-session';
import { SessionStatus } from './SessionStatus';

export function RequireSession() {
  const { state } = useSession();
  if (state.status === 'authenticated') return <Outlet />;
  if (state.status === 'unauthenticated')
    return <Navigate to="/login" replace />;
  // Red/503 no se convierten en redirección al login.
  return <SessionStatus />;
}
