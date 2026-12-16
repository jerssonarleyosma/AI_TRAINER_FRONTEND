import { useEffect, useRef, useState } from 'react';
import { BookOpen, Search } from 'lucide-react';
import { useNavigate } from 'react-router';
import type { TrainingDocument } from '../../features/training/api/contracts';

type QuickSearchProps = {
  documents: TrainingDocument[];
};

export function QuickSearch({ documents }: QuickSearchProps) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const normalized = query.trim().toLocaleLowerCase('es');
  const matches = normalized
    ? documents.filter((doc) =>
        `${doc.title} ${doc.campaign} ${doc.description ?? ''}`
          .toLocaleLowerCase('es')
          .includes(normalized),
      )
    : documents;
  const visibleMatches = matches.slice(0, 6);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      } else if (event.key === 'Escape' && open) {
        setOpen(false);
        inputRef.current?.blur();
      }
    }

    function handlePointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('pointerdown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [open]);

  function selectDocument(id: string) {
    setOpen(false);
    setQuery('');
    void navigate(`/training/modules?documentId=${id}`);
  }

  return (
    <div ref={containerRef} className="relative hidden w-32 min-w-0 shrink-0 md:block lg:w-40 xl:w-56">
      <div className="flex h-9 items-center gap-2 rounded-lg border-2 border-atento-primary bg-[#F4F7FB] px-2.5 focus-within:bg-white focus-within:ring-2 focus-within:ring-atento-secondary/30 dark:border-slate-600 dark:bg-slate-800 dark:focus-within:bg-slate-900">
        <Search className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" aria-hidden />
        <input
          ref={inputRef}
          type="search"
          value={query}
          aria-label="Buscar módulos, lecciones o temas"
          placeholder="Buscar módulos, lecciones o temas..."
          onFocus={() => setOpen(true)}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && visibleMatches[0]) {
              event.preventDefault();
              selectDocument(visibleMatches[0].id);
            }
          }}
          className="w-full min-w-0 truncate bg-transparent text-xs font-medium text-slate-900 placeholder:text-slate-500 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-400"
        />
        <kbd className="hidden shrink-0 rounded border border-atento-primary/30 bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold text-text-secondary xl:inline-block">
          Ctrl K
        </kbd>
      </div>

      {open && (
        <div
          role="listbox"
          aria-label="Módulos publicados disponibles"
          className="absolute left-0 right-0 top-11 z-40 overflow-hidden rounded-xl border-2 border-atento-primary bg-white p-1.5 shadow-[4px_4px_0px_#0F172A]"
        >
          {visibleMatches.length === 0 ? (
            <p className="px-3 py-2 text-xs text-text-secondary">
              {documents.length === 0
                ? 'No hay módulos publicados disponibles.'
                : 'Sin coincidencias para tu búsqueda.'}
            </p>
          ) : (
            visibleMatches.map((doc) => (
              <button
                key={doc.id}
                type="button"
                role="option"
                aria-selected={false}
                onClick={() => selectDocument(doc.id)}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition hover:bg-atento-accent/60"
              >
                <BookOpen
                  className="h-4 w-4 shrink-0 text-[#F26430]"
                  aria-hidden
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-bold text-atento-primary">
                    {doc.title}
                  </span>
                  <span className="block truncate font-mono text-[10px] text-text-secondary">
                    {doc.campaign}
                  </span>
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
