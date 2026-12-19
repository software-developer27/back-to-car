import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ParkCombiner } from './combiner';
import type { Fix } from './types';
import { distance, fromLocal, toLocal } from './geo';

const O = { lat: 46.05, lon: 14.5 };
/** A fix x m east and y m north of O, arriving at tSec, its timestamp ageSec before that. */
function fx(x: number, acc: number, speed: number | null, tSec: number, ageSec = 0, y = 0): Fix {
  const p = fromLocal(O, x, y);
  const at = Math.round(tSec * 1000);
  return { lat: p.lat, lon: p.lon, acc, ts: at - ageSec * 1000, at, speed, heading: null };
}
const eastOf = (p: { lat: number; lon: number }) => toLocal(O, p).x;
const near = (a: number, b: number, tol = 0.05) => Math.abs(a - b) <= tol;

test('R9 method B test vector (5.2): weighted mean 4.1 m east, third fix left out; ±5 m', () => {
  const b = new ParkCombiner('B', 0);
  const a = new ParkCombiner('A', 0);
  const fixes: Fix[] = [
    { lat: 46.05, lon: 14.5, acc: 5, ts: 1000, at: 1000, speed: 0, heading: null },
    { lat: 46.05, lon: 14.5001296, acc: 6, ts: 2000, at: 2000, speed: 0, heading: null },
    { lat: 46.05, lon: 14.5003887, acc: 13.5, ts: 3000, at: 3000, speed: 0, heading: null },
  ];
  for (const f of fixes) {
    b.addFix(f);
    a.addFix(f);
  }
  // The 30 m fix is far from the estimate (30 > 5 + 13.5), so it waits and is not used by either method.
  const eb = b.estimate()!;
  assert.equal(Number(eb.lon.toFixed(7)), 14.5000531);
  assert.equal(Math.round(distance(O, eb) * 10) / 10, 4.1);
  assert.equal(eb.acc, 5);
  const ea = a.estimate()!;
  assert.equal(ea.lon, 14.5);
  assert.equal(ea.acc, 5);
});

test('R9 method A: smallest ±m, the newest on a tie; ±m never below the best fix (acceptance 4)', () => {
  const a = new ParkCombiner('A', 0);
  a.addFix(fx(0, 9, 0, 1));
  a.addFix(fx(2, 7, 0, 2));
  a.addFix(fx(3, 7, 0, 3));
  const e = a.estimate()!;
  assert.equal(e.acc, 7);
  assert.ok(near(eastOf(e), 3));
});

// ── The Saving test table of PROTOCOL_SPEC 5.2 rev 2 (R8, R10; review findings 1 and 2) ──

test('R8, R10 table "Old first fix": not moved, not old; spot at 0.5 m, ±5 m', () => {
  const c = new ParkCombiner('A', 0);
  assert.equal(c.addFix(fx(-300, 8, 0, 1, 65)).moved, false);
  assert.equal(c.addFix(fx(0, 6, 0, 2)).moved, false, 'the first fresh fix is never judged as a move against old ones');
  assert.equal(c.addFix(fx(0.5, 5, 0, 3)).moved, false);
  const r = c.finish('done', 3000)!;
  assert.ok(near(eastOf(r), 0.5));
  assert.equal(r.acc, 5);
  assert.equal(r.old, false);
  assert.equal(r.poor, false);
});

test('R8, R10 table "Moving fix": no stop at 2 s; Done → spot at 0, ±8 m', () => {
  const c = new ParkCombiner('A', 0);
  c.addFix(fx(0, 8, 0, 1));
  assert.equal(c.addFix(fx(50, 5, 3, 2)).moved, false);
  assert.equal(c.stableGood(2000), false);
  const r = c.finish('done', 2000)!;
  assert.ok(near(eastOf(r), 0));
  assert.equal(r.acc, 8);
});

test('R8(a) rev 3 table "Fast pair": the good run must have lasted 5 s (was 3 s)', () => {
  const c = new ParkCombiner('A', 0);
  c.addFix(fx(0, 8, 0, 0.1));
  c.addFix(fx(0, 8, 0, 0.2));
  assert.equal(c.stableGood(200), false);
  for (let t = 1.1; t < 5.2; t += 1) c.addFix(fx(0, 8, 0, t));
  assert.equal(c.stableGood(3100), false, 'no longer at 3.1 s');
  assert.equal(c.stableGood(5099), false);
  assert.equal(c.stableGood(5100), true);
});

test('R8(a) a fix in use above 10 m ends the run of good fixes', () => {
  const c = new ParkCombiner('A', 0);
  c.addFix(fx(0, 8, 0, 1));
  c.addFix(fx(0, 12, 0, 2));
  c.addFix(fx(0, 8, 0, 3));
  c.addFix(fx(0, 8, 0, 4));
  assert.equal(c.stableGood(7000), false, 'run starts at 3 s');
  assert.equal(c.stableGood(8000), true);
});

test('R8(a) rev 3: no stop while the best ±m is still improving by 1 m or more; 3 s after the last improvement it may stop', () => {
  const c = new ParkCombiner('A', 0);
  [10, 9, 8, 7, 6, 5, 4].forEach((acc, i) => c.addFix(fx(0, acc, 0, i + 1)));
  assert.equal(c.stableGood(7000), false, 'improved at 7 s');
  assert.equal(c.stableGood(9999), false);
  c.addFix(fx(0, 4.5, 0, 8));
  c.addFix(fx(0, 4, 0, 9));
  assert.equal(c.stableGood(10000), true, 'run since 1 s, last improvement at 7 s');
});

test('R8(d) rev 3: a coarse network fix corrected by much sharper satellite fixes with no speed is not a move (your note: "25 m after 2–3 s")', () => {
  const c = new ParkCombiner('A', 0);
  c.addFix(fx(0, 25, null, 1)); // network fix
  assert.equal(c.addFix(fx(40, 12, null, 2)).moved, false, 'far: waits');
  assert.equal(c.addFix(fx(41, 10, null, 3)).moved, false, 'settled, not moved');
  const r = c.finish('done', 3000)!;
  assert.ok(near(eastOf(r), 41, 0.1));
  assert.equal(r.acc, 10);
  assert.equal(r.leftEarly, false);
  assert.equal(c.dots()[0].used, false, 'the network fix was dropped');
});

test('R10 rev 3 finding 1: cleanFix drops fixes without a position and lifts ±m below 1 m to 1 m', async () => {
  const { cleanFix } = await import('./combiner');
  const base = { lat: 46, lon: 14, acc: 5, ts: 1, speed: 0, heading: null };
  assert.equal(cleanFix({ ...base, acc: 0 })!.acc, 1);
  assert.equal(cleanFix({ ...base, acc: -3 }), null); // revision 4, G8: was 1 m, as if it were a very good one
  assert.equal(cleanFix({ ...base, acc: NaN }), null);
  assert.equal(cleanFix({ ...base, lat: NaN }), null);
  assert.equal(cleanFix({ ...base, lon: 200 }), null);
  assert.equal(cleanFix({ ...base, speed: NaN })!.speed, null);
  assert.equal(cleanFix({ ...base, acc: 0.4 })!.acc, 1);
});

test('R8(a), R10 table "Two old good fixes": no stop by (a)', () => {
  const c = new ParkCombiner('A', 0);
  c.addFix(fx(0, 8, 0, 1, 65));
  c.addFix(fx(0, 8, 0, 2, 65));
  assert.equal(c.stableGood(10000), false);
});

test('R8(d) table "Settling": not moved; first fix dropped; spot at 25.5 m, ±5 m (method A)', () => {
  const c = new ParkCombiner('A', 0);
  c.addFix(fx(0, 8, 0, 1));
  assert.equal(c.addFix(fx(25, 6, 0, 2)).moved, false);
  assert.equal(c.addFix(fx(25.5, 5, 0, 3)).moved, false);
  const r = c.finish('done', 3000)!;
  assert.ok(near(eastOf(r), 25.5));
  assert.equal(r.acc, 5);
  assert.equal(c.dots()[0].used, false, 'the first fix was dropped');
});

test('R8(d) table "Stray": stray dropped; spot near 0', () => {
  const c = new ParkCombiner('A', 0);
  c.addFix(fx(0, 5, 0, 1));
  c.addFix(fx(40, 6, 0, 2));
  c.addFix(fx(0.5, 5, 0, 3));
  const r = c.finish('done', 3000)!;
  assert.ok(Math.abs(eastOf(r)) <= 0.6);
  assert.equal(c.dots()[1].used, false);
});

test('R8(d) table "Walking away": moved; spot at 0', () => {
  const c = new ParkCombiner('A', 0);
  c.addFix(fx(0, 5, 0, 1));
  assert.equal(c.addFix(fx(8, 5, 1.3, 2)).moved, false);
  assert.equal(c.addFix(fx(9.3, 5, 1.3, 3)).moved, true);
  const r = c.finish('moved', 3000)!;
  assert.ok(near(eastOf(r), 0));
  assert.equal(r.leftEarly, true);
});

test('R8(d) table "No speed reported": moved; spot at 0', () => {
  const c = new ParkCombiner('A', 0);
  c.addFix(fx(0, 40, null, 1));
  assert.equal(c.addFix(fx(100, 40, null, 2)).moved, false);
  assert.equal(c.addFix(fx(101, 40, null, 3)).moved, true);
  const r = c.finish('moved', 3000)!;
  assert.ok(near(eastOf(r), 0));
});

test('R8, R10 table "Replay": stale cached fix → coarse network fix → satellite fixes settling → walking off', () => {
  const c = new ParkCombiner('A', 0);
  const steps: [Fix, boolean][] = [
    [fx(-400, 15, null, 0.4, 90), false], // stale cached fix, 90 s old
    [fx(60, 25, null, 1.5, 0, 40), false], // coarse network fix
    [fx(0, 14, 0, 3), false], // first satellite fix: far from the network fix, waits
    [fx(0.5, 12, 0, 4), false], // settles: the network fix is dropped
    [fx(0.3, 11, 0, 5, 0, 0.2), false],
    [fx(0.2, 11, 0, 6), false],
    [fx(4, 11, 1.4, 7), false], // walking off: waits
    [fx(5.5, 11, 1.4, 8), true], // second fast fix: moved
  ];
  for (const [f, moved] of steps) assert.equal(c.addFix(f).moved, moved, `fix at ${f.at} ms`);
  const r = c.finish('moved', 8000)!;
  assert.ok(Math.abs(eastOf(r)) < 0.6, 'spot at the settled satellite position');
  assert.equal(r.acc, 11);
  assert.equal(r.old, false);
  assert.equal(r.leftEarly, true);
});

test('R10 a waiting fix is used only when saving ends for another reason while no fresh fix is in use', () => {
  const c = new ParkCombiner('A', 0);
  c.addFix(fx(0, 8, 0, 1, 70)); // old
  c.addFix(fx(30, 6, 2, 2)); // fresh but fast: waits
  const r = c.finish('timeout', 30000)!;
  assert.ok(near(eastOf(r), 30));
  assert.equal(r.old, false);
});

test('R10 moved while no fix is in use: the first move fix is saved, rough "moved" (Deviation 2)', () => {
  const c = new ParkCombiner('A', 0);
  c.addFix(fx(0, 40, 2, 1));
  assert.equal(c.addFix(fx(20, 40, 2, 2)).moved, true);
  const r = c.finish('moved', 2000)!;
  assert.ok(near(eastOf(r), 0));
  assert.equal(r.poorReason, 'moved');
});

test('R11 rough mark and reasons; R13 an exit save never gets reason "moved"', () => {
  const weak = new ParkCombiner('A', 0);
  weak.addFix(fx(0, 45, 0, 1));
  const r1 = weak.finish('timeout', 30000)!;
  assert.deepEqual([r1.poor, r1.poorReason, r1.leftEarly], [true, 'weak', false]);

  const moved = new ParkCombiner('A', 0);
  moved.addFix(fx(0, 45, 0, 1));
  moved.addFix(fx(0, 40, 1.5, 2));
  moved.addFix(fx(10, 40, 1.5, 3));
  const r2 = moved.finish('moved', 3000)!;
  assert.deepEqual([r2.poor, r2.poorReason, r2.leftEarly], [true, 'moved', true]);

  const late = new ParkCombiner('A', 0);
  late.addFix(fx(0, 45, 0, 1));
  late.addFix(fx(0, 40, 1.5, 12));
  late.addFix(fx(10, 40, 1.5, 13));
  assert.equal(late.finish('moved', 13000)!.poorReason, 'weak', 'moved after 10 s counts as weak');

  const exit = new ParkCombiner('A', 0, true);
  exit.addFix(fx(0, 45, 0, 1));
  exit.addFix(fx(0, 40, 1.5, 2));
  exit.addFix(fx(10, 40, 1.5, 3));
  assert.equal(exit.finish('moved', 3000)!.poorReason, 'weak');

  const old = new ParkCombiner('A', 0);
  old.addFix(fx(0, 9, 0, 1, 120));
  const r5 = old.finish('done', 2000)!;
  assert.deepEqual([r5.poor, r5.poorReason], [true, 'old']);
});

test('R12: nothing usable → no result', () => {
  assert.equal(new ParkCombiner('A', 0).finish('timeout', 30000), null);
});

test('3b t10 counts only fresh fixes in use', () => {
  const c = new ParkCombiner('A', 0);
  c.addFix(fx(0, 5, 0, 1, 70)); // old ±5: does not count
  c.addFix(fx(0, 12, 0, 2));
  c.addFix(fx(0, 9, 0, 4));
  assert.equal(c.t10(), 4);
});
