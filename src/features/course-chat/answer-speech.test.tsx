import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { courseA, courseAnswer, courseB } from '../../test/mocks/course-chat';
import { CourseAssistant } from './CourseAssistant';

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

function speechSetup() {
  const synth = Object.assign(new EventTarget(), {
    getVoices: vi.fn<() => SpeechSynthesisVoice[]>().mockReturnValue([]),
    speak: vi.fn<(utterance: SpeechSynthesisUtterance) => void>(),
    cancel: vi.fn(),
  });
  vi.stubGlobal('speechSynthesis', synth);
  vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
  const api = {
    ask: vi.fn().mockResolvedValue(courseAnswer),
    clearCsrf: vi.fn(),
  };
  const verify = vi.fn(() => Promise.resolve());
  const view = render(
    <CourseAssistant document={courseA} onVerifySession={verify} api={api} />,
  );
  return { ...view, synth, api, verify };
}

async function prepareAnswer() {
  const user = userEvent.setup();
  await user.click(
    screen.getByRole('button', { name: 'Preguntar sobre este curso' }),
  );
  await user.type(
    screen.getByLabelText('Pregunta sobre este curso'),
    '¿Cómo atender?',
  );
  await user.click(screen.getByRole('button', { name: 'Enviar pregunta' }));
  await screen.findByText(courseAnswer.answer);
  return user;
}

describe('Lectura opcional, nunca dictado ni reproducción automática', () => {
  it('lee solo la respuesta y elige una voz española cargada asincrónicamente', async () => {
    const { synth } = speechSetup();
    const user = await prepareAnswer();
    expect(synth.speak).not.toHaveBeenCalled();
    const spanish: SpeechSynthesisVoice = {
      lang: 'es-CO',
      name: 'Voz de prueba',
      voiceURI: 'test',
      default: false,
      localService: false,
    };
    synth.getVoices.mockReturnValue([spanish]);
    act(() => {
      synth.dispatchEvent(new Event('voiceschanged'));
    });
    await user.click(screen.getByRole('button', { name: 'Leer respuesta 1' }));
    expect(synth.speak).toHaveBeenCalledTimes(1);
    const utterance = synth.speak.mock.calls[0]?.[0];
    expect(utterance?.text).toBe(courseAnswer.answer);
    expect(utterance?.voice).toBe(spanish);
    expect(utterance?.lang).toBe('es-CO');
    expect(
      screen.getByText(/no se garantiza procesamiento local/),
    ).toBeVisible();
    expect(
      screen.queryByRole('button', { name: /micrófono|dictar/i }),
    ).not.toBeInTheDocument();
  });

  it('permite detener y cancela al cerrar', async () => {
    const { synth } = speechSetup();
    const user = await prepareAnswer();
    await user.click(screen.getByRole('button', { name: 'Leer respuesta 1' }));
    await user.click(screen.getByRole('button', { name: 'Detener' }));
    expect(
      screen.queryByRole('button', { name: 'Detener' }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Leer respuesta 1' }));
    const beforeClose = synth.cancel.mock.calls.length;
    await user.click(screen.getByRole('button', { name: 'Cerrar asistente' }));
    expect(synth.cancel.mock.calls.length).toBeGreaterThan(beforeClose);
  });

  it('cancela voz al cambiar de curso y no reproduce la respuesta anterior', async () => {
    const { synth, rerender, api, verify } = speechSetup();
    const user = await prepareAnswer();
    await user.click(screen.getByRole('button', { name: 'Leer respuesta 1' }));
    const before = synth.cancel.mock.calls.length;
    rerender(
      <CourseAssistant document={courseB} onVerifySession={verify} api={api} />,
    );
    expect(synth.cancel.mock.calls.length).toBeGreaterThan(before);
    expect(synth.speak).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(courseAnswer.answer)).not.toBeInTheDocument();
  });

  it('Escape cierra el panel y cancela la lectura de voz', async () => {
    const { synth } = speechSetup();
    const user = await prepareAnswer();
    await user.click(screen.getByRole('button', { name: 'Leer respuesta 1' }));
    const before = synth.cancel.mock.calls.length;
    await user.keyboard('{Escape}');
    expect(synth.cancel.mock.calls.length).toBeGreaterThan(before);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Preguntar sobre este curso' }),
    ).toHaveFocus();
  });

  it('un fallo de voz no elimina el texto ni repite la consulta', async () => {
    const { synth, api } = speechSetup();
    const user = await prepareAnswer();
    synth.cancel.mockImplementationOnce(() => {
      throw new Error('Cancelación de voz no disponible');
    });
    synth.speak.mockImplementationOnce(() => {
      throw new Error('Fallo simulado');
    });
    await user.click(screen.getByRole('button', { name: 'Leer respuesta 1' }));
    expect(screen.getByText(/No se pudo leer la respuesta/)).toBeVisible();
    expect(screen.getByText(courseAnswer.answer)).toBeVisible();
    expect(api.ask).toHaveBeenCalledTimes(1);
  });
});
