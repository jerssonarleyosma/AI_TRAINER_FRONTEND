import type { CourseAnswer } from '../../features/course-chat/api/contracts';
import type { TrainingDocument } from '../../features/training/api/contracts';
import { testUser } from './auth';

export const courseA: TrainingDocument = {
  id: '00000000-0000-4000-8000-000000000101',
  title: 'Atención al cliente',
  description: 'Material de prueba',
  campaign: 'Formación de prueba',
  fileName: 'curso.pdf',
  mimeType: 'application/pdf',
  fileSize: 1024,
  status: 'published',
  errorMessage: null,
  createdBy: testUser.id,
  createdAt: '2026-12-09T10:00:00Z',
  updatedAt: '2026-12-09T10:00:00Z',
};
export const courseB: TrainingDocument = {
  ...courseA,
  id: '00000000-0000-4000-8000-000000000102',
  title: 'Protección de datos',
};

export const courseAnswer: CourseAnswer = {
  documentId: courseA.id,
  status: 'answered',
  answer: 'Escucha la solicitud antes de responder.',
  sources: [
    {
      chunkId: '00000000-0000-4000-8000-000000000201',
      documentId: courseA.id,
      chunkIndex: 0,
      sectionTitle: 'Escucha activa',
      excerpt: 'Identifica la necesidad del cliente.',
      similarity: 0.8,
    },
  ],
};

export function questionSuccess(answer: CourseAnswer = courseAnswer) {
  return {
    success: true,
    data: answer,
    message: 'Consulta del material completada',
  };
}

export function curriculumSuccess(document = courseA) {
  return {
    success: true,
    data: { document, lessons: [], quizzes: [] },
    message: 'Currículo de prueba',
  };
}
