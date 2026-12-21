import type { TrainingDocument } from '../api/contracts';

export const statusLabels: Record<TrainingDocument['status'], string> = {
  uploaded: 'Subido',
  processing: 'Procesando con IA…',
  ready: 'Listo para revisión',
  published: 'Publicado',
  error: 'Error',
};

export function statusStyle(status: TrainingDocument['status']): string {
  if (status === 'error') return 'bg-[#FEE2E2] text-[#DC2626]';
  if (status === 'ready') return 'bg-[#DBEAFE] text-atento-secondary';
  if (status === 'published') return 'bg-[#DCFCE7] text-[#166534]';
  if (status === 'processing') return 'bg-[#FFF1E9] text-[#B93812]';
  return 'bg-white text-atento-primary';
}
