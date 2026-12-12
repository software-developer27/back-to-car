// Meter chips, pill, sheet and the Other dialog (R32–R35).
import { useState } from 'react';
import { tu as t } from '../../data/content';
import { useRt } from '../../state/context';
import { endFromMinutes, parseOther } from '../../engine/meter';
import { fmtTime } from '../../engine/format';
import { Button } from './Button';
import { ClockIcon } from './Icons';
import { Sheet, useBackClose } from './Sheet';

const CHIPS = [
  { min: 30, key: 'meter.chip.30' },
  { min: 60, key: 'meter.chip.60' },
  { min: 120, key: 'meter.chip.120' },
] as const;

function Chip({ label, onClick, active = false }: { label: string; onClick: () => void; active?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`min-h-[48px] min-w-[64px] rounded-full border-2 px-4 text-[17px] font-semibold ${
        active ? 'border-accent bg-accent text-on-accent' : 'border-edge text-ink active:bg-accent-soft'
      }`}
    >
      {label}
    </button>
  );
}

export function MeterChips({ withClear = false }: { withClear?: boolean }) {
  const rt = useRt();
  const [other, setOther] = useState(false);
  const end = rt.engine.meterEnd();
  return (
    <div className="flex flex-wrap gap-2">
      {CHIPS.map((c) => (
        <Chip key={c.min} label={t(c.key)} onClick={() => rt.setMeter(endFromMinutes(rt.clock.now(), c.min))} />
      ))}
      <Chip label={t('meter.chip.other')} onClick={() => setOther(true)} />
      {withClear && end !== null && <Chip label={t('meter.clear')} onClick={() => rt.setMeter(null)} />}
      <OtherDialog open={other} onClose={() => setOther(false)} />
    </div>
  );
}

export function OtherDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const rt = useRt();
  const [kind, setKind] = useState<'minutes' | 'end'>('minutes');
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  useBackClose(open, onClose);
  if (!open) return null;
  const submit = () => {
    const r = parseOther({ kind, value }, rt.clock.now());
    if ('error' in r) setError(t(r.error));
    else {
      rt.setMeter(r.end);
      setValue('');
      setError(null);
      onClose();
    }
  };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-5" role="dialog" aria-modal="true" aria-label={t('meter.other.title')}>
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <form
        className="relative flex w-full max-w-[420px] flex-col gap-4 rounded-3xl bg-paper p-5 shadow-xl"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <h2 className="text-xl font-semibold">{t('meter.other.title')}</h2>
        <div className="grid grid-cols-2 gap-1 rounded-2xl border border-line p-1" role="radiogroup">
          {(['minutes', 'end'] as const).map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={kind === k}
              onClick={() => {
                setKind(k);
                setError(null);
              }}
              className={`min-h-[48px] rounded-xl font-semibold ${kind === k ? 'bg-accent text-on-accent' : 'text-ink'}`}
            >
              {t(k === 'minutes' ? 'meter.other.minutes' : 'meter.other.endTime')}
            </button>
          ))}
        </div>
        <label className="flex flex-col gap-1">
          <span className="text-muted">{t(kind === 'minutes' ? 'meter.other.minutesLabel' : 'meter.other.endLabel')}</span>
          <input
            autoFocus
            inputMode={kind === 'minutes' ? 'numeric' : 'text'}
            type={kind === 'minutes' ? 'number' : 'time'}
            min={kind === 'minutes' ? 1 : undefined}
            max={kind === 'minutes' ? 1440 : undefined}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="tnum min-h-[56px] rounded-xl border-2 border-edge bg-card px-4 text-[22px] text-ink"
            aria-invalid={!!error}
          />
        </label>
        {error && (
          <p role="alert" className="text-warn">
            {error}
          </p>
        )}
        <div className="flex flex-col gap-2">
          <Button type="submit">{t('meter.other.set')}</Button>
          <Button variant="quiet" onClick={onClose}>
            {t('meter.other.cancel')}
          </Button>
        </div>
      </form>
    </div>
  );
}

/** Countdown, end time and Remind me, or the chips when no meter is set (Car saved, meter sheet). */
export function MeterBlock({ showChipsWhenEmpty = true }: { showChipsWhenEmpty?: boolean }) {
  const rt = useRt();
  const v = rt.engine.meterView();
  if (v.end === null) {
    return showChipsWhenEmpty ? (
      <div className="flex flex-col gap-2">
        <p className="text-muted">{t('saving.meterLabel')}</p>
        <MeterChips />
      </div>
    ) : null;
  }
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-line bg-card p-4">
      <div className="flex items-baseline justify-between gap-3">
        <p className={`tnum text-[22px] font-semibold ${v.pill.warn ? 'text-warn' : ''}`}>{t(v.pill.key, v.pill.vars)}</p>
        <p className="tnum text-muted">{t('meter.ends', { time: fmtTime(v.end) })}</p>
      </div>
      {v.remind === 'button' && (
        <Button variant="secondary" onClick={() => rt.send('remind')}>
          {t('meter.remind.button')}
        </Button>
      )}
      {v.remind === 'made' && <p className="text-muted">{t('meter.remind.made', { time: fmtTime(v.end) })}</p>}
      {v.remind === 'tooLate' && <p className="text-muted">{t('meter.remind.tooLate')}</p>}
      {v.note && <p>{t(v.note.key, v.note.vars)}</p>}
    </div>
  );
}

export function MeterPill({ onOpen }: { onOpen: () => void }) {
  const rt = useRt();
  const v = rt.engine.meterView();
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${t('a11y.meter')}: ${t(v.pill.key, v.pill.vars)}`}
      className={`tnum inline-flex min-h-[44px] items-center gap-2 rounded-full border-2 px-4 text-[17px] font-semibold ${
        v.pill.warn ? 'border-warn text-warn' : v.end === null ? 'border-line text-muted' : 'border-edge text-ink'
      }`}
    >
      <ClockIcon />
      {t(v.pill.key, v.pill.vars)}
    </button>
  );
}

export function MeterSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} title={t('meter.sheet.title')} closeLabel="menu.close" onClose={onClose}>
      <MeterBlock showChipsWhenEmpty={false} />
      <MeterChips withClear />
      <div className="h-2" />
    </Sheet>
  );
}
