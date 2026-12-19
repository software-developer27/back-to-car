// Revision 3 (step 07 fix round): the Sonnet review's findings, written as tests and run against
// version 1.1.0 first. Test names start with the rule IDs, then "F<n>" for the finding.
import 'fake-indexeddb/auto';
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Sim, makeSpot, T0, CAR } from './helpers';
import { normaliseSpot } from '../src/engine/backup';
import { spotsToCsv } from '../src/engine/csv';
import { parseOther } from '../src/engine/meter';
import { IdbStore, MemoryStore, DB_NAME } from '../src/storage/store';
import { AppRuntime } from '../src/state/runtime';
import { SimSensors } from '../src/sensors/sim';
import { defaultSettings, type Settings, type Spot } from '../src/engine/types';
import { isoLocal } from '../src/engine/format';

const live: AppRuntime[] = [];
afterEach(() => live.splice(0).forEach((r) => r.stop()));

async function runtime(store: MemoryStore, now = { t: T0 }) {
  const clock = { now: () => now.t };
  const sensors = new SimSensors({ origin: CAR, you: null, compass: 'works', heading: 0, geoPermission: 'granted', wake: 'ok' }, clock);
  const rt = new AppRuntime(store, sensors, clock, { declination: () => 5, random: () => 0.5, download: () => {} });
  live.push(rt);
  await rt.start();
  return { rt, now };
}
const fixEv = (acc: number, t = T0) => ({ type: 'fix' as const, now: t, fix: { lat: CAR.lat, lon: CAR.lon, acc, ts: t, speed: 0, heading: null } });
const settle = () => new Promise((r) => setTimeout(r, 30));

// ── F1: a fix with accuracy 0 ──

test('R7, R9 F1: a fix with accuracy 0 never gives a spot that the loader refuses', async () => {
  const s = new Sim();
  s.init(null);
  s.send({ type: 'tapPark' });
  s.advance(1000);
  s.fix(0, 0, 0);
  s.advance(1000);
  s.fix(0, 0, 0);
  s.send({ type: 'done' });
  const spot = s.saves().at(-1)!.spot;
  assert.ok(spot.accuracyM >= 1, `accuracyM ${spot.accuracyM}`);
  assert.ok(normaliseSpot(spot), 'the loader accepts what the engine writes');
  await new Promise<void>((res) => {
    const r = indexedDB.deleteDatabase(DB_NAME);
    r.onsuccess = r.onerror = r.onblocked = () => res();
  });
  await new IdbStore().putSpot(spot);
  const loaded = await new IdbStore().load();
  assert.equal(loaded.spots.length, 1);
});

test('R9 F1: method B with an accuracy-0 fix gives a finite position', () => {
  const s = new Sim();
  s.init(null, {}, { ...defaultSettings(isoLocal(T0)), testing: { ...defaultSettings('x').testing, parkMethod: 'B' } });
  s.send({ type: 'tapPark' });
  s.fix(0, 0, 0);
  s.advance(1000);
  s.fix(0.5, 0, 0);
  s.send({ type: 'done' });
  const spot = s.e.spot!;
  assert.ok(Number.isFinite(spot.lat) && Number.isFinite(spot.lon));
});

// ── F2: storage that refuses writes ──

class RefusesSpotWrites extends MemoryStore {
  async putSpot(): Promise<never> {
    throw new DOMException('quota', 'QuotaExceededError');
  }
}

test('R42 F2: when storage refuses every spot write, the spot is still saved for this visit and the person is told', async () => {
  const { rt } = await runtime(new RefusesSpotWrites());
  rt.send('tapPark');
  rt.dispatch(fixEv(8));
  await settle();
  rt.send('done');
  await new Promise((r) => setTimeout(r, 700)); // the write is tried twice, 250 ms apart
  assert.equal(rt.engine.mode, 'saved', 'Car saved, not back on Park');
  assert.ok(rt.activeSpot(), 'the spot lives in memory');
  assert.equal(rt.memoryMode, true);
  assert.equal(rt.engine.noStorage, true, 'error.noStorage banner from now on');
});

// ── F3: a Reset that fails ──

test('R40 F3: a failed Reset leaves the screen and the data in step', async () => {
  class FailReset extends MemoryStore {
    async reset(): Promise<never> {
      throw new Error('boom');
    }
  }
  const { rt } = await runtime(new FailReset([makeSpot({ id: 'cur' })]));
  assert.equal(rt.engine.mode, 'find');
  await rt.reset();
  assert.equal(rt.toast!.msg.key, 'error.generic');
  assert.equal(rt.activeSpot()!.id, 'cur', 'the data still holds the spot');
  assert.equal(rt.engine.spot?.id, 'cur', 'and the screen guides to it');
  assert.equal(rt.engine.mode, 'find');
});

// ── F4: the × on the rough banner ──

test('R13, R28 F4: hiding the rough banner with × keeps Save this exit on Find while it is offered', () => {
  const s = new Sim();
  s.init(makeSpot({ accuracyM: 48, poor: true, poorReason: 'weak' }));
  s.fix(0, -100, 8);
  let v = s.e.findView()!;
  assert.equal(v.banner!.action, 'saveHere');
  assert.equal(v.saveHere, false, 'the banner carries it');
  s.send({ type: 'hideBanner', id: 'rough' });
  v = s.e.findView()!;
  assert.notEqual(v.banner?.action, 'saveHere');
  assert.equal(v.saveHere, true, 'a Save this exit button stays');
  s.advance(31 * 60000, 60000);
  s.fix(0, -100, 8);
  assert.equal(s.e.findView()!.saveHere, false, 'not after the 30 min (R14)');
});

// ── F5: killed during Saving after a poor first fix ──

test('R7, R11 F5: a spot stored at a poor first fix is marked rough, so a cold start offers Save this exit', () => {
  const s = new Sim();
  s.init(null);
  s.send({ type: 'tapPark' });
  s.advance(1000);
  s.fix(0, 0, 60);
  const stored = s.saves().at(-1)!.spot; // the app is killed here
  assert.equal(stored.poor, true);
  assert.equal(stored.poorReason, 'weak');
  const cold = new Sim();
  cold.init(stored);
  cold.fix(0, -100, 8);
  const b = cold.e.findView()!.banner!;
  assert.equal(b.key, 'banner.rough.saveHere');
});

// ── F8: one toast slot ──

test('R31 F8: a notice that arrives while the Found it Undo is open does not hide the Undo button', async () => {
  const { rt } = await runtime(new MemoryStore([makeSpot({ id: 'cur' })]));
  rt.send('found');
  assert.equal(rt.toast!.action, 'undoFound');
  rt.showToast({ key: 'settings.offlineReady' });
  assert.equal(rt.toast!.action, 'undoFound', 'Undo still offered');
});

// ── F9: end time on a 25-hour day ──

test('R32 F9: on the 25-hour day the end time means the next time the clock shows it', () => {
  // 25 Oct 2026, Ljubljana: 03:00 CEST becomes 02:00 CET. Now 02:30 CEST; the ticket says 02:15,
  // which comes again 45 min later (02:15 CET).
  const now = Date.parse('2026-10-25T00:30:00Z');
  const r = parseOther({ kind: 'end', value: '02:15' }, now);
  assert.deepEqual(r, { end: Date.parse('2026-10-25T01:15:00Z') });
});

test('R32 F9: on the 23-hour day a time inside the skipped hour gives the moment just after it, which the screen shows', () => {
  // 29 Mar 2026, Ljubljana: 02:00 CET becomes 03:00 CEST. Now 01:30 CET; 02:30 does not exist that night.
  const now = Date.parse('2026-03-29T00:30:00Z');
  assert.deepEqual(parseOther({ kind: 'end', value: '02:30' }, now), { end: Date.parse('2026-03-29T01:00:00Z') }); // 03:00 CEST (revision 4, G2: was 03:30)
  assert.deepEqual(parseOther({ kind: 'end', value: '04:00' }, now), { end: Date.parse('2026-03-29T02:00:00Z') });
  assert.deepEqual(parseOther({ kind: 'end', value: '01:00' }, now), { end: Date.parse('2026-03-29T23:00:00Z') }, 'earlier means tomorrow, 01:00 CEST');
});

// ── F10: spreadsheet formulas in an imported id ──

test('R38 F10: the CSV export does not start a cell with a formula character', () => {
  const s: Spot = { ...makeSpot({ id: '=HYPERLINK("http://x","y")', status: 'found', foundAt: isoLocal(T0 + 60000) }) };
  const line = spotsToCsv([s]).split('\r\n')[1];
  assert.ok(!/^"?[=+\-@]/.test(line), line);
  assert.ok(line.includes('HYPERLINK'), 'the id is kept, only made harmless');
});

// ── F11: import of a huge or unreadable file ──

test('R39 F11: a file that cannot be read or is far too large is refused with a message, nothing changes', async () => {
  const { rt } = await runtime(new MemoryStore([makeSpot({ id: 'cur' })]));
  const unreadable = { size: 100, text: () => Promise.reject(new Error('NotReadableError')) };
  assert.deepEqual(await rt.readImport(unreadable), { ok: false, error: 'import.errDamaged' });
  let read = false;
  const huge = { size: 200 * 1024 * 1024, text: () => ((read = true), Promise.resolve('{}')) };
  assert.deepEqual(await rt.readImport(huge), { ok: false, error: 'import.errNotBackup' });
  assert.equal(read, false, 'a huge file is not read into memory');
  assert.equal(rt.activeSpot()!.id, 'cur');
});

// Keep the type import used when the settings helper changes.
export type _S = Settings;
