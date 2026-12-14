// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../../shared/api/errors';
import { deferred } from '../../../test/deferred';
import { testUser } from '../../../test/mocks/auth';
import {
  activeAttempt,
  fullReviewPage,
  historyRow,
  otherAdvisor,
} from '../../../test/mocks/exams';
import type { ExamHistoryRow } from '../api/contracts';
import type { ExamsApi } from '../api/exams-api';
import { createExamCoordinator } from './exam-coordinator';

function api() {
  return {
    listAttempts: vi.fn<ExamsApi['listAttempts']>().mockResolvedValue([]),
    getAttempt: vi
      .fn<ExamsApi['getAttempt']>()
      .mockResolvedValue(activeAttempt),
  };
}

describe('Estado global del examen', () => {
  it('permite estudiar durante la comprobación si no hay un intento conocido', async () => {
    const remote = api();
    const coordinator = createExamCoordinator(testUser.id, remote);
    expect(coordinator.chatGuard.isAllowed()).toBe(true);
    await coordinator.revalidate();
    expect(coordinator.getSnapshot().status).toBe('clear');
    expect(coordinator.chatGuard.isAllowed()).toBe(true);
  });

  it('encuentra el intento propio fuera de la primera página y confirma su detalle', async () => {
    const remote = api();
    remote.listAttempts
      .mockResolvedValueOnce(fullReviewPage())
      .mockResolvedValueOnce([historyRow]);
    const coordinator = createExamCoordinator(testUser.id, remote);
    await coordinator.revalidate();
    expect(remote.listAttempts.mock.calls[1]?.[0]).toBe(51);
    expect(remote.getAttempt).toHaveBeenCalledWith(
      historyRow.id,
      expect.any(AbortSignal),
    );
    expect(coordinator.getSnapshot()).toMatchObject({
      status: 'active',
      active: activeAttempt,
    });
    expect(coordinator.chatGuard.isAllowed()).toBe(false);
  });

  it('no bloquea por un intento ajeno ni por abiertas propias pendientes', async () => {
    const remote = api();
    remote.listAttempts.mockResolvedValue([
      { ...historyRow, advisorId: otherAdvisor },
      {
        ...historyRow,
        id: otherAdvisor,
        status: 'pending_review',
        sequenceNumber: 11,
      },
    ]);
    const coordinator = createExamCoordinator(testUser.id, remote);
    await coordinator.revalidate();
    expect(coordinator.chatGuard.isAllowed()).toBe(true);
    expect(remote.getAttempt).not.toHaveBeenCalled();
  });

  it('si leer cierra un vencido no conserva el bloqueo por el texto del historial', async () => {
    const remote = api();
    remote.listAttempts.mockResolvedValue([historyRow]);
    remote.getAttempt.mockResolvedValue({
      ...activeAttempt,
      status: 'pending_review',
    });
    const coordinator = createExamCoordinator(testUser.id, remote);
    await coordinator.revalidate();
    expect(coordinator.getSnapshot().status).toBe('clear');
  });

  it('no libera por reloj local si el servidor devuelve in_progress', async () => {
    const remote = api();
    remote.listAttempts.mockResolvedValue([historyRow]);
    remote.getAttempt.mockResolvedValue({
      ...activeAttempt,
      expiresAt: '2000-01-01T00:00:00Z',
    });
    const coordinator = createExamCoordinator(testUser.id, remote);
    await coordinator.revalidate();
    expect(coordinator.chatGuard.isAllowed()).toBe(false);
  });

  it.each([
    new ApiError('network'),
    new ApiError('http', { status: 503, code: 'EXAMS_NOT_READY' }),
    new ApiError('http', { status: 503, code: 'EXAMS_UNAVAILABLE' }),
  ])(
    'no convierte indisponibilidad en ausencia de intento %#',
    async (error) => {
      const remote = api();
      remote.listAttempts.mockRejectedValue(error);
      const coordinator = createExamCoordinator(testUser.id, remote);
      await coordinator.revalidate();
      expect(coordinator.getSnapshot()).toMatchObject({
        status: 'unavailable',
        error,
      });
      expect(coordinator.chatGuard.isAllowed()).toBe(true);
      coordinator.observeAttempt(activeAttempt);
      await coordinator.revalidate();
      expect(coordinator.chatGuard.isAllowed()).toBe(false);
    },
  );

  it('agrupa revalidaciones simultáneas', async () => {
    const remote = api();
    const late = deferred<ExamHistoryRow[]>();
    remote.listAttempts.mockReturnValueOnce(late.promise);
    const coordinator = createExamCoordinator(testUser.id, remote);
    const first = coordinator.revalidate();
    expect(coordinator.revalidate()).toBe(first);
    late.resolve([]);
    await first;
    expect(remote.listAttempts).toHaveBeenCalledTimes(1);
  });

  it('un aviso bloquea de inmediato y una respuesta antigua no libera el chat', async () => {
    const remote = api();
    const old = deferred<ExamHistoryRow[]>();
    remote.listAttempts
      .mockReturnValueOnce(old.promise)
      .mockResolvedValueOnce([historyRow]);
    const coordinator = createExamCoordinator(testUser.id, remote);
    const first = coordinator.revalidate();
    await coordinator.invalidate();
    old.resolve([]);
    await first;
    expect(coordinator.getSnapshot().status).toBe('active');
  });

  it('409 de chat notifica sin reenviar preguntas y consulta el estado', async () => {
    const remote = api();
    const notify = vi.fn();
    const coordinator = createExamCoordinator(testUser.id, remote, notify);
    await coordinator.revalidate();
    remote.listAttempts.mockResolvedValue([historyRow]);
    coordinator.chatGuard.onBlocked();
    expect(coordinator.chatGuard.isAllowed()).toBe(false);
    await coordinator.revalidate();
    expect(notify).toHaveBeenCalledTimes(1);
    expect(coordinator.getSnapshot().status).toBe('active');
  });

  it('limpia solicitudes al salir de sesión y descarta datos tardíos', async () => {
    const remote = api();
    const old = deferred<ExamHistoryRow[]>();
    remote.listAttempts.mockReturnValueOnce(old.promise);
    const coordinator = createExamCoordinator(testUser.id, remote);
    const first = coordinator.revalidate();
    coordinator.cancel();
    old.resolve([historyRow]);
    await first;
    expect(remote.listAttempts.mock.calls[0]?.[1]?.aborted).toBe(true);
    expect(coordinator.getSnapshot().active).toBeNull();
  });

  it('focus, reconexión y avisos no saltan Retry-After de la comprobación global', async () => {
    vi.useFakeTimers();
    const remote = api();
    remote.listAttempts.mockRejectedValueOnce(
      new ApiError('http', {
        status: 429,
        code: 'RATE_LIMITED',
        retryAfterMs: 2000,
      }),
    );
    const coordinator = createExamCoordinator(testUser.id, remote);
    coordinator.beginStart();
    await coordinator.revalidate();
    await coordinator.revalidate();
    await coordinator.invalidate();
    expect(remote.listAttempts).toHaveBeenCalledTimes(1);
    expect(coordinator.chatGuard.isAllowed()).toBe(false);
    vi.advanceTimersByTime(2000);
    await coordinator.revalidate();
    expect(remote.listAttempts).toHaveBeenCalledTimes(2);
    expect(coordinator.chatGuard.isAllowed()).toBe(true);
  });

  it('consultar un resultado antiguo no desbloquea otro intento activo', () => {
    const remote = api();
    const coordinator = createExamCoordinator(testUser.id, remote);
    coordinator.observeAttempt(activeAttempt);
    coordinator.observeAttempt({
      ...activeAttempt,
      id: otherAdvisor,
      status: 'graded',
      grade: 10,
    });
    expect(coordinator.chatGuard.isAllowed()).toBe(false);
    coordinator.cancel();
  });
});
