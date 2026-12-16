import type { ButtonHTMLAttributes } from 'react';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  pending?: boolean;
};

export function Button({
  pending = false,
  disabled,
  children,
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      type={type}
      disabled={disabled || pending}
      aria-busy={pending}
      className={`inline-flex gap-2 min-h-11 items-center justify-center rounded-lg bg-atento-secondary px-4 py-3 font-medium text-surface hover:bg-atento-primary active:bg-atento-complementary disabled:cursor-not-allowed disabled:bg-background disabled:text-text-secondary ${className} dark:text-white`}
    >
      {pending ? 'Procesando…' : children}
    </button>
  );
}
