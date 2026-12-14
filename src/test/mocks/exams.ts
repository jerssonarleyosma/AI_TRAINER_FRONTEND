import type {
  ExamAttempt,
  ExamHistoryRow,
} from '../../features/exams/api/contracts';
import { testUser } from './auth';
import { courseA } from './course-chat';

export const attemptId = '10000000-0000-4000-8000-000000000001';
export const questionId = '40000000-0000-4000-8000-000000000001';
export const submissionId = '50000000-0000-4000-8000-000000000001';
export const suggestionId = '60000000-0000-4000-8000-000000000001';
export const otherAdvisor = '30000000-0000-4000-8000-000000000099';
export const activeAttempt: ExamAttempt = {
  id: attemptId,
  documentId: courseA.id,
  title: 'Examen de prueba',
  advisorId: testUser.id,
  status: 'in_progress',
  grade: null,
  startedAt: '2026-12-13T12:00:00+00:00',
  expiresAt: '2099-12-13T12:03:00+00:00',
  submittedAt: null,
  questions: [
    {
      id: questionId,
      submissionId,
      ordinal: 1,
      questionType: 'single_choice',
      question: '¿Qué palabra declara una constante?',
      options: ['const', 'let'],
      durationSeconds: 60,
      response: null,
      revision: 0,
      isCorrect: null,
      reviewedBy: null,
      reviewedAt: null,
    },
  ],
};
export const historyRow: ExamHistoryRow = {
  id: attemptId,
  advisorId: testUser.id,
  documentId: courseA.id,
  title: 'Examen de prueba',
  status: 'in_progress',
  grade: null,
  sequenceNumber: 12,
  startedAt: activeAttempt.startedAt,
  submittedAt: null,
  isBest: false,
};
export function examSuccess<T>(data: T) {
  return { success: true, data, message: 'Operación de examen completada' };
}

// Una página de revisión ajena no garantiza que el intento propio esté al inicio.
export function fullReviewPage(): ExamHistoryRow[] {
  return Array.from({ length: 50 }, (_, index) => ({
    ...historyRow,
    id: `10000000-0000-4000-8000-${String(index + 100).padStart(12, '0')}`,
    advisorId: otherAdvisor,
    status: 'graded',
    grade: 8,
    sequenceNumber: 100 - index,
  }));
}
