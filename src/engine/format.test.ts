import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as f from './format';

test('±m rounds up; above 100 m to 10 m (CONTENT 0, R30)', () => {
  assert.equal(f.fmtAcc(7.2), '8');
  assert.equal(f.fmtAcc(8), '8');
  assert.equal(f.fmtAcc(62.1), '63');
  assert.equal(f.fmtAcc(100), '100');
  assert.equal(f.fmtAcc(100.4), '110');
  assert.equal(f.fmtAcc(113), '120');
  assert.equal(f.fmtAcc(0.4), '1');
});

test('distance bands, including the band promotion (3c, R30)', () => {
  assert.equal(f.fmtDist(0), '0 m');
  assert.equal(f.fmtDist(43), '45 m');
  assert.equal(f.fmtDist(97.4), '95 m');
  assert.equal(f.fmtDist(98), '100 m');
  assert.equal(f.fmtDist(238), '240 m');
  assert.equal(f.fmtDist(999), '1.0 km');
  assert.equal(f.fmtDist(1234), '1.2 km');
  assert.equal(f.fmtDist(9960), '10 km');
  assert.equal(f.fmtDist(120400), '120 km');
  assert.equal(f.fmtDist(12345000), '12 345 km');
  assert.equal(f.fmtDistSpoken(238), '240 metres');
  assert.equal(f.fmtDistSpoken(1234), '1.2 kilometres');
});

test('walking time at 83 m per minute, at least 1 min, hidden beyond 10 km', () => {
  assert.equal(f.walkingMinutes(10), 1);
  assert.equal(f.walkingMinutes(240), 3);
  assert.equal(f.walkingMinutes(10000), 120);
  assert.equal(f.walkingMinutes(10001), null);
});

test('durations and time since', () => {
  assert.equal(f.fmtDur(3), '3 min');
  assert.equal(f.fmtDur(42), '42 min');
  assert.equal(f.fmtDur(95), '1 h 35 min');
  assert.equal(f.fmtDur(120), '2 h');
  assert.equal(f.fmtAgo(10_000), '1 min');
  assert.equal(f.fmtAgo(12 * 60000), '12 min');
  assert.equal(f.fmtAgo(3 * 3600000 + 59 * 60000), '3 h');
  assert.equal(f.fmtAgo(26 * 3600000), '1 day');
  assert.equal(f.fmtAgo(50 * 3600000), '2 days');
});

test('clock, dates and ISO with offset (Europe/Ljubljana)', () => {
  const ms = Date.parse('2026-12-12T13:32:05Z'); // 14:32:05 local, CET
  assert.equal(f.fmtTime(ms), '14:32');
  assert.equal(f.fmtDate(ms), 'Sat 12 Dec');
  assert.equal(f.fmtDateLong(ms), '12 Dec 2026');
  assert.equal(f.fmtYmd(ms), '2026-12-12');
  assert.equal(f.fmtHHMM(ms), '1432');
  assert.equal(f.isoLocal(ms), '2026-12-12T14:32:05+01:00');
  assert.equal(f.parseIso('2026-12-12T14:32:05+01:00'), ms);
  const summer = Date.parse('2026-07-01T10:00:00Z');
  assert.equal(f.isoLocal(summer), '2026-07-01T12:00:00+02:00');
});

test('decimal year', () => {
  assert.equal(f.decimalYear(Date.UTC(2025, 0, 1)), 2025);
  assert.ok(Math.abs(f.decimalYear(Date.UTC(2026, 6, 2, 12)) - 2026.5) < 0.002);
});
