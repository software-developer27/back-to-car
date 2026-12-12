import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compassHeading, HeadingFilter, CompassMonitor, MIN_HORIZONTAL } from './heading';

// Test vectors from PROTOCOL_SPEC 5.3 (acceptance 9).
const vectors: [number, number, number, number | null, number][] = [
  [0, 0, 0, 0.0, 1.0],
  [30, 0, 0, 330.0, 1.0],
  [300, 0, 0, 60.0, 1.0],
  [30, 90, 0, 330.0, 1.0],
  [30, 60, 20, 315.4, 1.358],
  [200, 80, -30, 186.0, 1.142],
  [30, 0, 60, 289.1, 1.323],
  [30, 135, 0, null, 0.0],
];

test('heading for any hold passes the 5.3 test vectors, including hold-last (R22)', () => {
  for (const [a, b, g, h, len] of vectors) {
    const s = compassHeading(a, b, g);
    assert.equal(Math.round(s.length * 1000) / 1000, len, `length ${a},${b},${g}`);
    if (h === null) assert.ok(s.length < MIN_HORIZONTAL, 'keeps the last heading');
    else assert.equal((((Math.round(s.heading * 10) / 10) % 360) + 360) % 360, h, `heading ${a},${b},${g}`);
  }
});

test('R22 smoothing: α = 1 − e^(−Δt/0.25 s) on sine and cosine, wraps through north', () => {
  const f = new HeadingFilter();
  assert.ok(Math.abs(f.update(350, 0) - 350) < 1e-9);
  const v = f.update(10, 250); // α = 1 − e^−1 ≈ 0.632
  // Weighted between 350° and 10° through north, not through 180°.
  assert.ok(v > 355 || v < 5, String(v));
  for (let t = 500; t <= 3000; t += 50) f.update(10, t);
  assert.ok(Math.abs(f.value! - 10) < 0.1);
});

test('R19: missing compass, null alpha, silent, frozen and the switch', () => {
  const none = new CompassMonitor();
  none.setSupport('none');
  none.start(0);
  assert.equal(none.reason(0), 'none');

  const nul = new CompassMonitor();
  nul.start(0);
  nul.sample(10, null, null, null, true);
  assert.equal(nul.reason(20), 'null');
  assert.equal(nul.walkingForSession, true);

  const silent = new CompassMonitor();
  silent.start(0);
  assert.equal(silent.reason(2999), null);
  assert.equal(silent.reason(3000), 'silent');
  silent.sample(4000, 10, 0, 0, true);
  assert.equal(silent.reason(4000), null, 'cleared when valid events arrive later');
  assert.equal(silent.walkingForSession, false);

  const frozen = new CompassMonitor();
  frozen.start(0);
  for (let t = 0; t <= 10500; t += 100) frozen.sample(t, 42.0, (t / 10500) * 10, 0, true);
  assert.equal(frozen.reason(10500), 'frozen');

  const turning = new CompassMonitor();
  turning.start(0);
  for (let t = 0; t <= 10500; t += 100) turning.sample(t, 42 + t / 1000, (t / 10500) * 10, 0, true);
  assert.equal(turning.reason(10500), null);

  const sw = new CompassMonitor();
  sw.start(0);
  sw.ignore = true;
  assert.equal(sw.reason(0), 'switch');
  sw.ignore = false;
  assert.equal(sw.reason(0), null);

  const rel = new CompassMonitor();
  rel.start(0);
  assert.equal(rel.sample(10, 30, 0, 0, false), false, 'non-absolute events are ignored');
});
