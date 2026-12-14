import type { ReactNode } from 'react';
import { useExams } from '../state/use-exams';

export function ExamChatGate({ children }: { children: ReactNode }) {
  const { controller } = useExams();
  if (controller.chatGuard.isAllowed()) return children;
  return (
    <div
      role="status"
      className="rounded-xl border border-border bg-surface p-4 text-sm text-atento-primary"
    >
      Chat bloqueado durante el examen.
    </div>
  );
}
