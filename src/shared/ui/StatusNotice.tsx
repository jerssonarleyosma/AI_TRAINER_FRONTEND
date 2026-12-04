import { useId, type ReactNode } from 'react';

type StatusNoticeProps = {
  title: string;
  children: ReactNode;
  tone?: 'info' | 'error';
};

export function StatusNotice({
  title,
  children,
  tone = 'info',
}: StatusNoticeProps) {
  const titleId = useId();

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      aria-labelledby={titleId}
      className={`rounded-lg border p-4 ${
        tone === 'error'
          ? 'border-error bg-surface text-atento-primary'
          : 'border-atento-secondary bg-atento-accent text-atento-primary'
      }`}
    >
      <p id={titleId} className="font-semibold">
        {title}
      </p>
      <div className="mt-2 text-sm leading-relaxed">{children}</div>
    </div>
  );
}
