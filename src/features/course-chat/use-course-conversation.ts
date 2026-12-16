import { useEffect, useRef, useState } from 'react';
import { ApiError } from '../../shared/api/errors';
import type { CourseAnswer } from './api/contracts';
import type { CourseQuestionsApi } from './api/course-questions-api';

export type ChatTurn = {
  id: number;
  question: string;
} & (
  | { status: 'pending' }
  | { status: 'complete'; answer: CourseAnswer }
  | { status: 'failed'; error: ApiError }
);

export type ChatAccessGuard = {
  isAllowed: () => boolean;
  onBlocked: () => void;
};

export function useCourseConversation(
  documentId: string,
  api: CourseQuestionsApi,
  accessGuard?: ChatAccessGuard,
) {
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [pending, setPending] = useState(false);
  const [blockedUntil, setBlockedUntil] = useState(0);
  const request = useRef<{ controller: AbortController; id: number } | null>(
    null,
  );
  const sequence = useRef(0);

  useEffect(() => {
    return () => {
      const active = request.current;
      request.current = null;
      active?.controller.abort();
      api.clearCsrf();
    };
  }, [documentId, api]);

  useEffect(() => {
    if (!blockedUntil) return;
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      const remaining = blockedUntil - Date.now();
      if (remaining <= 0) setBlockedUntil(0);
      else timer = setTimeout(schedule, Math.min(remaining, 2_147_483_647));
    };
    timer = setTimeout(
      schedule,
      Math.min(Math.max(0, blockedUntil - Date.now()), 2_147_483_647),
    );
    return () => clearTimeout(timer);
  }, [blockedUntil]);

  async function send(
    question: string,
    onAnswer?: (id: number, answer: CourseAnswer) => void,
  ) {
    if (
      request.current ||
      blockedUntil > Date.now() ||
      (accessGuard && !accessGuard.isAllowed())
    )
      return;
    const active = {
      controller: new AbortController(),
      id: ++sequence.current,
    };
    request.current = active;
    const history = turns
      .filter(
        (turn): turn is Extract<ChatTurn, { status: 'complete' }> =>
          turn.status === 'complete',
      )
      .slice(-6)
      .map((turn) => ({
        question: turn.question,
        answer: turn.answer.answer,
      }));
    setPending(true);
    setTurns((current) => [
      ...current,
      { id: active.id, question, status: 'pending' },
    ]);
    try {
      const answer = await api.ask(
        documentId,
        question,
        active.controller.signal,
        history,
      );
      if (
        request.current !== active ||
        active.controller.signal.aborted ||
        (accessGuard && !accessGuard.isAllowed())
      )
        return;
      setTurns((current) =>
        current.map((turn) =>
          turn.id === active.id
            ? { id: turn.id, question, status: 'complete', answer }
            : turn,
        ),
      );
      onAnswer?.(active.id, answer);
    } catch (failure) {
      if (request.current !== active || active.controller.signal.aborted)
        return;
      const error =
        failure instanceof ApiError ? failure : new ApiError('network');
      if (error.status === 409 && error.code === 'EXAM_IN_PROGRESS') {
        accessGuard?.onBlocked();
        if (request.current !== active) return;
      }
      setTurns((current) =>
        current.map((turn) =>
          turn.id === active.id
            ? { id: turn.id, question, status: 'failed', error }
            : turn,
        ),
      );
      if (error.status === 429 && error.retryAfterMs !== null)
        setBlockedUntil(Date.now() + error.retryAfterMs);
    } finally {
      if (request.current === active) {
        request.current = null;
        setPending(false);
      }
    }
  }

  return { turns, pending, blocked: blockedUntil !== 0, send };
}
