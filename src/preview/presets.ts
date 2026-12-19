// Preview presets (PROTOCOL_SPEC 3b): each opens a state with simulated sensors, in-memory storage
// and a fixed clock. The script feeds events through the real engine, so a preset shows exactly
// what the app would do.
import type { AppRuntime } from '../state/runtime';
import type { SimClock, SimConfig, SimSensors } from '../sensors/sim';
import type { Settings, Spot } from '../engine/types';
import { defaultSettings } from '../engine/types';
import { fromLocal } from '../engine/geo';
import { isoLocal } from '../engine/format';

export const BASE_TIME = Date.parse('2026-12-12T13:32:00Z'); // 14:32 in Slovenia
export const ORIGIN = { lat: 46.0514, lon: 14.5060 };

export interface Ctx {
  rt: AppRuntime;
  clock: SimClock;
  sim: SimSensors;
  /** advance the clock with ticks */
  step(ms: number): void;
  fix(x: number, y: number, acc: number, o?: { speed?: number; heading?: number | null; ageMs?: number }): void;
  orient(h: number): void;
  send(type: Parameters<AppRuntime['send']>[0]): void;
}

export interface Preset {
  route?: string;
  spots?: Spot[];
  settings?: (s: Settings) => Settings;
  sim?: Partial<SimConfig>;
  damaged?: boolean;
  script?: (c: Ctx) => void;
}

export function spot(o: Partial<Spot> = {}, minutesAgo = 25): Spot {
  const saved = BASE_TIME - minutesAgo * 60000;
  return {
    id: `spot_${saved.toString(36)}_prev`,
    status: 'active',
    savedAt: isoLocal(saved),
    lat: ORIGIN.lat,
    lon: ORIGIN.lon,
    accuracyM: 6,
    fixTime: isoLocal(saved + 4000),
    fixesUsed: 1,
    method: 'A',
    poor: false,
    poorReason: null,
    leftEarly: false,
    savedAtExit: false,
    exitSavedAt: null,
    meterEnd: null,
    reminderMade: false,
    reminderFor: null,
    foundAt: null,
    guidanceMode: null,
    updatedAt: isoLocal(saved),
    ...o,
  };
}

const at = (x: number, y: number) => fromLocal(ORIGIN, x, y);
const mins = (m: number) => isoLocal(BASE_TIME + m * 60000);

/** Revision 3: saving runs at least 10 s before it stops on a good signal. */
function goodPark(c: Ctx, acc = 6) {
  c.send('tapPark');
  for (let i = 0; i < 11; i++) {
    c.step(1000);
    c.fix(i % 2 ? 0.6 : 0, 0, acc);
  }
}

const history: Spot[] = [
  spot({ id: 'spot_h1', status: 'found', foundAt: isoLocal(BASE_TIME - 26 * 3600000 + 47 * 60000), guidanceMode: 'compass', accuracyM: 5 }, 26 * 60),
  spot(
    { id: 'spot_h2', status: 'found', foundAt: isoLocal(BASE_TIME - 50 * 3600000 + 125 * 60000), guidanceMode: 'walking', accuracyM: 7, savedAtExit: true, exitSavedAt: isoLocal(BASE_TIME - 50 * 3600000 + 3 * 60000), poor: false, meterEnd: isoLocal(BASE_TIME - 50 * 3600000 + 120 * 60000), reminderMade: true },
    50 * 60,
  ),
  spot({ id: 'spot_h3', status: 'replaced', accuracyM: 48, poor: true, poorReason: 'weak', leftEarly: true, updatedAt: isoLocal(BASE_TIME - 72 * 3600000 + 40 * 60000) }, 72 * 60),
  spot({ id: 'spot_h4', status: 'found', foundAt: isoLocal(BASE_TIME - 100 * 3600000 + 18 * 60000), guidanceMode: 'compass', accuracyM: 9, method: 'B', fixesUsed: 4 }, 100 * 60),
];

export const PRESETS: Record<string, Preset> = {
  park: {},
  'park-first-use': { sim: { geoPermission: 'prompt' } },
  'park-no-position': { sim: { you: null }, script: (c) => (c.send('tapPark'), c.step(30500)) },
  'park-location-refused': {
    script: (c) => {
      c.send('tapPark');
      c.rt.dispatch({ type: 'geoError', now: c.clock.now(), code: 1 });
    },
  },
  'saving-waiting': { sim: { you: null }, script: (c) => c.send('tapPark') },
  'saving-improving': {
    sim: { you: { x: 0, y: 0, acc: 17 } },
    script: (c) => {
      c.send('tapPark');
      c.step(900);
      c.fix(0, 0, 24);
      c.step(1000);
      c.fix(1, 0, 17);
    },
  },
  'saving-good': {
    sim: { you: { x: 0, y: 0, acc: 14 } },
    script: (c) => {
      c.send('tapPark');
      c.step(900);
      c.fix(0, 0, 16);
      c.step(1000);
      c.fix(0.5, 0, 8);
      c.step(1000);
      c.fix(0, 0, 14);
    },
  },
  // Revision 3: the meter alarm dialog and the "soon" notice, and Save this exit kept after × (finding 4).
  'find-alarm': { spots: [spot({ meterEnd: mins(0.2) })], sim: { you: { x: -150, y: -185, acc: 8 }, touched: true }, script: (c) => c.step(15000) },
  'find-meter-soon': { spots: [spot({ meterEnd: mins(10.1) })], sim: { you: { x: -150, y: -185, acc: 8 }, touched: true }, script: (c) => c.step(10000) },
  'find-save-here-hidden': {
    spots: [spot({ accuracyM: 48, poor: true, poorReason: 'weak' }, 6)],
    sim: { you: { x: -120, y: -60, acc: 9 }, touched: true },
    script: (c) => c.rt.hideBanner('rough'),
  },
  saved: { script: (c) => goodPark(c) },
  'saved-meter': {
    script: (c) => {
      goodPark(c);
      c.rt.setMeter(BASE_TIME + 95 * 60000 + 8000);
    },
  },
  'saved-weak': {
    sim: { you: { x: 0, y: 0, acc: 45 } },
    script: (c) => {
      c.send('tapPark');
      for (let i = 0; i < 46; i++) {
        c.step(1000);
        c.fix(0, 0, 45);
      }
    },
  },
  'saved-old': { script: (c) => (c.send('tapPark'), c.fix(0, 0, 14, { ageMs: 3 * 60000 }), c.send('done')) },
  'saved-moved': {
    script: (c) => {
      c.send('tapPark');
      c.step(1000);
      c.fix(0, 0, 45);
      c.step(1000);
      c.fix(2, 0, 44, { speed: 1.4 });
      c.step(1000);
      c.fix(4, 0, 44, { speed: 1.4 });
    },
  },
  'saved-exit-updated': {
    spots: [spot({ accuracyM: 60, poor: true, poorReason: 'weak' }, 4)],
    sim: { you: { x: 60, y: 30, acc: 6 } },
    script: (c) => {
      c.send('saveHere');
      for (let i = 0; i < 11; i++) {
        c.step(1000);
        c.fix(60, 30, 6);
      }
    },
  },
  'find-waiting': { spots: [spot()], sim: { you: null } },
  'find-start': { spots: [spot()], sim: { geoPermission: 'prompt' } },
  'find-compass': { spots: [spot()], sim: { you: { x: -150, y: -185, acc: 8 }, heading: 14, touched: true } },
  'find-wide-wedge': { spots: [spot({ accuracyM: 60, poor: true, poorReason: 'weak' }, 50)], sim: { you: { x: -60, y: -90, acc: 35 }, heading: 10, touched: true } },
  'find-walking': {
    spots: [spot()],
    sim: { compass: 'missing', you: { x: -40, y: -120, acc: 6, speed: 1.3, heading: 30 }, touched: true },
  },
  'find-standing': {
    spots: [spot()],
    sim: { compass: 'missing', you: { x: -40, y: -120, acc: 6 }, touched: true },
    script: (c) => {
      c.fix(-40, -125, 6, { speed: 1.3, heading: 30 });
      c.step(6000);
    },
  },
  'find-rough-save-here': { spots: [spot({ accuracyM: 48, poor: true, poorReason: 'weak' }, 6)], sim: { you: { x: -120, y: -60, acc: 9 }, touched: true } },
  'find-rough-late': { spots: [spot({ accuracyM: 48, poor: true, poorReason: 'weak' }, 45)], sim: { you: { x: -120, y: -60, acc: 9 }, touched: true } },
  'find-far': { spots: [spot()], sim: { you: { x: 12000, y: -22000, acc: 12 }, touched: true } },
  'find-compass-care': {
    spots: [spot()],
    sim: { heading: 40, you: { x: 0, y: -200, acc: 5, speed: 1.2, heading: 0 }, touched: true },
    script: (c) => {
      for (let i = 0; i < 12; i++) {
        c.step(1000);
        c.orient(40);
        c.fix(0, -214 + i * 1.2, 5, { speed: 1.2, heading: 0 });
      }
    },
  },
  'find-screen-refused': { spots: [spot()], sim: { wake: 'refused', you: { x: -150, y: -185, acc: 8 }, touched: true } },
  'find-buzz-hint': { spots: [spot()], sim: { you: { x: -150, y: -185, acc: 8 }, touched: false } },
  'find-meter-low': { spots: [spot({ meterEnd: mins(7) })], sim: { you: { x: -150, y: -185, acc: 8 }, touched: true } },
  'find-time-up': { spots: [spot({ meterEnd: mins(-14) })], sim: { you: { x: -150, y: -185, acc: 8 }, touched: true } },
  close: { spots: [spot({ accuracyM: 5 })], sim: { you: { x: -7, y: -9, acc: 6 }, heading: 20, touched: true } },
  // Revision 2 (A5): no compass and no walking heading yet: north-up, grey, N at the top. Car due south.
  'close-north-up': { spots: [spot({ accuracyM: 5 })], sim: { compass: 'missing', you: { x: 0, y: 10, acc: 5 }, touched: true } },
  'close-walking-standing': {
    spots: [spot({ accuracyM: 5 })],
    sim: { compass: 'missing', you: { x: -7, y: -9, acc: 6 }, touched: true },
    script: (c) => {
      c.fix(-7, -14, 6, { speed: 1.1, heading: 20 });
      c.step(6000);
    },
  },
  'saved-meter-reminder': {
    script: (c) => {
      goodPark(c);
      c.rt.setMeter(BASE_TIME + 95 * 60000 + 8000);
      c.send('remind');
    },
  },
  'found-undo': { spots: [spot({ meterEnd: mins(40), reminderMade: true, reminderFor: mins(40) })], sim: { you: { x: -3, y: -4, acc: 5 } }, script: (c) => (c.step(1500), c.send('found')) },
  'history-empty': { route: '/history' },
  'history-list': { route: '/history', spots: [spot({}, 25), ...history] },
  'history-detail': { route: '/history/spot_h2', spots: [spot({}, 25), ...history] },
  settings: { route: '/settings' },
  'settings-testing': { route: '/settings', settings: (s) => ({ ...s, testing: { ...s.testing, panel: true } }) },
  tips: { route: '/tips' },
  about: { route: '/about' },
  recovery: { damaged: true },
};

export const defaultSim = (): SimConfig => ({
  origin: ORIGIN,
  you: { x: 0, y: 0, acc: 6 },
  compass: 'works',
  heading: 0,
  geoPermission: 'granted',
  wake: 'ok',
});

export const presetSettings = (p: Preset) => (p.settings ?? ((s: Settings) => s))(defaultSettings(isoLocal(BASE_TIME)));
export { at };
