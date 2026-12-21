import { z } from 'zod';
import { createApiClient } from '../../../shared/api/client';
import { nullResponseSchema } from '../../../shared/api/contracts';
import { ApiError } from '../../../shared/api/errors';
import {
  examAttemptResponseSchema,
  examBankQuestionSchema,
  examHistoryResponseSchema,
  examReviewInputSchema,
  examSaveInputSchema,
  examSaveResponseSchema,
  examSuggestionResponseSchema,
  examPreviewResponseSchema,
  examCheckpointConfigurationResponseSchema,
  examCheckpointConfigSchema,
  examGeneralSettingsInputSchema,
  examGeneralSettingsResponseSchema,
  type ExamBankQuestion,
  type ExamGeneralSettingsInput,
  type ExamReviewInput,
  type ExamSaveInput,
} from './contracts';

function input<T>(schema: z.ZodType<T>, value: unknown) {
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw new ApiError('validation');
  return parsed.data;
}

export function createExamsApi(client = createApiClient()) {
  async function getPreview(documentId: string, signal?: AbortSignal) {
    const safeId = input(z.uuid(), documentId);
    const response = await client.get(
      `/api/training/exams/documents/${safeId}/preview`,
      examPreviewResponseSchema,
      { ...(signal ? { signal } : {}) },
    );
    if (response.data.documentId !== safeId) throw new ApiError('contract');
    return response.data;
  }
  async function getSettings(documentId: string, signal?: AbortSignal) {
    const safeId = input(z.uuid(), documentId);
    const response = await client.get(
      `/api/training/exams/documents/${safeId}/settings`,
      examGeneralSettingsResponseSchema,
      { ...(signal ? { signal } : {}) },
    );
    if (response.data.documentId !== safeId) throw new ApiError('contract');
    return response.data;
  }
  async function saveSettings(
    documentId: string,
    value: ExamGeneralSettingsInput,
    signal?: AbortSignal,
  ) {
    const safeId = input(z.uuid(), documentId);
    const body = input(examGeneralSettingsInputSchema, value);
    const response = await client.put(
      `/api/training/exams/documents/${safeId}/settings`,
      examGeneralSettingsResponseSchema,
      body,
      { ...(signal ? { signal } : {}), retryCsrfOnce: true },
    );
    if (response.data.documentId !== safeId) throw new ApiError('contract');
    return response.data;
  }
  async function getCheckpoints(documentId: string, signal?: AbortSignal) {
    const safeId = input(z.uuid(), documentId);
    const response = await client.get(
      `/api/training/exams/documents/${safeId}/checkpoints`,
      examCheckpointConfigurationResponseSchema,
      { ...(signal ? { signal } : {}) },
    );
    if (response.data.documentId !== safeId) throw new ApiError('contract');
    return response.data;
  }
  async function configureCheckpoint(
    lessonId: string,
    value: { durationSeconds: number },
    signal?: AbortSignal,
  ) {
    const safeId = input(z.uuid(), lessonId);
    const body = input(examCheckpointConfigSchema, value);
    await client.put(
      `/api/training/exams/lessons/${safeId}/checkpoint`,
      nullResponseSchema,
      body,
      { ...(signal ? { signal } : {}) },
    );
  }
  async function startAttempt(
    documentId: string,
    signal?: AbortSignal,
    progress?: { completedLessons: number; totalLessons: number },
  ) {
    const safeId = input(z.uuid(), documentId);
    const response = await client.post(
      `/api/training/exams/documents/${safeId}/start`,
      examAttemptResponseSchema,
      progress ?? {},
      { ...(signal ? { signal } : {}) },
    );
    if (response.data.documentId !== safeId) throw new ApiError('contract');
    return response.data;
  }
  async function listAttempts(before?: number, signal?: AbortSignal) {
    if (before !== undefined) input(z.number().int().positive().safe(), before);
    const response = await client.get(
      '/api/training/exams/attempts',
      examHistoryResponseSchema,
      {
        ...(before === undefined
          ? {}
          : { query: new URLSearchParams({ before: String(before) }) }),
        ...(signal ? { signal } : {}),
      },
    );
    let previous = before ?? Infinity;
    for (const row of response.data) {
      if (row.sequenceNumber >= previous) throw new ApiError('contract');
      previous = row.sequenceNumber;
    }
    return response.data;
  }

  async function getAttempt(id: string, signal?: AbortSignal) {
    const safeId = input(z.uuid(), id);
    const response = await client.get(
      `/api/training/exams/attempts/${safeId}`,
      examAttemptResponseSchema,
      { ...(signal ? { signal } : {}) },
    );
    if (response.data.id !== safeId) throw new ApiError('contract');
    return response.data;
  }

  async function saveAnswer(
    id: string,
    questionId: string,
    value: ExamSaveInput,
    signal?: AbortSignal,
  ) {
    const safeId = input(z.uuid(), id);
    const safeQuestionId = input(z.uuid(), questionId);
    const body = input(examSaveInputSchema, value);
    const response = await client.patch(
      `/api/training/exams/attempts/${safeId}/questions/${safeQuestionId}`,
      examSaveResponseSchema,
      body,
      { ...(signal ? { signal } : {}) },
    );
    return response.data;
  }

  async function submitAttempt(id: string, signal?: AbortSignal) {
    const safeId = input(z.uuid(), id);
    const response = await client.post(
      `/api/training/exams/attempts/${safeId}/submit`,
      examAttemptResponseSchema,
      {},
      { ...(signal ? { signal } : {}) },
    );
    if (response.data.id !== safeId) throw new ApiError('contract');
    return response.data;
  }

  async function requestSuggestion(submissionId: string, signal?: AbortSignal) {
    const safeId = input(z.uuid(), submissionId);
    const response = await client.post(
      `/api/training/exams/submissions/${safeId}/ai-suggestion`,
      examSuggestionResponseSchema,
      {},
      { ...(signal ? { signal } : {}) },
    );
    return response.data;
  }

  async function reviewSubmission(
    submissionId: string,
    value: ExamReviewInput,
    signal?: AbortSignal,
  ) {
    const safeId = input(z.uuid(), submissionId);
    const body = input(examReviewInputSchema, value);
    const response = await client.post(
      `/api/training/exams/submissions/${safeId}/review`,
      examAttemptResponseSchema,
      body,
      { ...(signal ? { signal } : {}) },
    );
    if (
      !response.data.questions.some(
        (question) => question.submissionId === safeId,
      )
    )
      throw new ApiError('contract');
    return response.data;
  }

  async function configureQuestion(
    bankQuestionId: string,
    value: ExamBankQuestion,
    signal?: AbortSignal,
  ) {
    const safeId = input(z.uuid(), bankQuestionId);
    const body = input(examBankQuestionSchema, value);
    await client.put(
      `/api/training/exams/questions/${safeId}`,
      nullResponseSchema,
      body,
      { ...(signal ? { signal } : {}) },
    );
  }

  return {
    getPreview,
    getSettings,
    saveSettings,
    getCheckpoints,
    configureCheckpoint,
    startAttempt,
    listAttempts,
    getAttempt,
    saveAnswer,
    submitAttempt,
    requestSuggestion,
    reviewSubmission,
    configureQuestion,
  };
}

export type ExamsApi = ReturnType<typeof createExamsApi>;
