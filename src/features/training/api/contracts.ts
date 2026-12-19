import { z } from 'zod';
import { successSchema } from '../../../shared/api/contracts';

export const documentStatusSchema = z.enum([
  'uploaded',
  'processing',
  'ready',
  'published',
  'error',
]);

export const documentAudienceSchema = z.enum(['training', 'staff', 'all']);
export type DocumentAudience = z.infer<typeof documentAudienceSchema>;

export const trainingDocumentSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  description: z.string().nullable(),
  campaign: z.string(),
  fileName: z.string(),
  mimeType: z.string(),
  fileSize: z.number().int(),
  status: documentStatusSchema,
  audience: documentAudienceSchema.optional().default('training'),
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
  questionType: z
    .enum(['single_choice', 'multiple_choice', 'true_false', 'open_text'])
    .optional(),
  durationSeconds: z.number().int().positive().nullable().optional(),
  correctIndices: z.array(z.number().int()).optional(),
  referenceAnswer: z.string().optional(),
  rubric: z.string().optional(),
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
export const formadorDashboardSummarySchema = z.object({
  materialCount: z.number().int().nonnegative(),
  advisorCount: z.number().int().nonnegative(),
  quizCount: z.number().int().nonnegative(),
});
export const formadorDashboardSummaryResponseSchema = successSchema(
  formadorDashboardSummarySchema,
);
export const asesorDashboardSummarySchema = z.object({
  materialCount: z.number().int().nonnegative(),
  pendingQuizCount: z.number().int().nonnegative(),
});
export const asesorDashboardSummaryResponseSchema = successSchema(
  asesorDashboardSummarySchema,
);
export const trainingAssignmentSchema = z.object({
  advisorId: z.uuid(),
  firstName: z.string().nullable(),
  lastName: z.string().nullable(),
  documentId: z.uuid().nullable(),
  documentTitle: z.string().nullable(),
});
export const trainingAssignmentDirectoryResponseSchema = successSchema(
  z.object({ assignments: z.array(trainingAssignmentSchema) }),
);
export const trainingAssignmentChangeResponseSchema = successSchema(
  z.object({ assigned: z.literal(true) }),
);
export const trainingAssignmentRevokeResponseSchema = successSchema(
  z.object({ revoked: z.literal(true) }),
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
export type FormadorDashboardSummary = z.infer<
  typeof formadorDashboardSummarySchema
>;
export type AsesorDashboardSummary = z.infer<
  typeof asesorDashboardSummarySchema
>;
export type TrainingAssignment = z.infer<typeof trainingAssignmentSchema>;
export type TrainingLesson = z.infer<typeof trainingLessonSchema>;
export type TrainingQuiz = z.infer<typeof trainingQuizSchema>;
export type TrainingCurriculum = z.infer<typeof trainingCurriculumSchema>;
export type TrainingCheckpointResult = z.infer<
  typeof checkpointResultResponseSchema
>['data'];
export type TrainingQuizResult = z.infer<
  typeof quizResultResponseSchema
>['data'];
