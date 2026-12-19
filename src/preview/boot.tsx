// Preview mode: ?mode=preview&preset=<name>#/route (ENGINE_PATTERNS §2; not in a store build).
import { useState } from 'react';
import { AppRuntime } from '../state/runtime';
import { MemoryStore } from '../storage/store';
import { SimClock, SimSensors } from '../sensors/sim';
import { fromLocal } from '../engine/geo';
import { tu as t } from '../data/content';
import { declinationAt, wmmOutdated } from '../data/wmmModel';
import { isMainRoute } from '../ui/routes';
import { BASE_TIME, PRESETS, defaultSim, presetSettings, type Ctx } from './presets';

export function createPreview(name: string) {
  const preset = PRESETS[name] ?? PRESETS.park;
  const clock = new SimClock(BASE_TIME);
  const sim = new SimSensors({ ...defaultSim(), ...preset.sim }, clock);
  // &panel shows the test panel on any preset (for the 200 % and overflow checks).
  const forcePanel = new URLSearchParams(location.search).has('panel');
  const settings = presetSettings(preset);
  if (forcePanel) settings.testing.panel = true;
  const store = new MemoryStore(preset.spots ?? [], settings);
  if (preset.damaged) store.failLoad = { spots: [{ id: 42, status: '???' }], note: 'preview: damaged record' };
  let seed = 7;
  const rt = new AppRuntime(store, sim, clock, { declination: declinationAt, wmmOutdated, random: () => ((seed = (seed * 16807) % 2147483647) / 2147483647), onMain: isMainRoute(preset.route ?? location.hash) });
  if (preset.route) location.hash = preset.route;
  else if (!location.hash) location.hash = '/';

  const afterStart = () => {
    const c: Ctx = {
      rt,
      clock,
      sim,
      step(ms) {
        const end = clock.now() + ms;
        while (clock.now() < end) {
          clock.advance(Math.min(250, end - clock.now()));
          rt.dispatch({ type: 'tick', now: clock.now() });
        }
      },
      fix(x, y, acc, o = {}) {
        const p = fromLocal(sim.cfg.origin, x, y);
        rt.dispatch({
          type: 'fix',
          now: clock.now(),
          fix: { lat: p.lat, lon: p.lon, acc, ts: clock.now() - (o.ageMs ?? 0), speed: o.speed ?? 0, heading: o.heading ?? null },
        });
      },
      orient(h) {
        rt.dispatch({ type: 'orientation', now: clock.now(), alpha: (360 - h) % 360, beta: 0, gamma: 0, absolute: true });
      },
      send: (type) => rt.send(type),
    };
    // A first fix and compass reading right away, so screenshots do not wait for the timers.
    sim.emitOrientation();
    sim.emitFix();
    preset.script?.(c);
  };
  return { rt, afterStart, ui: <PreviewOverlay sim={sim} /> };
}

/** PREVIEW badge and a heading slider that turns the simulated phone. */
function PreviewOverlay({ sim }: { sim: SimSensors }) {
  const [h, setH] = useState(sim.cfg.heading);
  const q = new URLSearchParams(location.search);
  const hideSlider = q.has('noslider');
  // &nobadge only for the install screenshots, which Chrome shows in its install dialog.
  const hideBadge = q.has('nobadge');
  return (
    <>
      <div hidden={hideBadge} className="pointer-events-none fixed right-0 top-1/2 z-[60] origin-bottom-right -translate-y-1/2 -rotate-90 rounded-t bg-warn px-2 py-0.5 text-[10px] font-bold tracking-wider text-paper">
        {t('preview.badge')}
      </div>
      {!hideSlider && (
        <label className="fixed bottom-1 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-2 rounded-full bg-card/90 px-3 py-1 text-xs shadow">
          <span className="tnum w-10">{h}°</span>
          <input
            type="range"
            min={0}
            max={359}
            value={h}
            onChange={(e) => {
              const v = Number(e.target.value);
              setH(v);
              sim.cfg.heading = v;
            }}
          />
        </label>
      )}
    </>
  );
}
