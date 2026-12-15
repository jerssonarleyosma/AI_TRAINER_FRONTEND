import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { App } from '../../app/App';
import { ApiError } from '../../shared/api/errors';
import { deferred } from '../../test/deferred';
import {
  authError,
  testOrigin,
  testUser,
  testUserResponse,
} from '../../test/mocks/auth';
import { courseAnswer, courseB } from '../../test/mocks/course-chat';
import {
  activeAttempt,
  attemptId,
  examSuccess,
  fullReviewPage,
  historyRow,
} from '../../test/mocks/exams';
import { server } from '../../test/mocks/server';
import { SessionContext } from '../auth/session/session-context';
import { createSessionController } from '../auth/session/session-controller';
import { CourseAssistant } from '../course-chat/CourseAssistant';
import type { CourseAnswer } from '../course-chat/api/contracts';
import type { CourseQuestionsApi } from '../course-chat/api/course-questions-api';
import { ExamChatGate } from './components/ExamChatGate';
import { ExamError } from './components/ExamError';
import { ExamProvider } from './state/ExamProvider';
import { useExams } from './state/use-exams';

const base = `${testOrigin}/api/training/exams`;
function directory() {
  server.use(
    http.get(`${testOrigin}/api/auth/me`, () =>
      HttpResponse.json(testUserResponse),
    ),
    http.get(`${testOrigin}/api/admin/roles/asesor/users`, () =>
      HttpResponse.json({
        success: true,
        data: {
          users: [
            {
              id: testUser.id,
              firstName: 'Asesor',
              lastName: 'Prueba',
              avatarUrl: null,
            },
          ],
        },
        message: 'Directorio autorizado de prueba',
      }),
    ),
  );
}
function app(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

describe('Consulta de exámenes, no activación', () => {
  it('historial usa notas, pendientes, isBest y nombres autorizados sin calcular resultados', async () => {
    directory();
    server.use(
      http.get(`${base}/attempts`, () =>
        HttpResponse.json(
          examSuccess([
            { ...historyRow, status: 'graded', grade: 9.5, isBest: true },
            {
              ...historyRow,
              id: activeAttempt.documentId,
              status: 'pending_review',
              grade: null,
              sequenceNumber: 11,
            },
          ]),
        ),
      ),
    );
    app('/training/exams');
    expect(
      await screen.findByText('Mejor intento según el backend'),
    ).toBeVisible();
    expect(screen.getByText('9,5')).toBeVisible();
    expect(screen.getByText('Pendiente', { selector: 'strong' })).toBeVisible();
    expect(await screen.findAllByText('Asesor Prueba')).toHaveLength(2);
    expect(
      screen.queryByRole('button', {
        name: /Iniciar examen|Entregar examen|Confirmar evaluación/,
      }),
    ).not.toBeInTheDocument();
  });

  it('solo ofrece certificado para un intento calificado con 10/10', async () => {
    directory();
    server.use(
      http.get(`${base}/attempts`, () =>
        HttpResponse.json(
          examSuccess([
            { ...historyRow, status: 'graded', grade: 10, isBest: true },
            {
              ...historyRow,
              id: activeAttempt.documentId,
              status: 'graded',
              grade: 9.75,
              sequenceNumber: 11,
            },
          ]),
        ),
      ),
    );
    app('/training/exams');

    expect(
      await screen.findByRole('link', { name: 'Ver certificado' }),
    ).toHaveAttribute(
      'href',
      `/training/exams/attempts/${historyRow.id}/certificate`,
    );
    expect(screen.getByText(/Aún no estás certificado/)).toBeVisible();
  });

  it('genera la vista del certificado desde el intento verificado por el backend', async () => {
    directory();
    server.use(
      http.get(`${base}/attempts`, () => HttpResponse.json(examSuccess([]))),
      http.get(`${base}/attempts/${attemptId}`, () =>
        HttpResponse.json(
          examSuccess({
            ...activeAttempt,
            title: 'JavaScript asíncrono',
            status: 'graded',
            grade: 10,
            submittedAt: '2026-12-14T12:30:00Z',
          }),
        ),
      ),
    );
    app(`/training/exams/attempts/${attemptId}/certificate`);

    expect(
      await screen.findByRole('heading', {
        name: 'Certificado de aprobación',
      }),
    ).toBeVisible();
    expect(
      await screen.findByRole('article', {
        name: 'Certificado de aprobación',
      }),
    ).toBeVisible();
    expect(screen.getByText('Asesor Prueba')).toBeVisible();
    expect(screen.getByText('JavaScript asíncrono')).toBeVisible();
    expect(screen.getByText('10 / 10')).toBeVisible();
    expect(
      screen.getByRole('navigation', { name: 'Miga de pan' }),
    ).toHaveTextContent('Certificado de aprobación');
  });

  it('no muestra un certificado si la nota final es inferior a 10/10', async () => {
    directory();
    server.use(
      http.get(`${base}/attempts`, () => HttpResponse.json(examSuccess([]))),
      http.get(`${base}/attempts/${attemptId}`, () =>
        HttpResponse.json(
          examSuccess({
            ...activeAttempt,
            status: 'graded',
            grade: 3.75,
          }),
        ),
      ),
    );
    app(`/training/exams/attempts/${attemptId}/certificate`);

    expect(
      await screen.findByRole('heading', { name: 'Aún no estás certificado' }),
    ).toBeVisible();
    expect(
      screen.queryByRole('article', { name: 'Certificado de aprobación' }),
    ).not.toBeInTheDocument();
  });

  it.each([
    [
      'asesor',
      'Consulta tus intentos, revisa las evaluaciones y obtén tu certificado',
    ],
    [
      'formador',
      'Da seguimiento a los intentos de tus asesores, sus resultados',
    ],
    [
      'admin',
      'Consulta los intentos y resultados de los asesores para supervisar',
    ],
  ])(
    'adapta la descripción del historial para el rol %s',
    async (role, copy) => {
      server.use(
        http.get(`${testOrigin}/api/auth/me`, () =>
          HttpResponse.json({
            ...testUserResponse,
            data: { user: { ...testUser, roles: [role] } },
          }),
        ),
        http.get(`${base}/attempts`, () => HttpResponse.json(examSuccess([]))),
        ...(role === 'formador'
          ? [
              http.get(`${testOrigin}/api/training/formador/assignments`, () =>
                HttpResponse.json(examSuccess({ assignments: [] })),
              ),
            ]
          : role === 'admin'
            ? [
                http.get(`${testOrigin}/api/admin/roles/asesor/users`, () =>
                  HttpResponse.json(examSuccess({ users: [] })),
                ),
              ]
            : []),
      );
      app('/training/exams');

      expect(await screen.findByText(new RegExp(copy))).toBeVisible();
    },
  );

  it('pagina con la última secuencia sin inventar total o filtros', async () => {
    directory();
    const cursors: (string | null)[] = [];
    server.use(
      http.get(`${base}/attempts`, ({ request }) => {
        const before = new URL(request.url).searchParams.get('before');
        cursors.push(before);
        return HttpResponse.json(
          examSuccess(
            before
              ? [{ ...historyRow, status: 'graded', grade: 10 }]
              : fullReviewPage(),
          ),
        );
      }),
    );
    app('/training/exams');
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole('button', { name: 'Cargar más intentos' }),
    );
    await screen.findByText('10', { selector: 'strong' });
    expect(cursors).toContain('51');
    expect(
      screen.getByRole('list', { name: 'Intentos de examen' }).children,
    ).toHaveLength(51);
    expect(
      screen.queryByRole('button', { name: 'Cargar más intentos' }),
    ).not.toBeInTheDocument();
  });

  it('recupera el intento por URL sin revelar soluciones durante in_progress', async () => {
    directory();
    const privateQuestion = {
      ...activeAttempt.questions[0],
      correctIndices: [0],
      explanation: 'SOLUCIÓN RESTRINGIDA',
      referenceAnswer: 'REFERENCIA RESTRINGIDA',
      rubric: 'RÚBRICA RESTRINGIDA',
    };
    server.use(
      http.get(`${base}/attempts`, () =>
        HttpResponse.json(examSuccess([historyRow])),
      ),
      http.get(`${base}/attempts/${attemptId}`, () =>
        HttpResponse.json(
          examSuccess({ ...activeAttempt, questions: [privateQuestion] }),
        ),
      ),
    );
    const view = app(`/training/exams/attempts/${attemptId}`);
    await screen.findByRole('heading', { name: activeAttempt.title });
    expect(screen.getByRole('radio', { name: 'const' })).not.toBeChecked();
    expect(
      screen.queryByText(
        /SOLUCIÓN RESTRINGIDA|REFERENCIA RESTRINGIDA|RÚBRICA RESTRINGIDA/,
      ),
    ).not.toBeInTheDocument();
    expect(
      screen.getAllByText(/Chat bloqueado durante el examen/, {
        selector: 'p',
      }),
    ).toHaveLength(1);
    view.unmount();
    app(`/training/exams/attempts/${attemptId}`);
    await screen.findByRole('heading', { name: activeAttempt.title });
    expect(screen.getByText(/13\/12\/2099/)).toBeVisible();
    expect(
      vi
        .mocked(fetch)
        .mock.calls.every(
          ([, options]) => (options?.method ?? 'GET') === 'GET',
        ),
    ).toBe(true);
  });

  it('muestra soluciones solo si el estado es graded y el backend las entrega', async () => {
    directory();
    server.use(
      http.get(`${base}/attempts`, () => HttpResponse.json(examSuccess([]))),
      http.get(`${base}/attempts/${attemptId}`, () =>
        HttpResponse.json(
          examSuccess({
            ...activeAttempt,
            status: 'graded',
            grade: 10,
            questions: [
              {
                ...activeAttempt.questions[0],
                correctIndices: [0],
                explanation: 'Explicación autorizada',
                feedback: 'Buen trabajo',
              },
            ],
          }),
        ),
      ),
    );
    app(`/training/exams/attempts/${attemptId}`);
    expect(
      await screen.findByText('Explicación: Explicación autorizada'),
    ).toBeVisible();
    expect(
      screen.getByText('Comentario del formador: Buen trabajo'),
    ).toBeVisible();
  });

  it('exámenes desactivados no simulan éxito ni habilitan un submit legacy', async () => {
    directory();
    server.use(
      http.get(`${base}/attempts`, () => authError('EXAMS_NOT_READY', 503)),
    );
    app('/training/exams');
    expect(
      await screen.findAllByText('Los exámenes todavía no están habilitados.'),
    ).toHaveLength(1);
    expect(
      screen.queryByText(/chat permanece bloqueado/),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText('No hay intentos disponibles para tu usuario.'),
    ).not.toBeInTheDocument();
    expect(
      vi
        .mocked(fetch)
        .mock.calls.every(
          ([, options]) => (options?.method ?? 'GET') === 'GET',
        ),
    ).toBe(true);
  });

  it('respeta Retry-After sin revalidación automática de la pantalla', async () => {
    vi.useFakeTimers();
    const identity = await session();
    const retry = vi.fn();
    render(
      <SessionContext value={identity}>
        <ExamError
          error={
            new ApiError('http', {
              status: 429,
              code: 'EXAM_AI_RATE_LIMITED',
              retryAfterMs: 2000,
            })
          }
          onRetry={retry}
        />
      </SessionContext>,
    );
    const button = screen.getByRole('button', { name: 'Actualizar exámenes' });
    expect(button).toBeDisabled();
    act(() => {
      vi.advanceTimersByTime(1999);
    });
    expect(button).toBeDisabled();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(button).toBeEnabled();
    expect(retry).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });
});

class FakeChannel {
  static instances: FakeChannel[] = [];
  name: string;
  onmessage: ((event: MessageEvent<unknown>) => void) | null = null;
  close = vi.fn(() => {
    this.onmessage = null;
  });
  postMessage = vi.fn((data: unknown) => {
    for (const peer of FakeChannel.instances)
      if (peer !== this && peer.name === this.name)
        peer.onmessage?.(new MessageEvent('message', { data }));
  });
  constructor(name: string) {
    this.name = name;
    FakeChannel.instances.push(this);
  }
}
async function session() {
  const controller = createSessionController({
    getCurrentUser: () => Promise.resolve(testUser),
    login: () => Promise.resolve(),
    logout: () => Promise.resolve(),
    refresh: () => Promise.resolve(),
    clearCsrf: () => {},
    prepareCsrf: () => Promise.resolve('test-csrf'),
  });
  await controller.check();
  return controller;
}
function Probe({ label, api }: { label: string; api: CourseQuestionsApi }) {
  const { state, controller } = useExams();
  return (
    <>
      <p data-testid={label}>{state.status}</p>
      <ExamChatGate>
        <CourseAssistant
          document={courseB}
          onVerifySession={() => Promise.resolve()}
          api={api}
          accessGuard={controller.chatGuard}
        />
      </ExamChatGate>
      <button onClick={controller.chatGuard.onBlocked}>Avisar {label}</button>
    </>
  );
}
function chatApi() {
  return {
    ask: vi.fn<CourseQuestionsApi['ask']>().mockResolvedValue({
      ...courseAnswer,
      documentId: courseB.id,
      sources: [],
    }),
    clearCsrf: vi.fn(),
  };
}

describe('Bloqueo global y sincronización', () => {
  it('avisa a otra pestaña, cancela consultas de otro curso e ignora resultados tardíos', async () => {
    FakeChannel.instances = [];
    vi.stubGlobal('BroadcastChannel', FakeChannel);
    let active = false;
    server.use(
      http.get(`${base}/attempts`, () =>
        HttpResponse.json(examSuccess(active ? [historyRow] : [])),
      ),
      http.get(`${base}/attempts/${attemptId}`, () =>
        HttpResponse.json(examSuccess(activeAttempt)),
      ),
    );
    const identity = await session();
    const first = chatApi();
    const late = deferred<CourseAnswer>();
    first.ask.mockReturnValueOnce(late.promise);
    render(
      <SessionContext value={identity}>
        <ExamProvider>
          <Probe label="uno" api={first} />
        </ExamProvider>
        <ExamProvider>
          <Probe label="dos" api={chatApi()} />
        </ExamProvider>
      </SessionContext>,
    );
    await waitFor(() =>
      expect(screen.getByTestId('uno')).toHaveTextContent('clear'),
    );
    await waitFor(() =>
      expect(screen.getByTestId('dos')).toHaveTextContent('clear'),
    );
    const user = userEvent.setup();
    await user.click(
      screen.getAllByRole('button', { name: 'Preguntar sobre este curso' })[0]!,
    );
    await user.type(
      screen.getByLabelText('Pregunta sobre este curso'),
      'Pregunta pendiente de otro curso',
    );
    await user.click(screen.getByRole('button', { name: 'Enviar pregunta' }));
    active = true;
    await user.click(screen.getByRole('button', { name: 'Avisar uno' }));
    expect(first.ask.mock.calls[0]?.[2].aborted).toBe(true);
    await waitFor(() =>
      expect(screen.getByTestId('dos')).toHaveTextContent('active'),
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await act(async () => {
      late.resolve({ ...courseAnswer, documentId: courseB.id });
      await late.promise;
    });
    expect(screen.queryByText(courseAnswer.answer)).not.toBeInTheDocument();
    expect(FakeChannel.instances[0]?.postMessage).toHaveBeenCalledWith(
      'revalidate',
    );
    expect(FakeChannel.instances[1]?.postMessage).not.toHaveBeenCalled();
  });

  it('sin BroadcastChannel revalida en foco y reconexión; pendientes no mantienen bloqueo', async () => {
    vi.stubGlobal('BroadcastChannel', undefined);
    let status: 'in_progress' | 'pending_review' = 'in_progress';
    server.use(
      http.get(`${base}/attempts`, () =>
        HttpResponse.json(examSuccess([{ ...historyRow, status }])),
      ),
      http.get(`${base}/attempts/${attemptId}`, () =>
        HttpResponse.json(examSuccess({ ...activeAttempt, status })),
      ),
    );
    const identity = await session();
    render(
      <SessionContext value={identity}>
        <ExamProvider>
          <Probe label="estado" api={chatApi()} />
        </ExamProvider>
      </SessionContext>,
    );
    await waitFor(() =>
      expect(screen.getByTestId('estado')).toHaveTextContent('active'),
    );
    status = 'pending_review';
    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    await waitFor(() =>
      expect(screen.getByTestId('estado')).toHaveTextContent('clear'),
    );
    status = 'in_progress';
    act(() => {
      window.dispatchEvent(new Event('focus'));
    });
    await waitFor(() =>
      expect(screen.getByTestId('estado')).toHaveTextContent('active'),
    );
  });

  it('409 EXAM_IN_PROGRESS del chat activa bloqueo global sin repetir la consulta', async () => {
    vi.stubGlobal('BroadcastChannel', undefined);
    let active = false;
    server.use(
      http.get(`${base}/attempts`, () =>
        HttpResponse.json(examSuccess(active ? [historyRow] : [])),
      ),
      http.get(`${base}/attempts/${attemptId}`, () =>
        HttpResponse.json(examSuccess(activeAttempt)),
      ),
    );
    const api = chatApi();
    api.ask.mockImplementationOnce(() => {
      active = true;
      return Promise.reject(
        new ApiError('http', { status: 409, code: 'EXAM_IN_PROGRESS' }),
      );
    });
    const identity = await session();
    render(
      <SessionContext value={identity}>
        <ExamProvider>
          <Probe label="estado" api={api} />
        </ExamProvider>
      </SessionContext>,
    );
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole('button', { name: 'Preguntar sobre este curso' }),
    );
    await user.type(
      screen.getByLabelText('Pregunta sobre este curso'),
      'Consulta',
    );
    await user.click(screen.getByRole('button', { name: 'Enviar pregunta' }));
    await waitFor(() =>
      expect(screen.getByTestId('estado')).toHaveTextContent('active'),
    );
    expect(screen.getByText('Chat bloqueado durante el examen.')).toBeVisible();
    expect(api.ask).toHaveBeenCalledTimes(1);
  });
});
