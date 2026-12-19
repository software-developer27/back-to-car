// Meter chips, pill, sheet and the Other dialog (R32–R35, revision 2).
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { tu as t } from '../../data/content';
import { useRt } from '../../state/context';
import { endFromMinutes, parseOther } from '../../engine/meter';
import { fmtTime } from '../../engine/format';
import { useOverlay } from '../overlays';
import { Button } from './Button';
import { BellIcon, ClockIcon } from './Icons';
import { Sheet } from './Sheet';

const CHIPS = [
  { min: 30, key: 'meter.chip.30' },
  { min: 60, key: 'meter.chip.60' },
  { min: 120, key: 'meter.chip.120' },
] as const;

/** A chip sets the meter (an action, not a toggle, so no pressed state). */
function Chip({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="min-h-[48px] min-w-[64px] rounded-full border-2 border-edge px-4 text-[17px] font-semibold text-ink active:bg-accent-soft">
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
  const ref = useOverlay<HTMLFormElement>(open, onClose);
  // Revision 4 (G9): however it was closed, it opens empty and without an old message.
  useEffect(() => {
    if (open) return;
    setValue('');
    setError(null);
  }, [open]);
  if (!open) return null;
  const submit = () => {
    const r = parseOther({ kind, value }, rt.clock.now());
    if ('error' in r) setError(t(r.error));
    else {
      rt.setMeter(r.end);
      onClose();
    }
  };
  // Revision 4 (G9): drawn outside the sheet it was opened from, so that sheet can be made inert.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-5">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <form
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={t('meter.other.title')}
        tabIndex={-1}
        noValidate // the app's own messages, not the browser's (R32)
        className="relative flex w-full max-w-[420px] flex-col gap-4 rounded-3xl bg-paper p-5 shadow-xl outline-none"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <h2 className="text-xl font-semibold">{t('meter.other.title')}</h2>
        <div className="grid grid-cols-2 gap-1 rounded-2xl border border-line p-1" role="radiogroup" aria-label={t('meter.other.title')}>
          {(['minutes', 'end'] as const).map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={kind === k}
              onClick={() => {
                setKind(k);
                setValue('');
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
            inputMode="numeric"
            type={kind === 'minutes' ? 'text' : 'time'}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="tnum min-h-[56px] rounded-xl border-2 border-edge bg-card px-4 text-[22px] text-ink"
            aria-invalid={!!error}
            aria-describedby={error ? 'meter-other-error' : undefined}
          />
        </label>
        {error && (
          <p id="meter-other-error" role="alert" className="text-warn">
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
    </div>,
    document.body,
  );
}

/** Countdown, end time and Add to calendar; or the chips when no meter is set. The R35 note shows in both cases. */
export function MeterBlock({ showChipsWhenEmpty = true }: { showChipsWhenEmpty?: boolean }) {
  const rt = useRt();
  const v = rt.engine.meterView();
  if (v.end === null) {
    return (
      <>
        {v.note && <p role="status">{t(v.note.key, v.note.vars)}</p>}
        {showChipsWhenEmpty && (
          <div className="flex flex-col gap-2">
            <p className="text-muted">{t('saving.meterLabel')}</p>
            <MeterChips />
          </div>
        )}
      </>
    );
  }
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-line bg-card p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className={`tnum text-[22px] font-semibold ${v.pill.warn ? 'text-warn' : ''}`}>{t(v.pill.key, v.pill.vars)}</p>
        {/* R33 revision 2: "Ended" once the meter has ended */}
        <p className="tnum text-muted">{t(v.ended ? 'meter.ended' : 'meter.ends', { time: fmtTime(v.end) })}</p>
      </div>
      {v.remind === 'button' && (
        <Button variant="secondary" onClick={() => rt.send('remind')}>
          {t('meter.remind.button')}
        </Button>
      )}
      {v.remind === 'made' && <p className="text-muted">{t('meter.remind.made', { time: fmtTime(v.end) })}</p>}
      {v.remind === 'tooLate' && <p className="text-muted">{t('meter.remind.tooLate')}</p>}
      {v.note && <p role="status">{t(v.note.key, v.note.vars)}</p>}
      <PushNote end={v.end} />
    </div>
  );
}

/** Revision 3 (R46): whether the closed-app alarm holds this meter. */
function PushNote({ end }: { end: number }) {
  const rt = useRt();
  const p = rt.push;
  if (!p || !rt.settings.pushAlarm || end <= rt.clock.now()) return null;
  if (p.failed) return <p className="text-warn">{t('meter.push.failed')}</p>;
  if (p.job && p.job.key.startsWith(`${end}|`)) return <p className="text-muted">{t('meter.push.set')}</p>;
  return null;
}

/** Revision 3 (your test note 2): the Time is up dialog, with sound and vibration until Stop (R33). */
export function AlarmDialog() {
  const rt = useRt();
  const a = rt.alarm;
  const ref = useOverlay(!!a, () => rt.stopAlarm());
  if (!a) return null;
  return (
    <div className="fixed inset-0 z-[55] flex items-center justify-center p-5">
      <div className="absolute inset-0 bg-black/60" />
      <div
        ref={ref}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="alarm-title"
        aria-describedby="alarm-text"
        tabIndex={-1}
        className="relative flex w-full max-w-[420px] flex-col items-center gap-4 rounded-3xl bg-paper p-6 text-center shadow-xl outline-none"
      >
        <span className="text-warn">
          <BellIcon />
        </span>
        <h2 id="alarm-title" className="text-[28px] font-bold leading-tight text-warn">
          {t('meter.alarm.title')}
        </h2>
        <p id="alarm-text" className="tnum text-[20px]">
          {t('meter.alarm.text', { time: fmtTime(a.end) })}
        </p>
        <Button big className="w-full" autoFocus onClick={() => rt.stopAlarm()}>
          {t('meter.alarm.stop')}
        </Button>
      </div>
    </div>
  );
}

export function MeterPill({ onOpen }: { onOpen: () => void }) {
  const rt = useRt();
  const v = rt.engine.meterView();
  const text = t(v.pill.key, v.pill.vars);
  return (
    <button
      type="button"
      onClick={onOpen}
      // "Time is up" alone does not say what it is about; the other texts already do.
      aria-label={v.pill.up ? `${t('a11y.meter')}: ${text}` : text}
      className={`tnum inline-flex min-h-[44px] items-center gap-2 rounded-full border-2 px-4 text-[17px] font-semibold ${
        v.pill.warn ? 'border-warn text-warn' : v.end === null ? 'border-line text-muted' : 'border-edge text-ink'
      }`}
    >
      <ClockIcon />
      {text}
    </button>
  );
}

/** Meter sheet, from the pill on Find and on Car saved (R32 revision 2): chips, Other, No time limit, Add to calendar. */
export function MeterSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} title={t('meter.sheet.title')} closeLabel="menu.close" onClose={onClose}>
      <MeterBlock showChipsWhenEmpty={false} />
      <MeterChips withClear />
      <div className="h-2" />
    </Sheet>
  );
}
