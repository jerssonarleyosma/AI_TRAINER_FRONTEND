// @vitest-environment node
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { csrfResponse, testOrigin } from '../../../test/mocks/auth';
import { courseA, courseB } from '../../../test/mocks/course-chat';
import { examSuccess } from '../../../test/mocks/exams';
import { server } from '../../../test/mocks/server';
import { examCheckpointConfigSchema, examPreviewSchema } from './contracts';
import { createExamsApi } from './exams-api';

const base = `${testOrigin}/api/training/exams`;
const lessonId = '70000000-0000-4000-8000-000000000001';
describe('Contratos de preview y tiempos de checkpoints', () => {
  it.each([
    {
      documentId: courseA.id,
      ready: false,
      questionCount: 0,
      durationSeconds: null,
    },
    {
      documentId: courseA.id,
      ready: false,
      questionCount: 51,
      durationSeconds: null,
    },
    {
      documentId: courseA.id,
      ready: true,
      questionCount: 50,
      durationSeconds: 180000,
    },
  ])(
    'acepta el preview real sin límites inventados de duración total %#',
    async (data) => {
      server.use(
        http.get(`${base}/documents/${courseA.id}/preview`, () =>
          HttpResponse.json(examSuccess(data)),
        ),
      );
      expect(await createExamsApi().getPreview(courseA.id)).toEqual(data);
      expect(fetch).toHaveBeenCalledTimes(1);
    },
  );
  it.each([
    { ready: true, questionCount: 0, durationSeconds: 60 },
    { ready: true, questionCount: 51, durationSeconds: 60 },
    { ready: true, questionCount: 1, durationSeconds: null },
    { ready: false, questionCount: 1, durationSeconds: 60 },
    { ready: false, questionCount: -1, durationSeconds: null },
    { ready: true, questionCount: 1, durationSeconds: 0 },
  ])('rechaza previews inconsistentes %#', (value) => {
    expect(
      examPreviewSchema.safeParse({ documentId: courseA.id, ...value }).success,
    ).toBe(false);
  });
  it('rechaza IDs cruzados tanto en preview como en checkpoints', async () => {
    server.use(
      http.get(`${base}/documents/${courseA.id}/preview`, () =>
        HttpResponse.json(
          examSuccess({
            documentId: courseB.id,
            ready: true,
            questionCount: 1,
            durationSeconds: 60,
          }),
        ),
      ),
      http.get(`${base}/documents/${courseA.id}/checkpoints`, () =>
        HttpResponse.json(
          examSuccess({ documentId: courseB.id, checkpoints: [] }),
        ),
      ),
    );
    await expect(createExamsApi().getPreview(courseA.id)).rejects.toMatchObject(
      { kind: 'contract' },
    );
    await expect(
      createExamsApi().getCheckpoints(courseA.id),
    ).rejects.toMatchObject({ kind: 'contract' });
  });
  it.each([null, {}, 'legacy inválido', { question: { unsafe: true } }])(
    'conserva contenido legacy sin asumir que es renderizable %#',
    async (checkpoint) => {
      const data = {
        documentId: courseA.id,
        checkpoints: [
          {
            lessonId,
            title: null,
            checkpoint,
            durationSeconds: null,
            includedInExam: true,
            valid: false,
          },
        ],
      };
      server.use(
        http.get(`${base}/documents/${courseA.id}/checkpoints`, () =>
          HttpResponse.json(examSuccess(data)),
        ),
      );
      expect(await createExamsApi().getCheckpoints(courseA.id)).toEqual(data);
    },
  );
  it.each([15, 3600])(
    'guarda únicamente durationSeconds=%s con PUT, cookies y CSRF',
    async (durationSeconds) => {
      let body: unknown;
      let token: string | null = null;
      server.use(
        http.get(`${testOrigin}/api/auth/csrf`, csrfResponse),
        http.put(
          `${base}/lessons/${lessonId}/checkpoint`,
          async ({ request }) => {
            body = await request.json();
            token = request.headers.get('x-csrf-token');
            return HttpResponse.json(examSuccess(null));
          },
        ),
      );
      await expect(
        createExamsApi().configureCheckpoint(lessonId, { durationSeconds }),
      ).resolves.toBeUndefined();
      expect(body).toEqual({ durationSeconds });
      expect(token).toBe('csrf-test-only');
      expect(fetch).toHaveBeenCalledWith(
        `/api/training/exams/lessons/${lessonId}/checkpoint`,
        expect.objectContaining({ credentials: 'include', method: 'PUT' }),
      );
    },
  );
  it.each([
    { durationSeconds: null },
    { durationSeconds: 0 },
    { durationSeconds: 14 },
    { durationSeconds: 3601 },
    { durationSeconds: 15.5 },
    { durationSeconds: '60' },
    { durationSeconds: 60, correctIndex: 0 },
    { durationSeconds: 60, grade: 10 },
    { durationSeconds: 60, estimatedMinutes: 1 },
  ])('no acepta tiempos inválidos, soluciones ni estimaciones %#', (value) => {
    expect(examCheckpointConfigSchema.safeParse(value).success).toBe(false);
  });
});
