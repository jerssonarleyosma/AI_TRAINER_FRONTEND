import { useState } from 'react';
import { Bot, Clock, LockOpen, Plus, Save, Trash2 } from 'lucide-react';
import { StyledSelect } from '../../../shared/ui/StyledSelect';
import type { TrainingDocument } from '../../training/api/contracts';
import type { ComputedCalendarDay } from '../api/contracts';

interface CohortDayEditorCardProps {
  day: ComputedCalendarDay;
  publishedDocs: TrainingDocument[];
  onToggleAi: (dayId: string, nextValue: boolean) => Promise<void>;
  onToggleFuture: (dayId: string, nextValue: boolean) => Promise<void>;
  onUpdateMeta: (
    dayId: string,
    patch: {
      title: string;
      startTime: string;
      endTime: string;
      notes: string | null;
    },
  ) => Promise<void>;
  onAddItem: (dayId: string, documentId: string, order: number) => Promise<void>;
  onRemoveItem: (dayId: string, itemId: string) => Promise<void>;
}

export function CohortDayEditorCard({
  day,
  publishedDocs,
  onToggleAi,
  onToggleFuture,
  onUpdateMeta,
  onAddItem,
  onRemoveItem,
}: CohortDayEditorCardProps) {
  const [title, setTitle] = useState(day.title);
  const [startTime, setStartTime] = useState(day.startTime.slice(0, 5));
  const [endTime, setEndTime] = useState(day.endTime.slice(0, 5));
  const [notes, setNotes] = useState(day.notes ?? '');
  const [selectedDocId, setSelectedDocId] = useState('');
  const [savingMeta, setSavingMeta] = useState(false);

  const availableDocs = publishedDocs.filter(
    (doc) =>
      doc.status === 'published' &&
      !day.items.some((item) => item.documentId === doc.id),
  );

  async function handleSaveMeta() {
    setSavingMeta(true);
    try {
      await onUpdateMeta(day.id, {
        title: title.trim() || `Día ${day.dayNumber}`,
        startTime,
        endTime,
        notes: notes.trim() || null,
      });
    } finally {
      setSavingMeta(false);
    }
  }

  return (
    <article className="rounded-2xl border-2 border-atento-primary bg-white p-4 shadow-[4px_4px_0px_#0F172A] dark:border-slate-700 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-700">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-[#0D448C] px-2.5 py-1 font-mono text-xs font-black text-white">
            Día {day.dayNumber}
          </span>
          <span className="font-mono text-xs font-bold text-slate-700 dark:text-slate-200">
            {day.scheduledDate}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label
            title="Actívalo si no estarás en vivo ese día y quieres que el asesor estudie con el Tutor IA."
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <input
              type="checkbox"
              checked={day.isAiEnabled}
              onChange={(e) => void onToggleAi(day.id, e.target.checked)}
              className="h-4 w-4 accent-[#E85A2A]"
            />
            <Bot className="h-3.5 w-3.5 text-[#E85A2A]" aria-hidden />
            <span>Modo Autónomo IA</span>
          </label>

          <label
            title="Permite abrir este día antes de su fecha programada (siempre respetando haber aprobado el día anterior)."
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <input
              type="checkbox"
              checked={day.isFutureUnlocked}
              onChange={(e) => void onToggleFuture(day.id, e.target.checked)}
              className="h-4 w-4 accent-[#0D448C]"
            />
            <LockOpen className="h-3.5 w-3.5 text-[#0D448C] dark:text-blue-400" aria-hidden />
            <span>Acceso anticipado</span>
          </label>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-12">
        <label className="flex flex-col gap-1 md:col-span-4">
          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
            Título del día
          </span>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ej. Inducción y herramientas"
            className="rounded-lg border-2 border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
          />
        </label>

        <label className="flex flex-col gap-1 md:col-span-2">
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 dark:text-slate-400">
            <Clock className="h-3 w-3" aria-hidden /> Inicio
          </span>
          <input
            type="time"
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            className="rounded-lg border-2 border-slate-300 bg-white px-2 py-1.5 text-xs font-bold text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
          />
        </label>

        <label className="flex flex-col gap-1 md:col-span-2">
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 dark:text-slate-400">
            <Clock className="h-3 w-3" aria-hidden /> Fin
          </span>
          <input
            type="time"
            value={endTime}
            onChange={(e) => setEndTime(e.target.value)}
            className="rounded-lg border-2 border-slate-300 bg-white px-2 py-1.5 text-xs font-bold text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
          />
        </label>

        <label className="flex flex-col gap-1 md:col-span-4">
          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
            Notas / instrucciones del formador
          </span>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Opcional"
            className="rounded-lg border-2 border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
          />
        </label>
      </div>

      <div className="mt-2.5 flex justify-end">
        <button
          type="button"
          disabled={savingMeta}
          onClick={() => void handleSaveMeta()}
          className="inline-flex items-center gap-1.5 rounded-lg border-2 border-atento-primary bg-[#0D448C] px-3.5 py-1.5 text-xs font-bold text-white shadow-[2px_2px_0px_#0F172A] disabled:opacity-60"
        >
          <Save className="h-3.5 w-3.5" aria-hidden />
          <span>{savingMeta ? 'Guardando...' : 'Guardar cambios del día'}</span>
        </button>
      </div>

      <div className="mt-4 border-t border-slate-200 pt-3 dark:border-slate-700">
        <p className="mb-2 text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
          Cursos asignados a este día ({day.items.length})
        </p>

        {day.items.length === 0 ? (
          <p className="mb-2 text-xs text-slate-500 dark:text-slate-400">
            No hay cursos vinculados todavía. Selecciona un curso publicado abajo.
          </p>
        ) : (
          <div className="mb-3 space-y-1.5">
            {day.items.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800/70"
              >
                <span className="font-bold text-slate-800 dark:text-slate-100">
                  {item.itemOrder}. {item.documentTitle}
                </span>
                <button
                  type="button"
                  onClick={() => void onRemoveItem(day.id, item.id)}
                  aria-label={`Quitar ${item.documentTitle}`}
                  className="text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-center gap-2">
          <StyledSelect
            aria-label={`Agregar curso publicado al Día ${day.dayNumber}`}
            value={selectedDocId}
            onChange={(e) => setSelectedDocId(e.target.value)}
            wrapperClassName="min-w-0 flex-1"
          >
            <option value="">Agregar curso publicado a este día...</option>
            {availableDocs.map((doc) => (
              <option key={doc.id} value={doc.id}>
                {doc.title} ({doc.campaign})
              </option>
            ))}
          </StyledSelect>
          <button
            type="button"
            disabled={!selectedDocId}
            onClick={() => {
              if (!selectedDocId) return;
              const nextOrder = day.items.length + 1;
              setSelectedDocId('');
              void onAddItem(day.id, selectedDocId, nextOrder);
            }}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border-2 border-atento-primary bg-[#E85A2A] px-3 py-1.5 text-xs font-bold text-white shadow-[2px_2px_0px_#0F172A] disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden />
            <span>Vincular</span>
          </button>
        </div>
      </div>
    </article>
  );
}
