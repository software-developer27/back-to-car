// Revision 4: the words agreed in WORDING.md, and the texts that depend on the situation
// (language review, 2026-12-19).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { strings } from '../src/data/content';
import { isoLocal } from '../src/engine/format';
import { Sim, makeSpot, T0 } from './helpers';

const md = readFileSync(fileURLToPath(new URL('../WORDING.md', import.meta.url)), 'utf8');
/** Words from the column "Not" of WORDING.md. */
const banned = md
  .split(/\r?\n/)
  .filter((l) => /^\| /.test(l) && !/^\| Use \|/.test(l))
  .flatMap((l) => l.split('|')[2].split(','))
  .map((w) => w.trim())
  .filter(Boolean);

/** Only the owner sees these (the two History rows show with the test panel on), or no person does. */
const NOT_CHECKED = /^(testing\.|panel\.|preview\.|ics\.prodid$|file\.raw$|history\.detail\.(fixes|method))/;
/** Agreed uses of a word from the list. */
const ALLOWED: Record<string, string[]> = { 'tips.parking.text': ['in the open'] };

test('WORDING.md: no app text uses a word from the column "Not"', () => {
  assert.ok(banned.length >= 20, `only ${banned.length} words read from WORDING.md; parser broken?`);
  const bad: string[] = [];
  for (const [k, v] of Object.entries(strings)) {
    if (NOT_CHECKED.test(k)) continue;
    for (const w of banned) if (new RegExp(`\\b${w}\\b`, 'i').test(v) && !ALLOWED[k]?.includes(w)) bad.push(`${k}: "${w}" in "${v}"`);
  }
  assert.deepEqual(bad, []);
});

test('R13: a spot saved at the exit is called the exit, never the car, while the arrow leads there', () => {
  const exit = makeSpot({ savedAtExit: true, exitSavedAt: isoLocal(T0) });
  const s = new Sim();
  s.init(exit, { orientationSupport: 'none' });
  s.fix(0, -100, 5, { speed: 1.3, heading: 0 });
  const walking = s.e.findView()!;
  assert.equal(walking.place, 'The exit');
  assert.equal(walking.a11y, 'Exit ahead, 100 metres');
  s.advance(6000);
  const standing = s.e.findView()!;
  assert.deepEqual(standing.standing, { key: 'find.standing', vars: { dir: 'north', place: 'The exit' } });
  s.fix(0, -10, 5);
  const close = s.e.findView()!.close!;
  assert.equal(close.text, 'close.textExit');
  assert.equal(close.label, 'a11y.closeViewExit');
  const said = s.fx.flatMap((f) => (f.type === 'announce' ? [f.text] : []));
  assert.equal(said.length, 2);
  for (const x of said) assert.ok(/exit/.test(x) && !/your car/.test(x), x);

  const car = new Sim();
  car.init(makeSpot());
  car.fix(0, -10, 5);
  assert.equal(car.e.findView()!.close!.text, 'close.text');
});

test('R13: while saving at the exit the status does not say Saved, because nothing is stored yet', () => {
  const s = new Sim();
  s.init(makeSpot({ accuracyM: 48, poor: true, poorReason: 'weak' }));
  s.send({ type: 'saveHere' });
  s.fix(0, 0, 20);
  assert.equal(s.e.savingView()!.status.key, 'saving.improvingExit');
  s.fix(0, 0, 8);
  assert.equal(s.e.savingView()!.status.key, 'saving.holdingExit');
});

test('R42: when storage does not work, Car saved asks to keep the app open instead of allowing to close it', () => {
  for (const [noStorage, key] of [
    [false, 'saved.closeHint'],
    [true, 'saved.keepOpen'],
  ] as const) {
    const s = new Sim();
    s.init(null, { noStorage });
    s.send({ type: 'tapPark' });
    s.fix(0, 0, 8);
    s.send({ type: 'done' });
    assert.equal(s.e.savedView()!.closeHint, key);
  }
});

test('R33: the last minute is announced as "1 minute"', () => {
  const s = new Sim();
  s.init(makeSpot({ meterEnd: isoLocal(T0 + 50000) }));
  s.advance(1000);
  assert.ok(s.has('announce', (f) => f.text === 'Parking: 1 minute left.'));
});
