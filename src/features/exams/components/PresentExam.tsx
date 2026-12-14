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

export function PresentExam({ documentId }: { documentId: string }) {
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
      const attempt = await api.startAttempt(documentId, abort.signal);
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
      {!previewError && (
        <Button
          disabled={busy}
          onClick={() => {
            setPreview(null);
            setConfirming(false);
            setPreviewRequest((value) => value + 1);
          }}
        >
          Actualizar configuración del examen
        </Button>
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
          disabled={!canStart || busy || !ready}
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
            en todos los cursos. Recargar no reinicia el plazo. Tus respuestas
            se guardan en el servidor; comprueba su estado antes de salir.
          </p>
          <p className="text-sm">
            La duración previa es informativa. El backend vuelve a validar las
            preguntas y los tiempos al comenzar; prevalecerá el plazo del
            intento.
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
