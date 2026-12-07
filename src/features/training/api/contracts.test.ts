import { describe, expect, it } from 'vitest';
import { trainingCurriculumSchema } from './contracts';

describe('training curriculum contracts', () => {
  it('accepts advisor curricula without quiz answers or explanations', () => {
    const curriculum = trainingCurriculumSchema.parse({
      document: {
        id: '00000000-0000-4000-8000-000000000001',
        title: 'Protocolo de atención',
        description: null,
        campaign: 'Onboarding',
        fileName: 'protocolo.pdf',
        mimeType: 'application/pdf',
        fileSize: 1024,
        status: 'published',
        errorMessage: null,
        createdBy: '00000000-0000-4000-8000-000000000002',
        createdAt: '2026-12-07T10:00:00Z',
        updatedAt: '2026-12-07T10:00:00Z',
      },
      lessons: [],
      quizzes: [
        {
          id: '00000000-0000-4000-8000-000000000003',
          lessonId: null,
          question: '¿Qué debes confirmar?',
          options: ['La solicitud'],
          difficulty: 'basico',
          createdAt: '2026-12-07T10:00:00Z',
        },
      ],
    });

    expect(curriculum.quizzes[0]).not.toHaveProperty('correctIndex');
    expect(curriculum.quizzes[0]).not.toHaveProperty('explanation');
  });
});
