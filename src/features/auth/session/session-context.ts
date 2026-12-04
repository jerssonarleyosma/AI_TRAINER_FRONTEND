import { createContext } from 'react';
import type { SessionController } from './session-controller';

export const SessionContext = createContext<SessionController | null>(null);
