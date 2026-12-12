import type { ReactNode } from 'react';
import { tu as t } from '../../data/content';
import { IconButton } from './Button';
import { BackIcon } from './Icons';
import { useBack } from '../overlays';

/** A page with an in-app Back that goes back in history, or replaces with `back` when there is none (section 2). */
export function Page({ title, children, back = '/' }: { title: string; children: ReactNode; back?: string }) {
  const goBack = useBack(back);
  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-[560px] flex-col bg-paper">
      <header className="safe-t sticky top-0 z-10 flex min-h-[56px] items-center gap-1 bg-paper px-2 pb-1">
        <IconButton label={t('a11y.back')} onClick={goBack}>
          <BackIcon />
        </IconButton>
        <h1 className="text-[22px] font-semibold">{title}</h1>
      </header>
      <main className="safe-b flex flex-1 flex-col gap-5 px-5 pb-24 pt-2">{children}</main>
    </div>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">{title}</h2>
      <div className="flex flex-col divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card">{children}</div>
    </section>
  );
}

export function Row({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-2 px-4 py-3">{children}</div>;
}

export function Toggle({ label, desc, checked, disabled, onChange }: { label: string; desc?: string; checked: boolean; disabled?: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="flex min-h-[56px] w-full items-center gap-4 px-4 py-3 text-left disabled:opacity-60"
    >
      <span className="flex flex-1 flex-col">
        <span>{label}</span>
        {desc && <span className="text-[15px] leading-snug text-muted">{desc}</span>}
      </span>
      <span className={`relative inline-flex h-8 w-14 shrink-0 rounded-full transition-colors ${checked ? 'bg-accent' : 'bg-edge'}`} aria-hidden="true">
        <span className={`absolute top-1 h-6 w-6 rounded-full bg-paper shadow transition-[left] ${checked ? 'left-7' : 'left-1'}`} />
      </span>
    </button>
  );
}

export function ChoiceRow<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1 rounded-2xl border border-line p-1">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`min-h-[48px] max-w-full flex-[1_0_auto] rounded-xl px-2 py-1 text-[16px] font-semibold leading-tight ${value === o.value ? 'bg-accent text-on-accent' : 'text-ink'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function LinkRow({ label, desc, onClick }: { label: string; desc?: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-[56px] w-full flex-col px-4 py-3 text-left active:bg-accent-soft">
      <span className="text-accent-text">{label}</span>
      {desc && <span className="text-[15px] leading-snug text-muted">{desc}</span>}
    </button>
  );
}
