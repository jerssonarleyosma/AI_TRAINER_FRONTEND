import { z } from 'zod';
import { successSchema } from '../../../shared/api/contracts';

export const documentStatusSchema = z.enum([
  'uploaded',
  'processing',
  'ready',
  'published',
  'error',
]);

export const trainingDocumentSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  description: z.string().nullable(),
  campaign: z.string(),
  fileName: z.string(),
  mimeType: z.string(),
  fileSize: z.number().int(),
  status: documentStatusSchema,
  errorMessage: z.string().nullable(),
  createdBy: z.uuid(),
  createdAt: z.iso.datetime({ offset: true }),
  updatedAt: z.iso.datetime({ offset: true }),
});

export const checkpointSchema = z.object({
  question: z.string(),
  options: z.array(z.string()),
  correctIndex: z.number().int().optional(),
  expectedAnswer: z.string().optional(),
  feedback: z.string().optional(),
});

export const trainingLessonSchema = z.object({
  id: z.uuid(),
  lessonOrder: z.number().int(),
  title: z.string(),
  summary: z.string(),
  mentorScript: z.string(),
  keyPoints: z.array(z.string()),
  criticalErrors: z.array(z.string()),
  checkpointQuestion: checkpointSchema,
  estimatedMinutes: z.number().int(),
  createdAt: z.iso.datetime({ offset: true }),
});

export const trainingQuizSchema = z.object({
  id: z.uuid(),
  lessonId: z.uuid().nullable(),
  question: z.string(),
  options: z.array(z.string()),
  correctIndex: z.number().int().optional(),
  explanation: z.string().optional(),
  difficulty: z.enum(['basico', 'intermedio', 'critico']),
  createdAt: z.iso.datetime({ offset: true }),
});

export const trainingCurriculumSchema = z.object({
  document: trainingDocumentSchema,
  lessons: z.array(trainingLessonSchema),
  quizzes: z.array(trainingQuizSchema),
});

export const documentListResponseSchema = successSchema(
  z.object({ documents: z.array(trainingDocumentSchema) }),
);
export const curriculumResponseSchema = successSchema(trainingCurriculumSchema);
export const uploadUrlResponseSchema = successSchema(
  z.object({
    document: trainingDocumentSchema,
    signedUrl: z.url(),
  }),
);
export const trainingDocumentResponseSchema = successSchema(
  z.object({ document: trainingDocumentSchema }),
);
export const updatedResponseSchema = successSchema(
  z.object({ updated: z.literal(true) }),
);
export const quizResultResponseSchema = successSchema(
  z.object({
    isCorrect: z.boolean(),
    correctIndex: z.number().int(),
    explanation: z.string(),
  }),
);
export const checkpointResultResponseSchema = successSchema(
  z.object({
    isCorrect: z.boolean(),
    correctIndex: z.number().int(),
    expectedAnswer: z.string(),
    feedback: z.string(),
  }),
);

export type TrainingDocument = z.infer<typeof trainingDocumentSchema>;
export type TrainingLesson = z.infer<typeof trainingLessonSchema>;
export type TrainingQuiz = z.infer<typeof trainingQuizSchema>;
export type TrainingCurriculum = z.infer<typeof trainingCurriculumSchema>;
export type TrainingCheckpointResult = z.infer<
  typeof checkpointResultResponseSchema
>['data'];
export type TrainingQuizResult = z.infer<
  typeof quizResultResponseSchema
>['data'];
