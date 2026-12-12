import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distance, bearing, toLocal, fromLocal, circularMean, circularSd, norm180, norm360 } from './geo';

// Test vectors from PROTOCOL_SPEC 5.1, to 0.1 m and 0.1° (R30, acceptance 10).
const vectors: [number, number, number, number, number, number][] = [
  [46.05, 14.5, 46.0509, 14.5013, 141.7, 45.1],
  [46.05, 14.5, 46.04982, 14.49974, 28.3, 225.1],
  [46.05, 14.5, 46.05, 14.50015, 11.6, 90.0],
  [46.0511, 14.5051, 46.5547, 15.6459, 103996.3, 57.0],
];

test('distance and bearing pass the spec test vectors (5.1)', () => {
  for (const [a, b, c, d, dist, br] of vectors) {
    const p = { lat: a, lon: b };
    const q = { lat: c, lon: d };
    assert.equal(Math.round(distance(p, q) * 10) / 10, dist);
    assert.equal(Math.round(bearing(p, q) * 10) / 10, br);
  }
});

test('local plane round trip within 1 mm at 50 m', () => {
  const o = { lat: 46.05, lon: 14.5 };
  const p = fromLocal(o, 30, -40);
  const back = toLocal(o, p);
  assert.ok(Math.abs(back.x - 30) < 0.001 && Math.abs(back.y + 40) < 0.001);
  assert.ok(Math.abs(distance(o, p) - 50) < 0.05);
});

test('angle helpers: 359° and 1° average to 0°', () => {
  assert.ok(Math.abs(norm180(circularMean([359, 1])!)) < 1e-9);
  assert.equal(norm360(-30), 330);
  assert.equal(norm180(270), -90);
  assert.equal(circularSd([10]), 0);
  assert.ok(Math.abs(circularSd([0, 20]) - 10.0) < 0.1);
});
