// @vitest-environment node
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { authError, csrfResponse, testOrigin } from '../../../test/mocks/auth';
import {
  activeAttempt,
  attemptId,
  examSuccess,
  historyRow,
  questionId,
  submissionId,
  suggestionId,
} from '../../../test/mocks/exams';
import { server } from '../../../test/mocks/server';
import { createExamsApi } from './exams-api';
import {
  examBankQuestionSchema,
  examReviewInputSchema,
  examSaveInputSchema,
} from './contracts';

const base = `${testOrigin}/api/training/exams`;
const bank = {
  questionType: 'single_choice' as const,
  question: '¿Qué hacer primero?',
  options: ['Verificar', 'Modificar'],
  correctIndices: [0],
  referenceAnswer: '',
  rubric: '',
  explanation: 'Primero se verifica.',
  difficulty: 'basico' as const,
  durationSeconds: 60,
};

describe('Contratos y servicios de exámenes, sin start inventado', () => {
  it('lee arrays de historial con solo el cursor autorizado', async () => {
    let query = '';
    server.use(
      http.get(`${base}/attempts`, ({ request }) => {
        query = new URL(request.url).search;
        return HttpResponse.json(examSuccess([historyRow]));
      }),
    );
    expect(await createExamsApi().listAttempts(13)).toEqual([historyRow]);
    expect(query).toBe('?before=13');
  });

  it('rechaza envoltorios no contratados y páginas que no avanzan', async () => {
    server.use(
      http.get(`${base}/attempts`, () =>
        HttpResponse.json(examSuccess({ items: [historyRow], total: 1 })),
      ),
    );
    await expect(createExamsApi().listAttempts()).rejects.toMatchObject({
      kind: 'contract',
    });
    server.use(
      http.get(`${base}/attempts`, () =>
        HttpResponse.json(examSuccess([historyRow])),
      ),
    );
    await expect(createExamsApi().listAttempts(12)).rejects.toMatchObject({
      kind: 'contract',
    });
  });

  it('rechaza un ID distinto en la consulta de intento', async () => {
    server.use(
      http.get(`${base}/attempts/${attemptId}`, () =>
        HttpResponse.json(examSuccess({ ...activeAttempt, id: questionId })),
      ),
    );
    await expect(createExamsApi().getAttempt(attemptId)).rejects.toMatchObject({
      kind: 'contract',
    });
  });

  it.each([
    { selectedIndices: [0] },
    { selectedIndices: [0, 2] },
    { value: false },
    { text: 'Respuesta escrita' },
    null,
  ])(
    'guarda el payload exacto de respuesta %# y usa el ID del snapshot',
    async (answer) => {
      let body: unknown;
      let token: string | null = null;
      server.use(
        http.get(`${testOrigin}/api/auth/csrf`, csrfResponse),
        http.patch(
          `${base}/attempts/${attemptId}/questions/${questionId}`,
          async ({ request }) => {
            body = await request.json();
            token = request.headers.get('x-csrf-token');
            return HttpResponse.json(examSuccess({ saved: true, revision: 1 }));
          },
        ),
      );
      expect(
        await createExamsApi().saveAnswer(attemptId, questionId, {
          answer,
          expectedRevision: 0,
        }),
      ).toEqual({ saved: true, revision: 1 });
      expect(body).toEqual({ answer, expectedRevision: 0 });
      expect(token).toBe('csrf-test-only');
      expect(fetch).toHaveBeenCalledWith(
        `/api/training/exams/attempts/${attemptId}/questions/${questionId}`,
        expect.objectContaining({ method: 'PATCH', credentials: 'include' }),
      );
    },
  );

  it('no confunde HTTP 200 / EXAM_CLOSED con un guardado confirmado', async () => {
    server.use(
      http.get(`${testOrigin}/api/auth/csrf`, csrfResponse),
      http.patch(`${base}/attempts/${attemptId}/questions/${questionId}`, () =>
        HttpResponse.json(examSuccess({ saved: false, reason: 'EXAM_CLOSED' })),
      ),
    );
    expect(
      await createExamsApi().saveAnswer(attemptId, questionId, {
        answer: null,
        expectedRevision: 0,
      }),
    ).toEqual({ saved: false, reason: 'EXAM_CLOSED' });
  });

  it('entrega {} sin calcular ni enviar una nota', async () => {
    let body: unknown;
    const pending = { ...activeAttempt, status: 'pending_review', grade: null };
    server.use(
      http.get(`${testOrigin}/api/auth/csrf`, csrfResponse),
      http.post(`${base}/attempts/${attemptId}/submit`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(examSuccess(pending));
      }),
    );
    expect(await createExamsApi().submitAttempt(attemptId)).toMatchObject({
      status: 'pending_review',
      grade: null,
    });
    expect(body).toEqual({});
  });

  it('solicitar sugerencia no confirma una revisión ni cambia la nota', async () => {
    let posts = 0;
    const suggestion = {
      suggestionId,
      suggestion: { suggestedCorrect: true, reason: 'Cumple la rúbrica.' },
      answerRevision: 1,
    };
    server.use(
      http.get(`${testOrigin}/api/auth/csrf`, csrfResponse),
      http.post(`${base}/submissions/${submissionId}/ai-suggestion`, () => {
        posts += 1;
        return HttpResponse.json(examSuccess(suggestion));
      }),
    );
    expect(await createExamsApi().requestSuggestion(submissionId)).toEqual(
      suggestion,
    );
    expect(posts).toBe(1);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it.each([true, false])(
    'permite evaluación humana %s independientemente de la sugerencia',
    async (isCorrect) => {
      let body: unknown;
      server.use(
        http.get(`${testOrigin}/api/auth/csrf`, csrfResponse),
        http.post(
          `${base}/submissions/${submissionId}/review`,
          async ({ request }) => {
            body = await request.json();
            return HttpResponse.json(
              examSuccess({
                ...activeAttempt,
                status: 'graded',
                grade: isCorrect ? 10 : 1,
              }),
            );
          },
        ),
      );
      const input = {
        isCorrect,
        feedback: 'Decisión del formador',
        expectedRevision: 1,
        suggestionId,
      };
      expect(
        await createExamsApi().reviewSubmission(submissionId, input),
      ).toMatchObject({ status: 'graded', grade: isCorrect ? 10 : 1 });
      expect(body).toEqual(input);
    },
  );

  it('acepta revisión sin sugerencia y no rellena suggestionId', () => {
    const input = {
      isCorrect: false,
      feedback: 'Revisión manual',
      expectedRevision: 1,
    };
    expect(examReviewInputSchema.parse(input)).toEqual(input);
  });

  it('PUT usa el ID del banco, definición completa, CSRF y acepta data null', async () => {
    let body: unknown;
    server.use(
      http.get(`${testOrigin}/api/auth/csrf`, csrfResponse),
      http.put(`${base}/questions/${questionId}`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(examSuccess(null));
      }),
    );
    await expect(
      createExamsApi().configureQuestion(questionId, bank),
    ).resolves.toBeUndefined();
    expect(body).toEqual(bank);
    expect(fetch).toHaveBeenCalledWith(
      `/api/training/exams/questions/${questionId}`,
      expect.objectContaining({ method: 'PUT', credentials: 'include' }),
    );
  });

  it.each([
    { ...bank, durationSeconds: null },
    { ...bank, durationSeconds: 14 },
    { ...bank, durationSeconds: 3601 },
    { ...bank, durationSeconds: 15.5 },
    { ...bank, questionType: 'multiple_choice', correctIndices: [0] },
    { ...bank, questionType: 'multiple_choice', correctIndices: [0, 0] },
    { ...bank, questionType: 'true_false' },
    { ...bank, questionType: 'open_text' },
    { ...bank, lessonOrder: 1 },
  ])('rechaza banco inválido o tiempo inventado %#', (value) => {
    expect(examBankQuestionSchema.safeParse(value).success).toBe(false);
  });

  it('acepta los otros tres tipos sin reinterpretar su solución', () => {
    expect(
      examBankQuestionSchema.safeParse({
        ...bank,
        questionType: 'multiple_choice',
        correctIndices: [0, 1],
      }).success,
    ).toBe(true);
    expect(
      examBankQuestionSchema.safeParse({
        ...bank,
        questionType: 'true_false',
        options: ['Verdadero', 'Falso'],
      }).success,
    ).toBe(true);
    expect(
      examBankQuestionSchema.safeParse({
        ...bank,
        questionType: 'open_text',
        options: [],
        correctIndices: [],
        referenceAnswer: 'Referencia',
        rubric: 'Criterio',
      }).success,
    ).toBe(true);
  });

  it.each([
    { answer: { selectedIndices: [0, 0] }, expectedRevision: 0 },
    { answer: { selectedIndices: [] }, expectedRevision: 0 },
    { answer: { text: 'x'.repeat(8001) }, expectedRevision: 0 },
    { answer: { value: false }, expectedRevision: -1 },
    { answer: { value: true }, expectedRevision: 0, grade: 10 },
    { answer: { text: 'texto', isCorrect: true }, expectedRevision: 0 },
  ])('rechaza respuestas o campos no autorizados %#', (value) => {
    expect(examSaveInputSchema.safeParse(value).success).toBe(false);
  });

  it.each([
    [401, 'SESSION_INVALID'],
    [403, 'FORBIDDEN'],
    [404, 'NOT_FOUND'],
    [409, 'EXAM_REVISION_CONFLICT'],
    [409, 'REVIEW_CLOSED'],
    [422, 'VALIDATION_ERROR'],
    [429, 'EXAM_AI_RATE_LIMITED'],
    [503, 'EXAMS_NOT_READY'],
    [503, 'EXAMS_UNAVAILABLE'],
  ])(
    'conserva HTTP %s / %s sin reintentos facturables',
    async (status, code) => {
      let posts = 0;
      server.use(
        http.get(`${testOrigin}/api/auth/csrf`, csrfResponse),
        http.post(`${base}/submissions/${submissionId}/ai-suggestion`, () => {
          posts += 1;
          return authError(code, status, '2');
        }),
      );
      await expect(
        createExamsApi().requestSuggestion(submissionId),
      ).rejects.toMatchObject({ status, code, retryAfterMs: 2000 });
      expect(posts).toBe(1);
    },
  );
});
