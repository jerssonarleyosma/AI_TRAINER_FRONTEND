import { useContext, useSyncExternalStore } from 'react';
import { ExamContext } from './exam-context';

export function useExams() {
  const controller = useContext(ExamContext);
  if (!controller) throw new Error('Los exámenes requieren ExamProvider.');
  const state = useSyncExternalStore(
    controller.subscribe,
    controller.getSnapshot,
  );
  return { state, controller };
}
