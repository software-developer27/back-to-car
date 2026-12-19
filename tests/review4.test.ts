// Revision 4: the findings of REVIEW_AND_FIX_INSTRUCTIONS.md, written as tests and run against
// version 2.0.0 first. Test names start with the rule IDs, then "G<n>" for the finding.
import 'fake-indexeddb/auto';
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { openDB } from 'idb';
import { Sim, makeSpot, T0, CAR } from './helpers';
import { parseOther } from '../src/engine/meter';
import { ParkCombiner, cleanFix } from '../src/engine/combiner';
import { IdbStore, MemoryStore, RecoveryNeeded, DB_NAME } from '../src/storage/store';
import { AppRuntime } from '../src/state/runtime';
import { SimSensors } from '../src/sensors/sim';
import type { PushApi } from '../src/state/push';
import { defaultSettings, type Fix, type Spot } from '../src/engine/types';
import { isoLocal } from '../src/engine/format';

const live: AppRuntime[] = [];
afterEach(() => live.splice(0).forEach((r) => r.stop()));
const settle = (ms = 30) => new Promise((r) => setTimeout(r, ms));

// ── G1: the closed-app alarm's job left on the server ──

class FakeApi implements PushApi {
  scheduled: number[][] = [];
  cancelled: string[] = [];
  offline = false;
  async enable() {
    return 'ok' as const;
  }
  async schedule(times: number[]) {
    if (this.offline) throw new Error('offline');
    this.scheduled.push(times);
    return { id: `job${this.scheduled.length}`, token: 'tok' };
  }
  async cancel(id: string) {
    if (this.offline) throw new Error('offline');
    this.cancelled.push(id);
  }
}

async function withJob(api: FakeApi, store = new MemoryStore([makeSpot({ meterEnd: isoLocal(T0 + 60 * 60000) })], { ...defaultSettings(isoLocal(T0)), pushAlarm: true })) {
  const clock = { now: () => T0 };
  const sensors = new SimSensors({ origin: CAR, you: null, compass: 'works', heading: 0, geoPermission: 'granted', wake: 'ok' }, clock);
  const rt = new AppRuntime(store, sensors, clock, { declination: () => 5, random: () => 0.5, download: () => {}, push: api });
  live.push(rt);
  await rt.start();
  return { rt, store };
}

test('R46, R40 G1: Reset cancels the alarm on the server at once, also when the app closes right after it', async () => {
  const api = new FakeApi();
  const { rt, store } = await withJob(api);
  await rt.push!.sync();
  assert.equal(((await store.getMeta('push')) as { id: string }).id, 'job1');
  await rt.reset();
  rt.stop(); // the app is closed within 1.5 s
  assert.deepEqual(api.cancelled, ['job1']);
});

test('R46 G1: Found it, then the phone is locked at once: the alarm is still cancelled', async () => {
  const api = new FakeApi();
  const { rt } = await withJob(api);
  await rt.push!.sync();
  rt.send('found');
  rt.visibility(false);
  rt.stop();
  await settle();
  assert.deepEqual(api.cancelled, ['job1']);
});

test('R46 G1: a time set just before the app is closed still gets its alarm', async () => {
  const api = new FakeApi();
  const { rt } = await withJob(api);
  rt.visibility(false); // the first sync was still waiting its 1.5 s
  rt.stop();
  await settle();
  assert.equal(api.scheduled.length, 1);
});

test('R46 G1: without a connection (an underground car park) the cancel is kept and sent at the next start', async () => {
  const api = new FakeApi();
  const { rt, store } = await withJob(api);
  await rt.push!.sync();
  api.offline = true;
  rt.send('found');
  rt.visibility(false);
  rt.stop();
  await settle();
  assert.deepEqual(api.cancelled, []);
  api.offline = false;
  const again = await withJob(api, store);
  again.rt.visibility(false);
  await settle();
  assert.deepEqual(api.cancelled, ['job1']);
});

test('R46 G1: hiding the app before it has started never cancels a wanted alarm', async () => {
  const api = new FakeApi();
  const { rt, store } = await withJob(api);
  await rt.push!.sync();
  rt.stop();
  const clock = { now: () => T0 };
  const sensors = new SimSensors({ origin: CAR, you: null, compass: 'works', heading: 0, geoPermission: 'granted', wake: 'ok' }, clock);
  const rt2 = new AppRuntime(store, sensors, clock, { declination: () => 5, push: api });
  live.push(rt2);
  await rt2.push!.load(); // the job is known, the engine has not started
  rt2.visibility(false);
  await settle();
  assert.deepEqual(api.cancelled, []);
});

// ── G2: an end time inside the skipped hour ──

const end = (value: string, now: string) => parseOther({ kind: 'end', value }, Date.parse(now));

test('R32 G2: after the skipped hour has passed, 02:30 means tomorrow', () => {
  // 29 Mar 2026, Ljubljana: 02:00 CET becomes 03:00 CEST.
  assert.deepEqual(end('02:30', '2026-03-29T01:15:00Z'), { end: Date.parse('2026-03-30T00:30:00Z') }, '03:15 CEST → tomorrow 02:30 CEST');
  assert.deepEqual(end('02:30', '2026-03-29T01:00:00Z'), { end: Date.parse('2026-03-30T00:30:00Z') }, 'exactly 03:00 CEST → tomorrow');
});

test('R32 G2: before the skipped hour, 02:30 gives the moment just after the gap (03:00)', () => {
  for (const now of ['2026-03-29T00:30:00Z', '2026-03-28T10:00:00Z'])
    for (const v of ['02:00', '02:30', '02:59']) assert.deepEqual(end(v, now), { end: Date.parse('2026-03-29T01:00:00Z') }, `${v} at ${now}`);
  assert.deepEqual(end('03:00', '2026-03-29T00:30:00Z'), { end: Date.parse('2026-03-29T01:00:00Z') });
  assert.deepEqual(end('03:30', '2026-03-29T00:30:00Z'), { end: Date.parse('2026-03-29T01:30:00Z') });
});

// ── G3: accuracy that improves in small steps ──

const fixAt = (s: number, acc: number): Fix => ({ lat: CAR.lat, lon: CAR.lon, acc, ts: s * 1000, at: s * 1000, speed: 0, heading: null });

test('R8 G3: no stop while the best ±m improves in steps under 1 m that add up to 1 m or more in 3 s', () => {
  const c = new ParkCombiner('A', 0);
  [10, 9.2, 8.4, 7.6, 6.8, 6, 5.2, 4.4, 3.6, 2.8].forEach((a, i) => c.addFix(fixAt(i + 1, a)));
  assert.equal(c.stableGood(10000), false, 'improved by 2.4 m in the last 3 s');
  c.addFix(fixAt(11, 2.8));
  assert.equal(c.stableGood(11000), false, '4.4 m at 8 s, 2.8 m now');
  c.addFix(fixAt(12, 2.8));
  assert.equal(c.stableGood(12000), true, '3.6 m at 9 s, 2.8 m now: less than 1 m in 3 s');
});

// ── G5: a time chosen before the first position ──

test('R33 G5: a time chosen before the first position is announced once and still rings at the lead time', () => {
  const s = new Sim();
  s.init(null);
  s.send({ type: 'tapPark' });
  s.advance(500);
  s.send({ type: 'setMeter', end: s.now + 5 * 60000 + 700 });
  s.advance(1000);
  s.fix(0, 0, 8);
  s.advance(1000);
  assert.equal(s.fx.filter((f) => f.type === 'announce' && /minutes left/.test(f.text)).length, 1);

  const r = new Sim();
  r.init(null);
  r.send({ type: 'tapPark' });
  r.now += 333;
  r.send({ type: 'setMeter', end: r.now + 10 * 60000 + 1500 });
  r.advance(250);
  r.fix(0, 0, 8);
  r.advance(3000);
  assert.ok(r.has('alarm', (f) => f.kind === 'soon'), 'the alarm at the 10 min lead rings');
});

// ── G7: damaged meta record, and a delete that is blocked ──

async function fresh() {
  await new Promise<void>((res) => {
    const r = indexedDB.deleteDatabase(DB_NAME);
    r.onsuccess = r.onerror = r.onblocked = () => res();
  });
}

test('R42 G7: a damaged meta record is repaired and the spots stay; a newer version still opens Recovery', async () => {
  for (const bad of ['corrupt', { schemaVersion: 0 }, { schemaVersion: 'x' }, 7, [1]]) {
    await fresh();
    await new IdbStore().putSpot(makeSpot({ id: 'mine' }));
    const db = await openDB(DB_NAME);
    await db.put('meta', bad, 'meta');
    db.close();
    const loaded = await new IdbStore().load();
    assert.equal(loaded.spots[0].id, 'mine', 'the parked car is not lost over a version note');
    const db2 = await openDB(DB_NAME);
    const meta = (await db2.get('meta', 'meta')) as { schemaVersion?: number };
    db2.close();
    assert.equal(meta.schemaVersion, 1, JSON.stringify(bad));
  }
  const db = await openDB(DB_NAME);
  await db.put('meta', { schemaVersion: 2 }, 'meta');
  db.close();
  await assert.rejects(new IdbStore().load(), RecoveryNeeded);
});

test('R40 G7: a reset whose delete is blocked by another tab fails instead of reporting success', async () => {
  await fresh();
  await new IdbStore().putSpot(makeSpot());
  const other = await new Promise<IDBDatabase>((res) => {
    const r = indexedDB.open(DB_NAME);
    r.onsuccess = () => res(r.result);
  });
  other.onversionchange = null; // a tab that does not let go
  const s = new IdbStore();
  (s as unknown as { db: unknown }).db = {
    transaction() {
      throw new Error('broken');
    },
    close() {},
  };
  await assert.rejects(s.reset());
  other.close();
  await settle();
});

test('R40 G7: a reset that fails tells the person even when storage does not answer any more', async () => {
  class Stuck extends MemoryStore {
    stuck = false;
    async reset(): Promise<never> {
      this.stuck = true;
      throw new Error('blocked');
    }
    async load() {
      return this.stuck ? new Promise<never>(() => {}) : super.load();
    }
  }
  const clock = { now: () => T0 };
  const sensors = new SimSensors({ origin: CAR, you: null, compass: 'works', heading: 0, geoPermission: 'granted', wake: 'ok' }, clock);
  const rt = new AppRuntime(new Stuck([makeSpot()]), sensors, clock, { declination: () => 5 });
  live.push(rt);
  await rt.start();
  void rt.reset();
  await settle();
  assert.equal(rt.toast?.msg.key, 'error.generic');
});

// ── G8: readings no phone should give ──

test('R10 G8: cleanFix drops a ±m that is negative or not finite, and times outside the calendar', () => {
  const f = { lat: 46, lon: 14, acc: 8, ts: T0, speed: 0, heading: null };
  for (const acc of [-Infinity, Infinity, NaN, -1]) assert.equal(cleanFix({ ...f, acc }), null, `±${acc}`);
  for (const ts of [1e20, -1e20, NaN]) assert.equal(cleanFix({ ...f, ts }), null, `time ${ts}`);
  assert.equal(cleanFix({ ...f, acc: 0 })!.acc, 1, '0 from mock-location tools still counts as 1 m');
});

// ── G10: opened on another page ──

test('R17 G10: an app opened on Settings or History does not start GPS or the compass', async () => {
  const clock = { now: () => T0 };
  const started: string[] = [];
  const sensors = new SimSensors({ origin: CAR, you: null, compass: 'works', heading: 0, geoPermission: 'granted', wake: 'ok' }, clock);
  const gps = sensors.startGps.bind(sensors);
  sensors.startGps = (t, cb) => (started.push('gps'), gps(t, cb));
  const ori = sensors.startCompass.bind(sensors);
  sensors.startCompass = (cb) => (started.push('compass'), ori(cb));
  const { isMainRoute } = await import('../src/ui/routes');
  assert.deepEqual(['', '#/', '#/settings', '#/history/spot_1', '#/tips', '#/about', '#/inspect', '#/unknown'].map(isMainRoute), [true, true, false, false, false, false, false, true]);
  const rt = new AppRuntime(new MemoryStore([makeSpot()]), sensors, clock, { declination: () => 5, onMain: isMainRoute('#/settings') });
  live.push(rt);
  await rt.start();
  assert.deepEqual(started, []);
  rt.setOnMain(true);
  assert.deepEqual(started.sort(), ['compass', 'gps'], 'they start on the way back to the arrow');
});

export type _Spot = Spot;
