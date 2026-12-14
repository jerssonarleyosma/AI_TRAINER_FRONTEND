import { StrictMode } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { App } from '../../app/App';
import { deferred } from '../../test/deferred';
import {
  authError,
  csrfResponse,
  testOrigin,
  testUser,
  testUserResponse,
} from '../../test/mocks/auth';
import { courseA, curriculumSuccess } from '../../test/mocks/course-chat';
import {
  activeAttempt,
  examSuccess,
  historyRow,
  otherAdvisor,
} from '../../test/mocks/exams';
import { server } from '../../test/mocks/server';
import { examSaveInputSchema, type ExamAttempt } from './api/contracts';

const base = `${testOrigin}/api/training/exams`;
const document = { ...courseA, createdBy: otherAdvisor };
const lesson = {
  id: '70000000-0000-4000-8000-000000000001',
  lessonOrder: 1,
  title: 'Primera lección',
  summary: 'Resumen de estudio',
  mentorScript: 'Contenido formativo',
  keyPoints: ['Punto importante'],
  criticalErrors: [],
  checkpointQuestion: {
    question: 'Checkpoint retirado',
    options: ['Uno', 'Dos'],
  },
  estimatedMinutes: 5,
  createdAt: '2026-12-13T12:00:00Z',
};
function study(examsUnavailable = false) {
  const curriculum = {
    ...curriculumSuccess(document),
    data: {
      document,
      lessons: [
        lesson,
        {
          ...lesson,
          id: '70000000-0000-4000-8000-000000000002',
          lessonOrder: 2,
          title: 'Última lección',
        },
      ],
      quizzes: [],
    },
  };
  server.use(
    http.get(`${base}/documents/${document.id}/preview`, () =>
      HttpResponse.json(
        examSuccess({
          documentId: document.id,
          ready: true,
          questionCount: 4,
          durationSeconds: 300,
        }),
      ),
    ),
    http.get(`${testOrigin}/api/auth/me`, () =>
      HttpResponse.json({
        ...testUserResponse,
        data: { user: { ...testUser, roles: ['asesor'] } },
      }),
    ),
    http.get(`${testOrigin}/api/auth/csrf`, csrfResponse),
    http.get(`${testOrigin}/api/training/documents`, () =>
      HttpResponse.json(examSuccess({ documents: [document] })),
    ),
    http.get(
      `${testOrigin}/api/training/documents/${document.id}/curriculum`,
      () => HttpResponse.json(curriculum),
    ),
    http.get(`${base}/attempts`, () =>
      examsUnavailable
        ? authError('EXAMS_NOT_READY', 503)
        : HttpResponse.json(examSuccess([])),
    ),
  );
}
function app() {
  return render(
    <StrictMode>
      <MemoryRouter
        initialEntries={[`/training/modules?documentId=${document.id}`]}
      >
        <App />
      </MemoryRouter>
    </StrictMode>,
  );
}

describe('Estudiar sin checkpoints y presentar el examen final', () => {
  it('preview incompleto impide iniciar sin bloquear el chat ni inventar duración', async () => {
    study();
    server.use(
      http.get(`${base}/documents/${document.id}/preview`, () =>
        HttpResponse.json(
          examSuccess({
            documentId: document.id,
            ready: false,
            questionCount: 12,
            durationSeconds: null,
          }),
        ),
      ),
    );
    app();
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole('button', {
        name: 'Ir a lección 2: Última lección',
      }),
    );
    await screen.findByText(/Falta configurar el examen/);
    expect(
      screen.getByRole('button', { name: 'Presentar examen' }),
    ).toBeDisabled();
    expect(screen.queryByText(/Duración total:/)).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Preguntar sobre este curso' }),
    ).toBeVisible();
    server.use(
      http.get(`${base}/documents/${document.id}/preview`, () =>
        HttpResponse.json(
          examSuccess({
            documentId: document.id,
            ready: true,
            questionCount: 12,
            durationSeconds: 900,
          }),
        ),
      ),
    );
    await user.click(
      screen.getByRole('button', {
        name: 'Actualizar configuración del examen',
      }),
    );
    await screen.findByText('15 min 0 s');
    expect(
      screen.getByRole('button', { name: 'Presentar examen' }),
    ).toBeEnabled();
  });

  it('51 preguntas no se truncan y el preview no habilita el inicio', async () => {
    study();
    server.use(
      http.get(`${base}/documents/${document.id}/preview`, () =>
        HttpResponse.json(
          examSuccess({
            documentId: document.id,
            ready: false,
            questionCount: 51,
            durationSeconds: null,
          }),
        ),
      ),
    );
    app();
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole('button', {
        name: 'Ir a lección 2: Última lección',
      }),
    );
    await screen.findByText(/supera el límite de 50/);
    expect(screen.getByText('51', { selector: 'strong' })).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Presentar examen' }),
    ).toBeDisabled();
  });

  it('currículo bloqueado ofrece retomar por intento, sin necesitar descargar material', async () => {
    study();
    server.use(
      http.get(
        `${testOrigin}/api/training/documents/${document.id}/curriculum`,
        () => authError('EXAM_IN_PROGRESS', 409),
      ),
      http.get(`${base}/attempts`, () =>
        HttpResponse.json(examSuccess([historyRow])),
      ),
      http.get(`${base}/attempts/${activeAttempt.id}`, () =>
        HttpResponse.json(examSuccess(activeAttempt)),
      ),
    );
    app();
    const user = userEvent.setup();
    const resume = await screen.findByRole('link', { name: 'Retomar examen' });
    await waitFor(() =>
      expect(resume).toHaveAttribute(
        'href',
        `/training/exams/attempts/${activeAttempt.id}`,
      ),
    );
    await user.click(resume);
    await screen.findByRole('region', { name: 'Resolver examen' });
    expect(
      screen.queryByRole('button', { name: 'Preguntar sobre este curso' }),
    ).not.toBeInTheDocument();
  });

  it('mantiene chat al estudiar incluso con exámenes desactivados y no inicia al navegar', async () => {
    study(true);
    let starts = 0;
    server.use(
      http.post(`${base}/documents/${document.id}/start`, () => {
        starts++;
        return authError('EXAMS_NOT_READY', 503);
      }),
    );
    app();
    const user = userEvent.setup();
    await screen.findByRole('heading', { name: 'Primera lección' });
    expect(
      screen.getByRole('button', { name: 'Preguntar sobre este curso' }),
    ).toBeVisible();
    expect(screen.queryByText('Checkpoint retirado')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Comprobar respuesta' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Presentar examen' }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Siguiente lección' }));
    expect(
      screen.getByRole('button', { name: 'Presentar examen' }),
    ).toBeVisible();
    expect(starts).toBe(0);
    await user.click(screen.getByRole('button', { name: 'Presentar examen' }));
    expect(
      screen.getByRole('button', { name: 'Preguntar sobre este curso' }),
    ).toBeVisible();
    expect(starts).toBe(0);
    await user.click(screen.getByRole('button', { name: 'Seguir estudiando' }));
    expect(starts).toBe(0);
    await user.click(screen.getByRole('button', { name: 'Presentar examen' }));
    await user.click(screen.getByRole('button', { name: 'Comenzar examen' }));
    await screen.findByText('Los exámenes todavía no están habilitados.');
    expect(
      screen.getByRole('button', { name: 'Preguntar sobre este curso' }),
    ).toBeVisible();
    expect(starts).toBe(1);
  });

  it('inicia solo al confirmar, muestra suma de tiempos, guarda cuatro tipos y libera chat después de entregar', async () => {
    study();
    const question = activeAttempt.questions[0]!;
    let attempt: ExamAttempt = {
      ...activeAttempt,
      documentId: document.id,
      startedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 300_000).toISOString(),
      questions: [
        question,
        {
          ...question,
          id: '40000000-0000-4000-8000-000000000002',
          ordinal: 2,
          questionType: 'multiple_choice',
          question: 'Selecciona varias',
          options: ['Primera', 'Segunda', 'Tercera'],
        },
        {
          ...question,
          id: '40000000-0000-4000-8000-000000000003',
          ordinal: 3,
          questionType: 'true_false',
          question: 'Marca verdadero o falso',
          options: ['Verdadero', 'Falso'],
        },
        {
          ...question,
          id: '40000000-0000-4000-8000-000000000004',
          ordinal: 4,
          questionType: 'open_text',
          question: 'Explica tu decisión',
          options: [],
          durationSeconds: 120,
        },
      ],
    };
    let started = false;
    let startBody: unknown;
    const saves: unknown[] = [];
    server.use(
      http.get(`${base}/attempts`, () =>
        HttpResponse.json(
          examSuccess(
            started ? [{ ...historyRow, status: attempt.status }] : [],
          ),
        ),
      ),
      http.get(`${base}/attempts/${attempt.id}`, () =>
        HttpResponse.json(examSuccess(attempt)),
      ),
      http.post(
        `${base}/documents/${document.id}/start`,
        async ({ request }) => {
          startBody = await request.json();
          started = true;
          return HttpResponse.json(examSuccess(attempt));
        },
      ),
      http.patch(
        `${base}/attempts/${attempt.id}/questions/:questionId`,
        async ({ request, params }) => {
          const body = examSaveInputSchema.parse(await request.json());
          saves.push(body);
          let revision = 0;
          attempt = {
            ...attempt,
            questions: attempt.questions.map((item) => {
              if (item.id !== params.questionId) return item;
              revision = item.revision + 1;
              return { ...item, response: body.answer, revision };
            }),
          };
          return HttpResponse.json(examSuccess({ saved: true, revision }));
        },
      ),
      http.post(`${base}/attempts/${attempt.id}/submit`, () => {
        attempt = { ...attempt, status: 'pending_review', grade: null };
        return HttpResponse.json(examSuccess(attempt));
      }),
    );
    app();
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole('button', {
        name: 'Ir a lección 2: Última lección',
      }),
    );
    await user.click(screen.getByRole('button', { name: 'Presentar examen' }));
    await user.click(screen.getByRole('button', { name: 'Comenzar examen' }));
    await screen.findByRole('region', { name: 'Resolver examen' });
    expect(startBody).toEqual({});
    expect(
      screen.queryByRole('button', { name: 'Preguntar sobre este curso' }),
    ).not.toBeInTheDocument();
    expect(screen.getByText('5:00', { selector: 'strong' })).toBeVisible();
    await user.click(screen.getByRole('link', { name: 'Volver al curso' }));
    await screen.findByRole('heading', { name: 'Primera lección' });
    expect(
      screen.queryByRole('button', { name: 'Preguntar sobre este curso' }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Siguiente lección' }));
    await user.click(
      screen.getByRole('link', { name: 'Continuar examen en curso' }),
    );
    await screen.findByRole('region', { name: 'Resolver examen' });
    await user.click(screen.getByRole('radio', { name: 'const' }));
    await user.click(screen.getByRole('checkbox', { name: 'Primera' }));
    await user.click(screen.getByRole('checkbox', { name: 'Tercera' }));
    await user.click(screen.getByRole('radio', { name: 'Falso' }));
    await user.type(
      screen.getByRole('textbox', {
        name: 'Tu respuesta (máximo 8000 caracteres)',
      }),
      'Mi explicación',
    );
    await user.click(screen.getByRole('button', { name: 'Entregar examen' }));
    await screen.findByText('Pendiente de revisión', { selector: 'span' });
    expect(saves).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ answer: { selectedIndices: [0] } }),
        expect.objectContaining({ answer: { selectedIndices: [0, 2] } }),
        expect.objectContaining({ answer: { value: false } }),
        expect.objectContaining({ answer: { text: 'Mi explicación' } }),
      ]),
    );
    await user.click(screen.getByRole('link', { name: 'Volver al curso' }));
    expect(
      await screen.findByRole('button', { name: 'Preguntar sobre este curso' }),
    ).toBeVisible();
  });

  it('una respuesta perdida de start se reconcilia sin repetir el POST', async () => {
    study();
    const response = deferred<Response>();
    let starts = 0;
    let created = false;
    server.use(
      http.post(`${base}/documents/${document.id}/start`, () => {
        starts++;
        created = true;
        return response.promise;
      }),
      http.get(`${base}/attempts`, () =>
        HttpResponse.json(examSuccess(created ? [historyRow] : [])),
      ),
      http.get(`${base}/attempts/${activeAttempt.id}`, () =>
        HttpResponse.json(examSuccess(activeAttempt)),
      ),
    );
    app();
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole('button', {
        name: 'Ir a lección 2: Última lección',
      }),
    );
    await user.click(screen.getByRole('button', { name: 'Presentar examen' }));
    await user.click(screen.getByRole('button', { name: 'Comenzar examen' }));
    expect(
      screen.queryByRole('button', { name: 'Preguntar sobre este curso' }),
    ).not.toBeInTheDocument();
    response.resolve(HttpResponse.error());
    await waitFor(() =>
      expect(
        screen.getByRole('link', { name: 'Continuar examen en curso' }),
      ).toBeVisible(),
    );
    expect(starts).toBe(1);
    expect(
      screen.queryByRole('button', { name: 'Preguntar sobre este curso' }),
    ).not.toBeInTheDocument();
  });
});
