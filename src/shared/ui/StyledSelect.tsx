import { ChevronDown } from 'lucide-react';
import type { SelectHTMLAttributes } from 'react';

interface StyledSelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  wrapperClassName?: string;
}

export function StyledSelect({
  wrapperClassName = '',
  className = '',
  children,
  ...props
}: StyledSelectProps) {
  return (
    <div className={`relative inline-flex items-center ${wrapperClassName}`}>
      <select
        {...props}
        className={`w-full cursor-pointer appearance-none rounded-lg border-2 border-slate-300 bg-white py-1.5 pr-8 pl-3 text-xs font-bold text-slate-800 transition hover:border-slate-400 focus:border-[#0D448C] focus:ring-2 focus:ring-[#0D448C]/20 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-slate-500 ${className}`}
      >
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-slate-500 dark:text-slate-400"
        aria-hidden
      />
    </div>
  );
}
