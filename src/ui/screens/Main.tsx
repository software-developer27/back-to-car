// The one main route; its content follows the state (PROTOCOL_SPEC 2, 3).
import { useState, type CSSProperties, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { tu as t, type StringKey } from '../../data/content';
import { useRt, STORE_BUILD } from '../../state/context';
import { fmtAcc, fmtTime } from '../../engine/format';
import { Button, IconButton } from '../components/Button';
import { Banner } from '../components/Banner';
import { MenuIcon } from '../components/Icons';
import { ArrowView, AccuracyRing, CloseView } from '../components/Drawings';
import { MeterBlock, MeterChips, MeterPill, MeterSheet } from '../components/Meter';
import { Sheet } from '../components/Sheet';
import { TestPanel } from '../components/TestPanel';

export function MainScreen() {
  const rt = useRt();
  const [menu, setMenu] = useState(false);
  const [meter, setMeter] = useState(false);
  const mode = rt.engine.mode;
  const openMenu = () => setMenu(true);
  return (
    <div className="mx-auto flex h-[100dvh] w-full max-w-[480px] flex-col overflow-hidden bg-paper" onPointerDown={() => rt.touch()}>
      <div className="relative flex min-h-0 flex-1 flex-col">
        {mode === 'park' && <ParkView onMenu={openMenu} />}
        {(mode === 'saving' || mode === 'exit') && <SavingView />}
        {mode === 'saved' && <SavedView onMenu={openMenu} />}
        {mode === 'find' && <FindView onMenu={openMenu} onMeter={() => setMeter(true)} />}
      </div>
      {!STORE_BUILD && rt.settings.testing.panel && <TestPanel />}
      <MenuSheet open={menu} onClose={() => setMenu(false)} />
      <MeterSheet open={meter} onClose={() => setMeter(false)} />
    </div>
  );
}

function TopBar({ onMenu, children }: { onMenu?: () => void; children?: ReactNode }) {
  return (
    <header className="safe-t flex min-h-[56px] shrink-0 items-center justify-between gap-2 px-2">
      {onMenu ? (
        <IconButton label={t('menu.open')} onClick={onMenu}>
          <MenuIcon />
        </IconButton>
      ) : (
        <span />
      )}
      <div className="flex items-center gap-2 pr-2">{children}</div>
    </header>
  );
}

function MenuSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const nav = useNavigate();
  const go = (path: string) => {
    onClose();
    // Let the sheet's history entry pop first.
    setTimeout(() => nav(path), 30);
  };
  const items: [StringKey, string][] = [
    ['menu.history', '/history'],
    ['menu.tips', '/tips'],
    ['menu.settings', '/settings'],
  ];
  return (
    <Sheet open={open} title={t('menu.open')} closeLabel="menu.close" onClose={onClose}>
      <nav className="flex flex-col gap-1 pb-2">
        {items.map(([k, p]) => (
          <button key={p} type="button" onClick={() => go(p)} className="min-h-[56px] rounded-2xl px-4 text-left text-xl active:bg-accent-soft">
            {t(k)}
          </button>
        ))}
      </nav>
    </Sheet>
  );
}

// ───────────────────────── Park ─────────────────────────

function ParkView({ onMenu }: { onMenu: () => void }) {
  const rt = useRt();
  const e = rt.engine;
  const style = { '--r': 'min(35vw, 160px)' } as CSSProperties;
  return (
    <>
      <TopBar onMenu={onMenu} />
      <div className="relative flex-1" style={style}>
        <div className="absolute inset-x-4 top-1 z-10 flex flex-col gap-2">
          {e.parkBanner === 'location' && <Banner msg={{ key: 'banner.location' }} />}
          {e.parkBanner === 'noGeolocation' && <Banner msg={{ key: 'banner.noGeolocation' }} />}
          {e.parkMessage && <Banner msg={e.parkMessage} />}
        </div>
        <button
          type="button"
          onClick={() => rt.send('tapPark')}
          className="absolute left-1/2 top-[58%] flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-accent px-6 text-center text-[28px] font-bold leading-tight text-on-accent shadow-lg active:brightness-95"
          style={{ width: 'calc(var(--r) * 2)', height: 'calc(var(--r) * 2)' }}
        >
          {t('park.button')}
        </button>
        <div className="absolute inset-x-6 flex flex-col items-center gap-2 text-center" style={{ top: 'calc(58% + var(--r) + 20px)' }}>
          <p>{t('park.line')}</p>
          {e.env.geoPermission === 'prompt' && <p className="text-muted">{t('park.firstUse')}</p>}
        </div>
      </div>
    </>
  );
}

// ───────────────────────── Saving and Exit saving ─────────────────────────

function SavingView() {
  const rt = useRt();
  const v = rt.engine.savingView();
  if (!v) return null;
  const end = rt.engine.meterEnd();
  return (
    <>
      <header className="safe-t shrink-0 px-5 pt-3">
        <h1 className="text-[22px] font-semibold">{t(v.isExit ? 'saving.exitTitle' : 'saving.title')}</h1>
      </header>
      <main className="flex min-h-0 flex-1 flex-col items-center gap-4 overflow-y-auto px-5 py-3">
        <p className="tnum text-[24px] font-semibold" aria-live="polite">
          {t(v.status.key, v.status.vars)}
        </p>
        <div className="aspect-square w-[min(64vw,280px)] shrink-0">
          <AccuracyRing
            frac={v.ringFrac}
            good={v.good}
            label={v.bestAcc === null ? t('saving.waiting') : t('a11y.ring', { m: fmtAcc(v.bestAcc) })}
          />
        </div>
        <p className="text-center text-muted">{t(v.isExit ? 'saving.exitHint' : 'saving.hint')}</p>
        {!v.isExit && (
          <div className="flex w-full flex-col gap-2">
            <p className="text-muted">{t('saving.meterLabel')}</p>
            <MeterChips withClear />
            {end !== null && <p className="tnum font-semibold">{t('meter.ends', { time: fmtTime(end) })}</p>}
          </div>
        )}
      </main>
      <footer className="safe-b flex shrink-0 flex-col gap-1 px-5 pt-2">
        <Button big onClick={() => rt.send('done')}>
          {t('saving.done')}
        </Button>
        <Button variant="quiet" onClick={() => rt.send('cancel')}>
          {t('saving.cancel')}
        </Button>
      </footer>
    </>
  );
}

// ───────────────────────── Car saved ─────────────────────────

const INFO_OUTCOMES: StringKey[] = ['saved.exitUpdated'];

function SavedView({ onMenu }: { onMenu: () => void }) {
  const rt = useRt();
  const v = rt.engine.savedView();
  if (!v) return null;
  return (
    <>
      <TopBar onMenu={onMenu} />
      <main className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 pb-3">
        <h1 className="tnum text-[28px] font-bold leading-tight">{t(v.title.key, v.title.vars)}</h1>
        {v.outcome && <Banner msg={v.outcome} tone={INFO_OUTCOMES.includes(v.outcome.key) ? 'info' : 'warn'} />}
        {v.saveHere && (
          <Button variant="secondary" onClick={() => rt.send('saveHere')}>
            {t('saveHere.button')}
          </Button>
        )}
        <MeterBlock />
        <p className="text-muted">{t('saved.closeHint')}</p>
      </main>
      <footer className="safe-b shrink-0 px-5 pt-2">
        <Button big className="w-full" onClick={() => rt.send('guide')}>
          {t('saved.guide')}
        </Button>
      </footer>
    </>
  );
}

// ───────────────────────── Find and Close view ─────────────────────────

function FindView({ onMenu, onMeter }: { onMenu: () => void; onMeter: () => void }) {
  const rt = useRt();
  const v = rt.engine.findView();
  if (!v) return null;
  const b = v.banner;
  return (
    <>
      <TopBar onMenu={onMenu}>
        <MeterPill onOpen={onMeter} />
      </TopBar>
      <main className="flex min-h-0 flex-1 flex-col items-center gap-3 overflow-y-auto px-5 pb-2">
        {b && (
          <Banner
            msg={b}
            action={b.action === 'retry' ? 'banner.location.retry' : b.action === 'saveHere' ? 'saveHere.button' : undefined}
            onAction={b.action === 'retry' ? () => rt.send('retryLocation') : b.action === 'saveHere' ? () => rt.send('saveHere') : undefined}
            onHide={b.closable ? () => rt.hideBanner(b.id) : undefined}
          />
        )}
        <div className="flex w-full flex-1 flex-col items-center justify-center gap-3">
          {v.sub === 'start' ? (
            <div className="flex w-full flex-col items-center gap-4 text-center">
              <p className="text-[20px]">{t(v.startReason === 'sensors' ? 'find.start.sensors' : 'find.start.location')}</p>
              <Button big className="w-full" onClick={() => rt.send('start')}>
                {t('find.start.button')}
              </Button>
            </div>
          ) : v.sub === 'waiting' ? (
            <p className="text-[22px] text-muted">{t('find.waiting')}</p>
          ) : v.close ? (
            <>
              <div className="aspect-square w-[min(80vw,340px)] shrink-0">
                <CloseView radiusM={v.close.radiusM} grey={v.grey} label={t('a11y.closeView', { n: v.close.n })} />
              </div>
              <p className="text-center text-[24px] font-semibold leading-snug">{t('close.text', { n: v.close.n })}</p>
              <p className="text-center text-muted">{t('close.still')}</p>
            </>
          ) : (
            <>
              <div className="aspect-square w-[60%] max-w-[280px] shrink-0">
                <ArrowView wedge={v.wedge} grey={v.grey} hasAngle={v.hasAngle} label={v.a11y} />
              </div>
              {(v.sentence || v.standing) && (
                <p className="min-h-[2.6em] text-center text-[20px] leading-snug">
                  {v.sentence ? t(`find.walk.${v.sentence}` as StringKey) : t(v.standing!.key, v.standing!.vars)}
                </p>
              )}
              <p className="tnum text-[clamp(48px,18vw,72px)] font-bold leading-none" aria-hidden="true">
                {v.distText}
              </p>
              {v.meta && <p className="tnum text-[22px] text-muted">{t(v.meta.key, v.meta.vars)}</p>}
            </>
          )}
        </div>
        {v.screenPaused ? (
          <p className="text-center text-base text-muted">{t('find.screenPaused')}</p>
        ) : (
          v.buzzHint && v.sub !== 'start' && <p className="text-center text-base text-muted">{t('find.buzzHint')}</p>
        )}
      </main>
      <footer className="safe-b shrink-0 px-5 pt-2">
        <Button big className="w-full" onClick={() => rt.send('found')}>
          {t('find.found')}
        </Button>
      </footer>
    </>
  );
}
