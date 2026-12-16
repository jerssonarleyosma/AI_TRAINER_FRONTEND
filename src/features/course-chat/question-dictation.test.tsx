import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../shared/api/errors';
import { deferred } from '../../test/deferred';
import { courseA, courseAnswer, courseB } from '../../test/mocks/course-chat';
import type { CourseAnswer } from './api/contracts';
import type { CourseQuestionsApi } from './api/course-questions-api';
import { CourseAssistant } from './CourseAssistant';
import type {
  DictationRecognition,
  DictationResultEvent,
} from './use-question-dictation';

class FakeRecognition implements DictationRecognition {
  static instances: FakeRecognition[] = [];
  static startFailure = false;
  lang = '';
  continuous = true;
  interimResults = false;
  onstart: DictationRecognition['onstart'] = null;
  onresult: DictationRecognition['onresult'] = null;
  onerror: DictationRecognition['onerror'] = null;
  onend: DictationRecognition['onend'] = null;
  start = vi.fn(() => {
    if (FakeRecognition.startFailure) throw new Error('Inicio fallido');
    this.onstart?.();
  });
  stop = vi.fn();
  abort = vi.fn();
  constructor() {
    FakeRecognition.instances.push(this);
  }
}

class FakeUtterance {
  text: string;
  lang = '';
  voice: SpeechSynthesisVoice | null = null;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(text: string) {
    this.text = text;
  }
}

function result(...segments: string[]): DictationResultEvent {
  return { results: segments.map((transcript) => ({ 0: { transcript } })) };
}

function setup(prefixed = false) {
  FakeRecognition.instances = [];
  FakeRecognition.startFailure = false;
  vi.stubGlobal('SpeechRecognition', prefixed ? undefined : FakeRecognition);
  vi.stubGlobal(
    'webkitSpeechRecognition',
    prefixed ? FakeRecognition : undefined,
  );
  const synth = Object.assign(new EventTarget(), {
    getVoices: vi.fn<() => SpeechSynthesisVoice[]>().mockReturnValue([]),
    speak: vi.fn<(utterance: SpeechSynthesisUtterance) => void>(),
    cancel: vi.fn(),
  });
  vi.stubGlobal('speechSynthesis', synth);
  vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
  const api = {
    ask: vi.fn<CourseQuestionsApi['ask']>().mockResolvedValue(courseAnswer),
    clearCsrf: vi.fn(),
  };
  const verify = vi.fn(() => Promise.resolve());
  const view = render(
    <CourseAssistant document={courseA} api={api} onVerifySession={verify} />,
  );
  return { ...view, synth, api, verify };
}

async function open() {
  const user = userEvent.setup();
  await user.click(
    screen.getByRole('button', { name: 'Preguntar sobre este curso' }),
  );
  return user;
}

function activeRecognition() {
  const recognition = FakeRecognition.instances.at(-1);
  if (!recognition) throw new Error('No se inició el dictado de prueba.');
  return recognition;
}

async function dictate(
  user: ReturnType<typeof userEvent.setup>,
  text = '¿Cómo atender?',
) {
  await user.click(screen.getByRole('button', { name: 'Modo voz' }));
  const recognition = activeRecognition();
  act(() => {
    recognition.onresult?.(result(text));
  });
  await user.click(screen.getByRole('button', { name: 'Detener dictado' }));
  expect(recognition.stop).toHaveBeenCalledTimes(1);
  act(() => {
    recognition.onend?.();
  });
  return recognition;
}

describe('Dictado y modo voz explícito', () => {
  it('no inicia el micrófono sin interacción y muestra el aviso de privacidad', async () => {
    const { api } = setup();
    await open();
    expect(FakeRecognition.instances).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Modo voz' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(screen.getByText(/navegador puede enviar audio/)).toBeVisible();
    expect(api.ask).not.toHaveBeenCalled();
  });

  it.each([false, true])(
    'admite reconocimiento estándar/prefijado (%s), transcribe sin duplicar ni enviar',
    async (prefixed) => {
      const { api } = setup(prefixed);
      const user = await open();
      await user.type(
        screen.getByLabelText('Pregunta sobre este curso'),
        'Borrador:',
      );
      await user.click(screen.getByRole('button', { name: 'Modo voz' }));
      const recognition = activeRecognition();
      expect(
        document.querySelector('[data-listening="true"] img'),
      ).toBeVisible();
      expect(recognition.lang).toBe('es');
      expect(recognition.interimResults).toBe(true);
      expect(recognition.continuous).toBe(false);
      expect(screen.getByText('Escuchando…')).toBeVisible();
      expect(
        screen.getByRole('button', { name: 'Enviar pregunta' }),
      ).toBeDisabled();
      act(() => {
        recognition.onresult?.(result('cómo'));
      });
      expect(screen.getByLabelText('Pregunta sobre este curso')).toHaveValue(
        'Borrador: cómo',
      );
      act(() => {
        recognition.onresult?.(result('cómo atender', 'al cliente'));
      });
      expect(screen.getByLabelText('Pregunta sobre este curso')).toHaveValue(
        'Borrador: cómo atender al cliente',
      );
      expect(api.ask).not.toHaveBeenCalled();
      await user.click(screen.getByRole('button', { name: 'Detener dictado' }));
      expect(screen.getByText('Finalizando dictado…')).toBeVisible();
      act(() => {
        recognition.onresult?.(result('cómo atender al cliente.'));
        recognition.onend?.();
      });
      expect(document.querySelector('[data-listening="true"] img')).toBeNull();
      expect(
        screen.getByLabelText('Pregunta sobre este curso'),
      ).not.toHaveAttribute('readonly');
      await user.type(
        screen.getByLabelText('Pregunta sobre este curso'),
        ' Gracias.',
      );
      expect(api.ask).not.toHaveBeenCalled();
    },
  );

  it('envía solo tras revisión y lee automáticamente solo la nueva respuesta una vez', async () => {
    const { api, synth } = setup();
    const user = await open();
    await dictate(user);
    expect(api.ask).not.toHaveBeenCalled();
    expect(synth.speak).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Enviar pregunta' }));
    await screen.findByText(courseAnswer.answer);
    expect(api.ask).toHaveBeenCalledTimes(1);
    expect(api.ask).toHaveBeenCalledWith(
      courseA.id,
      '¿Cómo atender?',
      expect.any(AbortSignal),
      [],
    );
    expect(synth.speak).toHaveBeenCalledTimes(1);
    expect(synth.speak.mock.calls[0]?.[0].text).toBe(courseAnswer.answer);
    await user.click(screen.getByText('Referencias (1)'));
    expect(synth.speak).toHaveBeenCalledTimes(1);
  });

  it('mantiene visible la imagen animada al volver a dictar después de una respuesta', async () => {
    const { api } = setup();
    const user = await open();
    await dictate(user);
    await user.click(screen.getByRole('button', { name: 'Enviar pregunta' }));
    await screen.findByText(courseAnswer.answer);

    await user.click(screen.getByRole('button', { name: 'Volver a dictar' }));
    expect(document.querySelector('[data-listening="true"] img')).toBeVisible();
    expect(api.ask).toHaveBeenCalledTimes(1);
  });

  it('desactivar durante una solicitud evita audio al recibir la respuesta', async () => {
    const { api, synth } = setup();
    const late = deferred<CourseAnswer>();
    api.ask.mockReturnValueOnce(late.promise);
    const user = await open();
    await dictate(user);
    await user.click(screen.getByRole('button', { name: 'Enviar pregunta' }));
    const toggle = screen.getByRole('button', { name: 'Modo voz' });
    expect(toggle).toBeEnabled();
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await act(async () => {
      late.resolve(courseAnswer);
      await late.promise;
    });
    await screen.findByText(courseAnswer.answer);
    expect(synth.speak).not.toHaveBeenCalled();
    expect(api.ask).toHaveBeenCalledTimes(1);
  });

  it('desactivar detiene audio y las siguientes respuestas se muestran sin lectura automática', async () => {
    const { synth } = setup();
    const user = await open();
    await dictate(user);
    await user.click(screen.getByRole('button', { name: 'Enviar pregunta' }));
    await screen.findByRole('button', { name: 'Detener' });
    const before = synth.cancel.mock.calls.length;
    await user.click(screen.getByRole('button', { name: 'Modo voz' }));
    expect(synth.cancel.mock.calls.length).toBeGreaterThan(before);
    expect(
      screen.queryByRole('button', { name: 'Detener' }),
    ).not.toBeInTheDocument();
    await user.type(
      screen.getByLabelText('Pregunta sobre este curso'),
      'Otra pregunta',
    );
    await user.click(screen.getByRole('button', { name: 'Enviar pregunta' }));
    await waitFor(() =>
      expect(screen.getAllByText(courseAnswer.answer)).toHaveLength(2),
    );
    expect(synth.speak).toHaveBeenCalledTimes(1);
  });

  it('desactivar cancela captura e ignora transcripciones tardías sin borrar el borrador', async () => {
    setup();
    const user = await open();
    await user.click(screen.getByRole('button', { name: 'Modo voz' }));
    const recognition = activeRecognition();
    const late = recognition.onresult;
    act(() => {
      recognition.onresult?.(result('Pregunta para revisar'));
    });
    await user.click(screen.getByRole('button', { name: 'Modo voz' }));
    expect(recognition.abort).toHaveBeenCalledTimes(1);
    act(() => {
      late?.(result('No debe reemplazar el texto'));
    });
    expect(screen.getByLabelText('Pregunta sobre este curso')).toHaveValue(
      'Pregunta para revisar',
    );
  });

  it.each([
    ['not-allowed', 'No se concedió acceso'],
    ['service-not-allowed', 'No se concedió acceso'],
    ['audio-capture', 'No se pudo acceder'],
    ['no-speech', 'No se detectó voz'],
    ['network', 'no pudo conectarse'],
    ['language-not-supported', 'no admite el idioma español'],
  ])(
    'maneja %s sin bloquear el texto ni enviar preguntas',
    async (error, message) => {
      const { api } = setup();
      const user = await open();
      await user.click(screen.getByRole('button', { name: 'Modo voz' }));
      act(() => {
        activeRecognition().onerror?.({ error });
      });
      expect(screen.getByText(new RegExp(message))).toBeVisible();
      expect(
        screen.getByLabelText('Pregunta sobre este curso'),
      ).not.toHaveAttribute('readonly');
      await user.type(
        screen.getByLabelText('Pregunta sobre este curso'),
        'Puedo escribir',
      );
      expect(api.ask).not.toHaveBeenCalled();
    },
  );

  it('un inicio fallido no bloquea la entrada de texto', async () => {
    setup();
    FakeRecognition.startFailure = true;
    const user = await open();
    await user.click(screen.getByRole('button', { name: 'Modo voz' }));
    expect(screen.getByText(/No se pudo iniciar el micrófono/)).toBeVisible();
    expect(
      screen.getByLabelText('Pregunta sobre este curso'),
    ).not.toHaveAttribute('readonly');
  });

  it('sin soporte permite escribir y consultar sin micrófono ni audio automático', async () => {
    const { api, synth } = setup();
    vi.stubGlobal('SpeechRecognition', undefined);
    vi.stubGlobal('webkitSpeechRecognition', undefined);
    const user = await open();
    expect(screen.getByRole('button', { name: 'Modo voz' })).toBeDisabled();
    await user.type(
      screen.getByLabelText('Pregunta sobre este curso'),
      'Pregunta escrita',
    );
    await user.click(screen.getByRole('button', { name: 'Enviar pregunta' }));
    await screen.findByText(courseAnswer.answer);
    expect(api.ask).toHaveBeenCalledTimes(1);
    expect(synth.speak).not.toHaveBeenCalled();
  });

  it('al cerrar o cambiar de curso aborta captura y descarta los eventos anteriores', async () => {
    const { api, verify, rerender } = setup();
    const user = await open();
    await user.click(screen.getByRole('button', { name: 'Modo voz' }));
    const first = activeRecognition();
    const late = first.onresult;
    await user.keyboard('{Escape}');
    expect(first.abort).toHaveBeenCalledTimes(1);
    await user.click(
      screen.getByRole('button', { name: 'Preguntar sobre este curso' }),
    );
    act(() => {
      late?.(result('Texto anterior'));
    });
    expect(screen.getByLabelText('Pregunta sobre este curso')).toHaveValue('');
    await user.click(screen.getByRole('button', { name: 'Modo voz' }));
    const second = activeRecognition();
    rerender(
      <CourseAssistant document={courseB} api={api} onVerifySession={verify} />,
    );
    expect(second.abort).toHaveBeenCalledTimes(1);
    await user.click(
      screen.getByRole('button', { name: 'Preguntar sobre este curso' }),
    );
    expect(screen.getByRole('button', { name: 'Modo voz' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('no lee errores técnicos ni repite la pregunta en modo voz', async () => {
    const { api, synth } = setup();
    api.ask.mockRejectedValueOnce(
      new ApiError('http', { status: 503, code: 'RAG_NOT_READY' }),
    );
    const user = await open();
    await dictate(user);
    await user.click(screen.getByRole('button', { name: 'Enviar pregunta' }));
    await screen.findByRole('alert');
    expect(synth.speak).not.toHaveBeenCalled();
    expect(api.ask).toHaveBeenCalledTimes(1);
  });

  it('cerrar durante una consulta en modo voz impide leer la respuesta tardía', async () => {
    const { api, synth } = setup();
    const late = deferred<CourseAnswer>();
    api.ask.mockReturnValueOnce(late.promise);
    const user = await open();
    await dictate(user);
    await user.click(screen.getByRole('button', { name: 'Enviar pregunta' }));
    await user.keyboard('{Escape}');
    await act(async () => {
      late.resolve(courseAnswer);
      await late.promise;
    });
    expect(synth.speak).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('volver a dictar detiene la lectura para no transcribir al propio asistente', async () => {
    const { synth } = setup();
    const user = await open();
    await dictate(user);
    await user.click(screen.getByRole('button', { name: 'Enviar pregunta' }));
    await screen.findByRole('button', { name: 'Detener' });
    const before = synth.cancel.mock.calls.length;
    await user.click(screen.getByRole('button', { name: 'Volver a dictar' }));
    expect(synth.cancel.mock.calls.length).toBeGreaterThan(before);
    expect(FakeRecognition.instances).toHaveLength(2);
    expect(screen.getByText('Escuchando…')).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Detener' }),
    ).not.toBeInTheDocument();
  });
});
