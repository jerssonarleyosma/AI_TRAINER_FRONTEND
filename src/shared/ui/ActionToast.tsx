import { useEffect } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';

export interface ToastFeedback {
  id: number;
  tone: 'success' | 'error';
  text: string;
}

interface ActionToastProps {
  toast: ToastFeedback | null;
  onDismiss: () => void;
  durationMs?: number;
}

export function ActionToast({
  toast,
  onDismiss,
  durationMs = 3500,
}: ActionToastProps) {
  useEffect(() => {
    if (!toast) return;
    const ms = toast.tone === 'error' ? Math.max(durationMs, 6500) : durationMs;
    const timer = window.setTimeout(onDismiss, ms);
    return () => window.clearTimeout(timer);
  }, [toast, onDismiss, durationMs]);

  if (!toast) return null;

  const isSuccess = toast.tone === 'success';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed right-4 bottom-12 z-50 flex max-w-sm items-center gap-2.5 rounded-xl border-2 px-3.5 py-2.5 text-xs font-bold shadow-[4px_4px_0px_#0F172A] transition-all ${
        isSuccess
          ? 'border-atento-primary bg-white text-slate-900 dark:border-emerald-500/60 dark:bg-slate-900 dark:text-slate-100'
          : 'border-red-600 bg-red-50 text-red-900 dark:border-red-500 dark:bg-red-950 dark:text-red-100'
      }`}
    >
      {isSuccess ? (
        <CheckCircle2
          className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
          aria-hidden
        />
      ) : (
        <AlertCircle
          className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400"
          aria-hidden
        />
      )}
      <span className="flex-1">{toast.text}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Cerrar notificación"
        className="rounded p-0.5 text-slate-500 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:bg-slate-800"
      >
        <X className="h-3.5 w-3.5" aria-hidden />
      </button>
    </div>
  );
}
