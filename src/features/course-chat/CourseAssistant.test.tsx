import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../shared/api/errors';
import { deferred } from '../../test/deferred';
import { courseA, courseAnswer, courseB } from '../../test/mocks/course-chat';
import type { CourseAnswer } from './api/contracts';
import type { CourseQuestionsApi } from './api/course-questions-api';
import { CourseAssistant } from './CourseAssistant';

function mockApi() {
  return {
    ask: vi.fn<CourseQuestionsApi['ask']>().mockResolvedValue(courseAnswer),
    clearCsrf: vi.fn(),
  };
}

function setup(api = mockApi()) {
  const verify = vi.fn(() => Promise.resolve());
  const view = render(
    <CourseAssistant document={courseA} onVerifySession={verify} api={api} />,
  );
  return { ...view, api, verify };
}

async function openAndAsk(question = '¿Cómo atender?') {
  const user = userEvent.setup();
  await user.click(
    screen.getByRole('button', { name: 'Preguntar sobre este curso' }),
  );
  await user.type(screen.getByLabelText('Pregunta sobre este curso'), question);
  await user.click(screen.getByRole('button', { name: 'Enviar pregunta' }));
  return user;
}

describe('Asistente contextual', () => {
  it('presenta un botón flotante con pulse y movimiento reducido, sin una tarjeta en el contenido', () => {
    const { container, api } = setup();
    const launcher = screen.getByRole('button', {
      name: 'Preguntar sobre este curso',
    });
    const region = screen.getByRole('region', { name: 'Asistente del curso' });
    expect(region.parentElement).toBe(document.body);
    expect(region).toHaveClass('fixed', 'right-4', 'z-50');
    expect(
      container.querySelector('[aria-label="Asistente del curso"]'),
    ).toBeNull();
    expect(launcher).toHaveAttribute('aria-expanded', 'false');
    expect(launcher.querySelector('.animate-pulse')).toHaveClass(
      'motion-reduce:animate-none',
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(api.ask).not.toHaveBeenCalled();
  });

  it('abre con teclado el panel modal, detiene pulse y enfoca la pregunta', async () => {
    setup();
    const user = userEvent.setup();
    await user.tab();
    const launcher = screen.getByRole('button', {
      name: 'Preguntar sobre este curso',
    });
    expect(launcher).toHaveFocus();
    await user.keyboard('{Enter}');
    const panel = screen.getByRole('dialog', { name: 'Asistente del curso' });
    expect(panel).toHaveAccessibleDescription(
      'Consulta tus manuales publicados. Las respuestas se basan únicamente en el material seleccionado.',
    );
    expect(panel).toHaveAttribute('aria-modal', 'true');
    expect(
      screen.getByRole('button', { name: 'Cerrar asistente' }),
    ).toHaveAttribute('aria-controls', panel.id);
    expect(panel).toHaveClass('w-[95vw]', 'h-[95dvh]');
    expect(
      screen.getByRole('heading', { name: /Materiales publicados/ }),
    ).toBeVisible();
    expect(
      screen.getByRole('searchbox', { name: 'Buscar materiales' }),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: 'Modo voz' })).toBeVisible();
    expect(
      screen.getByRole('img', { name: 'Ayudante de AI Trainer' }),
    ).toBeVisible();
    expect(
      screen.getByRole('list', { name: 'Conversación del curso' }),
    ).toHaveClass('min-h-[18rem]');
    expect(screen.getByLabelText('Pregunta sobre este curso')).toHaveFocus();
    expect(
      screen.getByRole('region').querySelector('.animate-pulse'),
    ).toBeNull();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Preguntar sobre este curso' }),
    ).toHaveFocus();
  });

  it('permite cerrar desde el botón flotante y devolver el foco al mismo control', async () => {
    setup();
    const user = userEvent.setup();
    await user.click(
      screen.getByRole('button', { name: 'Preguntar sobre este curso' }),
    );
    await user.click(screen.getByRole('button', { name: 'Cerrar asistente' }));
    const launcher = screen.getByRole('button', {
      name: 'Preguntar sobre este curso',
    });
    expect(launcher).toHaveFocus();
    expect(launcher.querySelector('.animate-pulse')).not.toBeNull();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('explica el curso y muestra respuesta y referencias sin porcentajes ni enlaces inventados', async () => {
    const { api } = setup();
    expect(
      screen.getByRole('region', { name: 'Asistente del curso' }),
    ).toHaveTextContent(courseA.title);
    const user = await openAndAsk();
    expect(await screen.findByText(courseAnswer.answer)).toBeVisible();
    expect(api.ask).toHaveBeenCalledWith(
      courseA.id,
      '¿Cómo atender?',
      expect.any(AbortSignal),
      [],
    );
    await user.click(screen.getByText('Referencias (1)'));
    expect(screen.getByText('Escucha activa')).toBeVisible();
    expect(
      screen.getByText('Identifica la necesidad del cliente.'),
    ).toBeVisible();
    expect(screen.queryByText(/80%/)).not.toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByText(/hasta seis intercambios recientes/)).toBeVisible();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('el texto funciona sin Web Speech API', async () => {
    vi.stubGlobal('speechSynthesis', undefined);
    const { api } = setup();
    await openAndAsk();
    expect(await screen.findByText(courseAnswer.answer)).toBeVisible();
    expect(screen.getByText(/lectura en voz no está disponible/)).toBeVisible();
    expect(
      screen.queryByRole('button', { name: /Leer/ }),
    ).not.toBeInTheDocument();
    expect(api.ask).toHaveBeenCalledTimes(1);
  });

  it('muestra insufficient_context sin fallo técnico y sin inventar respuesta', async () => {
    const api = mockApi();
    api.ask.mockResolvedValue({
      documentId: courseA.id,
      status: 'insufficient_context',
      answer: 'No encontré información en el material.',
      sources: [],
    });
    setup(api);
    await openAndAsk();
    expect(
      await screen.findByText('Sin evidencia suficiente en este curso'),
    ).toBeVisible();
    expect(
      screen.getByText('No encontré información en el material.'),
    ).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByText(/Referencias/)).not.toBeInTheDocument();
  });

  it('presenta un saludo como conversación social, no como falta de evidencia', async () => {
    const api = mockApi();
    api.ask.mockResolvedValue({
      documentId: courseA.id,
      status: 'answered',
      answer:
        '¡Hola! Bienvenido al material. Podemos empezar por escucha activa.',
      sources: [],
    });
    setup(api);
    await openAndAsk('Hola');
    expect(
      await screen.findByText(
        '¡Hola! Bienvenido al material. Podemos empezar por escucha activa.',
      ),
    ).toBeVisible();
    expect(
      screen.getByRole('heading', { name: 'Asistente del curso' }),
    ).toBeVisible();
    expect(
      screen.queryByText('Sin evidencia suficiente en este curso'),
    ).not.toBeInTheDocument();
  });

  it('envía el intercambio anterior para entender preguntas de seguimiento', async () => {
    const api = mockApi();
    setup(api);
    const user = await openAndAsk('¿Qué es la escucha activa?');
    await screen.findByText(courseAnswer.answer);
    await user.type(
      screen.getByLabelText('Pregunta sobre este curso'),
      'No entiendo eso',
    );
    await user.click(screen.getByRole('button', { name: 'Enviar pregunta' }));
    await screen.findAllByText(courseAnswer.answer);
    expect(api.ask).toHaveBeenLastCalledWith(
      courseA.id,
      'No entiendo eso',
      expect.any(AbortSignal),
      [
        {
          question: '¿Qué es la escucha activa?',
          answer: courseAnswer.answer,
        },
      ],
    );
  });

  it('valida y enfoca la pregunta antes de enviar', async () => {
    const { api } = setup();
    const user = await openAndAsk('ab');
    expect(screen.getByRole('alert')).toHaveTextContent(
      'al menos 3 caracteres',
    );
    expect(screen.getByLabelText('Pregunta sobre este curso')).toHaveFocus();
    expect(api.ask).not.toHaveBeenCalled();
    await user.clear(screen.getByLabelText('Pregunta sobre este curso'));
    await user.click(screen.getByRole('button', { name: 'Enviar pregunta' }));
    expect(api.ask).not.toHaveBeenCalled();
  });

  it('no ejecuta dos consultas por doble clic', async () => {
    const api = mockApi();
    const response = deferred<CourseAnswer>();
    api.ask.mockReturnValueOnce(response.promise);
    setup(api);
    const user = userEvent.setup();
    await user.click(
      screen.getByRole('button', { name: 'Preguntar sobre este curso' }),
    );
    await user.type(
      screen.getByLabelText('Pregunta sobre este curso'),
      'Pregunta de prueba',
    );
    await user.dblClick(
      screen.getByRole('button', { name: 'Enviar pregunta' }),
    );
    expect(api.ask).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Procesando…' })).toBeDisabled();
    expect(screen.getByLabelText('Pregunta sobre este curso')).toBeDisabled();
    await act(async () => {
      response.resolve(courseAnswer);
      await response.promise;
    });
    await screen.findByText(courseAnswer.answer);
  });

  it('renderiza respuesta y extractos como texto, nunca como HTML', async () => {
    const api = mockApi();
    api.ask.mockResolvedValue({
      ...courseAnswer,
      answer: '<img src=x onerror="alert(1)">',
      sources: [
        { ...courseAnswer.sources[0]!, excerpt: '<script>alert(1)</script>' },
      ],
    });
    setup(api);
    const user = await openAndAsk();
    expect(
      await screen.findByText('<img src=x onerror="alert(1)">'),
    ).toBeVisible();
    await user.click(screen.getByText('Referencias (1)'));
    expect(screen.getByText('<script>alert(1)</script>')).toBeVisible();
    expect(document.body.querySelector('img,script')).toBeNull();
  });

  it('al cambiar de curso borra mensajes, cancela e ignora la respuesta anterior', async () => {
    const api = mockApi();
    const late = deferred<CourseAnswer>();
    api.ask.mockReturnValueOnce(late.promise);
    const { rerender, verify } = setup(api);
    await openAndAsk('Pregunta anterior');
    const signal = api.ask.mock.calls[0]?.[2];
    rerender(
      <CourseAssistant document={courseB} onVerifySession={verify} api={api} />,
    );
    expect(signal?.aborted).toBe(true);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByText('Pregunta anterior')).not.toBeInTheDocument();
    expect(screen.getByRole('region')).toHaveTextContent(courseB.title);
    await act(async () => {
      late.resolve(courseAnswer);
      await late.promise;
    });
    expect(screen.queryByText(courseAnswer.answer)).not.toBeInTheDocument();
    api.ask.mockResolvedValueOnce({
      ...courseAnswer,
      documentId: courseB.id,
      sources: [],
    });
    await openAndAsk('Pregunta nueva');
    expect(api.ask.mock.calls[1]?.[0]).toBe(courseB.id);
  });

  it('filtra y cambia el material activo en el selector del asistente', async () => {
    const api = mockApi();
    api.ask.mockResolvedValueOnce({
      ...courseAnswer,
      documentId: courseB.id,
      sources: [],
    });
    const verify = vi.fn(() => Promise.resolve());
    const user = userEvent.setup();
    render(
      <CourseAssistant
        document={courseA}
        documents={[courseA, courseB]}
        onVerifySession={verify}
        api={api}
      />,
    );
    await user.click(
      screen.getByRole('button', { name: 'Preguntar sobre este curso' }),
    );

    await user.type(
      screen.getByRole('searchbox', { name: 'Buscar materiales' }),
      'protección',
    );
    expect(
      screen.getByRole('button', { name: new RegExp(courseB.title) }),
    ).toBeVisible();
    expect(
      screen.queryByRole('button', { name: new RegExp(courseA.title) }),
    ).not.toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: new RegExp(courseB.title) }),
    );
    expect(screen.getByLabelText('Pregunta sobre este curso')).toHaveValue('');
    await user.type(
      screen.getByLabelText('Pregunta sobre este curso'),
      '¿Qué debo proteger?',
    );
    await user.click(screen.getByRole('button', { name: 'Enviar pregunta' }));

    expect(await screen.findByText(courseAnswer.answer)).toBeVisible();
    expect(api.ask).toHaveBeenCalledWith(
      courseB.id,
      '¿Qué debo proteger?',
      expect.any(AbortSignal),
    );
  });

  it('cerrar el asistente cancela la espera y al abrirlo no conserva mensajes', async () => {
    const api = mockApi();
    const late = deferred<CourseAnswer>();
    api.ask.mockReturnValueOnce(late.promise);
    setup(api);
    const user = await openAndAsk('Pregunta pendiente');
    await user.click(screen.getByRole('button', { name: 'Cerrar asistente' }));
    expect(api.ask.mock.calls[0]?.[2].aborted).toBe(true);
    await act(async () => {
      late.resolve(courseAnswer);
      await late.promise;
    });
    await user.click(
      screen.getByRole('button', { name: 'Preguntar sobre este curso' }),
    );
    expect(screen.queryByText(courseAnswer.answer)).not.toBeInTheDocument();
    expect(screen.getByLabelText('Pregunta sobre este curso')).toHaveValue('');
  });

  it('Escape cancela la espera, descarta la respuesta tardía y devuelve el foco', async () => {
    const api = mockApi();
    const late = deferred<CourseAnswer>();
    api.ask.mockReturnValueOnce(late.promise);
    setup(api);
    const user = await openAndAsk('Pregunta pendiente');
    await user.keyboard('{Escape}');
    expect(api.ask.mock.calls[0]?.[2].aborted).toBe(true);
    expect(
      screen.getByRole('button', { name: 'Preguntar sobre este curso' }),
    ).toHaveFocus();
    await act(async () => {
      late.resolve(courseAnswer);
      await late.promise;
    });
    expect(screen.queryByText(courseAnswer.answer)).not.toBeInTheDocument();
    expect(api.ask).toHaveBeenCalledTimes(1);
  });

  it('401 permite verificar sesión sin reenviar la pregunta', async () => {
    const api = mockApi();
    api.ask.mockRejectedValueOnce(
      new ApiError('http', { status: 401, code: 'ACCESS_TOKEN_EXPIRED' }),
    );
    const { verify } = setup(api);
    const user = await openAndAsk();
    await user.click(
      await screen.findByRole('button', { name: 'Comprobar sesión' }),
    );
    expect(verify).toHaveBeenCalledTimes(1);
    expect(api.ask).toHaveBeenCalledTimes(1);
  });

  it.each([
    [403, 'FORBIDDEN', 'No tienes permiso'],
    [403, 'CSRF_INVALID', 'protección CSRF'],
    [403, 'ORIGIN_FORBIDDEN', 'origen de la aplicación'],
    [404, 'NOT_FOUND', 'ya no está disponible'],
    [409, 'MATERIAL_NOT_READY', 'todavía no está listo'],
    [422, 'VALIDATION_ERROR', 'Revisa la pregunta'],
    [429, 'RAG_RATE_LIMITED', 'límite de consultas'],
    [503, 'RAG_NOT_READY', 'todavía no está habilitado'],
    [502, 'UPSTREAM_ERROR', 'no está disponible temporalmente'],
    [503, 'INTERNAL_ERROR', 'no está disponible temporalmente'],
  ])(
    'presenta HTTP %s / %s sin detalles internos',
    async (status, code, text) => {
      const api = mockApi();
      api.ask.mockRejectedValueOnce(new ApiError('http', { status, code }));
      setup(api);
      await openAndAsk();
      expect(await screen.findByRole('alert')).toHaveTextContent(text);
      expect(api.ask).toHaveBeenCalledTimes(1);
    },
  );

  it('429 con Retry-After bloquea otro envío, sin reintento automático', async () => {
    const api = mockApi();
    api.ask.mockRejectedValueOnce(
      new ApiError('http', {
        status: 429,
        code: 'RAG_RATE_LIMITED',
        retryAfterMs: 60000,
      }),
    );
    setup(api);
    await openAndAsk();
    await screen.findByRole('alert');
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Enviar pregunta' }),
      ).toBeDisabled(),
    );
    expect(screen.getByLabelText('Pregunta sobre este curso')).toBeDisabled();
    expect(api.ask).toHaveBeenCalledTimes(1);
  });
});
