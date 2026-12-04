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
      className={`rounded-xl border-2 border-[#0F172A] p-4 shadow-[3px_3px_0px_#0F172A] ${
        tone === 'error'
          ? 'bg-[#FEE2E2] text-[#0F172A]'
          : 'bg-[#DBEAFE] text-[#0F172A]'
      }`}
    >
      <p id={titleId} className="font-semibold">
        {title}
      </p>
      <div className="mt-2 text-sm leading-relaxed">{children}</div>
    </div>
  );
}
