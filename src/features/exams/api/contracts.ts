import { z } from 'zod';
import { successSchema } from '../../../shared/api/contracts';

export const examCheckpointConfigSchema = z
  .object({
    durationSeconds: z.number().int().min(15).max(3600),
  })
  .strict();

export const examGeneralSettingsSchema = z
  .object({
    documentId: z.uuid(),
    totalDurationMinutes: z.number().int().min(1).max(240),
    passingGrade: z.number().min(1).max(10),
    maxAttempts: z.number().int().min(1).max(20).nullable(),
  })
  .strict();

export const examGeneralSettingsInputSchema = z
  .object({
    totalDurationMinutes: z.number().int().min(1).max(240),
    passingGrade: z.number().min(1).max(10),
    maxAttempts: z.number().int().min(1).max(20).nullable(),
  })
  .strict();

export const examGeneralSettingsResponseSchema = successSchema(
  examGeneralSettingsSchema,
);
export type ExamGeneralSettings = z.infer<typeof examGeneralSettingsSchema>;
export type ExamGeneralSettingsInput = z.infer<
  typeof examGeneralSettingsInputSchema
>;
export const examPreviewSchema = z
  .object({
    documentId: z.uuid(),
    ready: z.boolean(),
    questionCount: z.number().int().nonnegative(),
    durationSeconds: z.number().int().positive().nullable(),
  })
  .strict()
  .refine(
    (value) =>
      value.ready === (value.durationSeconds !== null) &&
      (!value.ready || (value.questionCount >= 1 && value.questionCount <= 50)),
  );
export const examCheckpointConfigurationSchema = z.object({
  documentId: z.uuid(),
  checkpoints: z.array(
    z.object({
      lessonId: z.uuid(),
      title: z.string().nullable(),
      checkpoint: z.unknown(),
      durationSeconds: z.number().int().min(15).max(3600).nullable(),
      includedInExam: z.boolean(),
      valid: z.boolean(),
    }),
  ),
});
export const examPreviewResponseSchema = successSchema(examPreviewSchema);
export const examCheckpointConfigurationResponseSchema = successSchema(
  examCheckpointConfigurationSchema,
);
export type ExamPreview = z.infer<typeof examPreviewSchema>;
export type ExamCheckpointConfiguration = z.infer<
  typeof examCheckpointConfigurationSchema
>;

export const examQuestionTypeSchema = z.enum([
  'single_choice',
  'multiple_choice',
  'true_false',
  'open_text',
]);
export const examStatusSchema = z.enum([
  'in_progress',
  'pending_review',
  'graded',
]);
export const examAnswerSchema = z
  .union([
    z
      .object({
        selectedIndices: z
          .array(z.number().int().min(0).max(7))
          .min(1)
          .max(8)
          .refine((values) => new Set(values).size === values.length),
      })
      .strict(),
    z.object({ value: z.boolean() }).strict(),
    z.object({ text: z.string().trim().min(1).max(8000) }).strict(),
  ])
  .nullable();

export const examSaveInputSchema = z
  .object({
    answer: examAnswerSchema,
    expectedRevision: z.number().int().nonnegative(),
  })
  .strict();

export const examReviewInputSchema = z
  .object({
    isCorrect: z.boolean(),
    feedback: z.string().trim().min(1).max(4000),
    expectedRevision: z.number().int().nonnegative(),
    suggestionId: z.uuid().optional(),
  })
  .strict();

export const examSuggestionSchema = z
  .object({
    suggestedCorrect: z.boolean(),
    reason: z.string().trim().min(1).max(4000),
  })
  .strict();

export const examBankQuestionSchema = z
  .object({
    questionType: examQuestionTypeSchema,
    question: z.string().trim().min(1).max(2000),
    options: z.array(z.string().trim().min(1).max(500)).max(8),
    correctIndices: z.array(z.number().int().min(0).max(7)).max(8),
    referenceAnswer: z.string().trim().max(8000),
    rubric: z.string().trim().max(8000),
    explanation: z.string().trim().min(1).max(4000),
    difficulty: z.enum(['basico', 'intermedio', 'critico']),
    durationSeconds: z.number().int().min(15).max(3600),
  })
  .strict()
  .superRefine((question, ctx) => {
    let valid: boolean;
    if (question.questionType === 'open_text') {
      valid =
        question.options.length === 0 &&
        question.correctIndices.length === 0 &&
        question.referenceAnswer.length > 0 &&
        question.rubric.length > 0;
    } else {
      valid =
        question.options.length >= 2 &&
        question.correctIndices.length > 0 &&
        new Set(question.correctIndices).size ===
          question.correctIndices.length &&
        question.correctIndices.every(
          (index) => index < question.options.length,
        );
      valid &&=
        question.questionType === 'multiple_choice'
          ? question.correctIndices.length >= 2
          : question.correctIndices.length === 1;
      if (question.questionType === 'true_false') {
        valid &&= JSON.stringify(question.options) === '["Verdadero","Falso"]';
      }
    }
    if (!valid)
      ctx.addIssue({
        code: 'custom',
        message: 'Definición no válida para el tipo de pregunta.',
      });
  });

const timestamp = z.iso.datetime({ offset: true });
export const examQuestionViewSchema = z.object({
  id: z.uuid(),
  submissionId: z.uuid(),
  ordinal: z.number().int().positive(),
  questionType: examQuestionTypeSchema,
  question: z.string(),
  options: z.array(z.string()),
  durationSeconds: z.number().int().positive(),
  response: examAnswerSchema,
  revision: z.number().int().nonnegative(),
  isCorrect: z.boolean().nullable(),
  reviewedBy: z.uuid().nullable(),
  reviewedAt: timestamp.nullable(),
  correctIndices: z.array(z.number().int()).optional(),
  explanation: z.string().optional(),
  feedback: z.string().nullable().optional(),
  referenceAnswer: z.string().optional(),
  rubric: z.string().optional(),
  suggestions: z
    .array(
      z.object({
        id: z.uuid(),
        answerRevision: z.number().int(),
        suggestion: examSuggestionSchema,
      }),
    )
    .optional(),
});

export const examAttemptSchema = z.object({
  id: z.uuid(),
  documentId: z.uuid(),
  title: z.string(),
  advisorId: z.uuid(),
  status: examStatusSchema,
  grade: z.number().min(1).max(10).nullable(),
  startedAt: timestamp,
  expiresAt: timestamp,
  submittedAt: timestamp.nullable(),
  questions: z.array(examQuestionViewSchema).min(1).max(50),
});
export const examHistoryRowSchema = z.object({
  id: z.uuid(),
  advisorId: z.uuid(),
  documentId: z.uuid(),
  title: z.string(),
  status: examStatusSchema,
  grade: z.number().min(1).max(10).nullable(),
  sequenceNumber: z.number().int().positive().safe(),
  startedAt: timestamp,
  submittedAt: timestamp.nullable(),
  isBest: z.boolean(),
});
export const examHistorySchema = z.array(examHistoryRowSchema).max(50);
export const examAttemptResponseSchema = successSchema(examAttemptSchema);
export const examHistoryResponseSchema = successSchema(examHistorySchema);
export const examSaveResponseSchema = successSchema(
  z.discriminatedUnion('saved', [
    z.object({
      saved: z.literal(true),
      revision: z.number().int().nonnegative(),
    }),
    z.object({ saved: z.literal(false), reason: z.literal('EXAM_CLOSED') }),
  ]),
);
export const examSuggestionResponseSchema = successSchema(
  z.object({
    suggestionId: z.uuid(),
    suggestion: examSuggestionSchema,
    answerRevision: z.number().int().nonnegative(),
  }),
);

export type ExamAttempt = z.infer<typeof examAttemptSchema>;
export type ExamHistoryRow = z.infer<typeof examHistoryRowSchema>;
export type ExamQuestionView = z.infer<typeof examQuestionViewSchema>;
export type ExamSaveInput = z.infer<typeof examSaveInputSchema>;
export type ExamReviewInput = z.infer<typeof examReviewInputSchema>;
export type ExamBankQuestion = z.infer<typeof examBankQuestionSchema>;
