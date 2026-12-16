// @vitest-environment node
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { authError, csrfResponse, testOrigin } from '../../../test/mocks/auth';
import {
  courseA,
  courseAnswer,
  courseB,
  questionSuccess,
} from '../../../test/mocks/course-chat';
import { server } from '../../../test/mocks/server';
import { questionInputSchema } from './contracts';
import { createCourseQuestionsApi } from './course-questions-api';

const url = `${testOrigin}/api/training/documents/${courseA.id}/questions`;
const signal = () => new AbortController().signal;

describe('Contrato y solicitudes del chat contextual', () => {
  it('envía pregunta e historial reciente con cookies y CSRF, nunca claves', async () => {
    const bodies: unknown[] = [];
    let token: string | null = null;
    let contentType: string | null = null;
    server.use(
      http.get(`${testOrigin}/api/auth/csrf`, csrfResponse),
      http.post(url, async ({ request }) => {
        bodies.push(await request.json());
        token = request.headers.get('x-csrf-token');
        contentType = request.headers.get('content-type');
        return HttpResponse.json(questionSuccess());
      }),
    );
    const api = createCourseQuestionsApi();
    expect(await api.ask(courseA.id, '  ¿Cómo atender?  ', signal())).toEqual(
      courseAnswer,
    );
    await api.ask(courseA.id, '¿Qué más indica?', signal());
    expect(bodies).toEqual([
      { question: '¿Cómo atender?', history: [] },
      { question: '¿Qué más indica?', history: [] },
    ]);
    expect(token).toBe('csrf-test-only');
    expect(contentType).toBe('application/json');
    expect(fetch).toHaveBeenCalledWith(
      `/api/training/documents/${courseA.id}/questions`,
      expect.objectContaining({
        credentials: 'include',
        method: 'POST',
      }),
    );
  });

  it('limita el historial a seis turnos completos', async () => {
    const history = Array.from({ length: 6 }, (_, index) => ({
      question: `Pregunta ${index} del material`,
      answer: `Respuesta ${index}`,
    }));
    let body: unknown;
    server.use(
      http.get(`${testOrigin}/api/auth/csrf`, csrfResponse),
      http.post(url, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(questionSuccess());
      }),
    );
    await createCourseQuestionsApi().ask(
      courseA.id,
      '¿Qué sigue?',
      signal(),
      history,
    );
    expect(body).toEqual({ question: '¿Qué sigue?', history });
  });

  it('acepta insufficient_context como resultado normal sin referencias', async () => {
    const answer = {
      ...courseAnswer,
      status: 'insufficient_context' as const,
      answer: 'No hay evidencia suficiente.',
      sources: [],
    };
    server.use(
      http.get(`${testOrigin}/api/auth/csrf`, csrfResponse),
      http.post(url, () => HttpResponse.json(questionSuccess(answer))),
    );
    await expect(
      createCourseQuestionsApi().ask(courseA.id, '¿Qué indica?', signal()),
    ).resolves.toEqual(answer);
  });

  it('acepta redirecciones fuera del tema como respuestas normales', async () => {
    const answer = {
      ...courseAnswer,
      status: 'redirected' as const,
      answer: 'Retomemos un tema del manual.',
      sources: [],
    };
    server.use(
      http.get(`${testOrigin}/api/auth/csrf`, csrfResponse),
      http.post(url, () => HttpResponse.json(questionSuccess(answer))),
    );
    await expect(
      createCourseQuestionsApi().ask(
        courseA.id,
        '¿Quién es Michael Jackson?',
        signal(),
      ),
    ).resolves.toEqual(answer);
  });

  it.each(['', ' a ', '  ab  ', 'x'.repeat(2001)])(
    'rechaza preguntas inválidas antes de HTTP %#',
    async (question) => {
      await expect(
        createCourseQuestionsApi().ask(courseA.id, question, signal()),
      ).rejects.toMatchObject({ kind: 'validation' });
      expect(fetch).not.toHaveBeenCalled();
    },
  );

  it('valida los límites después de trim y rechaza IDs que no sean UUID', async () => {
    expect(questionInputSchema.parse({ question: ' abc ' }).question).toBe(
      'abc',
    );
    expect(
      questionInputSchema.parse({ question: ` ${'x'.repeat(2000)} ` }).question,
    ).toHaveLength(2000);
    await expect(
      createCourseQuestionsApi().ask('../otro', 'Pregunta', signal()),
    ).rejects.toMatchObject({ kind: 'validation' });
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each([
    { ...courseAnswer, documentId: courseB.id },
    {
      ...courseAnswer,
      sources: [{ ...courseAnswer.sources[0], documentId: courseB.id }],
    },
    { ...courseAnswer, status: 'unknown' },
    { ...courseAnswer, status: 'insufficient_context' },
    {
      ...courseAnswer,
      sources: [{ ...courseAnswer.sources[0], chunkIndex: -1 }],
    },
  ])(
    'no admite respuestas o fuentes fuera del contrato/contexto %#',
    async (answer) => {
      server.use(
        http.get(`${testOrigin}/api/auth/csrf`, csrfResponse),
        http.post(url, () =>
          HttpResponse.json({
            success: true,
            data: answer,
            message: 'Respuesta de prueba',
          }),
        ),
      );
      await expect(
        createCourseQuestionsApi().ask(courseA.id, 'Pregunta', signal()),
      ).rejects.toMatchObject({ kind: 'contract' });
    },
  );

  it.each([
    [401, 'ACCESS_TOKEN_EXPIRED'],
    [401, 'SESSION_INVALID'],
    [403, 'CSRF_INVALID'],
    [403, 'ORIGIN_FORBIDDEN'],
    [404, 'NOT_FOUND'],
    [409, 'MATERIAL_NOT_READY'],
    [422, 'VALIDATION_ERROR'],
    [429, 'RAG_RATE_LIMITED'],
    [502, 'UPSTREAM_ERROR'],
    [503, 'RAG_NOT_READY'],
    [503, 'SERVICE_UNAVAILABLE'],
  ])('no repite preguntas ante HTTP %s / %s', async (status, code) => {
    let posts = 0;
    server.use(
      http.get(`${testOrigin}/api/auth/csrf`, csrfResponse),
      http.post(url, () => {
        posts += 1;
        return authError(code, status, '2');
      }),
    );
    await expect(
      createCourseQuestionsApi().ask(courseA.id, 'Pregunta', signal()),
    ).rejects.toMatchObject({ kind: 'http', status, code });
    expect(posts).toBe(1);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('no repite una pregunta si se pierde la respuesta por red', async () => {
    let posts = 0;
    server.use(
      http.get(`${testOrigin}/api/auth/csrf`, csrfResponse),
      http.post(url, () => {
        posts += 1;
        return HttpResponse.error();
      }),
    );
    await expect(
      createCourseQuestionsApi().ask(courseA.id, 'Pregunta', signal()),
    ).rejects.toMatchObject({ kind: 'network' });
    expect(posts).toBe(1);
  });

  it('un próximo envío manual renueva CSRF sin repetir el anterior', async () => {
    let csrfLoads = 0;
    let posts = 0;
    server.use(
      http.get(`${testOrigin}/api/auth/csrf`, () => {
        csrfLoads += 1;
        return csrfResponse();
      }),
      http.post(url, () => {
        posts += 1;
        return posts === 1
          ? authError('CSRF_INVALID', 403)
          : HttpResponse.json(questionSuccess());
      }),
    );
    const api = createCourseQuestionsApi();
    await expect(
      api.ask(courseA.id, 'Primera pregunta', signal()),
    ).rejects.toMatchObject({ code: 'CSRF_INVALID' });
    expect(posts).toBe(1);
    await api.ask(courseA.id, 'Nueva pregunta manual', signal());
    expect(posts).toBe(2);
    expect(csrfLoads).toBe(2);
  });
});
