// Test panel (3b, R44): live numbers, fix dots, one Copy line. Stores nothing.
import { useState, type Ref } from 'react';
import { tu as t } from '../../data/content';
import { useRt } from '../../state/context';
import { toLocal } from '../../engine/geo';

export function TestPanel({ ref }: { ref?: Ref<HTMLElement> }) {
  const rt = useRt();
  const e = rt.engine;
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  const [failedLine, setFailedLine] = useState('');
  const values = e.panel();
  const sv = e.savingView();
  const copy = async () => {
    const line = e.copyLine();
    try {
      await navigator.clipboard.writeText(line);
      setStatus('copied');
    } catch {
      setFailedLine(line);
      setStatus('failed');
    }
  };
  return (
    <section ref={ref} className="max-h-[30dvh] shrink-0 overflow-y-auto border-t border-line bg-card px-3 py-2 font-mono text-[13px] leading-tight" aria-label={t('testing.panel')}>
      <div className="flex flex-wrap items-start gap-3">
        {/* Wraps instead of fixed columns, so nothing overprints at large text. */}
        <dl className="flex min-w-[10rem] flex-1 flex-wrap gap-x-4 gap-y-0.5">
          {values.map(([k, v]) => (
            <div key={k} className="flex min-w-0 max-w-full gap-1">
              <dt className="text-muted">{k}</dt>
              <dd className="tnum min-w-0 break-all">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-col items-end gap-2">
          <button type="button" onClick={copy} aria-label={t('a11y.copy')} className="min-h-[44px] rounded-xl border-2 border-accent-text px-3 font-sans font-semibold text-accent-text">
            {t('panel.copy')}
          </button>
          {sv && sv.estimate && <FixDots />}
        </div>
      </div>
      {status === 'copied' && <p className="mt-1 font-sans">{t('panel.copied')}</p>}
      {status === 'failed' && (
        <div className="mt-1 flex flex-col gap-1 font-sans">
          <p>{t('panel.copyFailed')}</p>
          <textarea readOnly value={failedLine} className="h-16 w-full rounded border border-edge bg-paper p-1 font-mono text-xs" onFocus={(ev) => ev.target.select()} />
        </div>
      )}
    </section>
  );
}

/** 160 × 160 px, 50 m from centre to edge, centred on the estimate (3b, borrowed part 3). */
function FixDots() {
  const rt = useRt();
  const sv = rt.engine.savingView()!;
  const est = sv.estimate!;
  const s = 80 / 50;
  const clamp = (x: number, y: number) => {
    const r = Math.hypot(x, y);
    return r > 50 ? [(x / r) * 50, (y / r) * 50] : [x, y];
  };
  return (
    <svg width={160} height={160} viewBox="-80 -80 160 160" className="rounded border border-line bg-paper" aria-hidden="true">
      <circle r={10 * s} fill="none" stroke="var(--ink)" strokeDasharray="3 3" />
      <circle r={Math.min(80, est.acc * s)} fill="none" stroke="var(--accent)" strokeWidth={1.5} />
      {sv.dots.map((d, i) => {
        const p = toLocal(est, d);
        const [x, y] = clamp(p.x, p.y);
        return <circle key={i} cx={x * s} cy={-y * s} r={2} fill={d.used ? 'var(--ink)' : 'none'} stroke="var(--ink)" strokeWidth={0.8} />;
      })}
    </svg>
  );
}
