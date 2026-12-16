const teamMembers = ['Jersson Osma', 'Federico Aldana', 'Juan Avendaño'];

export function AppFooter() {
  return (
    <footer className="shrink-0 border-t-2 border-atento-primary bg-atento-secondary px-6 py-2.5 text-white dark:bg-[#0F2A5C]">
      <div className="mx-auto flex w-full flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium text-atento-accent">
          <span className="font-bold text-white">E-learning</span>{' '}
          <span className="font-bold text-[#FDBA9A]">Solutions</span> · AI
          Trainer — Plataforma de entrenamiento
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#BFDBFE]">
            Equipo:
          </span>
          <ul
            className="flex flex-wrap items-center gap-1.5"
            aria-label="Integrantes del equipo"
          >
            {teamMembers.map((name) => (
              <li
                key={name}
                className="rounded-full border border-atento-primary bg-white px-2.5 py-0.5 text-xs font-bold text-atento-primary shadow-[1px_1px_0px_#0F172A]"
              >
                {name}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
