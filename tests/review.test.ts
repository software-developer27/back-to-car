// Revision 2 of the spec (review triage A1–A18): tests through the main screen's state machine.
// Test names start with the rule IDs, then the amendment.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Sim, makeSpot, settings, T0 } from './helpers';
import { isoLocal } from '../src/engine/format';

const vib = (s: Sim) => s.fx.filter((f) => f.type === 'vibrate').length;

// ── A1 through the engine ──

test('R8(a) A1, rev 3: a fast pair of good fixes does not stop Saving early; it stops at the 10 s minimum', () => {
  const s = new Sim();
  s.init(null);
  s.send({ type: 'tapPark' });
  s.now += 100;
  s.fix(0, 0, 8);
  s.now += 100;
  s.fix(0, 0, 8);
  assert.equal(s.e.mode, 'saving', 'not after 0.2 s');
  s.advance(2700);
  assert.equal(s.e.mode, 'saving', 'not at 2.9 s');
  s.advance(6900);
  assert.equal(s.e.mode, 'saving', 'not at 9.8 s');
  s.advance(250);
  assert.equal(s.e.mode, 'saved', 'at 10 s: held 5 s, no improvement for 3 s');
});

// ── A2: Exit saving ──

test('R13 A2: an old spot is replaced by any fresh exit save, whatever its ±m', () => {
  const s = new Sim();
  s.init(makeSpot({ accuracyM: 8, poor: true, poorReason: 'old', savedAt: isoLocal(T0 - 4 * 60000) }));
  s.send({ type: 'saveHere' });
  assert.equal(s.e.mode, 'exit');
  s.fix(30, 0, 40);
  s.advance(45000);
  assert.equal(s.e.mode, 'saved');
  assert.equal(s.e.spot!.accuracyM, 40);
  assert.equal(s.e.spot!.savedAtExit, true);
  assert.equal(s.e.spot!.poorReason, 'weak');
  assert.equal(s.e.savedView()!.outcome!.key, 'saved.exitUpdated');
});

test('R13 A2: weak ±60 plus an exit save of ±45 that ends by a move within 10 s → replaced, reason weak; Save this exit stays until 30 min', () => {
  const s = new Sim();
  s.init(makeSpot({ accuracyM: 60, poor: true, poorReason: 'weak', savedAt: isoLocal(T0) }));
  s.send({ type: 'saveHere' });
  s.fix(0, 0, 45);
  s.advance(1000);
  s.fix(2, 0, 45, { speed: 1.5 });
  s.advance(1000);
  s.fix(4, 0, 45, { speed: 1.5 });
  assert.equal(s.e.mode, 'saved');
  assert.equal(s.e.spot!.accuracyM, 45);
  assert.equal(s.e.spot!.poorReason, 'weak');
  assert.equal(s.e.spot!.leftEarly, false, 'left early keeps describing the park save');
  assert.equal(s.e.savedView()!.saveHere, true);
  s.advance(27 * 60000, 5000);
  assert.equal(s.e.savedView()!.saveHere, true);
  s.advance(3 * 60000, 5000);
  assert.equal(s.e.savedView()!.saveHere, false);
});

test('R13 A2: location refused during Exit saving → back where you came from with banner.location; spot unchanged', () => {
  const fromSaved = new Sim();
  fromSaved.init(null);
  fromSaved.send({ type: 'tapPark' });
  fromSaved.fix(0, 0, 50);
  fromSaved.advance(45000);
  const before = { ...fromSaved.e.spot! };
  fromSaved.send({ type: 'saveHere' });
  fromSaved.send({ type: 'geoError', code: 1 });
  assert.equal(fromSaved.e.mode, 'saved');
  assert.equal(fromSaved.e.savedView()!.outcome!.key, 'banner.location');
  assert.deepEqual({ ...fromSaved.e.spot!, updatedAt: '' }, { ...before, updatedAt: '' });

  const fromFind = new Sim();
  fromFind.init(makeSpot({ accuracyM: 50, poor: true, poorReason: 'weak' }));
  fromFind.fix(0, -100, 8);
  fromFind.send({ type: 'saveHere' });
  fromFind.send({ type: 'geoError', code: 1 });
  assert.equal(fromFind.e.mode, 'find');
  assert.equal(fromFind.e.findView()!.banner!.key, 'banner.location');
  assert.equal(fromFind.e.spot!.accuracyM, 50);
});

// ── A3: leaving the main route ──

test('R17 A3: opening Tips from Find stops GPS, compass, screen-on and buzz; returning starts them again', () => {
  const s = new Sim(0);
  s.init(makeSpot(), { hasBeenActive: true });
  s.fix(0, -100, 8);
  s.orient(90);
  s.send({ type: 'route', onMain: false });
  assert.deepEqual([s.e.gpsOn, s.e.compassOn, s.e.wakeWanted], [false, false, false]);
  const before = vib(s);
  s.orient(0); // turning the phone across the car's bearing
  s.now += 4000;
  s.orient(90);
  s.now += 4000;
  s.orient(0);
  assert.equal(vib(s), before, 'no buzz off the main route');
  s.send({ type: 'route', onMain: true });
  assert.deepEqual([s.e.gpsOn, s.e.compassOn, s.e.wakeWanted], [true, true, true]);
});

test('R8 A3: during Saving, leaving #/ counts as Done', () => {
  const s = new Sim();
  s.init(null);
  s.send({ type: 'tapPark' });
  s.fix(0, 0, 20);
  s.send({ type: 'route', onMain: false });
  assert.equal(s.e.mode, 'saved');
  assert.equal(s.e.gpsOn, false);
});

test('R16 A3: Car saved turning into Find while off the main route starts no sensors until you return', () => {
  const s = new Sim();
  s.init(null);
  s.send({ type: 'tapPark' });
  s.fix(0, 0, 20);
  s.send({ type: 'done' });
  s.send({ type: 'route', onMain: false });
  s.send({ type: 'visibility', visible: false });
  s.advance(130000, 5000);
  s.send({ type: 'visibility', visible: true });
  assert.equal(s.e.mode, 'find');
  assert.equal(s.e.gpsOn, false);
  s.send({ type: 'route', onMain: true });
  assert.equal(s.e.gpsOn, true);
});

// ── A4: stale fixes and the frozen angle ──

test('R29 A4: after a hide of 10 s or more the last fix is dropped: waiting, no distance, no Close view, no buzz', () => {
  const s = new Sim(0);
  s.init(makeSpot(), { hasBeenActive: true });
  s.orient(90);
  s.fix(0, -10, 5); // 10 m south of the car: Close view
  assert.ok(s.e.findView()!.close);
  s.send({ type: 'visibility', visible: false });
  s.advance(15000);
  s.send({ type: 'visibility', visible: true });
  const back = s.now;
  const v = s.e.findView()!;
  assert.equal(v.sub, 'waiting');
  assert.equal(v.dist, null);
  assert.equal(v.close, null);
  const before = vib(s);
  s.orient(0);
  s.now += 4000;
  s.orient(90);
  s.now += 4000;
  s.orient(0);
  assert.equal(vib(s), before, 'no buzz without a fresh fix');
  s.advance(back + 19000 - s.now);
  assert.notEqual(s.e.findView()!.banner?.key, 'banner.noFix');
  s.advance(1500);
  assert.equal(s.e.findView()!.banner!.key, 'banner.noFix', 'the 20 s count restarts on return');
});

test('R29 A4: a 5 s hide keeps the fix', () => {
  const s = new Sim();
  s.init(makeSpot());
  s.orient(0);
  s.fix(0, -100, 8);
  s.send({ type: 'visibility', visible: false });
  s.advance(5000);
  s.send({ type: 'visibility', visible: true });
  assert.equal(s.e.findView()!.sub, 'arrow');
  assert.equal(s.e.findView()!.distText, '100 m');
});

test('R29 A4: while visible, a fix that arrived more than 30 s ago counts as no fix', () => {
  const s = new Sim();
  s.init(makeSpot());
  s.orient(0);
  s.fix(0, -100, 8);
  s.advance(30000);
  assert.equal(s.e.findView()!.sub, 'arrow');
  s.advance(500);
  const v = s.e.findView()!;
  assert.equal(v.sub, 'waiting');
  assert.equal(v.dist, null);
  assert.equal(v.banner!.key, 'banner.noFix');
});

test('R18 A4: when the source switches from compass to walking, the compass angle does not stay as the frozen arrow', () => {
  const s = new Sim(0);
  s.init(makeSpot());
  s.fix(0, -100, 8);
  s.orient(30);
  assert.ok(s.e.arrowAngle() !== null);
  s.send({ type: 'settings', settings: settings({ ignoreCompass: true }) });
  assert.equal(s.e.arrowAngle(), null, 'grey ring until the first walking heading');
  assert.equal(s.e.findView()!.hasAngle, false);
  s.fix(0, -99, 8, { speed: 1.2, heading: 0 });
  assert.ok(Math.abs(s.e.arrowAngle()!) < 0.5);
  s.advance(6000);
  assert.ok(s.e.arrowAngle() !== null, 'a walking angle may freeze');
  assert.equal(s.e.findView()!.sub, 'standing');
});

// ── A5: Close view before any heading ──

test('R25 A5: car due south at 10 m, no compass, no walking yet → north-up, car drawn at the bottom, grey', () => {
  const s = new Sim();
  s.init(makeSpot({ accuracyM: 5 }), { orientationSupport: 'none' });
  s.fix(0, 10, 5); // you are 10 m north of the car
  const g = s.e.closeGeometry()!;
  assert.equal(g.northUp, true);
  assert.ok(Math.abs(Math.abs(g.angle) - 180) < 0.5, 'car at the bottom');
  assert.equal(s.e.findView()!.close!.northUp, true);
  assert.equal(s.e.findView()!.grey, true);
  s.fix(0, 9, 5, { speed: 1.1, heading: 180 }); // walking south, towards the car
  const g2 = s.e.closeGeometry()!;
  assert.equal(g2.northUp, false, 'heading-up as soon as a heading exists');
  assert.ok(Math.abs(g2.angle) < 1, 'car straight ahead');
});

// ── A6: compass checks and sensor permission ──

test('R19 A6: valid events, then one null → the compass stays', () => {
  const s = new Sim();
  s.init(makeSpot());
  s.fix(0, -100, 8);
  s.orient(10);
  s.send({ type: 'orientation', alpha: null, beta: null, gamma: null, absolute: true });
  s.orient(10);
  assert.equal(s.e.findView()!.source, 'compass');
  assert.equal(s.e.nocmpReason(), null);
});

test('R19 A6: beta wrapping from 179° to −179° counts as 2°, not 358° (no false "frozen")', () => {
  const s = new Sim();
  s.init(makeSpot());
  s.fix(0, -100, 8);
  for (let i = 0; i <= 110; i++) {
    s.now += 100;
    s.send({ type: 'orientation', alpha: 42, beta: i % 2 ? 179 : -179, gamma: 0, absolute: true });
  }
  assert.notEqual(s.e.nocmpReason(), 'frozen');
});

test('R19 A6: sensor permission denied → walking mode; no Start button again; a touch does not ask again', () => {
  const s = new Sim();
  s.init(makeSpot(), { needsSensorPermission: true });
  assert.equal(s.e.findView()!.startReason, 'sensors');
  s.send({ type: 'start' });
  assert.ok(s.has('requestSensorPermission'));
  assert.equal(s.e.compassOn, false, 'the listener waits for the answer');
  s.send({ type: 'sensorPermission', state: 'denied' });
  s.fix(0, -100, 8);
  assert.equal(s.e.findView()!.source, 'walking');
  assert.equal(s.e.nocmpReason(), 'none');
  s.clearFx();
  s.send({ type: 'touch' });
  assert.equal(s.has('requestSensorPermission'), false);
  s.send({ type: 'found' });
  s.send({ type: 'undo' });
  assert.equal(s.e.findView()!.startReason, null, 'the Start button does not come back');
});

test('R19 A6: sensor permission granted → the listener attaches then, and the 3 s silence count starts then', () => {
  const s = new Sim();
  s.init(makeSpot(), { needsSensorPermission: true });
  s.send({ type: 'start' });
  s.advance(5000);
  s.send({ type: 'sensorPermission', state: 'granted' });
  assert.equal(s.e.compassOn, true);
  s.fix(0, -100, 8);
  s.advance(2500);
  assert.equal(s.e.nocmpReason(), null, 'not silent yet: the count started at the answer');
  s.advance(600);
  assert.equal(s.e.nocmpReason(), 'silent');
});

// ── A7: declination from the car's spot ──

test('R21 A7: declination is computed from the car when Find starts, before the first fix; again at a first fix over 20 km away', () => {
  const calls: number[] = [];
  const s = new Sim(0);
  (s.e as unknown as { deps: { declination: (a: number) => number } }).deps.declination = (lat: number) => (calls.push(lat), lat);
  s.init(makeSpot({ lat: 46.05 }));
  assert.equal(s.e.declinationDeg, 46.05, 'from the car, before any fix');
  s.fix(0, -100, 8);
  assert.equal(s.e.declinationDeg, 46.05);
  assert.equal(calls.length, 1);
  const far = new Sim(0);
  (far.e as unknown as { deps: { declination: (a: number) => number } }).deps.declination = (lat: number) => lat;
  far.init(makeSpot({ lat: 46.05 }));
  far.fix(0, -30000, 8);
  assert.ok(far.e.declinationDeg! < 45.8, 'computed again at the far first fix');
});

test('R21 A7: θ_head right after the first fix is not inflated by the declination arriving late', () => {
  // A large declination makes the old bug visible: samples before and after it arrived differed by 30°.
  const s = new Sim(30);
  s.init(makeSpot());
  for (let i = 0; i < 10; i++) {
    s.now += 100;
    s.orient(20);
  }
  s.fix(0, -100, 8);
  for (let i = 0; i < 10; i++) {
    s.now += 100;
    s.orient(20);
  }
  assert.equal(Math.round(s.e.thetaNow()!.thHead), 10);
});

// ── A8: guidance mode per spot ──

test('R31 A8: spot 1 guided by walking, spot 2 by compass → spot 2 is stored as compass', () => {
  const s = new Sim();
  s.init(makeSpot({ id: 'one' }), {}, settings({ ignoreCompass: true }));
  s.fix(0, -100, 8);
  s.fix(0, -99, 8, { speed: 1.2, heading: 0 });
  s.advance(500);
  s.send({ type: 'found' });
  assert.equal(s.saves().at(-1)!.spot.guidanceMode, 'walking');
  s.send({ type: 'settings', settings: settings({ ignoreCompass: false }) });
  s.advance(11000);
  s.send({ type: 'tapPark' });
  s.fix(0, 0, 6);
  s.send({ type: 'done' });
  s.send({ type: 'guide' });
  s.fix(0, -100, 8);
  s.orient(0);
  s.advance(500);
  s.send({ type: 'found' });
  assert.equal(s.saves().at(-1)!.spot.guidanceMode, 'compass');
});

test('R31 A8: walking on a spot counts across a reload of the app', () => {
  const a = new Sim();
  a.init(makeSpot(), {}, settings({ ignoreCompass: true }));
  a.fix(0, -100, 8);
  a.fix(0, -99, 8, { speed: 1.2, heading: 0 });
  a.advance(500);
  const stored = a.saves().at(-1)!.spot;
  const b = new Sim();
  b.init(stored);
  b.fix(0, -100, 8);
  b.orient(0);
  b.send({ type: 'found' });
  assert.equal(b.saves().at(-1)!.spot.guidanceMode, 'walking');
});

// ── A9 (engine side): a new init ends the Undo window ──

test('R40 A9: re-initialising (Reset, Import) ends any open Undo', () => {
  const s = new Sim();
  s.init(makeSpot());
  s.send({ type: 'found' });
  assert.ok(s.e.undo);
  s.init(null);
  assert.equal(s.e.undo, null);
  s.send({ type: 'undo' });
  assert.equal(s.e.mode, 'park');
});

// ── A11, A12, A18: meter ──

test('R35 A11: after Add to calendar, No time limit shows the note without naming a button that is gone (meter.remind.old)', () => {
  const s = new Sim();
  s.init(makeSpot({ meterEnd: isoLocal(T0 + 60 * 60000) }));
  s.send({ type: 'remind' });
  s.send({ type: 'setMeter', end: null });
  const v = s.e.meterView();
  assert.equal(v.end, null);
  assert.equal(v.remind, 'none', 'no Add to calendar button now');
  assert.equal(v.note!.key, 'meter.remind.old');
});

test('R35 A11: after Add to calendar, a new chip end with milliseconds still shows meter.remind.changed', () => {
  // Found in the walk-through: a chip's end is now + N min to the millisecond, the stored end is whole seconds.
  const s = new Sim();
  s.init(makeSpot({ meterEnd: isoLocal(T0 + 60 * 60000) }));
  s.send({ type: 'remind' });
  s.send({ type: 'setMeter', end: T0 + 120 * 60000 + 437 });
  const v = s.e.meterView();
  assert.notEqual(v.end, null);
  assert.equal(v.note?.key, 'meter.remind.changed');
});

test('R35 A11: Add to calendar, then 2 h, then No time limit: the note stays until a new Add to calendar', () => {
  const s = new Sim();
  s.init(makeSpot({ meterEnd: isoLocal(T0 + 60 * 60000) }));
  s.send({ type: 'remind' });
  s.send({ type: 'setMeter', end: T0 + 120 * 60000 });
  s.send({ type: 'setMeter', end: null });
  assert.equal(s.e.meterView().note?.key, 'meter.remind.old');
  s.send({ type: 'setMeter', end: T0 + 30 * 60000 });
  assert.equal(s.e.meterView().note?.key, 'meter.remind.changed', 'the button is back, so the note names it again');
  s.send({ type: 'remind' });
  assert.equal(s.e.meterView().note?.key, 'meter.remind.done');
});

test('R33 A12: once the meter has ended, the view says ended (meter.ended instead of meter.ends)', () => {
  const s = new Sim();
  s.init(makeSpot({ meterEnd: isoLocal(T0 + 5 * 60000) }));
  assert.equal(s.e.meterView().ended, false);
  s.advance(5 * 60000 + 1000);
  assert.equal(s.e.meterView().ended, true);
});

test('R32 A11: on Car saved a set meter can be changed and cleared', () => {
  const s = new Sim();
  s.init(null);
  s.send({ type: 'tapPark' });
  s.fix(0, 0, 6);
  s.send({ type: 'done' });
  s.send({ type: 'setMeter', end: T0 + 60 * 60000 });
  s.send({ type: 'setMeter', end: T0 + 120 * 60000 });
  assert.equal(s.e.spot!.meterEnd, isoLocal(T0 + 120 * 60000));
  s.send({ type: 'setMeter', end: null });
  assert.equal(s.e.spot!.meterEnd, null);
});

const ends = (s: Sim) => s.fx.filter((f) => f.type === 'alarm' && f.kind === 'end').length;

test('R33 A18, rev 3: the end alarm happens once per meter end, in any state and on any route', () => {
  const s = new Sim();
  s.init(makeSpot({ meterEnd: isoLocal(T0 + 60000) }), { hasBeenActive: true });
  s.send({ type: 'route', onMain: false });
  s.advance(70000, 1000);
  assert.equal(ends(s), 1);
  s.send({ type: 'route', onMain: true });
  s.advance(5000, 1000);
  s.send({ type: 'found' });
  s.send({ type: 'undo' });
  s.advance(5000, 1000);
  assert.equal(ends(s), 1, 'still once');
});

test('R33 A18, rev 3: the meter end also rings during Saving; reopening later shows upAgo without an alarm', () => {
  const s = new Sim();
  s.init(null, { hasBeenActive: true });
  s.send({ type: 'tapPark' });
  s.send({ type: 'setMeter', end: T0 + 20000 });
  s.fix(0, 0, 25);
  s.advance(21000, 1000);
  assert.equal(ends(s), 1);

  const later = new Sim();
  later.init(makeSpot({ meterEnd: isoLocal(T0 - 2000) }), { hasBeenActive: true });
  later.advance(120000, 1000);
  assert.equal(later.fx.filter((f) => f.type === 'alarm' || f.type === 'vibrate').length, 0);
  assert.equal(later.e.meterView().pill.key, 'meter.pill.upAgo');
});

// ── A10 (engine side): in-memory mode banner ──

test('R28, R42 A10: in in-memory mode error.noStorage is the first banner on Find, with no ×', () => {
  const s = new Sim();
  s.init(makeSpot(), { noStorage: true, geoPermission: 'denied' });
  const b = s.e.findView()!.banner!;
  assert.equal(b.key, 'error.noStorage');
  assert.equal(b.closable, false);
  const p = new Sim();
  p.init(null, { noStorage: true });
  assert.equal(p.e.noStorage, true);
});

// ── A17: test panel ──

test('3b A17: the panel has wmm (ok or outdated); Car saved shows the saved result, frozen', () => {
  const s = new Sim();
  s.init(null);
  s.send({ type: 'tapPark' });
  s.fix(0, 0, 9);
  s.advance(1000);
  s.fix(0.5, 0, 7);
  s.advance(1000);
  s.fix(0, 0.5, 8);
  for (let i = 0; i < 8; i++) {
    s.advance(1000);
    s.fix(0, 0, 8);
  }
  assert.equal(s.e.mode, 'saved');
  const a = Object.fromEntries(s.e.panel());
  s.advance(20000);
  const b = Object.fromEntries(s.e.panel());
  assert.equal(a.lat, s.e.spot!.lat.toFixed(7));
  assert.equal(a.acc_best, '7.0');
  assert.equal(a.fixes, String(s.e.spot!.fixesUsed));
  for (const k of ['since', 'acc_now', 'acc_best', 'fixes', 'lat', 'lon', 'age', 't10']) assert.equal(b[k], a[k], `${k} is frozen`);

  const f = new Sim();
  f.init(makeSpot());
  f.fix(0, -100, 8);
  const keys = f.e.panel().map(([k]) => k);
  assert.ok(keys.indexOf('wmm') === keys.indexOf('decl') + 1);
  assert.equal(Object.fromEntries(f.e.panel()).wmm, 'ok');
});
