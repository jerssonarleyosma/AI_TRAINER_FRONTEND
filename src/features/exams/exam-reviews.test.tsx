import { act, render, screen, within } from '@testing-library/react';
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
import {
  activeAttempt,
  attemptId,
  examSuccess,
  fullReviewPage,
  historyRow,
  otherAdvisor,
  submissionId,
  suggestionId,
} from '../../test/mocks/exams';
import { server } from '../../test/mocks/server';
import { examReviewInputSchema, type ExamAttempt } from './api/contracts';

const base = `${testOrigin}/api/training/exams`;
const secondSubmission = '50000000-0000-4000-8000-000000000002';
const pendingAttempt: ExamAttempt = {
  ...activeAttempt,
  advisorId: otherAdvisor,
  status: 'pending_review',
  grade: null,
  submittedAt: '2026-12-14T10:00:00Z',
  questions: [
    {
      ...activeAttempt.questions[0]!,
      questionType: 'open_text',
      question: 'Explica una promesa',
      response: { text: 'Representa una operación asíncrona.' },
      options: [],
      revision: 1,
      referenceAnswer: 'Referencia del manual',
      rubric: 'Explicar resolución y rechazo',
    },
  ],
};
function mocks({
  role = 'formador',
  initial = pendingAttempt,
}: { role?: string; initial?: ExamAttempt } = {}) {
  let attempt = structuredClone(initial);
  const calls = { suggestions: 0, reviews: [] as unknown[], detailReads: 0 };
  server.use(
    http.get(`${testOrigin}/api/auth/me`, () =>
      HttpResponse.json({
        ...testUserResponse,
        data: { user: { ...testUser, roles: [role] } },
      }),
    ),
    http.get(`${testOrigin}/api/auth/csrf`, csrfResponse),
    http.get(`${testOrigin}/api/training/formador/assignments`, () =>
      HttpResponse.json(
        examSuccess({
          assignments: [
            {
              advisorId: otherAdvisor,
              firstName: 'Asesor',
              lastName: 'Prueba',
              documentId: attempt.documentId,
              documentTitle: attempt.title,
            },
          ],
        }),
      ),
    ),
    http.get(`${testOrigin}/api/admin/roles/asesor/users`, () =>
      HttpResponse.json(
        examSuccess({
          users: [
            {
              id: otherAdvisor,
              firstName: 'Asesor',
              lastName: 'Prueba',
              avatarUrl: null,
            },
          ],
        }),
      ),
    ),
    http.get(`${base}/attempts`, () =>
      HttpResponse.json(
        examSuccess([
          {
            ...historyRow,
            advisorId: attempt.advisorId,
            status: attempt.status,
            grade: attempt.grade,
          },
        ]),
      ),
    ),
    http.get(`${base}/attempts/${attemptId}`, () => {
      calls.detailReads++;
      return HttpResponse.json(examSuccess(attempt));
    }),
    http.post(`${base}/submissions/${submissionId}/ai-suggestion`, () => {
      calls.suggestions++;
      return HttpResponse.json(
        examSuccess({
          suggestionId,
          suggestion: {
            suggestedCorrect: true,
            reason: 'La IA recomienda correcta.',
          },
          answerRevision: 1,
        }),
      );
    }),
    http.post(`${base}/submissions/:id/review`, async ({ request, params }) => {
      const input = examReviewInputSchema.parse(await request.json());
      calls.reviews.push({ submissionId: params.id, ...input });
      const questions = attempt.questions.map((question) =>
        question.submissionId === params.id
          ? {
              ...question,
              isCorrect: input.isCorrect,
              feedback: input.feedback,
              revision: question.revision + 1,
              reviewedBy: testUser.id,
              reviewedAt: '2026-12-14T11:00:00Z',
            }
          : question,
      );
      const complete = questions.every(
        (question) => question.isCorrect !== null,
      );
      // Respuesta ficticia del backend; la UI jamás calcula la nota.
      attempt = {
        ...attempt,
        questions,
        status: complete ? 'graded' : 'pending_review',
        grade: complete ? 7.5 : null,
      };
      return HttpResponse.json(examSuccess(attempt));
    }),
  );
  return {
    calls,
    get: () => attempt,
    set: (value: ExamAttempt) => {
      attempt = value;
    },
  };
}
function app(path = `/training/exams/attempts/${attemptId}`) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}
async function prepareDecision(
  decision = 'Incorrecta',
  feedback = 'Falta describir el rechazo de la promesa.',
  ordinal = 1,
) {
  const user = userEvent.setup();
  const form = within(
    await screen.findByRole('region', {
      name: `Calificar respuesta ${ordinal}`,
    }),
  );
  await user.click(form.getByRole('radio', { name: decision }));
  await user.type(
    form.getByLabelText('Comentario de evaluación (obligatorio)'),
    feedback,
  );
  await user.click(
    form.getByRole('button', { name: 'Revisar decisión antes de confirmar' }),
  );
  return { user, form };
}

describe('Calificación humana de respuestas abiertas', () => {
  it('permite revisión manual y confirmación separada sin llamar a la IA', async () => {
    const { calls } = mocks();
    app();
    const form = within(
      await screen.findByRole('region', { name: 'Calificar respuesta 1' }),
    );
    expect(form.getByText(/Referencia del manual/)).toBeVisible();
    expect(form.getByText(/Explicar resolución y rechazo/)).toBeVisible();
    expect(form.getByRole('radio', { name: 'Correcta' })).not.toBeChecked();
    expect(form.getByRole('radio', { name: 'Incorrecta' })).not.toBeChecked();
    const { user } = await prepareDecision();
    expect(calls.reviews).toHaveLength(0);
    await user.click(
      screen.getByRole('button', { name: 'Confirmar evaluación definitiva' }),
    );
    await screen.findByText('7,5 / 10');
    expect(calls.reviews).toEqual([
      {
        submissionId,
        isCorrect: false,
        feedback: 'Falta describir el rechazo de la promesa.',
        expectedRevision: 1,
      },
    ]);
    expect(calls.suggestions).toBe(0);
    expect(screen.getByText(/Revisión cerrada: esta evaluación/)).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Confirmar evaluación definitiva' }),
    ).not.toBeInTheDocument();
  });

  it('sugerencia explícita no elige decisión ni comentario y se puede contradecir', async () => {
    const { calls } = mocks();
    app();
    const user = userEvent.setup();
    const region = within(
      await screen.findByRole('region', { name: 'Calificar respuesta 1' }),
    );
    expect(calls.suggestions).toBe(0);
    await user.click(
      region.getByRole('button', { name: 'Solicitar sugerencia de IA' }),
    );
    await region.findByText('La IA recomienda correcta.');
    expect(region.getByRole('radio', { name: 'Correcta' })).not.toBeChecked();
    expect(region.getByRole('radio', { name: 'Incorrecta' })).not.toBeChecked();
    expect(
      region.getByLabelText('Comentario de evaluación (obligatorio)'),
    ).toHaveValue('');
    expect(calls.reviews).toHaveLength(0);
    await user.selectOptions(
      region.getByLabelText('Sugerencia asociada a la decisión (opcional)'),
      suggestionId,
    );
    await prepareDecision();
    await user.click(
      screen.getByRole('button', { name: 'Confirmar evaluación definitiva' }),
    );
    await screen.findByText('7,5 / 10');
    expect(calls.suggestions).toBe(1);
    expect(calls.reviews[0]).toMatchObject({
      isCorrect: false,
      suggestionId,
      expectedRevision: 1,
    });
  });

  it('pedir IA no obliga a asociarla a la decisión humana', async () => {
    const { calls } = mocks();
    app();
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole('button', { name: 'Solicitar sugerencia de IA' }),
    );
    await screen.findByText('La IA recomienda correcta.');
    await prepareDecision('Correcta', 'Respuesta válida según la referencia.');
    await user.click(
      screen.getByRole('button', { name: 'Confirmar evaluación definitiva' }),
    );
    await screen.findByText('7,5 / 10');
    expect(calls.reviews[0]).not.toHaveProperty('suggestionId');
  });

  it('una revisión parcial conserva Pendiente y solo la última muestra nota del backend', async () => {
    const second = {
      ...pendingAttempt.questions[0]!,
      id: '40000000-0000-4000-8000-000000000002',
      submissionId: secondSubmission,
      ordinal: 2,
      question: 'Otra respuesta abierta',
    };
    const { calls } = mocks({
      initial: {
        ...pendingAttempt,
        questions: [pendingAttempt.questions[0]!, second],
      },
    });
    app();
    const { user } = await prepareDecision();
    await user.click(
      screen.getByRole('button', { name: 'Confirmar evaluación definitiva' }),
    );
    await screen.findByText(/Evaluación confirmada. El examen conserva/);
    expect(screen.getByText('Pendiente', { selector: 'span' })).toBeVisible();
    expect(
      screen.queryByRole('region', { name: 'Calificar respuesta 1' }),
    ).not.toBeInTheDocument();
    await prepareDecision('Correcta', 'Cumple la rúbrica.', 2);
    await user.click(
      screen.getByRole('button', { name: 'Confirmar evaluación definitiva' }),
    );
    await screen.findByText('7,5 / 10');
    expect(calls.reviews).toHaveLength(2);
  });

  it.each(['asesor', 'user'])(
    'no presenta controles al rol %s aunque una respuesta contenga campos restringidos',
    async (role) => {
      const { calls } = mocks({ role });
      app();
      await screen.findByRole('heading', { name: pendingAttempt.title });
      expect(
        screen.queryByRole('button', { name: 'Solicitar sugerencia de IA' }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByText(/Referencia del manual/),
      ).not.toBeInTheDocument();
      expect(calls.suggestions).toBe(0);
      expect(calls.reviews).toEqual([]);
    },
  );

  it.each(['formador', 'admin'])(
    'nunca permite calificar el intento propio como %s',
    async (role) => {
      mocks({ role, initial: { ...pendingAttempt, advisorId: testUser.id } });
      app();
      await screen.findByText(/No puedes calificar tu propio intento/);
      expect(
        screen.queryByRole('region', { name: 'Calificar respuesta 1' }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByText(/Referencia del manual/),
      ).not.toBeInTheDocument();
    },
  );

  it('admin autorizado puede calificar un intento ajeno', async () => {
    mocks({ role: 'admin' });
    app();
    await screen.findByRole('region', { name: 'Calificar respuesta 1' });
    expect(await screen.findByText(/Asesor: Asesor Prueba/)).toBeVisible();
    expect(screen.queryByText(/ID del asesor/)).not.toBeInTheDocument();
  });

  it('material de revisión omitido no se inventa ni habilita controles', async () => {
    const question = { ...pendingAttempt.questions[0]! };
    delete question.referenceAnswer;
    delete question.rubric;
    mocks({ initial: { ...pendingAttempt, questions: [question] } });
    app();
    await screen.findByText(/No están disponibles los materiales de revisión/);
    expect(
      screen.queryByRole('button', { name: 'Solicitar sugerencia de IA' }),
    ).not.toBeInTheDocument();
  });

  it('revisión cerrada permanece de solo lectura aunque el intento siga pendiente', async () => {
    mocks({
      initial: {
        ...pendingAttempt,
        questions: [
          {
            ...pendingAttempt.questions[0]!,
            isCorrect: true,
            reviewedBy: testUser.id,
            reviewedAt: '2026-12-14T11:00:00Z',
            feedback: 'Decisión ya finalizada',
          },
        ],
      },
    });
    app();
    await screen.findByText(/Revisión cerrada: esta evaluación/);
    expect(
      screen.getByText('Comentario del formador: Decisión ya finalizada'),
    ).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Solicitar sugerencia de IA' }),
    ).not.toBeInTheDocument();
  });

  it.each([
    [true, 'Correcta', 'border-emerald-700'],
    [false, 'Incorrecta', 'border-red-700'],
    [null, 'Pendiente', 'border-amber-700'],
  ] as const)(
    'representa la corrección %s con su estado visual',
    async (isCorrect, label, borderClass) => {
      mocks({
        initial: {
          ...pendingAttempt,
          questions: [
            {
              ...pendingAttempt.questions[0]!,
              isCorrect,
            },
          ],
        },
      });
      app();

      const correction = await screen.findByText(label, {
        selector: 'span',
      });
      expect(correction.parentElement?.parentElement).toHaveClass(borderClass);
    },
  );

  it('no permite revisar mientras el asesor sigue respondiendo', async () => {
    mocks({ initial: { ...pendingAttempt, status: 'in_progress' } });
    app();
    await screen.findByRole('heading', { name: pendingAttempt.title });
    expect(
      screen.queryByRole('region', { name: 'Revisión del examen' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Referencia del manual/)).not.toBeInTheDocument();
  });

  it('conflicto recarga la revisión vigente sin repetir el POST ni conservar la confirmación anterior', async () => {
    const fixture = mocks();
    let posts = 0;
    server.use(
      http.post(`${base}/submissions/${submissionId}/review`, () => {
        posts++;
        fixture.set({
          ...fixture.get(),
          questions: [{ ...pendingAttempt.questions[0]!, revision: 4 }],
        });
        return authError('EXAM_REVISION_CONFLICT', 409);
      }),
    );
    app();
    const { user } = await prepareDecision();
    await user.click(
      screen.getByRole('button', { name: 'Confirmar evaluación definitiva' }),
    );
    await screen.findByText(/El estado cambió en otra sesión/);
    expect(fixture.calls.detailReads).toBe(2);
    expect(posts).toBe(1);
    expect(
      screen.queryByRole('group', {
        name: 'Confirmación de evaluación definitiva',
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByLabelText('Comentario de evaluación (obligatorio)'),
    ).toHaveValue('');
  });

  it('REVIEW_CLOSED consulta el resultado final y no ofrece modificarlo', async () => {
    const fixture = mocks();
    server.use(
      http.post(`${base}/submissions/${submissionId}/review`, () => {
        fixture.set({
          ...fixture.get(),
          status: 'graded',
          grade: 8,
          questions: [
            {
              ...pendingAttempt.questions[0]!,
              revision: 2,
              isCorrect: true,
              reviewedBy: otherAdvisor,
              reviewedAt: '2026-12-14T11:00:00Z',
            },
          ],
        });
        return authError('REVIEW_CLOSED', 409);
      }),
    );
    app();
    const { user } = await prepareDecision();
    await user.click(
      screen.getByRole('button', { name: 'Confirmar evaluación definitiva' }),
    );
    await screen.findByText('8 / 10');
    expect(
      screen.queryByRole('region', { name: 'Calificar respuesta 1' }),
    ).not.toBeInTheDocument();
  });

  it.each([
    [401, 'SESSION_INVALID'],
    [403, 'FORBIDDEN'],
    [404, 'REVIEW_NOT_FOUND'],
    [422, 'VALIDATION_ERROR'],
    [429, 'EXAM_AI_RATE_LIMITED'],
    [503, 'EXAMS_UNAVAILABLE'],
  ] as const)(
    'fallo de sugerencia %s no califica ni se reintenta automáticamente',
    async (status, code) => {
      const { calls } = mocks();
      let posts = 0;
      server.use(
        http.post(`${base}/submissions/${submissionId}/ai-suggestion`, () => {
          posts++;
          return authError(code, status, status === 429 ? '2' : undefined);
        }),
      );
      app();
      const user = userEvent.setup();
      await user.click(
        await screen.findByRole('button', {
          name: 'Solicitar sugerencia de IA',
        }),
      );
      await screen.findByText(/No se confirmó la sugerencia/);
      expect(posts).toBe(1);
      expect(calls.reviews).toEqual([]);
      expect(
        screen.getByRole('button', { name: 'Solicitar sugerencia de IA' }),
      ).toBeDisabled();
      if (status === 429)
        expect(
          screen.getByRole('button', { name: 'Actualizar exámenes' }),
        ).toBeDisabled();
    },
  );

  it('una evaluación de resultado incierto solo se reconcilia por GET', async () => {
    const fixture = mocks();
    let posts = 0;
    server.use(
      http.post(`${base}/submissions/${submissionId}/review`, () => {
        posts++;
        fixture.set({
          ...fixture.get(),
          status: 'graded',
          grade: 9,
          questions: [
            {
              ...pendingAttempt.questions[0]!,
              revision: 2,
              isCorrect: false,
              reviewedBy: testUser.id,
              reviewedAt: '2026-12-14T11:00:00Z',
            },
          ],
        });
        return HttpResponse.error();
      }),
    );
    app();
    const { user } = await prepareDecision();
    await user.click(
      screen.getByRole('button', { name: 'Confirmar evaluación definitiva' }),
    );
    await screen.findByText(/No se confirmó la evaluación/);
    expect(
      screen.getByRole('button', { name: 'Confirmar evaluación definitiva' }),
    ).toBeDisabled();
    await user.click(
      screen.getByRole('button', { name: 'Actualizar exámenes' }),
    );
    await screen.findByText('9 / 10');
    expect(posts).toBe(1);
  });

  it('no acepta una sugerencia para otra revisión de la respuesta', async () => {
    mocks();
    server.use(
      http.post(`${base}/submissions/${submissionId}/ai-suggestion`, () =>
        HttpResponse.json(
          examSuccess({
            suggestionId,
            suggestion: {
              suggestedCorrect: true,
              reason: 'SUGERENCIA OBSOLETA',
            },
            answerRevision: 99,
          }),
        ),
      ),
    );
    app();
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole('button', { name: 'Solicitar sugerencia de IA' }),
    );
    await screen.findByText(/El estado cambió en otra sesión/);
    expect(screen.queryByText('SUGERENCIA OBSOLETA')).not.toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Correcta' })).not.toBeChecked();
  });

  it('cancelar la vista ignora una respuesta tardía de IA sin confirmar nada', async () => {
    const { calls } = mocks();
    const late = deferred<Response>();
    server.use(
      http.post(
        `${base}/submissions/${submissionId}/ai-suggestion`,
        () => late.promise,
      ),
    );
    const view = app();
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole('button', { name: 'Solicitar sugerencia de IA' }),
    );
    view.unmount();
    await act(async () => {
      late.resolve(
        HttpResponse.json(
          examSuccess({
            suggestionId,
            suggestion: { suggestedCorrect: true, reason: 'RESPUESTA TARDÍA' },
            answerRevision: 1,
          }),
        ),
      );
      await late.promise;
    });
    expect(screen.queryByText('RESPUESTA TARDÍA')).not.toBeInTheDocument();
    expect(calls.reviews).toEqual([]);
  });

  it('un comentario de espacios no permite preparar la confirmación', async () => {
    const { calls } = mocks();
    app();
    await prepareDecision('Correcta', '   ');
    await screen.findByText(/Selecciona Correcta o Incorrecta y escribe/);
    expect(calls.reviews).toEqual([]);
    expect(
      screen.queryByRole('button', { name: 'Confirmar evaluación definitiva' }),
    ).not.toBeInTheDocument();
  });

  it('sugerencias históricas de otra revisión solo se muestran como información', async () => {
    mocks({
      initial: {
        ...pendingAttempt,
        questions: [
          {
            ...pendingAttempt.questions[0]!,
            suggestions: [
              {
                id: suggestionId,
                answerRevision: 0,
                suggestion: {
                  suggestedCorrect: true,
                  reason: 'Sugerencia histórica',
                },
              },
            ],
          },
        ],
      },
    });
    app();
    await screen.findByText('Sugerencia histórica');
    expect(
      screen.getByText(/Sugerencia de una revisión anterior/),
    ).toBeVisible();
    expect(
      screen.queryByLabelText('Sugerencia asociada a la decisión (opcional)'),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Correcta' })).not.toBeChecked();
  });

  it('un doble clic no repite la evaluación y bloquea operaciones mientras espera', async () => {
    mocks();
    const late = deferred<Response>();
    let posts = 0;
    server.use(
      http.post(`${base}/submissions/${submissionId}/review`, () => {
        posts++;
        return late.promise;
      }),
    );
    app();
    const { user } = await prepareDecision();
    const confirm = screen.getByRole('button', {
      name: 'Confirmar evaluación definitiva',
    });
    await user.dblClick(confirm);
    expect(posts).toBe(1);
    expect(confirm).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'Actualizar intento' }),
    ).toBeDisabled();
    await act(async () => {
      late.resolve(
        HttpResponse.json(
          examSuccess({
            ...pendingAttempt,
            status: 'graded',
            grade: 7.5,
            questions: [
              {
                ...pendingAttempt.questions[0]!,
                revision: 2,
                isCorrect: false,
                reviewedBy: testUser.id,
                reviewedAt: '2026-12-14T11:00:00Z',
              },
            ],
          }),
        ),
      );
      await late.promise;
    });
    await screen.findByText('7,5 / 10');
  });

  it('no anuncia éxito si la respuesta de review pertenece a otro intento', async () => {
    mocks();
    server.use(
      http.post(`${base}/submissions/${submissionId}/review`, () =>
        HttpResponse.json(
          examSuccess({
            ...pendingAttempt,
            id: otherAdvisor,
            status: 'graded',
            grade: 10,
          }),
        ),
      ),
    );
    app();
    const { user } = await prepareDecision();
    await user.click(
      screen.getByRole('button', { name: 'Confirmar evaluación definitiva' }),
    );
    await screen.findByText(/No se confirmó la evaluación/);
    expect(screen.queryByText('10 / 10')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Confirmar evaluación definitiva' }),
    ).toBeDisabled();
  });
});

describe('Bandeja autorizada del formador', () => {
  it('ofrece Calificaciones desde la navegación del panel de formador', async () => {
    mocks();
    server.use(
      http.get(`${testOrigin}/api/training/formador/dashboard`, () =>
        HttpResponse.json(
          examSuccess({
            materialCount: 2,
            advisorCount: 1,
            quizCount: 4,
          }),
        ),
      ),
    );
    app('/welcome');
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole('link', {
        name: 'Calificaciones pendientes',
      }),
    );
    await screen.findByRole('heading', { name: 'Calificaciones pendientes' });
    expect(
      await screen.findByRole('link', {
        name: /Revisar examen de Asesor Prueba/,
      }),
    ).toBeVisible();
  });
  it('pagina sobre todas las filas del backend, sin perder pendientes fuera de la primera página', async () => {
    mocks();
    const cursors: (string | null)[] = [];
    server.use(
      http.get(`${base}/attempts`, ({ request }) => {
        const before = new URL(request.url).searchParams.get('before');
        cursors.push(before);
        return HttpResponse.json(
          examSuccess(
            before
              ? [
                  {
                    ...historyRow,
                    advisorId: otherAdvisor,
                    status: 'pending_review',
                  },
                ]
              : fullReviewPage(),
          ),
        );
      }),
    );
    app('/training/exams/reviews');
    const user = userEvent.setup();
    await screen.findByText(/No hay pendientes en las páginas consultadas/);
    await user.click(
      screen.getByRole('button', { name: 'Cargar más intentos para revisar' }),
    );
    const link = await screen.findByRole('link', {
      name: /Revisar examen de Asesor Prueba/,
    });
    expect(link).toHaveAttribute(
      'href',
      `/training/exams/attempts/${attemptId}`,
    );
    expect(cursors).toContain('51');
    expect(
      screen.queryByRole('button', {
        name: 'Cargar más intentos para revisar',
      }),
    ).not.toBeInTheDocument();
    await user.click(link);
    await screen.findByRole('region', { name: 'Calificar respuesta 1' });
  });

  it('excluye intentos propios aunque un usuario multirrol pueda consultarlos', async () => {
    mocks({ initial: { ...pendingAttempt, advisorId: testUser.id } });
    app('/training/exams/reviews');
    await screen.findByText(
      'No hay calificaciones pendientes en los intentos consultados.',
    );
    expect(
      screen.queryByRole('link', { name: /Revisar examen de/ }),
    ).not.toBeInTheDocument();
  });

  it('asesor no dispone de la bandeja ni consulta el directorio de formadores', async () => {
    mocks({ role: 'asesor' });
    app('/training/exams/reviews');
    await screen.findByRole('heading', { name: 'Acceso restringido' });
    expect(
      screen.queryByRole('button', { name: 'Actualizar pendientes' }),
    ).not.toBeInTheDocument();
  });
});
