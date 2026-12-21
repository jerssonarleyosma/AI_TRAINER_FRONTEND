import { z } from 'zod';
import { createApiClient } from '../../../shared/api/client';
import { ApiError } from '../../../shared/api/errors';
import {
  examGeneralSettingsInputSchema,
  examGeneralSettingsResponseSchema,
  type ExamGeneralSettingsInput,
} from './contracts';

const client = createApiClient();

export async function getExamSettings(
  documentId: string,
  signal?: AbortSignal,
) {
  const safeId = z.uuid().parse(documentId);
  const response = await client.get(
    `/api/training/exams/documents/${safeId}/settings`,
    examGeneralSettingsResponseSchema,
    { ...(signal ? { signal } : {}) },
  );
  if (response.data.documentId !== safeId) throw new ApiError('contract');
  return response.data;
}

export async function saveExamSettings(
  documentId: string,
  value: ExamGeneralSettingsInput,
  signal?: AbortSignal,
) {
  const safeId = z.uuid().parse(documentId);
  const parsed = examGeneralSettingsInputSchema.safeParse(value);
  if (!parsed.success) throw new ApiError('validation');
  const response = await client.put(
    `/api/training/exams/documents/${safeId}/settings`,
    examGeneralSettingsResponseSchema,
    parsed.data,
    { ...(signal ? { signal } : {}), retryCsrfOnce: true },
  );
  if (response.data.documentId !== safeId) throw new ApiError('contract');
  return response.data;
}
