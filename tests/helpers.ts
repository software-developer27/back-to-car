// Test helpers: an engine with an injected clock and simulated sensors.
import { SessionEngine, type Effect, type EnvInfo, type EngineEvent } from '../src/engine/session';
import { defaultSettings, type Settings, type Spot } from '../src/engine/types';
import { fromLocal } from '../src/engine/geo';
import { isoLocal } from '../src/engine/format';

export const T0 = Date.parse('2026-12-12T13:30:00Z'); // 14:30 in Ljubljana
export const CAR = { lat: 46.05, lon: 14.5 };

export const env = (over: Partial<EnvInfo> = {}): EnvInfo => ({
  geoPermission: 'granted',
  hasGeolocation: true,
  needsSensorPermission: false,
  orientationSupport: 'absolute',
  canVibrate: true,
  hasBeenActive: false,
  visible: true,
  ...over,
});

export const settings = (over: Partial<Settings['testing']> & Partial<Omit<Settings, 'testing'>> = {}): Settings => {
  const s = defaultSettings(isoLocal(T0));
  const { panel, ignoreCompass, parkMethod, alarmForm, trueNorth, ...rest } = over;
  return {
    ...s,
    ...rest,
    testing: {
      ...s.testing,
      ...(panel !== undefined && { panel }),
      ...(ignoreCompass !== undefined && { ignoreCompass }),
      ...(parkMethod !== undefined && { parkMethod }),
      ...(alarmForm !== undefined && { alarmForm }),
      ...(trueNorth !== undefined && { trueNorth }),
    },
  };
};

export function makeSpot(over: Partial<Spot> = {}): Spot {
  return {
    id: 'spot_test_0001',
    status: 'active',
    savedAt: isoLocal(T0),
    lat: CAR.lat,
    lon: CAR.lon,
    accuracyM: 8,
    fixTime: isoLocal(T0),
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
    updatedAt: isoLocal(T0),
    ...over,
  };
}

/** Position x m east and y m north of the car. */
export const at = (x: number, y: number) => fromLocal(CAR, x, y);

type WithoutNow<T> = T extends unknown ? Omit<T, 'now'> & { now?: number } : never;

export class Sim {
  now = T0;
  e: SessionEngine;
  fx: Effect[] = [];
  constructor(decl = 4.9) {
    let seed = 1;
    this.e = new SessionEngine({
      declination: () => decl,
      random: () => ((seed = (seed * 16807) % 2147483647) / 2147483647),
    });
  }
  send(ev: WithoutNow<EngineEvent>): Effect[] {
    const out = this.e.handle({ ...ev, now: ev.now ?? this.now } as EngineEvent);
    this.fx.push(...out);
    return out;
  }
  init(spot: Spot | null, e: Partial<EnvInfo> = {}, s: Settings = settings()) {
    return this.send({ type: 'init', spot, env: env(e), settings: s });
  }
  /** Advance the clock with 250 ms ticks. */
  advance(ms: number, step = 250) {
    const end = this.now + ms;
    while (this.now < end) {
      this.now = Math.min(end, this.now + step);
      this.send({ type: 'tick' });
    }
  }
  fix(x: number, y: number, acc: number, o: { speed?: number | null; heading?: number | null; ageMs?: number } = {}) {
    const p = at(x, y);
    return this.send({
      type: 'fix',
      fix: { lat: p.lat, lon: p.lon, acc, ts: this.now - (o.ageMs ?? 0), speed: o.speed ?? 0, heading: o.heading ?? null },
    });
  }
  /** Phone flat, pointing at magnetic heading h. */
  orient(h: number) {
    return this.send({ type: 'orientation', alpha: (360 - h) % 360, beta: 0, gamma: 0, absolute: true });
  }
  has(type: Effect['type'], pred: (e: any) => boolean = () => true) {
    return this.fx.some((f) => f.type === type && pred(f));
  }
  clearFx() {
    this.fx = [];
  }
  saves() {
    return this.fx.filter((f) => f.type === 'save') as Extract<Effect, { type: 'save' }>[];
  }
}
