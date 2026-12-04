import { useId, type InputHTMLAttributes } from 'react';

type TextFieldProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'children'
> & {
  label: string;
  hint?: string;
  error?: string;
};

export function TextField({
  label,
  hint,
  error,
  id,
  className = '',
  'aria-describedby': describedBy,
  'aria-invalid': invalid,
  ...props
}: TextFieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const descriptionIds = [
    describedBy,
    hint ? `${inputId}-hint` : undefined,
    error ? `${inputId}-error` : undefined,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="space-y-2">
      <label
        htmlFor={inputId}
        className="block font-mono text-xs font-bold uppercase tracking-[0.08em] text-[#0F172A]"
      >
        {label}
      </label>
      {hint && (
        <p id={`${inputId}-hint`} className="text-sm text-text-secondary">
          {hint}
        </p>
      )}
      <input
        {...props}
        id={inputId}
        aria-describedby={descriptionIds || undefined}
        aria-invalid={error ? true : invalid}
        className={`min-h-11 w-full rounded-xl border-2 bg-white px-3 py-3 text-[#0F172A] shadow-[2px_2px_0px_#0F172A] outline-none placeholder:text-[#526177] focus:border-[#0F172A] focus:shadow-[3px_3px_0px_#38BDF8] disabled:cursor-not-allowed disabled:bg-[#F4F7FB] ${error ? 'border-[#DC2626] shadow-[3px_3px_0px_#DC2626] focus:shadow-[3px_3px_0px_#DC2626]' : 'border-[#0F172A]'} ${className}`}
      />
      {error && (
        <p
          id={`${inputId}-error`}
          className="rounded-lg border-2 border-[#0F172A] bg-[#FEE2E2] px-3 py-2 font-mono text-xs font-bold text-[#DC2626]"
        >
          {error}
        </p>
      )}
    </div>
  );
}
