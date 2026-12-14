import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '../../../shared/api/errors';
import { Button } from '../../../shared/ui/Button';
import { StatusNotice } from '../../../shared/ui/StatusNotice';
import { createTrainingApi } from '../../training/api/training-api';
import type {
  TrainingCurriculum,
  TrainingQuiz,
} from '../../training/api/contracts';
import { createExamsApi } from '../api/exams-api';
import type {
  ExamCheckpointConfiguration,
  ExamPreview,
} from '../api/contracts';
import { ExamError } from './ExamError';
import { ExamPreviewNotice } from './ExamPreviewNotice';
import { ExamCheckpointEditor } from './ExamCheckpointEditor';
import { ExamBankQuestionEditor } from './ExamBankQuestionEditor';

const asError = (failure: unknown) =>
  failure instanceof ApiError ? failure : new ApiError('network');
type Configuration = {
  checkpoints: ExamCheckpointConfiguration | null;
  preview: ExamPreview | null;
  bank: TrainingQuiz[] | null;
  error: ApiError | null;
};

export function ExamConfiguration({
  documentId,
  contentVersion,
  disabled,
}: {
  documentId: string;
  contentVersion: TrainingCurriculum | null;
  disabled: boolean;
}) {
  const [api] = useState(createExamsApi);
  const [training] = useState(createTrainingApi);
  const [config, setConfig] = useState<Configuration>({
    checkpoints: null,
    preview: null,
    bank: null,
    error: null,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [writeError, setWriteError] = useState<ApiError | null>(null);
  const [request, setRequest] = useState(0);
  const [loadedVersion, setLoadedVersion] = useState<{
    value: TrainingCurriculum | null;
  } | null>(null);
  const flight = useRef<AbortController | null>(null);
  const reload = () => setRequest((value) => value + 1);

  const load = useCallback(
    async (signal: AbortSignal) => {
      // Un currículo legacy inválido no debe ocultar los checkpoints pendientes.
      const [checkpoints, preview, bank] = await Promise.allSettled([
        api.getCheckpoints(documentId, signal),
        api.getPreview(documentId, signal),
        training.getCurriculum(documentId, signal).then((response) => {
          if (response.data.document.id !== documentId)
            throw new ApiError('contract');
          return response.data.quizzes;
        }),
      ]);
      const failure = [checkpoints, preview, bank].find(
        (result) => result.status === 'rejected',
      );
      return {
        checkpoints:
          checkpoints.status === 'fulfilled' ? checkpoints.value : null,
        preview: preview.status === 'fulfilled' ? preview.value : null,
        bank: bank.status === 'fulfilled' ? bank.value : null,
        error: failure?.status === 'rejected' ? asError(failure.reason) : null,
      };
    },
    [api, training, documentId],
  );

  useEffect(() => {
    const abort = new AbortController();
    void load(abort.signal).then((value) => {
      if (!abort.signal.aborted) {
        setConfig(value);
        setLoadedVersion({ value: contentVersion });
        setLoading(false);
        setSaving(false);
      }
    });
    return () => {
      abort.abort();
      flight.current?.abort();
    };
  }, [load, contentVersion, request]);

  async function save(action: (signal: AbortSignal) => Promise<void>) {
    if (flight.current || disabled || loading || config.error || writeError)
      return;
    const abort = new AbortController();
    flight.current = abort;
    setSaving(true);
    setWriteError(null);
    setNotice(null);
    let saved = false;
    try {
      await action(abort.signal);
      saved = true;
      const refreshed = await load(abort.signal);
      if (!abort.signal.aborted) {
        setConfig(refreshed);
        setLoadedVersion({ value: contentVersion });
        setNotice(
          !refreshed.error
            ? 'Configuración guardada y actualizada. El preview muestra el estado confirmado por el servidor.'
            : 'Guardado confirmado, pero no se pudo actualizar toda la configuración. Actualiza la vista; no es necesario repetir el guardado.',
        );
      }
    } catch (failure) {
      if (!abort.signal.aborted) {
        setWriteError(asError(failure));
        setNotice(
          saved
            ? 'El guardado fue confirmado, pero la actualización falló.'
            : 'No se confirmó el guardado. Actualiza la configuración antes de volver a guardar.',
        );
      }
    } finally {
      if (flight.current === abort) flight.current = null;
      if (!abort.signal.aborted) setSaving(false);
    }
  }
  const locked =
    disabled ||
    loading ||
    saving ||
    loadedVersion?.value !== contentVersion ||
    !!config.error ||
    !!writeError;
  return (
    <section
      aria-labelledby="exam-config-title"
      className="mt-5 space-y-4 rounded-2xl border-2 border-atento-primary bg-white p-5 shadow-[4px_4px_0px_#0F172A]"
    >
      <h3 id="exam-config-title" className="text-xl font-black">
        Configuración del examen final
      </h3>
      <p className="text-sm">
        Configura entre 15 y 3600 segundos por pregunta incluida. No se usan los
        minutos de las lecciones ni tiempos predeterminados. Cambiar esta
        configuración no modifica intentos ya iniciados.
      </p>
      {loading && <p role="status">Cargando configuración…</p>}
      {saving && <p role="status">Guardando y comprobando configuración…</p>}
      {notice && (
        <StatusNotice title="Estado del guardado">{notice}</StatusNotice>
      )}
      {(writeError ?? config.error) && (
        <ExamError
          key={`${writeError?.code}:${config.error?.code}`}
          error={(writeError ?? config.error)!}
          onRetry={() => {
            setWriteError(null);
            setLoading(true);
            reload();
          }}
        />
      )}
      {!writeError && !config.error && (
        <Button
          disabled={disabled || loading || saving}
          onClick={() => {
            setLoading(true);
            reload();
          }}
        >
          Actualizar configuración
        </Button>
      )}
      {config.preview && <ExamPreviewNotice preview={config.preview} />}
      <section aria-label="Checkpoints del examen" className="space-y-3">
        <h4 className="font-bold">Preguntas de las lecciones</h4>
        <ul className="space-y-3">
          {config.checkpoints?.checkpoints.map((entry) => (
            <ExamCheckpointEditor
              key={`${entry.lessonId}:${JSON.stringify(entry)}`}
              entry={entry}
              disabled={locked}
              onSave={(durationSeconds) =>
                save((signal) =>
                  api.configureCheckpoint(
                    entry.lessonId,
                    { durationSeconds },
                    signal,
                  ),
                )
              }
            />
          ))}
        </ul>
        {config.checkpoints?.checkpoints.length === 0 && (
          <p>No hay checkpoints seleccionados para este documento.</p>
        )}
      </section>
      <section aria-label="Banco de evaluación" className="space-y-3">
        <h4 className="font-bold">Banco de evaluación</h4>
        {config.bank?.map((question) => (
          <ExamBankQuestionEditor
            key={`${question.id}:${JSON.stringify(question)}`}
            question={question}
            disabled={locked}
            onSave={(value) =>
              save((signal) =>
                api.configureQuestion(question.id, value, signal),
              )
            }
          />
        ))}
        {config.bank?.length === 0 && (
          <p>No hay preguntas del banco disponibles.</p>
        )}
      </section>
    </section>
  );
}
