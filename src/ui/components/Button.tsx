import type { ButtonHTMLAttributes, ReactNode } from 'react';

type Variant = 'primary' | 'secondary' | 'quiet';

const base =
  'inline-flex items-center justify-center gap-2 rounded-2xl font-semibold select-none transition-colors disabled:opacity-50 touch-manipulation';
const variants: Record<Variant, string> = {
  primary: 'bg-accent text-on-accent active:brightness-95',
  secondary: 'border-2 border-accent-text text-accent-text bg-transparent active:bg-accent-soft',
  quiet: 'text-accent-text bg-transparent active:bg-accent-soft',
};

export function Button({
  variant = 'primary',
  big = false,
  className = '',
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; big?: boolean; children: ReactNode }) {
  const size = big ? 'min-h-[64px] text-[22px] px-6' : 'min-h-[56px] text-lg px-5';
  return (
    <button type="button" className={`${base} ${variants[variant]} ${size} ${className}`} {...rest}>
      {children}
    </button>
  );
}

export function IconButton({ label, children, className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`inline-flex h-12 w-12 items-center justify-center rounded-full text-ink active:bg-accent-soft touch-manipulation ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
