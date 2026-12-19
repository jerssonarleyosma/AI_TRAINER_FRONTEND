import type { AdvisorProgressSummary } from '../api/contracts';

interface CohortProgressTableProps {
  advisors: AdvisorProgressSummary[];
}

const statusMeta: Record<
  AdvisorProgressSummary['status'],
  { label: string; className: string }
> = {
  up_to_date: {
    label: 'Al día',
    className:
      'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
  },
  catching_up: {
    label: 'Nivelándose',
    className:
      'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  },
  behind: {
    label: 'Atrasado',
    className: 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300',
  },
  completed: {
    label: 'Completado',
    className:
      'bg-blue-100 text-blue-900 dark:bg-blue-950/60 dark:text-blue-200',
  },
};

export function CohortProgressTable({ advisors }: CohortProgressTableProps) {
  return (
    <div className="overflow-x-auto rounded-2xl border-2 border-atento-primary bg-white shadow-[4px_4px_0px_#0F172A] dark:border-slate-700 dark:bg-slate-900">
      <div className="border-b border-slate-200 px-4 py-3 dark:border-slate-700">
        <h3 className="text-sm font-black uppercase tracking-wider text-slate-800 dark:text-slate-100">
          Tablero de Nivelación (Semáforo)
        </h3>
      </div>
      {advisors.length === 0 ? (
        <p className="p-4 text-sm text-slate-500 dark:text-slate-400">
          Aún no hay asesores inscritos en este grupo.
        </p>
      ) : (
        <table className="w-full min-w-[640px] text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
            <tr>
              <th className="px-4 py-2.5">Asesor</th>
              <th className="px-4 py-2.5">Fecha ingreso</th>
              <th className="px-4 py-2.5">Día actual</th>
              <th className="px-4 py-2.5">Por nivelar</th>
              <th className="px-4 py-2.5">Progreso</th>
              <th className="px-4 py-2.5">Estado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {advisors.map((row) => {
              const badge = statusMeta[row.status];
              return (
                <tr key={row.asesorId} className="text-slate-800 dark:text-slate-200">
                  <td className="px-4 py-2.5 font-bold">{row.asesorName}</td>
                  <td className="px-4 py-2.5 font-mono">{row.entryDate}</td>
                  <td className="px-4 py-2.5">Día {row.currentDayNumber}</td>
                  <td className="px-4 py-2.5 font-bold">
                    {row.pendingCatchupDays > 0
                      ? `${row.pendingCatchupDays} ${row.pendingCatchupDays === 1 ? 'día' : 'días'}`
                      : '0'}
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                        <div
                          className="h-full bg-[#E85A2A]"
                          style={{ width: `${row.progressPercent}%` }}
                        />
                      </div>
                      <span className="font-mono font-bold">{row.progressPercent}%</span>
                    </div>
                  </td>
                  <td className="px-4 py-2.5">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}
