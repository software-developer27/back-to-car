import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseCof, field, declination, isOutdated } from '../src/engine/wmm';

const read = (p: string) => readFileSync(fileURLToPath(new URL(p, import.meta.url)), 'utf8');
const model = parseCof(read('../src/data/wmm/WMM.COF'));

function rows(text: string): number[][] {
  return text
    .split(/\r?\n/)
    .filter((l) => l.trim() && !l.trim().startsWith('#'))
    .map((l) => l.trim().split(/\s+/).map(Number));
}

test('WMM.COF is NOAA WMM2025 (header and 90 coefficient lines)', () => {
  assert.equal(model.epoch, 2025.0);
  assert.equal(model.name, 'WMM-2025');
  assert.equal(model.releaseDate, '11/13/2024');
  assert.equal(model.nMax, 12);
  assert.equal(model.g[1], -29351.8);
});

// NOAA's official test-value file (100 points, 2025.0–2029.5, 0–98 km): acceptance line 11.
test('declination matches every value in NOAA WMM2025_TestValues.txt within 0.05°', () => {
  const data = rows(read('./fixtures/WMM2025_TestValues.txt'));
  assert.equal(data.length, 100);
  let worstD = 0;
  let worstXYZ = 0;
  for (const [year, alt, lat, lon, D, , , X, Y, Z] of data) {
    const f = field(model, lat, lon, alt, year);
    worstD = Math.max(worstD, Math.abs(f.declination - D));
    worstXYZ = Math.max(worstXYZ, Math.abs(f.x - X), Math.abs(f.y - Y), Math.abs(f.z - Z));
  }
  assert.ok(worstD <= 0.05, `worst declination difference ${worstD}°`);
  // X, Y, Z are given to 1e-6 nT: a much stricter check that the maths is the same.
  assert.ok(worstXYZ < 0.01, `worst field difference ${worstXYZ} nT`);
});

test('declination matches the 12 values of the technical report table within 0.05°', () => {
  const data = rows(read('./fixtures/WMM2025_report_testvalues.txt'));
  assert.equal(data.length, 12);
  for (const [year, alt, lat, lon, X, Y, Z, , , , D] of data) {
    const f = field(model, lat, lon, alt, year);
    assert.ok(Math.abs(f.declination - D) <= 0.05, `${lat},${lon}: ${f.declination} vs ${D}`);
    assert.ok(Math.abs(f.x - X) < 0.1 && Math.abs(f.y - Y) < 0.1 && Math.abs(f.z - Z) < 0.1);
  }
});

test('Slovenia at the end of 2026: about +4.6° to +5.1° east (5.4, sanity only)', () => {
  const koper = declination(model, 45.55, 13.73, 2026.95);
  const maribor = declination(model, 46.55, 15.65, 2026.95);
  assert.ok(koper > 4 && koper < 5.5, String(koper));
  assert.ok(maribor > 4.5 && maribor < 6, String(maribor));
});

test('the model is out of date from 2030 (5.4)', () => {
  assert.equal(isOutdated(model, 2029.99), false);
  assert.equal(isOutdated(model, 2030.0), true);
});
