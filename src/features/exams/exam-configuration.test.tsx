import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { SessionProvider } from '../auth/session/SessionProvider';
import { createSessionController } from '../auth/session/session-controller';
import {
  authError,
  csrfResponse,
  testOrigin,
  testUser,
} from '../../test/mocks/auth';
import { courseA } from '../../test/mocks/course-chat';
import { examSuccess } from '../../test/mocks/exams';
import { server } from '../../test/mocks/server';
import type { TrainingQuiz } from '../training/api/contracts';
import { ExamConfiguration } from './components/ExamConfiguration';
import { examSaveInputSchema } from './api/contracts';

const base = `${testOrigin}/api/training/exams`;
const lessonId = '70000000-0000-4000-8000-000000000001';
const bankQuestion: TrainingQuiz = {
  id: '80000000-0000-4000-8000-000000000001',
  lessonId: null,
  questionType: 'single_choice',
  question: 'Pregunta existente del banco',
  options: ['Opción válida', 'Otra opción'],
  correctIndices: [0],
  referenceAnswer: '',
  rubric: '',
  explanation: 'Explicación original',
  difficulty: 'basico',
  createdAt: '2026-12-14T10:00:00Z',
};
const checkpoint = {
  question: 'Checkpoint existente',
  options: ['Uno', 'Dos'],
  correctIndex: 0,
  feedback: 'Justificación original',
};
function mocks({ malformed = false, duplicate = false } = {}) {
  let time: number | null = null;
  let bank: TrainingQuiz = { ...bankQuestion };
  const calls = {
    checkpoint: [] as unknown[],
    bank: [] as unknown[],
    reads: 0,
    previews: 0,
  };
  server.use(
    http.get(`${testOrigin}/api/auth/csrf`, csrfResponse),
    http.get(`${base}/documents/${courseA.id}/checkpoints`, () => {
      calls.reads++;
      return HttpResponse.json(
        examSuccess({
          documentId: courseA.id,
          checkpoints: [
            {
              lessonId,
              title: 'Lección existente',
              checkpoint: malformed ? { question: { bad: true } } : checkpoint,
              durationSeconds: time,
              includedInExam: !duplicate,
              valid: !malformed && time !== null,
            },
          ],
        }),
      );
    }),
    http.get(`${base}/documents/${courseA.id}/preview`, () => {
      calls.previews++;
      const ready =
        (duplicate || (!malformed && time !== null)) &&
        bank.durationSeconds != null;
      return HttpResponse.json(
        examSuccess({
          documentId: courseA.id,
          ready,
          questionCount: duplicate ? 1 : 2,
          durationSeconds: ready
            ? (duplicate ? 0 : (time ?? 0)) + bank.durationSeconds!
            : null,
        }),
      );
    }),
    http.get(
      `${testOrigin}/api/training/documents/${courseA.id}/curriculum`,
      () =>
        HttpResponse.json(
          examSuccess({ document: courseA, lessons: [], quizzes: [bank] }),
        ),
    ),
    http.put(`${base}/lessons/${lessonId}/checkpoint`, async ({ request }) => {
      const body = (await request.json()) as { durationSeconds: number };
      calls.checkpoint.push(body);
      time = body.durationSeconds;
      return HttpResponse.json(examSuccess(null));
    }),
    http.put(`${base}/questions/${bank.id}`, async ({ request }) => {
      const body = (await request.json()) as Partial<TrainingQuiz>;
      calls.bank.push(body);
      bank = { ...bank, ...body };
      return HttpResponse.json(examSuccess(null));
    }),
  );
  return calls;
}
function view() {
  const session = createSessionController({
    getCurrentUser: () => Promise.resolve(testUser),
    login: () => Promise.resolve(),
    logout: () => Promise.resolve(),
    refresh: () => Promise.resolve(),
    clearCsrf: () => {},
    prepareCsrf: () => Promise.resolve('test-csrf'),
  });
  return render(
    <SessionProvider controller={session}>
      <ExamConfiguration
        documentId={courseA.id}
        contentVersion={null}
        disabled={false}
      />
    </SessionProvider>,
  );
}

describe('Configuración por formador sin tiempos inventados', () => {
  it('muestra campos vacíos, guarda tiempos elegidos y refresca configuración y preview', async () => {
    const calls = mocks();
    view();
    const user = userEvent.setup();
    const checkpointTime = await screen.findByLabelText(
      'Tiempo del checkpoint (segundos)',
    );
    const bankTime = screen.getByLabelText('Tiempo de la pregunta (segundos)');
    expect(checkpointTime).toHaveValue(null);
    expect(bankTime).toHaveValue(null);
    expect(screen.getByText(/Falta configurar el examen/)).toBeVisible();
    await user.type(checkpointTime, '45');
    await user.click(
      screen.getByRole('button', { name: 'Guardar tiempo del checkpoint' }),
    );
    await screen.findByText(/Configuración guardada y actualizada/);
    expect(calls.checkpoint).toEqual([{ durationSeconds: 45 }]);
    expect(
      screen.getByLabelText('Tiempo del checkpoint (segundos)'),
    ).toHaveValue(45);
    await user.type(
      screen.getByLabelText('Tiempo de la pregunta (segundos)'),
      '60',
    );
    await user.click(
      screen.getByRole('button', { name: 'Guardar definición completa' }),
    );
    await screen.findByText('1 min 45 s');
    expect(calls.bank).toEqual([
      {
        questionType: 'single_choice',
        question: bankQuestion.question,
        options: bankQuestion.options,
        correctIndices: [0],
        referenceAnswer: '',
        rubric: '',
        explanation: 'Explicación original',
        difficulty: 'basico',
        durationSeconds: 60,
      },
    ]);
    expect(calls.reads).toBe(3);
    expect(calls.previews).toBe(3);
  });

  it('duplicado excluido no pide ni guarda tiempo propio aunque valid=false', async () => {
    const calls = mocks({ duplicate: true });
    view();
    await screen.findByText(/Duplicado exacto excluido/);
    expect(
      screen.queryByLabelText('Tiempo del checkpoint (segundos)'),
    ).not.toBeInTheDocument();
    const user = userEvent.setup();
    await user.type(
      screen.getByLabelText('Tiempo de la pregunta (segundos)'),
      '90',
    );
    await user.click(
      screen.getByRole('button', { name: 'Guardar definición completa' }),
    );
    await screen.findByText('1 min 30 s');
    expect(calls.checkpoint).toEqual([]);
  });

  it('contenido legacy malformado no se renderiza como React ni se descarta', async () => {
    mocks({ malformed: true });
    view();
    await screen.findByText(/Contenido legacy inválido/);
    expect(
      screen.getByRole('heading', { name: 'Lección existente' }),
    ).toBeVisible();
    expect(
      screen.getByLabelText('Tiempo del checkpoint (segundos)'),
    ).toHaveValue(null);
    expect(screen.getByText(/Falta configurar el examen/)).toBeVisible();
  });

  it('un PUT fallido no muestra guardado exitoso ni repite la operación', async () => {
    const calls = mocks();
    server.use(
      http.put(`${base}/lessons/${lessonId}/checkpoint`, () =>
        authError('FORBIDDEN', 403),
      ),
    );
    view();
    const user = userEvent.setup();
    await user.type(
      await screen.findByLabelText('Tiempo del checkpoint (segundos)'),
      '45',
    );
    await user.click(
      screen.getByRole('button', { name: 'Guardar tiempo del checkpoint' }),
    );
    await screen.findByText(/No se confirmó el guardado/);
    expect(
      screen.queryByText(/Configuración guardada y actualizada/),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Guardar tiempo del checkpoint' }),
    ).toBeDisabled();
    expect(calls.reads).toBe(1);
    await user.click(
      screen.getByRole('button', { name: 'Actualizar exámenes' }),
    );
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Guardar tiempo del checkpoint' }),
      ).toBeEnabled(),
    );
    expect(calls.reads).toBe(2);
    expect(calls.checkpoint).toEqual([]);
  });

  it('distingue guardado confirmado de refresco fallido sin repetir PUT', async () => {
    const calls = mocks();
    server.use(
      http.put(
        `${base}/lessons/${lessonId}/checkpoint`,
        async ({ request }) => {
          calls.checkpoint.push(await request.json());
          server.use(
            http.get(`${base}/documents/${courseA.id}/preview`, () =>
              authError('EXAMS_UNAVAILABLE', 503),
            ),
          );
          return HttpResponse.json(examSuccess(null));
        },
      ),
    );
    view();
    const user = userEvent.setup();
    await user.type(
      await screen.findByLabelText('Tiempo del checkpoint (segundos)'),
      '45',
    );
    await user.click(
      screen.getByRole('button', { name: 'Guardar tiempo del checkpoint' }),
    );
    await screen.findByText(/Guardado confirmado, pero no se pudo actualizar/);
    expect(calls.checkpoint).toHaveLength(1);
    expect(
      screen.queryByText(/Configuración guardada y actualizada/),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Duración total:/)).not.toBeInTheDocument();
  });

  it('texto abierto envía la definición completa sin soluciones cerradas inventadas', async () => {
    const calls = mocks();
    view();
    const user = userEvent.setup();
    const form = await screen.findByRole('form', {
      name: `Configurar pregunta: ${bankQuestion.question}`,
    });
    const fields = within(form);
    await user.selectOptions(
      fields.getByLabelText('Tipo de pregunta'),
      'open_text',
    );
    await user.clear(fields.getByLabelText(/Opciones \(una por línea/));
    await user.clear(fields.getByLabelText(/Índices correctos/));
    await user.type(
      fields.getByLabelText('Respuesta de referencia'),
      'Referencia elegida por el formador',
    );
    await user.type(fields.getByLabelText('Rúbrica'), 'Criterio explícito');
    await user.type(
      fields.getByLabelText('Tiempo de la pregunta (segundos)'),
      '120',
    );
    await user.click(
      fields.getByRole('button', { name: 'Guardar definición completa' }),
    );
    await screen.findByText(/Configuración guardada y actualizada/);
    expect(calls.bank[0]).toMatchObject({
      questionType: 'open_text',
      options: [],
      correctIndices: [],
      referenceAnswer: 'Referencia elegida por el formador',
      rubric: 'Criterio explícito',
      durationSeconds: 120,
    });
    expect(examSaveInputSchema.safeParse(calls.bank[0]).success).toBe(false);
  });
});
