import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApiError } from '../../../shared/api/errors';
import { Button } from '../../../shared/ui/Button';
import { StatusNotice } from '../../../shared/ui/StatusNotice';
import { createTrainingApi } from '../../training/api/training-api';
import type {
  TrainingCurriculum,
  TrainingQuiz,
} from '../../training/api/contracts';
import { createExamsApi } from '../api/exams-api';
import { getExamSettings, saveExamSettings } from '../api/exam-settings-api';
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
  const api = useMemo(() => createExamsApi(), []);
  const training = useMemo(() => createTrainingApi(), []);
  const [config, setConfig] = useState<Configuration>({
    checkpoints: null,
    preview: null,
    bank: null,
    error: null,
  });
  const [totalMinutes, setTotalMinutes] = useState(15);
  const [passingGrade, setPassingGrade] = useState(7.0);
  const [maxAttempts, setMaxAttempts] = useState<string>('');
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
    async () => {
      // Un currículo legacy inválido no debe ocultar los checkpoints pendientes.
      const [checkpoints, preview, bank, settingsRes] = await Promise.allSettled([
        api.getCheckpoints(documentId),
        api.getPreview(documentId),
        training.getCurriculum(documentId).then((response) => {
          if (response.data.document.id !== documentId)
            throw new ApiError('contract');
          return response.data.quizzes;
        }),
        getExamSettings(documentId),
      ]);
      const failure = [checkpoints, preview, bank].find(
        (result) => result.status === 'rejected',
      );
      return {
        checkpoints:
          checkpoints.status === 'fulfilled' ? checkpoints.value : null,
        preview: preview.status === 'fulfilled' ? preview.value : null,
        bank: bank.status === 'fulfilled' ? bank.value : null,
        settings:
          settingsRes.status === 'fulfilled' ? settingsRes.value : null,
        error: failure?.status === 'rejected' ? asError(failure.reason) : null,
      };
    },
    [api, training, documentId],
  );

  useEffect(() => {
    let cancelled = false;
    void load()
      .then((value) => {
        if (!cancelled) {
          setConfig(value);
          if (value.settings) {
            setTotalMinutes(value.settings.totalDurationMinutes);
            setPassingGrade(value.settings.passingGrade);
            setMaxAttempts(
              value.settings.maxAttempts === null
                ? ''
                : String(value.settings.maxAttempts),
            );
          }
          setLoadedVersion({ value: contentVersion });
          setLoading(false);
          setSaving(false);
        }
      })
      .catch((err: unknown) => {
        console.error('[ExamConfiguration load]', err);
        if (!cancelled) {
          setConfig((prev) => ({
            ...prev,
            error: err instanceof ApiError ? err : new ApiError('network'),
          }));
          setLoading(false);
          setSaving(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [load, contentVersion, request]);

  async function save(
    action: (signal: AbortSignal) => Promise<void>,
    allowOnError = false,
  ) {
    if (
      flight.current ||
      disabled ||
      loading ||
      (!allowOnError && (config.error || writeError))
    )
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
      const refreshed = await load();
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
      console.error('[ExamConfiguration save]', failure);
      if (!abort.signal.aborted) {
        setWriteError(asError(failure));
        setNotice(
          saved
            ? 'El guardado fue confirmado, pero la actualización falló.'
            : failure instanceof Error && !(failure instanceof ApiError)
              ? `Error interno: ${failure.message}`
              : 'No se confirmó el guardado. Actualiza la configuración antes de volver a guardar.',
        );
      }
    } finally {
      if (flight.current === abort) flight.current = null;
      if (!abort.signal.aborted) setSaving(false);
    }
  }
  const generalLocked = disabled || loading || saving;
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
      className="mt-5 space-y-4 rounded-2xl border-2 border-atento-primary bg-white p-5 shadow-[4px_4px_0px_#0F172A] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
    >
      <h3 id="exam-config-title" className="text-xl font-black">
        Configuración del examen final
      </h3>
      <p className="text-sm text-slate-600 dark:text-slate-300">
        Configura los parámetros generales del examen (tiempo total, nota mínima e intentos).
        Al guardar, el tiempo se distribuye automáticamente entre todas las preguntas generadas por la IA para habilitar el examen de inmediato.
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void save(
            async (signal) => {
              await saveExamSettings(
                documentId,
                {
                  totalDurationMinutes: Math.max(1, Math.min(240, Math.round(totalMinutes))),
                  passingGrade: Math.max(1, Math.min(10, Number(passingGrade))),
                  maxAttempts: maxAttempts.trim() === '' ? null : Math.max(1, Math.min(20, Number(maxAttempts))),
                },
                signal,
              );
            },
            true,
          );
        }}
        className="grid grid-cols-1 gap-3 rounded-xl border-2 border-slate-200 bg-slate-50 p-4 sm:grid-cols-4 sm:items-end dark:border-slate-700 dark:bg-slate-800/70"
      >
        <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
          Tiempo total (minutos)
          <input
            type="number"
            min={1}
            max={240}
            required
            disabled={generalLocked}
            value={totalMinutes}
            onChange={(e) => setTotalMinutes(Number(e.target.value))}
            className="mt-1 w-full rounded-lg border-2 border-atento-primary bg-white px-3 py-2 text-sm font-semibold text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
          />
        </label>
        <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
          Nota mínima (1.0 - 10.0)
          <input
            type="number"
            min={1}
            max={10}
            step={0.5}
            required
            disabled={generalLocked}
            value={passingGrade}
            onChange={(e) => setPassingGrade(Number(e.target.value))}
            className="mt-1 w-full rounded-lg border-2 border-atento-primary bg-white px-3 py-2 text-sm font-semibold text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
          />
        </label>
        <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
          Máximo de intentos (vacío = ilimitado)
          <input
            type="number"
            min={1}
            max={20}
            placeholder="Ilimitados"
            disabled={generalLocked}
            value={maxAttempts}
            onChange={(e) => setMaxAttempts(e.target.value)}
            className="mt-1 w-full rounded-lg border-2 border-atento-primary bg-white px-3 py-2 text-sm font-semibold text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
          />
        </label>
        <button
          type="submit"
          disabled={generalLocked}
          className="inline-flex min-h-10 items-center justify-center rounded-lg border-2 border-atento-primary bg-[#E85A2A] px-4 text-xs font-bold text-white shadow-[2px_2px_0px_#0F172A] transition hover:opacity-95 disabled:opacity-50"
        >
          {saving ? 'Guardando…' : 'Guardar configuración general'}
        </button>
      </form>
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
