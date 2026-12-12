import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ParkCombiner } from './combiner';
import type { Fix } from './types';
import { distance, fromLocal } from './geo';

const O = { lat: 46.05, lon: 14.5 };
let clock = 0;
function fx(x: number, acc: number, o: Partial<Fix> = {}): Fix {
  clock += 1000;
  const p = fromLocal(O, x, 0);
  return { lat: p.lat, lon: p.lon, acc, ts: clock, at: clock, speed: 0, heading: null, ...o };
}

test('R9 method B test vector (5.2): weighted mean 4.1 m east, third fix left out; ±5 m', () => {
  clock = 0;
  const b = new ParkCombiner('B', 0);
  const fixes: Fix[] = [
    { lat: 46.05, lon: 14.5, acc: 5, ts: 1, at: 1, speed: 0, heading: null },
    { lat: 46.05, lon: 14.5001296, acc: 6, ts: 2, at: 2, speed: 0, heading: null },
    { lat: 46.05, lon: 14.5003887, acc: 13.5, ts: 3, at: 3, speed: 0, heading: null },
  ];
  const a = new ParkCombiner('A', 0);
  for (const f of fixes) {
    b.addFix(f);
    a.addFix(f);
  }
  const eb = b.estimate()!;
  assert.equal(Number(eb.lon.toFixed(7)), 14.5000531);
  assert.equal(eb.lat, 46.05);
  assert.equal(Math.round(distance(O, eb) * 10) / 10, 4.1);
  assert.equal(eb.fixesUsed, 2);
  assert.equal(eb.acc, 5);
  const ea = a.estimate()!;
  assert.equal(ea.lon, 14.5);
  assert.equal(ea.acc, 5);
});

test('R9 method A: smallest ±m, the newest on a tie; ±m never below the best fix (acceptance 4)', () => {
  clock = 0;
  const a = new ParkCombiner('A', 0);
  a.addFix(fx(0, 9));
  a.addFix(fx(2, 7));
  a.addFix(fx(3, 7));
  const e = a.estimate()!;
  assert.equal(e.acc, 7);
  assert.ok(Math.abs(distance(fromLocal(O, 3, 0), e)) < 0.01);
});

test('R8(a): every fix of the last 3 s at ±10 m or better, at least 2', () => {
  clock = 0;
  const c = new ParkCombiner('A', 0);
  c.addFix(fx(0, 12));
  assert.equal(c.stableGood(clock), false);
  c.addFix(fx(0, 9));
  assert.equal(c.stableGood(clock), false, 'the 12 m fix is still inside the last 3 s');
  c.addFix(fx(0, 8));
  c.addFix(fx(0, 7));
  assert.equal(c.stableGood(clock), true);
});

test('R8(d), R10: two consecutive movement fixes end Saving and are not used; one stray fix is used', () => {
  clock = 0;
  const c = new ParkCombiner('A', 0);
  c.addFix(fx(0, 8));
  assert.equal(c.addFix(fx(0, 7, { speed: 1.2 })).moved, false); // stray
  assert.equal(c.addFix(fx(1, 9)).moved, false);
  assert.equal(c.estimate()!.acc, 7, 'the single stray fix counts after all');
  assert.equal(c.addFix(fx(30, 4)).moved, false); // far: held
  assert.equal(c.addFix(fx(60, 3)).moved, true); // far again: moved
  const r = c.finish('moved', clock)!;
  assert.equal(r.acc, 7, 'the movement fixes are not used');
  assert.equal(r.leftEarly, true);
});

test('R10: an old fix (timestamp over 60 s old) is used only while no newer fix exists', () => {
  clock = 100000;
  const c = new ParkCombiner('A', 0);
  c.addFix(fx(0, 5, { ts: 100000 - 61000 + 1000 }));
  assert.equal(c.estimate()!.old, true);
  c.addFix(fx(0, 20));
  const e = c.estimate()!;
  assert.equal(e.old, false);
  assert.equal(e.acc, 20);
});

test('R11 rough mark and reasons', () => {
  clock = 0;
  const weak = new ParkCombiner('A', 0);
  weak.addFix(fx(0, 45));
  const r1 = weak.finish('timeout', 30000)!;
  assert.deepEqual([r1.poor, r1.poorReason, r1.leftEarly], [true, 'weak', false]);

  clock = 0;
  const moved = new ParkCombiner('A', 0);
  moved.addFix(fx(0, 45));
  moved.addFix(fx(0, 40, { speed: 1.5 }));
  moved.addFix(fx(10, 40, { speed: 1.5 }));
  const r2 = moved.finish('moved', clock)!;
  assert.deepEqual([r2.poor, r2.poorReason, r2.leftEarly], [true, 'moved', true]);

  clock = 0;
  const late = new ParkCombiner('A', 0);
  late.addFix(fx(0, 45));
  clock = 12000;
  late.addFix(fx(0, 40, { speed: 1.5 }));
  late.addFix(fx(10, 40, { speed: 1.5 }));
  const r3 = late.finish('moved', clock)!;
  assert.equal(r3.poorReason, 'weak', 'moved after 10 s counts as weak');
  assert.equal(r3.leftEarly, true);

  clock = 0;
  const good = new ParkCombiner('A', 0);
  good.addFix(fx(0, 25));
  const r4 = good.finish('done', 5000)!;
  assert.equal(r4.poor, false);
});

test('R12: nothing usable → no result', () => {
  const c = new ParkCombiner('A', 0);
  assert.equal(c.finish('timeout', 30000), null);
});

test('moved off before any usable fix: the first movement fix is kept as a rough spot', () => {
  clock = 0;
  const c = new ParkCombiner('A', 0);
  c.addFix(fx(0, 40, { speed: 2 }));
  c.addFix(fx(20, 40, { speed: 2 }));
  const r = c.finish('moved', clock)!;
  assert.ok(r);
  assert.equal(r.poorReason, 'moved');
  assert.ok(distance(O, r) < 0.01);
});
