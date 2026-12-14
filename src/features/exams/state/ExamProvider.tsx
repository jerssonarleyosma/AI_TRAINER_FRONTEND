import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useSession } from '../../auth/session/use-session';
import { ExamContext } from './exam-context';
import { createExamCoordinator } from './exam-coordinator';
import { useExams } from './use-exams';

export function ExamProvider({ children }: { children: ReactNode }) {
  const { state } = useSession();
  if (state.status !== 'authenticated') return null;
  return (
    <UserExamProvider key={state.user.id} userId={state.user.id}>
      {children}
    </UserExamProvider>
  );
}

function UserExamProvider({
  userId,
  children,
}: {
  userId: string;
  children: ReactNode;
}) {
  const [controller] = useState(() => createExamCoordinator(userId));
  useEffect(() => {
    let channel: BroadcastChannel | null = null;
    // BroadcastChannel solo transporta una invalidación, sin respuestas ni IDs de intentos.
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        channel = new BroadcastChannel(`ai-trainer-exams:${userId}`);
        channel.onmessage = (event: MessageEvent<unknown>) => {
          if (event.data === 'revalidate') void controller.invalidate();
        };
      }
    } catch {
      channel = null;
    }
    controller.setNotify(() => channel?.postMessage('revalidate'));
    const revalidate = () => {
      void controller.revalidate();
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') revalidate();
    };
    window.addEventListener('focus', revalidate);
    window.addEventListener('online', revalidate);
    document.addEventListener('visibilitychange', onVisible);
    revalidate();
    return () => {
      window.removeEventListener('focus', revalidate);
      window.removeEventListener('online', revalidate);
      document.removeEventListener('visibilitychange', onVisible);
      controller.setNotify(() => {});
      channel?.close();
      controller.cancel();
    };
  }, [controller, userId]);

  return (
    <ExamContext value={controller}>
      <ExpiryReconciliation />
      {children}
    </ExamContext>
  );
}

function ExpiryReconciliation() {
  const { state, controller } = useExams();
  const checked = useRef(new Set<string>());
  const active = state.active;
  useEffect(() => {
    if (state.status !== 'active' || !active) return;
    const key = `${active.id}:${active.expiresAt}`;
    if (checked.current.has(key)) return;
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      const remaining = Date.parse(active.expiresAt) - Date.now();
      if (remaining > 0)
        timer = setTimeout(schedule, Math.min(remaining, 2_147_483_647));
      else {
        // Solo una consulta por vencimiento local; el servidor confirma el cierre.
        checked.current.add(key);
        void controller.revalidate();
      }
    };
    timer = setTimeout(
      schedule,
      Math.min(
        Math.max(0, Date.parse(active.expiresAt) - Date.now()),
        2_147_483_647,
      ),
    );
    return () => clearTimeout(timer);
  }, [state.status, active, controller]);
  return null;
}
