// The one main route; its content follows the state (PROTOCOL_SPEC 2, 3, revision 2).
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { tu as t, type StringKey } from '../../data/content';
import { useRt, STORE_BUILD } from '../../state/context';
import { fmtAcc, fmtTime } from '../../engine/format';
import { Button, IconButton } from '../components/Button';
import { Banner } from '../components/Banner';
import { MenuIcon, ParkSign } from '../components/Icons';
import { ArrowView, AccuracyRing, CloseView } from '../components/Drawings';
import { MeterBlock, MeterChips, MeterPill, MeterSheet } from '../components/Meter';
import { Sheet } from '../components/Sheet';
import { releaseTopOverlay } from '../overlays';
import { TestPanel } from '../components/TestPanel';

export function MainScreen() {
  const rt = useRt();
  const [menu, setMenu] = useState(false);
  const [meter, setMeter] = useState(false);
  const panelRef = useHeightVar('--btc-panel');
  const mode = rt.engine.mode;
  const openMenu = () => setMenu(true);
  return (
    <div className="mx-auto flex h-[100dvh] w-full max-w-[480px] flex-col overflow-hidden bg-paper" onPointerDown={() => rt.touch()}>
      <div className="relative flex min-h-0 flex-1 flex-col">
        {mode === 'park' && <ParkView onMenu={openMenu} />}
        {(mode === 'saving' || mode === 'exit') && <SavingView />}
        {mode === 'saved' && <SavedView onMenu={openMenu} onMeter={() => setMeter(true)} />}
        {mode === 'find' && <FindView onMenu={openMenu} onMeter={() => setMeter(true)} />}
      </div>
      {!STORE_BUILD && rt.settings.testing.panel && <TestPanel ref={panelRef} />}
      <MenuSheet open={menu} onClose={() => setMenu(false)} />
      <MeterSheet open={meter} onClose={() => setMeter(false)} />
    </div>
  );
}

/**
 * Revision 3, finding 7: toasts sit just above the main buttons, however tall they are (Saving has
 * two, and text can be 200 %). An element's height goes into a CSS variable for the Toast: the
 * footer's into --btc-footer and (revision 4, G6) the test panel's below it into --btc-panel.
 */
function useHeightVar(name: '--btc-footer' | '--btc-panel') {
  const ro = useRef<ResizeObserver | null>(null);
  useEffect(
    () => () => {
      ro.current?.disconnect();
      document.documentElement.style.setProperty(name, '0px');
    },
    [name],
  );
  return useCallback((el: HTMLElement | null) => {
    ro.current?.disconnect();
    const set = (h: number) => document.documentElement.style.setProperty(name, `${Math.ceil(h)}px`);
    if (!el) {
      set(0);
      return;
    }
    set(el.getBoundingClientRect().height);
    if (typeof ResizeObserver === 'undefined') return;
    ro.current = new ResizeObserver(() => set(el.getBoundingClientRect().height));
    ro.current.observe(el);
  }, [name]);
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

/** In-memory mode (R42): first banner on every main state, no ×. */
function StorageBanner() {
  const rt = useRt();
  return rt.engine.noStorage ? <Banner msg={{ key: 'error.noStorage' }} /> : null;
}

function MenuSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const nav = useNavigate();
  // Menu links replace the menu's own history entry, with no timer (section 2, revision 2).
  const go = (path: string) => {
    releaseTopOverlay();
    onClose();
    nav(path, { replace: true });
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
  // A flex column that scrolls when needed (3.2 revision 2). The spacers put the button's centre
  // near 58 % of the height at normal text size; at large text they shrink to nothing.
  return (
    <>
      <TopBar onMenu={onMenu} />
      <main className="flex min-h-0 flex-1 flex-col items-center gap-4 overflow-y-auto px-4 pb-6">
        {(e.noStorage || e.parkBanner || e.parkMessage) && (
          <div className="flex w-full flex-col gap-2">
            <StorageBanner />
            {e.parkBanner === 'location' && <Banner msg={{ key: 'banner.location' }} />}
            {e.parkBanner === 'noGeolocation' && <Banner msg={{ key: 'banner.noGeolocation' }} />}
            {e.parkMessage && <Banner msg={e.parkMessage} />}
          </div>
        )}
        <div className="min-h-0 grow-[5]" aria-hidden="true" />
        {/* Revision 3 (your test note 4): raised button with a halo, a parking sign and a slow ring. */}
        <div className="relative shrink-0 p-6">
          <span className="park-ring" aria-hidden="true" />
          <button
            type="button"
            onClick={() => rt.send('tapPark')}
            aria-describedby="park-line"
            className="park-btn relative flex aspect-square w-[min(66vw,300px)] flex-col items-center justify-center gap-3 rounded-full px-2 text-center text-on-accent touch-manipulation"
          >
            <span className="w-[30%] max-w-[88px]">
              <ParkSign />
            </span>
            <span className="text-[28px] font-bold leading-tight tracking-tight [text-shadow:0_1px_2px_rgb(0_0_0/0.25)]">{t('park.button')}</span>
          </button>
        </div>
        <div className="flex flex-col items-center gap-2 px-2 text-center">
          <p id="park-line">{t('park.line')}</p>
          {e.env.geoPermission === 'prompt' && <p className="text-muted">{t('park.firstUse')}</p>}
        </div>
        <div className="min-h-0 grow-[2]" aria-hidden="true" />
      </main>
    </>
  );
}

// ───────────────────────── Saving and Exit saving ─────────────────────────

function SavingView() {
  const rt = useRt();
  const footerRef = useHeightVar('--btc-footer');
  const v = rt.engine.savingView();
  if (!v) return null;
  const end = rt.engine.meterEnd();
  return (
    <>
      <header className="safe-t shrink-0 px-5 pt-3">
        <h1 className="text-[22px] font-semibold">{t(v.isExit ? 'saving.exitTitle' : 'saving.title')}</h1>
      </header>
      <main className="flex min-h-0 flex-1 flex-col items-center gap-4 overflow-y-auto px-5 py-3">
        <StorageBanner />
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
            {end !== null && <p className="tnum font-semibold">{t(end <= rt.clock.now() ? 'meter.ended' : 'meter.ends', { time: fmtTime(end) })}</p>}
          </div>
        )}
      </main>
      <footer ref={footerRef} className="safe-b flex shrink-0 flex-col gap-1 px-5 pt-2">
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

function SavedView({ onMenu, onMeter }: { onMenu: () => void; onMeter: () => void }) {
  const rt = useRt();
  const footerRef = useHeightVar('--btc-footer');
  const v = rt.engine.savedView();
  if (!v) return null;
  const meterSet = rt.engine.meterEnd() !== null;
  return (
    <>
      {/* Once a meter is set, its pill sits in the top bar as on Find and opens the meter sheet (R32 revision 2). */}
      <TopBar onMenu={onMenu}>{meterSet && <MeterPill onOpen={onMeter} />}</TopBar>
      <main className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 pb-3">
        <StorageBanner />
        <h1 className="tnum text-[28px] font-bold leading-tight">{t(v.title.key, v.title.vars)}</h1>
        {v.outcome && <Banner msg={v.outcome} tone={INFO_OUTCOMES.includes(v.outcome.key) ? 'info' : 'warn'} />}
        {v.saveHere && (
          <Button variant="secondary" onClick={() => rt.send('saveHere')}>
            {t('saveHere.button')}
          </Button>
        )}
        <MeterBlock />
        <p className="text-muted">{t(v.closeHint)}</p>
      </main>
      <footer ref={footerRef} className="safe-b shrink-0 px-5 pt-2">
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
  const footerRef = useHeightVar('--btc-footer');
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
                <CloseView radiusM={v.close.radiusM} grey={v.grey} northUp={v.close.northUp} label={t(v.close.label, { n: v.close.n })} />
              </div>
              <p className="text-center text-[24px] font-semibold leading-snug">{t(v.close.text, { n: v.close.n })}</p>
              <p className="text-center text-muted">{t('close.still')}</p>
            </>
          ) : (
            <>
              <div className="aspect-square w-[60%] max-w-[280px] shrink-0">
                <ArrowView wedge={v.wedge} grey={v.grey} hasAngle={v.hasAngle} label={v.a11y} />
              </div>
              {(v.sentence || v.standing) && (
                <p className="min-h-[2.6em] text-center text-[20px] leading-snug">
                  {v.sentence ? t(`find.walk.${v.sentence}` as StringKey, { place: v.place }) : t(v.standing!.key, v.standing!.vars)}
                </p>
              )}
              <p className="tnum text-[clamp(48px,18vw,72px)] font-bold leading-[1.2]" aria-hidden="true">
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
      <footer ref={footerRef} className="safe-b flex shrink-0 flex-col gap-2 px-5 pt-2">
        {/* Revision 3, finding 4: Save this exit stays while it is offered, also after the banner's × */}
        {v.saveHere && (
          <Button variant="secondary" onClick={() => rt.send('saveHere')}>
            {t('saveHere.button')}
          </Button>
        )}
        <Button big className="w-full" onClick={() => rt.send('found')}>
          {t('find.found')}
        </Button>
      </footer>
    </>
  );
}
