import { z } from 'zod';
import { createApiClient } from '../../../shared/api/client';
import { ApiError } from '../../../shared/api/errors';
import { questionInputSchema, questionResponseSchema } from './contracts';

export function createCourseQuestionsApi(client = createApiClient()) {
  async function ask(
    documentId: string,
    question: string,
    signal: AbortSignal,
    history: Array<{ question: string; answer: string }> = [],
  ) {
    const id = z.uuid().safeParse(documentId);
    const input = questionInputSchema.safeParse({ question, history });
    if (!id.success || !input.success) throw new ApiError('validation');
    const response = await client.post(
      `/api/training/documents/${encodeURIComponent(id.data)}/questions`,
      questionResponseSchema,
      input.data,
      { signal, retryCsrfOnce: false },
    );
    // No mostrar ni leer fuentes que pertenezcan a otro material.
    if (
      response.data.documentId !== id.data ||
      response.data.sources.some((source) => source.documentId !== id.data)
    ) {
      throw new ApiError('contract');
    }
    return response.data;
  }

  return { ask, clearCsrf: client.clearCsrf };
}

export type CourseQuestionsApi = ReturnType<typeof createCourseQuestionsApi>;
