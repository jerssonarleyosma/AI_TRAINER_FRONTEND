import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ApiError } from '../../../shared/api/errors';
import { Button } from '../../../shared/ui/Button';
import { useSession } from '../../auth/session/use-session';
import { createExamsApi } from '../api/exams-api';
import { useExams } from '../state/use-exams';
import { ExamError } from './ExamError';
import type { ExamPreview } from '../api/contracts';
import { ExamPreviewNotice } from './ExamPreviewNotice';

export function PresentExam({
  documentId,
  compact = false,
  locked = false,
  reviewedCount,
  totalLessons,
}: {
  documentId: string;
  compact?: boolean;
  locked?: boolean;
  reviewedCount?: number;
  totalLessons?: number;
}) {
  const { state: session } = useSession();
  const { state, controller } = useExams();
  const navigate = useNavigate();
  const [api] = useState(createExamsApi);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const flight = useRef<AbortController | null>(null);
  const [preview, setPreview] = useState<ExamPreview | null>(null);
  const [previewError, setPreviewError] = useState<ApiError | null>(null);
  const [previewRequest, setPreviewRequest] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    void api
      .getPreview(documentId, abort.signal)
      .then((value) => {
        if (!abort.signal.aborted) {
          setPreview(value);
          setPreviewError(null);
        }
      })
      .catch((failure: unknown) => {
        if (!abort.signal.aborted) {
          setPreview(null);
          setPreviewError(
            failure instanceof ApiError ? failure : new ApiError('network'),
          );
        }
      });
    return () => abort.abort();
  }, [api, documentId, previewRequest]);
  useEffect(
    () => () => {
      flight.current?.abort();
    },
    [],
  );
  const canStart =
    session.status === 'authenticated' && session.user.roles.includes('asesor');
  const ready =
    preview?.documentId === documentId && preview.ready && !previewError;

  async function start() {
    if (flight.current || !canStart || !ready) return;
    const abort = new AbortController();
    flight.current = abort;
    setBusy(true);
    setError(null);
    controller.beginStart();
    try {
      const progress =
        reviewedCount !== undefined && totalLessons !== undefined
          ? { completedLessons: reviewedCount, totalLessons }
          : undefined;
      const attempt = await api.startAttempt(
        documentId,
        abort.signal,
        progress,
      );
      if (abort.signal.aborted) return;
      if (
        session.status !== 'authenticated' ||
        attempt.advisorId !== session.user.id
      )
        throw new ApiError('contract');
      controller.observeAttempt(attempt);
      void navigate(`/training/exams/attempts/${attempt.id}`);
    } catch (failure) {
      // Una respuesta perdida puede haber creado el intento. Consultar, nunca
      // repetir automáticamente el POST ni asumir que no existe.
      const error =
        failure instanceof ApiError ? failure : new ApiError('network');
      if (!abort.signal.aborted) {
        controller.startFailed(error);
        setError(error);
      }
    } finally {
      flight.current = null;
      if (!abort.signal.aborted) setBusy(false);
    }
  }

  if (compact) {
    const minutes = preview?.durationSeconds
      ? Math.max(1, Math.round(preview.durationSeconds / 60))
      : null;
    const remaining =
      reviewedCount !== undefined && totalLessons !== undefined
        ? Math.max(0, totalLessons - reviewedCount)
        : 0;
    return (
      <div className="flex shrink-0 flex-nowrap items-center justify-end gap-1.5">
        {locked && !state.active ? (
          <span className="whitespace-nowrap font-mono text-[11px] font-bold text-text-secondary">
            <span className="@md:hidden">
              {reviewedCount}/{totalLessons}
            </span>
            <span className="hidden @md:inline">
              {remaining === 1
                ? 'Revisa la 1 lección restante'
                : `Revisa las ${remaining} lecciones restantes`}
            </span>
          </span>
        ) : !state.active && preview?.documentId === documentId && !preview.ready ? (
          <span
            title="Examen pendiente de configurar por el formador"
            className="whitespace-nowrap font-mono text-[11px] font-bold text-amber-700 dark:text-amber-300"
          >
            Examen sin configurar
          </span>
        ) : !state.active && previewError ? (
          <span
            title="Examen pendiente de configurar por el formador"
            className="whitespace-nowrap font-mono text-[11px] font-bold text-amber-700 dark:text-amber-300"
          >
            {previewError.code === 'EXAMS_NOT_READY'
              ? 'Exámenes deshabilitados'
              : 'Examen sin configurar'}
          </span>
        ) : (
          preview?.documentId === documentId &&
          ready && (
            <span className="hidden whitespace-nowrap font-mono text-[11px] font-bold text-text-secondary @lg:inline">
              {preview.questionCount} preg.
              {minutes !== null ? ` · ${minutes}m` : ''}
            </span>
          )
        )}
        {state.active ? (
          <Link
            to={`/training/exams/attempts/${state.active.id}`}
            className="inline-flex min-h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border-2 border-atento-primary bg-[#0D448C] px-2.5 py-1.5 text-xs font-bold text-white shadow-[2px_2px_0px_#0F172A] transition hover:opacity-95 @md:px-3"
          >
            Continuar →
          </Link>
        ) : !confirming ? (
          <button
            type="button"
            disabled={locked || !canStart || busy || !ready}
            onClick={() => setConfirming(true)}
            title={
              locked
                ? remaining === 1
                  ? 'Revisa la 1 lección restante para habilitar el examen'
                  : `Revisa las ${remaining} lecciones restantes para habilitar el examen`
                : !canStart
                  ? 'Solo los asesores pueden presentar el examen'
                  : !ready
                    ? 'Examen pendiente de configurar por el formador'
                    : 'Presentar examen final'
            }
            className="inline-flex min-h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border-2 border-atento-primary bg-[#E85A2A] px-2.5 py-1.5 text-xs font-bold text-white shadow-[2px_2px_0px_#0F172A] transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-45 @md:px-3.5"
          >
            <span className="@md:hidden">Examen →</span>
            <span className="hidden @md:inline">Presentar examen →</span>
          </button>
        ) : (
          <div
            role="group"
            aria-label="Confirmar inicio del examen"
            className="flex flex-wrap items-center gap-1.5"
          >
            {error ? (
              <span className="text-xs font-bold text-[#B91C1C]">
                {error.message}
              </span>
            ) : (
              <>
                <button
                  type="button"
                  disabled={busy || !canStart || !ready}
                  onClick={() => void start()}
                  className="inline-flex min-h-9 items-center rounded-lg border-2 border-atento-primary bg-[#E85A2A] px-3 text-xs font-bold text-white shadow-[2px_2px_0px_#0F172A]"
                >
                  {busy ? 'Iniciando…' : 'Comenzar examen'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirming(false)}
                  className="inline-flex min-h-9 items-center rounded-lg border-2 border-atento-primary bg-white px-2.5 text-xs font-bold text-atento-primary dark:bg-[#1E293B]"
                >
                  Cancelar
                </button>
              </>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <section className="space-y-4 rounded-2xl border-2 border-atento-primary bg-white p-5 shadow-[5px_5px_0px_#0F172A]">
      <h3 className="text-xl font-black">Examen final del curso</h3>
      <p className="text-sm text-text-secondary">
        La evaluación se realiza al final, no después de cada lección. Puedes
        utilizar el chat para estudiar; al comenzar el examen se desactivará.
      </p>
      {!canStart && (
        <p className="text-sm">
          Solo los asesores asignados pueden presentar el examen. Esta es una
          vista de estudio.
        </p>
      )}
      {previewError ? (
        <ExamError
          error={previewError}
          onRetry={() => {
            setPreview(null);
            setPreviewError(null);
            setPreviewRequest((value) => value + 1);
          }}
        />
      ) : preview?.documentId === documentId ? (
        <ExamPreviewNotice preview={preview} />
      ) : (
        <p role="status">Comprobando configuración del examen…</p>
      )}
      {locked && !state.active && reviewedCount !== undefined && totalLessons !== undefined && (
        <p className="text-sm font-semibold text-amber-700 dark:text-amber-300">
          {totalLessons - reviewedCount === 1
            ? 'Revisa la 1 lección restante para habilitar el examen.'
            : `Revisa las ${Math.max(0, totalLessons - reviewedCount)} lecciones restantes para habilitar el examen.`}
        </p>
      )}
      {state.active ? (
        <Link
          className="inline-flex min-h-11 items-center font-bold text-atento-secondary underline"
          to={`/training/exams/attempts/${state.active.id}`}
        >
          Continuar examen en curso
        </Link>
      ) : !confirming ? (
        <Button
          disabled={locked || !canStart || busy || !ready}
          onClick={() => setConfirming(true)}
        >
          Presentar examen
        </Button>
      ) : (
        <div
          role="group"
          aria-label="Confirmar inicio del examen"
          className="space-y-3 rounded-xl border border-border bg-background p-4"
        >
          <h4 className="font-bold">Antes de comenzar</h4>
          <p className="text-sm">
            Al pulsar «Comenzar examen» se inicia el tiempo y se bloquea el chat
            en todos los cursos. Recargar no reinicia el plazo.
          </p>
          {error ? (
            <ExamError
              error={error}
              onRetry={() => {
                setError(null);
                setConfirming(false);
                void controller.revalidate();
                setPreview(null);
                setPreviewError(null);
                setPreviewRequest((value) => value + 1);
              }}
            />
          ) : (
            <div className="flex flex-wrap gap-3">
              <Button
                disabled={busy || !canStart || !ready}
                onClick={() => {
                  void start();
                }}
              >
                {busy ? 'Iniciando…' : 'Comenzar examen'}
              </Button>
              <Button disabled={busy} onClick={() => setConfirming(false)}>
                Seguir estudiando
              </Button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
