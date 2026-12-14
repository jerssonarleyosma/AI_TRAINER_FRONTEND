import { createContext } from 'react';
import type { ExamCoordinator } from './exam-coordinator';

export const ExamContext = createContext<ExamCoordinator | null>(null);
