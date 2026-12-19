// History (R37, PROTOCOL_SPEC 5.10): current spot first, then found and replaced spots, newest first.
import { useNavigate, useParams } from 'react-router-dom';
import { tu as t, type StringKey } from '../../data/content';
import { useRt, STORE_BUILD } from '../../state/context';
import type { Spot } from '../../engine/types';
import { fmtAcc, fmtDate, fmtDateLong, fmtDur, fmtTime, fmtYmd, parseIso } from '../../engine/format';
import { parkedMinutes } from '../../engine/csv';
import { Page } from '../components/Page';
import { Button } from '../components/Button';
import { ChevronIcon } from '../components/Icons';
import { useBack } from '../overlays';

function marks(s: Spot): StringKey[] {
  const m: StringKey[] = [];
  if (s.poor) m.push('history.mark.rough');
  if (s.savedAtExit) m.push('history.mark.exit');
  if (s.guidanceMode === 'walking') m.push('history.mark.walking');
  if (s.leftEarly) m.push('history.mark.leftEarly');
  if (s.status === 'replaced') m.push('history.mark.replaced');
  return m;
}

function SpotRow({ s, onOpen }: { s: Spot; onOpen: () => void }) {
  const saved = parseIso(s.savedAt)!;
  const found = parseIso(s.foundAt);
  const main =
    s.status === 'active'
      ? t('history.currentRow', { date: fmtDate(saved), time: fmtTime(saved), m: fmtAcc(s.accuracyM) })
      : s.status === 'found' && found !== null
        ? t(fmtYmd(saved) === fmtYmd(found) ? 'history.row' : 'history.rowNextDay', {
            date: fmtDate(saved),
            date2: fmtDate(found),
            time: fmtTime(saved),
            time2: fmtTime(found),
            dur: fmtDur(parkedMinutes(s) ?? 0),
          })
        : t('history.rowReplaced', { date: fmtDate(saved), time: fmtTime(saved) });
  const ms = marks(s);
  return (
    <button type="button" onClick={onOpen} className="flex min-h-[64px] w-full items-center gap-3 px-4 py-3 text-left active:bg-accent-soft">
      <span className="flex flex-1 flex-col gap-0.5">
        <span className="tnum">{main}</span>
        <span className="tnum text-[15px] text-muted">
          {s.status !== 'active' && t('history.rowAcc', { m: fmtAcc(s.accuracyM) })}
          {ms.length > 0 && (s.status !== 'active' ? ' · ' : '') + ms.map((k) => t(k)).join(' · ')}
        </span>
      </span>
      <span className="text-muted">
        <ChevronIcon />
      </span>
    </button>
  );
}

export function HistoryScreen() {
  const rt = useRt();
  const nav = useNavigate();
  const active = rt.activeSpot();
  const past = rt.historySpots();
  return (
    <Page title={t('history.title')}>
      {active && (
        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">{t('history.current')}</h2>
          <div className="overflow-hidden rounded-2xl border border-line bg-card">
            <SpotRow s={active} onOpen={() => nav(`/history/${active.id}`)} />
          </div>
        </section>
      )}
      {past.length === 0 ? (
        <p className="text-muted">{t('history.empty')}</p>
      ) : (
        <div className="flex flex-col divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card">
          {past.map((s) => (
            <SpotRow key={s.id} s={s} onOpen={() => nav(`/history/${s.id}`)} />
          ))}
        </div>
      )}
    </Page>
  );
}

export function HistoryDetail() {
  const rt = useRt();
  const goBack = useBack('/history');
  const { id } = useParams();
  const s = rt.spots.find((x) => x.id === id);
  if (!s) {
    return (
      <Page title={t('history.title')} back="/history">
        <p>{t('history.notFound')}</p>
      </Page>
    );
  }
  const saved = parseIso(s.savedAt)!;
  const when = (iso: string | null) => {
    const v = parseIso(iso);
    return v === null ? t('history.detail.none') : `${fmtDate(v)} ${fmtTime(v)}`;
  };
  const yesNo = (b: boolean) => t(b ? 'history.detail.yes' : 'history.detail.no');
  const rough = !s.poor
    ? t('history.detail.no')
    : t(s.poorReason === 'old' ? 'history.detail.roughOld' : s.poorReason === 'moved' ? 'history.detail.roughMoved' : 'history.detail.roughWeak');
  const pm = parkedMinutes(s);
  const rows: [StringKey, string][] = [
    ['history.detail.saved', when(s.savedAt)],
    s.status === 'replaced' ? ['history.detail.replaced', when(s.updatedAt)] : ['history.detail.found', when(s.foundAt)],
    ['history.detail.parkedFor', pm === null ? t('history.detail.none') : fmtDur(pm)],
    ['history.detail.accuracy', `±${fmtAcc(s.accuracyM)} m`],
    // Test values: only with the test panel on; they are always in the CSV.
    ...(!STORE_BUILD && rt.settings.testing.panel
      ? ([
          ['history.detail.fixes', String(s.fixesUsed)],
          ['history.detail.method', t(s.method === 'B' ? 'history.detail.methodB' : 'history.detail.methodA')],
        ] as [StringKey, string][])
      : []),
    ['history.detail.rough', rough],
    ['history.detail.leftEarly', yesNo(s.leftEarly)],
    ['history.detail.exit', s.savedAtExit ? when(s.exitSavedAt) : t('history.detail.no')],
    [
      'history.detail.guided',
      s.guidanceMode === null ? t('history.detail.none') : t(s.guidanceMode === 'walking' ? 'history.detail.guidedWalking' : 'history.detail.guidedCompass'),
    ],
    ['history.detail.meter', when(s.meterEnd)],
    ['history.detail.reminder', yesNo(s.reminderMade)],
  ];
  return (
    <Page title={t('history.detail.title', { dateLong: fmtDateLong(saved) })} back="/history">
      <dl className="flex flex-col divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card">
        {rows.map(([k, v]) => (
          <div key={k} className="flex items-baseline justify-between gap-4 px-4 py-3">
            <dt className="text-muted">{t(k)}</dt>
            <dd className="tnum text-right">{v}</dd>
          </div>
        ))}
        <div className="flex flex-col gap-1 px-4 py-3">
          <dt className="text-muted">{t('history.detail.position')}</dt>
          <dd className="tnum select-all font-mono text-[17px]">
            {s.lat.toFixed(5)}, {s.lon.toFixed(5)}
          </dd>
        </div>
      </dl>
      {s.status === 'active' ? (
        <p className="text-muted">{t('history.detail.currentNote')}</p>
      ) : (
        <Button
          variant="secondary"
          className="!border-warn !text-warn"
          onClick={async () => {
            await rt.deleteHistory(s.id);
            if (!rt.spots.some((x) => x.id === s.id)) goBack(); // only when the delete succeeded (5.8)
          }}
        >
          {t('history.detail.delete')}
        </Button>
      )}
    </Page>
  );
}
