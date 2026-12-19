import { useState } from 'react';
import { AlertTriangle, CheckSquare, Search, UserPlus } from 'lucide-react';
import type { AdvisorProgressSummary, Cohort, DirectoryUser } from '../api/contracts';
import { CohortProgressTable } from './CohortProgressTable';

interface CohortAdvisorsPanelProps {
  cohort: Cohort;
  allAdvisors: DirectoryUser[];
  enrolledAdvisors: AdvisorProgressSummary[];
  onBulkEnroll: (asesorIds: string[], entryDate?: string) => Promise<void>;
  onCreateAdvisor: (input: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
  }) => Promise<void>;
}

function formatUser(user: DirectoryUser): string {
  const full = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
  return full || user.id.slice(0, 8);
}

export function CohortAdvisorsPanel({
  cohort,
  allAdvisors,
  enrolledAdvisors,
  onBulkEnroll,
  onCreateAdvisor,
}: CohortAdvisorsPanelProps) {
  const todayBogota = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
  }).format(new Date());

  const [query, setQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [entryDate, setEntryDate] = useState(todayBogota);
  const [enrolling, setEnrolling] = useState(false);

  const [showCreate, setShowCreate] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [creating, setCreating] = useState(false);

  const enrolledSet = new Set(enrolledAdvisors.map((a) => a.asesorId));
  const availableAdvisors = allAdvisors.filter((a) => !enrolledSet.has(a.id));
  const filteredAvailable = availableAdvisors.filter((a) =>
    formatUser(a).toLowerCase().includes(query.trim().toLowerCase()),
  );

  const isLateEntry = Boolean(entryDate && entryDate > cohort.startDate);

  function toggleOne(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function selectAllVisible() {
    const visibleIds = filteredAvailable.map((a) => a.id);
    const allSelected =
      visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  }

  async function handleEnrollSelected() {
    if (selectedIds.length === 0) return;
    setEnrolling(true);
    try {
      await onBulkEnroll(selectedIds, entryDate || undefined);
      setSelectedIds([]);
    } finally {
      setEnrolling(false);
    }
  }

  async function handleCreateNewAdvisor(event: React.FormEvent) {
    event.preventDefault();
    if (!firstName.trim() || !lastName.trim() || !email.trim() || password.length < 8) {
      return;
    }
    setCreating(true);
    try {
      await onCreateAdvisor({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        password,
      });
      setFirstName('');
      setLastName('');
      setEmail('');
      setPassword('');
      setShowCreate(false);
    } finally {
      setCreating(false);
    }
  }

  const advisorNameById = new Map(allAdvisors.map((a) => [a.id, formatUser(a)]));
  const resolvedEnrolled = enrolledAdvisors.map((row) => ({
    ...row,
    asesorName: advisorNameById.get(row.asesorId) ?? row.asesorName,
  }));

  return (
    <div className="space-y-4">
      <div className="rounded-xl border-2 border-atento-primary bg-white p-4 shadow-[3px_3px_0px_#0F172A] dark:border-slate-700 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-black text-slate-900 dark:text-slate-100">
              Inscribir asesores a {cohort.name}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Selecciona uno, varios o todos los asesores disponibles ({availableAdvisors.length} sin inscribir).
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCreate((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg border-2 border-atento-primary bg-[#0D448C] px-3 py-1.5 text-xs font-bold text-white"
          >
            <UserPlus className="h-3.5 w-3.5" aria-hidden />
            <span>{showCreate ? 'Cerrar formulario' : '+ Crear asesor nuevo'}</span>
          </button>
        </div>

        {showCreate && (
          <form
            onSubmit={(e) => void handleCreateNewAdvisor(e)}
            className="mt-3 grid grid-cols-1 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/60 md:grid-cols-12"
          >
            <input
              type="text"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder="Nombre"
              required
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 md:col-span-2"
            />
            <input
              type="text"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder="Apellido"
              required
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 md:col-span-2"
            />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="correo@empresa.com"
              required
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 md:col-span-3"
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Contraseña (mín. 8)"
              minLength={8}
              required
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 md:col-span-3"
            />
            <button
              type="submit"
              disabled={creating}
              className="rounded-lg border-2 border-atento-primary bg-[#E85A2A] px-3 py-1.5 text-xs font-bold text-white disabled:opacity-60 md:col-span-2"
            >
              {creating ? 'Creando...' : 'Crear asesor'}
            </button>
          </form>
        )}

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar asesor..."
                className="w-48 rounded-lg border-2 border-slate-300 bg-white py-1 pr-2.5 pl-8 text-xs text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
            <button
              type="button"
              onClick={selectAllVisible}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-800 hover:bg-slate-200 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            >
              <CheckSquare className="h-3.5 w-3.5" aria-hidden />
              <span>Seleccionar todos ({filteredAvailable.length})</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300">
              <span>Fecha ingreso:</span>
              <input
                type="date"
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
                className="rounded-lg border-2 border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
              />
            </label>
            <button
              type="button"
              disabled={selectedIds.length === 0 || enrolling}
              onClick={() => void handleEnrollSelected()}
              className="inline-flex items-center gap-1.5 rounded-lg border-2 border-atento-primary bg-[#E85A2A] px-3.5 py-1.5 text-xs font-bold text-white shadow-[2px_2px_0px_#0F172A] disabled:opacity-50"
            >
              <UserPlus className="h-3.5 w-3.5" aria-hidden />
              <span>
                {enrolling
                  ? 'Inscribiendo...'
                  : `Inscribir seleccionados (${selectedIds.length})`}
              </span>
            </button>
          </div>
        </div>

        {isLateEntry && (
          <div className="mt-2.5 flex items-center gap-2 rounded-lg border border-amber-400 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 dark:border-amber-600/60 dark:bg-amber-950/40 dark:text-amber-200">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden />
            <span>
              Fecha posterior al inicio del grupo ({cohort.startDate}): los asesores inscritos entrarán en{' '}
              <strong>Modo Nivelación (Catch-up)</strong>.
            </span>
          </div>
        )}

        <div className="mt-3 max-h-44 overflow-y-auto rounded-lg border border-slate-200 p-2 dark:border-slate-700">
          {filteredAvailable.length === 0 ? (
            <p className="p-2 text-center text-xs text-slate-500 dark:text-slate-400">
              No hay asesores pendientes por inscribir con ese filtro.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredAvailable.map((advisor) => {
                const checked = selectedIds.includes(advisor.id);
                return (
                  <label
                    key={advisor.id}
                    className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${checked
                      ? 'border-[#E85A2A] bg-orange-50 text-slate-900 dark:bg-orange-950/40 dark:text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                      }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleOne(advisor.id)}
                      className="h-3.5 w-3.5 accent-[#E85A2A]"
                    />
                    <span className="truncate">{formatUser(advisor)}</span>
                  </label>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <CohortProgressTable advisors={resolvedEnrolled} />
    </div>
  );
}
