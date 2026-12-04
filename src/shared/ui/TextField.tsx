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
      <label htmlFor={inputId} className="block font-medium">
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
        className={`min-h-11 w-full rounded-lg border bg-surface px-3 py-3 text-atento-primary placeholder:text-text-secondary disabled:cursor-not-allowed disabled:bg-background ${error ? 'border-error' : 'border-atento-secondary'} ${className}`}
      />
      {error && (
        <p id={`${inputId}-error`} className="text-sm font-medium text-error">
          {error}
        </p>
      )}
    </div>
  );
}
