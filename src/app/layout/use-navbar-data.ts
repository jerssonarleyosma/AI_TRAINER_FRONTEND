import { useEffect, useState } from 'react';
import { useSession } from '../../features/auth/session/use-session';
import type { TrainingDocument } from '../../features/training/api/contracts';
import { createTrainingApi } from '../../features/training/api/training-api';
import { createExamsApi } from '../../features/exams/api/exams-api';

export type NavbarNotification = {
  id: string;
  title: string;
  detail: string;
  to: string;
  count: number;
};

const trainingApi = createTrainingApi();
const examsApi = createExamsApi();

export function useNavbarData() {
  const { state } = useSession();
  const userId = state.status === 'authenticated' ? state.user.id : null;
  const roles = state.status === 'authenticated' ? state.user.roles : [];
  const isAsesor = roles.includes('asesor');
  const isReviewer = roles.includes('formador') || roles.includes('admin');

  const [publishedDocs, setPublishedDocs] = useState<TrainingDocument[]>([]);
  const [notifications, setNotifications] = useState<NavbarNotification[]>([]);

  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();

    void trainingApi
      .listDocuments(controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        setPublishedDocs(
          res.data.documents.filter((doc) => doc.status === 'published'),
        );
      })
      .catch(() => undefined);

    if (isAsesor) {
      void trainingApi
        .getAsesorDashboardSummary(controller.signal)
        .then((res) => {
          if (controller.signal.aborted) return;
          const pending = res.data.pendingQuizCount;
          setNotifications(
            pending > 0
              ? [
                  {
                    id: 'pending-quizzes',
                    title: `${pending} ${pending === 1 ? 'quiz pendiente' : 'quizzes pendientes'}`,
                    detail: 'Continúa tus módulos de formación',
                    to: '/training/modules',
                    count: pending,
                  },
                ]
              : [],
          );
        })
        .catch(() => undefined);
    } else if (isReviewer) {
      void examsApi
        .listAttempts(undefined, controller.signal)
        .then((attempts) => {
          if (controller.signal.aborted) return;
          const pending = attempts.filter(
            (row) => row.status === 'pending_review' && row.advisorId !== userId,
          ).length;
          setNotifications(
            pending > 0
              ? [
                  {
                    id: 'pending-reviews',
                    title: `${pending} ${pending === 1 ? 'examen por revisar' : 'exámenes por revisar'}`,
                    detail: 'Respuestas abiertas pendientes de calificación',
                    to: '/training/exams/reviews',
                    count: pending,
                  },
                ]
              : [],
          );
        })
        .catch(() => undefined);
    }

    return () => controller.abort();
  }, [userId, isAsesor, isReviewer]);

  const notificationCount = notifications.reduce(
    (sum, item) => sum + item.count,
    0,
  );

  return { publishedDocs, notifications, notificationCount };
}
