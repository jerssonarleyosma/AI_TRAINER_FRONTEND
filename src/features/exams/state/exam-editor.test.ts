// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../../shared/api/errors';
import { deferred } from '../../../test/deferred';
import { activeAttempt, questionId } from '../../../test/mocks/exams';
import type { ExamsApi } from '../api/exams-api';
import type { ExamAttempt } from '../api/contracts';
import { createExamEditor } from './exam-editor';

function setup(initial: ExamAttempt = activeAttempt) {
  const api = {
    saveAnswer: vi
      .fn<ExamsApi['saveAnswer']>()
      .mockResolvedValue({ saved: true, revision: 1 }),
    getAttempt: vi.fn<ExamsApi['getAttempt']>().mockResolvedValue(initial),
    submitAttempt: vi
      .fn<ExamsApi['submitAttempt']>()
      .mockResolvedValue({ ...initial, status: 'graded', grade: 10 }),
  };
  const observed = vi.fn();
  return { api, observed, editor: createExamEditor(initial, api, observed) };
}
const settle = async () => {
  for (let i = 0; i < 12; i++) await Promise.resolve();
};

describe('Colas y reconciliación de respuestas', () => {
  it('debounce solo envía la última edición y conserva revisión del servidor', async () => {
    vi.useFakeTimers();
    const { api, editor } = setup();
    editor.edit(questionId, { selectedIndices: [0] });
    editor.edit(questionId, { selectedIndices: [1] });
    await vi.advanceTimersByTimeAsync(599);
    expect(api.saveAnswer).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(api.saveAnswer).toHaveBeenCalledTimes(1);
    expect(api.saveAnswer.mock.calls[0]?.[2]).toEqual({
      answer: { selectedIndices: [1] },
      expectedRevision: 0,
    });
    expect(editor.getSnapshot().drafts[questionId]).toMatchObject({
      revision: 1,
      status: 'saved',
    });
    editor.dispose();
  });

  it('una respuesta lenta no sobrescribe una edición nueva ni usa revisión vieja', async () => {
    vi.useFakeTimers();
    const first = deferred<Awaited<ReturnType<ExamsApi['saveAnswer']>>>();
    const second = deferred<Awaited<ReturnType<ExamsApi['saveAnswer']>>>();
    const { api, editor } = setup();
    api.saveAnswer
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);
    editor.edit(questionId, { selectedIndices: [0] });
    await vi.advanceTimersByTimeAsync(600);
    editor.edit(questionId, { selectedIndices: [1] });
    await vi.advanceTimersByTimeAsync(600);
    expect(api.saveAnswer).toHaveBeenCalledTimes(1);
    first.resolve({ saved: true, revision: 1 });
    await settle();
    expect(editor.getSnapshot().drafts[questionId]?.answer).toEqual({
      selectedIndices: [1],
    });
    expect(editor.getSnapshot().drafts[questionId]?.status).not.toBe('saved');
    expect(api.saveAnswer.mock.calls[1]?.[2]).toEqual({
      answer: { selectedIndices: [1] },
      expectedRevision: 1,
    });
    second.resolve({ saved: true, revision: 2 });
    await settle();
    expect(editor.getSnapshot().drafts[questionId]).toMatchObject({
      revision: 2,
      status: 'saved',
    });
    editor.dispose();
  });

  it('preguntas distintas se guardan en paralelo sin compartir revisiones', async () => {
    vi.useFakeTimers();
    const other = '40000000-0000-4000-8000-000000000002';
    const initial = {
      ...activeAttempt,
      questions: [
        activeAttempt.questions[0]!,
        { ...activeAttempt.questions[0]!, id: other, ordinal: 2 },
      ],
    };
    const { api, editor } = setup(initial);
    const late = deferred<Awaited<ReturnType<ExamsApi['saveAnswer']>>>();
    api.saveAnswer.mockReturnValue(late.promise);
    editor.edit(questionId, { selectedIndices: [0] });
    editor.edit(other, { selectedIndices: [1] });
    await vi.advanceTimersByTimeAsync(600);
    expect(api.saveAnswer).toHaveBeenCalledTimes(2);
    expect(
      api.saveAnswer.mock.calls.map((call) => call[2].expectedRevision),
    ).toEqual([0, 0]);
    editor.dispose();
    late.resolve({ saved: true, revision: 1 });
    await settle();
  });

  it('entregar espera a todos los guardados y deshabilita nuevas ediciones', async () => {
    const { api, editor, observed } = setup();
    const late = deferred<Awaited<ReturnType<ExamsApi['saveAnswer']>>>();
    api.saveAnswer.mockReturnValueOnce(late.promise);
    editor.edit(questionId, { selectedIndices: [0] });
    const submit = editor.submit();
    await settle();
    expect(api.submitAttempt).not.toHaveBeenCalled();
    editor.edit(questionId, { selectedIndices: [1] });
    expect(editor.getSnapshot().drafts[questionId]?.answer).toEqual({
      selectedIndices: [0],
    });
    late.resolve({ saved: true, revision: 1 });
    await submit;
    expect(api.submitAttempt).toHaveBeenCalledTimes(1);
    expect(observed).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'graded', grade: 10 }),
    );
    editor.dispose();
  });

  it('un guardado fallido no se anuncia guardado y detiene la entrega sin retry', async () => {
    vi.useFakeTimers();
    const { api, editor } = setup();
    api.saveAnswer.mockRejectedValueOnce(new ApiError('network'));
    editor.edit(questionId, { selectedIndices: [0] });
    await editor.submit();
    expect(editor.getSnapshot()).toMatchObject({
      frozen: true,
      error: { kind: 'network' },
    });
    expect(editor.getSnapshot().drafts[questionId]?.status).toBe('error');
    expect(api.submitAttempt).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(5000);
    expect(api.saveAnswer).toHaveBeenCalledTimes(1);
    editor.dispose();
  });

  it('HTTP 200 / saved:false consulta el cierre, incluso durante flush', async () => {
    const { api, editor, observed } = setup();
    api.saveAnswer.mockResolvedValueOnce({
      saved: false,
      reason: 'EXAM_CLOSED',
    });
    api.getAttempt.mockResolvedValueOnce({
      ...activeAttempt,
      status: 'pending_review',
    });
    editor.edit(questionId, { selectedIndices: [0] });
    await editor.submit();
    await settle();
    expect(api.getAttempt).toHaveBeenCalledTimes(1);
    expect(api.submitAttempt).not.toHaveBeenCalled();
    expect(observed).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'pending_review', grade: null }),
    );
    expect(editor.getSnapshot().drafts[questionId]?.answer).toBeNull();
    editor.dispose();
  });

  it('conflicto recarga la revisión autoritativa y notifica pérdida de borradores no confirmados', async () => {
    const { api, editor } = setup();
    api.saveAnswer.mockRejectedValueOnce(
      new ApiError('http', { status: 409, code: 'EXAM_REVISION_CONFLICT' }),
    );
    api.getAttempt.mockResolvedValueOnce({
      ...activeAttempt,
      questions: [
        {
          ...activeAttempt.questions[0]!,
          revision: 4,
          response: { selectedIndices: [1] },
        },
      ],
    });
    editor.edit(questionId, { selectedIndices: [0] });
    await editor.submit();
    await settle();
    expect(api.saveAnswer).toHaveBeenCalledTimes(1);
    expect(api.submitAttempt).not.toHaveBeenCalled();
    expect(editor.getSnapshot().drafts[questionId]).toMatchObject({
      answer: { selectedIndices: [1] },
      revision: 4,
    });
    expect(editor.getSnapshot().notice).toMatch(/Otra pestaña/);
    editor.dispose();
  });

  it('al vencer solo consulta al servidor; no inventa entrega ni guardados', async () => {
    vi.useFakeTimers();
    const { api, editor, observed } = setup({
      ...activeAttempt,
      expiresAt: new Date(Date.now() + 1000).toISOString(),
    });
    editor.edit(questionId, { selectedIndices: [0] });
    vi.setSystemTime(Date.now() + 1001);
    await editor.submit();
    expect(api.saveAnswer).not.toHaveBeenCalled();
    expect(api.submitAttempt).not.toHaveBeenCalled();
    expect(api.getAttempt).toHaveBeenCalledTimes(1);
    expect(observed).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'in_progress' }),
    );
    editor.dispose();
  });

  it('reconectar invalida respuestas tardías y recupera únicamente los guardados del servidor', async () => {
    vi.useFakeTimers();
    const { api, editor } = setup();
    const late = deferred<Awaited<ReturnType<ExamsApi['saveAnswer']>>>();
    api.saveAnswer.mockReturnValueOnce(late.promise);
    editor.edit(questionId, { selectedIndices: [0] });
    await vi.advanceTimersByTimeAsync(600);
    await editor.reconcile();
    expect(api.saveAnswer.mock.calls[0]?.[3]?.aborted).toBe(true);
    late.resolve({ saved: true, revision: 1 });
    await settle();
    expect(editor.getSnapshot().drafts[questionId]).toMatchObject({
      answer: null,
      revision: 0,
    });
    editor.dispose();
  });

  it('respeta Retry-After también en reconciliación por reconexión', async () => {
    vi.useFakeTimers();
    const { api, editor } = setup();
    api.saveAnswer.mockRejectedValueOnce(
      new ApiError('http', { status: 429, retryAfterMs: 2000 }),
    );
    editor.edit(questionId, { selectedIndices: [0] });
    await editor.submit();
    await editor.reconcile();
    expect(api.getAttempt).not.toHaveBeenCalled();
    vi.advanceTimersByTime(2000);
    await editor.reconcile();
    expect(api.getAttempt).toHaveBeenCalledTimes(1);
    editor.dispose();
  });

  it.each(['', '   '])(
    'limpiar texto %j envía null, no un texto inválido',
    async (text) => {
      const { api, editor } = setup();
      editor.edit(questionId, { text });
      await editor.submit();
      expect(api.saveAnswer.mock.calls[0]?.[2].answer).toBeNull();
      editor.dispose();
    },
  );

  it('una entrega incierta requiere GET; no se repite POST automáticamente', async () => {
    const { api, editor, observed } = setup();
    api.submitAttempt.mockRejectedValueOnce(new ApiError('timeout'));
    await editor.submit();
    expect(observed).not.toHaveBeenCalled();
    await editor.submit();
    expect(api.submitAttempt).toHaveBeenCalledTimes(1);
    api.getAttempt.mockResolvedValueOnce({
      ...activeAttempt,
      status: 'graded',
      grade: 8,
    });
    await editor.reconcile();
    expect(observed).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'graded', grade: 8 }),
    );
    editor.dispose();
  });

  it('al desmontar cancela timers y descarta respuestas tardías', async () => {
    vi.useFakeTimers();
    const { api, editor } = setup();
    editor.edit(questionId, { selectedIndices: [0] });
    editor.dispose();
    await vi.advanceTimersByTimeAsync(1000);
    expect(api.saveAnswer).not.toHaveBeenCalled();
  });
});
