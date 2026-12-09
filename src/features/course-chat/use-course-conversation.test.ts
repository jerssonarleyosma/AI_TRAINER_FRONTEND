import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../shared/api/errors';
import { courseA } from '../../test/mocks/course-chat';
import type { CourseQuestionsApi } from './api/course-questions-api';
import { useCourseConversation } from './use-course-conversation';

describe('Espera del límite de consultas', () => {
  it('respeta Retry-After completo y solo desbloquea, nunca reenvía', async () => {
    vi.useFakeTimers();
    const api = {
      ask: vi.fn<CourseQuestionsApi['ask']>().mockRejectedValue(
        new ApiError('http', {
          status: 429,
          code: 'RAG_RATE_LIMITED',
          retryAfterMs: 2000,
        }),
      ),
      clearCsrf: vi.fn(),
    };
    const { result } = renderHook(() => useCourseConversation(courseA.id, api));
    await act(() => result.current.send('Pregunta de prueba'));
    expect(result.current.blocked).toBe(true);
    await act(() => result.current.send('Otra pregunta'));
    expect(api.ask).toHaveBeenCalledTimes(1);
    act(() => {
      vi.advanceTimersByTime(1999);
    });
    expect(result.current.blocked).toBe(true);
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current.blocked).toBe(false);
    expect(api.ask).toHaveBeenCalledTimes(1);
  });
});
