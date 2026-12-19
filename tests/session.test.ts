// Rules R1–R35 at the level of the main screen's state machine, with the injected clock and
// simulated sensors. Test names start with the rule IDs (README has the rule → test map).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Sim, makeSpot, settings, T0, at } from './helpers';
import { isoLocal } from '../src/engine/format';

/** Park, get good fixes, end on Car saved (revision 3: saving runs at least 10 s). */
function parkGood(s: Sim, acc = 6) {
  s.init(null);
  s.send({ type: 'tapPark' });
  for (let i = 0; i < 12 && s.e.mode === 'saving'; i++) {
    s.advance(1000);
    s.fix(i % 2 ? 0.5 : 0, 0, acc);
  }
}

test('R1 cold start: no active spot → Park; an active spot → Find (acceptance 1)', () => {
  const a = new Sim();
  a.init(null);
  assert.equal(a.e.mode, 'park');
  const b = new Sim();
  b.init(makeSpot());
  assert.equal(b.e.mode, 'find');
  const c = new Sim();
  c.init(makeSpot({ status: 'found' }));
  assert.equal(c.e.mode, 'park');
});

test('R2 Find starts by itself when location is allowed; Start for prompt and sensor permission; banner for denied', () => {
  const g = new Sim();
  g.init(makeSpot());
  assert.ok(g.has('gps', (f) => f.on && f.timeout === 60000));
  assert.ok(g.has('compass', (f) => f.on));
  assert.ok(g.has('wake', (f) => f.on));

  const unsupported = new Sim();
  unsupported.init(makeSpot(), { geoPermission: 'unsupported' });
  assert.ok(unsupported.has('gps', (f) => f.on));

  const p = new Sim();
  p.init(makeSpot(), { geoPermission: 'prompt' });
  assert.equal(p.has('gps'), false);
  assert.equal(p.e.findView()!.sub, 'start');
  assert.equal(p.e.findView()!.startReason, 'location');
  p.send({ type: 'start' });
  assert.ok(p.has('gps', (f) => f.on));

  const sen = new Sim();
  sen.init(makeSpot(), { needsSensorPermission: true });
  assert.equal(sen.e.findView()!.startReason, 'sensors');
  sen.send({ type: 'start' });
  assert.ok(sen.has('requestSensorPermission'));
  assert.ok(sen.has('gps', (f) => f.on));

  const d = new Sim();
  d.init(makeSpot(), { geoPermission: 'denied' });
  const b = d.e.findView()!.banner!;
  assert.equal(b.key, 'banner.location');
  assert.equal(b.action, 'retry');
  assert.equal(d.has('gps'), false);
});

test('R2/acceptance 19: refused location → one message with Try again; never asks again by itself', () => {
  const s = new Sim();
  s.init(makeSpot());
  s.send({ type: 'geoError', code: 1 });
  assert.equal(s.e.findView()!.banner!.id, 'location');
  s.clearFx();
  s.advance(120000);
  assert.equal(s.has('gps', (f) => f.on), false, 'no automatic retry loop');
  s.send({ type: 'retryLocation' });
  assert.ok(s.has('gps', (f) => f.on));
});

test('R3 a touch unlocks buzz and retries screen-on', () => {
  const s = new Sim();
  s.init(makeSpot());
  assert.equal(s.e.findView()!.buzzHint, true);
  s.send({ type: 'wake', state: 'refused' });
  s.clearFx();
  s.send({ type: 'touch' });
  assert.equal(s.e.touched, true);
  assert.equal(s.e.findView()!.buzzHint, false);
  assert.ok(s.has('wake', (f) => f.on));
});

test('R4 far: above 20 km shows banner.far; × hides it until Find is left', () => {
  const s = new Sim();
  s.init(makeSpot());
  s.fix(0, 25000, 10);
  assert.equal(s.e.findView()!.banner!.key, 'banner.far');
  s.send({ type: 'hideBanner', id: 'far' });
  assert.equal(s.e.findView()!.banner, null);
  s.send({ type: 'found' });
  s.send({ type: 'undo' });
  s.fix(0, 25000, 10);
  assert.equal(s.e.findView()!.banner!.key, 'banner.far', 'back after leaving Find');
});

test('R5 a meter that ended while the app was closed shows "Time is up · N min ago"', () => {
  const s = new Sim();
  s.init(makeSpot({ meterEnd: isoLocal(T0 - 12 * 60000) }));
  const v = s.e.meterView();
  assert.equal(v.pill.key, 'meter.pill.upAgo');
  assert.equal(v.pill.vars!.ago, '12 min');
  assert.equal(s.has('vibrate'), false, 'no buzz for a meter that ended while closed');
});

test('R6 I parked here: persistent storage asked in the same tap, then watchPosition with timeout 30 s (acceptance 2)', () => {
  const s = new Sim();
  s.init(null);
  const out = s.send({ type: 'tapPark' });
  assert.equal(out[0].type, 'persist');
  assert.ok(out.some((f) => f.type === 'gps' && f.on && f.timeout === 30000));
  assert.equal(s.e.mode, 'saving');
});

test('R6 location refused during Saving → banner on Park; I parked here retries', () => {
  const s = new Sim();
  s.init(null);
  s.send({ type: 'tapPark' });
  s.send({ type: 'geoError', code: 1 });
  assert.equal(s.e.mode, 'park');
  assert.equal(s.e.parkBanner, 'location');
  s.send({ type: 'tapPark' });
  assert.equal(s.e.mode, 'saving');
});

test('R7 the first usable fix creates the active spot at once; updates at most once a second (acceptance 2)', () => {
  const s = new Sim();
  s.init(null);
  s.send({ type: 'tapPark' });
  s.advance(500);
  s.fix(0, 0, 25);
  let saves = s.saves();
  assert.equal(saves.length, 1);
  assert.equal(saves[0].spot.status, 'active');
  assert.equal(saves[0].spot.savedAt, isoLocal(T0), 'saved at = the Park tap');
  s.now += 200;
  s.fix(0, 0, 20);
  s.now += 200;
  s.fix(0, 0, 18);
  assert.equal(s.saves().length, 1, 'not more than once a second');
  s.advance(1000);
  saves = s.saves();
  assert.equal(saves.length, 2);
  assert.equal(saves[1].spot.accuracyM, 18);
});

test('R8(a) rev 3: Saving stops by itself on a good signal, never before 10 s (acceptance 3)', () => {
  const s = new Sim();
  s.init(null);
  s.send({ type: 'tapPark' });
  for (let i = 0; i < 9; i++) {
    s.advance(1000);
    s.fix(0, 0, 6);
  }
  assert.equal(s.e.mode, 'saving', 'not at 9 s, though ±6 m has held for 8 s');
  assert.equal(s.e.savingView()!.status.key, 'saving.holding');
  s.advance(1000);
  assert.equal(s.e.mode, 'saved', 'at the 10 s minimum');
  assert.ok(s.has('gps', (f) => !f.on));
  assert.equal(s.e.spot!.accuracyM, 6);
});

test('R8(b) rev 3: Saving stops at 45 s once a fix exists; with a location question the count starts at the answer', () => {
  const s = new Sim();
  s.init(null);
  s.send({ type: 'tapPark' });
  s.advance(500);
  s.fix(0, 0, 25);
  s.advance(44000);
  assert.equal(s.e.mode, 'saving');
  s.advance(1000);
  assert.equal(s.e.mode, 'saved');

  const p = new Sim();
  p.init(null, { geoPermission: 'prompt' });
  p.send({ type: 'tapPark' });
  p.advance(20000); // reading Chrome's question
  p.send({ type: 'geoPermission', state: 'granted' });
  p.fix(0, 0, 25);
  p.advance(44000);
  assert.equal(p.e.mode, 'saving');
  p.advance(1500);
  assert.equal(p.e.mode, 'saved');
});

test('R8(c) Done and (f) Cancel work at any moment; Cancel leaves no spot (acceptance 3)', () => {
  const s = new Sim();
  s.init(null);
  s.send({ type: 'tapPark' });
  s.fix(0, 0, 25);
  s.send({ type: 'done' });
  assert.equal(s.e.mode, 'saved');

  const c = new Sim();
  c.init(null);
  c.send({ type: 'tapPark' });
  c.fix(0, 0, 25);
  const id = c.e.spot!.id;
  c.send({ type: 'cancel' });
  assert.equal(c.e.mode, 'park');
  assert.equal(c.e.spot, null);
  assert.ok(c.has('delete', (f) => f.id === id));
});

test('R8(d) moving off ends Saving; the movement fixes are not used (acceptance 3)', () => {
  const s = new Sim();
  s.init(null);
  s.send({ type: 'tapPark' });
  s.fix(0, 0, 25);
  s.advance(1000);
  s.fix(1, 0, 22);
  s.advance(1000);
  s.fix(3, 0, 12, { speed: 1.4 });
  s.advance(1000);
  s.fix(5, 0, 11, { speed: 1.4 });
  assert.equal(s.e.mode, 'saved');
  assert.equal(s.e.spot!.accuracyM, 22);
  assert.equal(s.e.spot!.leftEarly, true);
});

test('R8(e), R12 the page hidden ends Saving; hidden before any fix saves nothing', () => {
  const s = new Sim();
  s.init(null);
  s.send({ type: 'tapPark' });
  s.fix(0, 0, 25);
  s.send({ type: 'visibility', visible: false });
  assert.equal(s.e.mode, 'saved');

  const h = new Sim();
  h.init(null);
  h.send({ type: 'tapPark' });
  h.send({ type: 'visibility', visible: false });
  assert.equal(h.e.mode, 'park');
  assert.equal(h.e.parkMessage!.key, 'park.hiddenBeforeFix');
});

test('R9 ±m shown never drops below the best single fix, method A and B (acceptance 4)', () => {
  for (const parkMethod of ['A', 'B'] as const) {
    const s = new Sim();
    s.init(null, {}, settings({ parkMethod }));
    s.send({ type: 'tapPark' });
    s.fix(0, 0, 14);
    s.advance(1000);
    s.fix(3, 0, 12);
    s.advance(1000);
    s.fix(1, 1, 13);
    s.send({ type: 'done' });
    assert.equal(s.e.spot!.accuracyM, 12);
    assert.equal(s.e.spot!.method, parkMethod);
  }
});

test('R11 weak: every fix above ±30 m → rough, saved.weak, Save this exit for 30 min (acceptance 5)', () => {
  const s = new Sim();
  s.init(null);
  s.send({ type: 'tapPark' });
  for (let i = 0; i < 45; i++) {
    s.fix(0, 0, 45);
    s.advance(1000);
  }
  assert.equal(s.e.mode, 'saved');
  const v = s.e.savedView()!;
  assert.equal(v.outcome!.key, 'saved.weak');
  assert.equal(v.saveHere, true);
  assert.equal(s.e.spot!.poorReason, 'weak');
});

test('R11 old fix → saved.old with its age', () => {
  const s = new Sim();
  s.init(null);
  s.send({ type: 'tapPark' });
  s.fix(0, 0, 12, { ageMs: 3 * 60000 });
  s.send({ type: 'done' });
  const v = s.e.savedView()!;
  assert.equal(v.outcome!.key, 'saved.old');
  assert.equal(v.outcome!.vars!.min, 3);
  assert.equal(v.saveHere, true);
});

test('R11, R12 moving off within 10 s with ±45 m → saved.moved and no Save this exit; no fix in 30 s → park.noPosition (acceptance 6)', () => {
  const s = new Sim();
  s.init(null);
  s.send({ type: 'tapPark' });
  s.fix(0, 0, 45);
  s.advance(1000);
  s.fix(2, 0, 45, { speed: 1.5 });
  s.advance(1000);
  s.fix(4, 0, 45, { speed: 1.5 });
  assert.equal(s.e.savedView()!.outcome!.key, 'saved.moved');
  assert.equal(s.e.savedView()!.saveHere, false);

  const n = new Sim();
  n.init(null);
  n.send({ type: 'tapPark' });
  n.advance(30000);
  assert.equal(n.e.mode, 'park');
  assert.equal(n.e.parkMessage!.key, 'park.noPosition');
  assert.equal(n.saves().length, 0, 'nothing saved');
});

test('R13 Save this exit replaces position and ±m, keeps parking time and meter, marks saved at exit (acceptance 7)', () => {
  const s = new Sim();
  s.init(null);
  s.send({ type: 'tapPark' });
  s.send({ type: 'setMeter', end: T0 + 3600000 });
  s.fix(0, 0, 60);
  s.advance(45000);
  const savedAt = s.e.spot!.savedAt;
  s.advance(4 * 60000);
  s.send({ type: 'saveHere' });
  assert.equal(s.e.mode, 'exit');
  s.fix(80, 20, 7);
  for (let i = 0; i < 10; i++) {
    s.advance(1000);
    s.fix(80, 20, 6);
  } // R8(a) rev 3: at least 10 s, good fixes held 5 s
  assert.equal(s.e.mode, 'saved');
  const sp = s.e.spot!;
  assert.equal(sp.accuracyM, 6);
  assert.equal(sp.savedAt, savedAt);
  assert.equal(sp.meterEnd, isoLocal(T0 + 3600000));
  assert.equal(sp.savedAtExit, true);
  assert.equal(sp.poor, false);
  assert.ok(Math.abs(sp.lat - at(80, 20).lat) < 1e-6);
  assert.equal(s.e.savedView()!.outcome!.key, 'saved.exitUpdated');
});

test('R13 a worse exit save keeps the old spot; no fix → exitNoPosition; Cancel returns where you came from', () => {
  const s = new Sim();
  s.init(null);
  s.send({ type: 'tapPark' });
  s.fix(0, 0, 40);
  s.advance(45000);
  s.send({ type: 'saveHere' });
  s.fix(50, 0, 70);
  s.advance(45000);
  assert.equal(s.e.savedView()!.outcome!.key, 'saved.exitKept');
  assert.equal(s.e.savedView()!.outcome!.vars!.m, '40');
  assert.equal(s.e.spot!.accuracyM, 40);
  s.send({ type: 'saveHere' });
  s.advance(30000);
  assert.equal(s.e.savedView()!.outcome!.key, 'saved.exitNoPosition');
  s.send({ type: 'guide' });
  s.send({ type: 'saveHere' });
  assert.equal(s.e.mode, 'exit');
  s.send({ type: 'cancel' });
  assert.equal(s.e.mode, 'find');
  assert.equal(s.e.spot!.accuracyM, 40);
});

test('R13, R14 Save this exit only for weak or old, within 30 min of the first save, also after a rough exit save', () => {
  const s = new Sim();
  s.init(null);
  s.send({ type: 'tapPark' });
  s.fix(0, 0, 60);
  s.advance(45000);
  s.advance(10 * 60000);
  s.send({ type: 'saveHere' });
  s.fix(0, 0, 45);
  s.advance(45000);
  assert.equal(s.e.spot!.accuracyM, 45, 'smaller ±m replaces even if still rough');
  assert.equal(s.e.savedView()!.saveHere, true);
  s.advance(17 * 60000 + 30000);
  assert.equal(s.e.savedView()!.saveHere, true);
  s.advance(2 * 60000);
  assert.equal(s.e.savedView()!.saveHere, false, 'counted from the first save');
  s.send({ type: 'saveHere' });
  assert.equal(s.e.mode, 'saved', 'no Save this exit after 30 min');
});

test('R15 Car saved runs no sensors; R16 2 min hidden → Find, 30 s → still Car saved (acceptance 8)', () => {
  const s = new Sim();
  parkGood(s);
  assert.equal(s.e.gpsOn || s.e.compassOn || s.e.wakeWanted, false);
  s.send({ type: 'visibility', visible: false });
  s.advance(30000);
  s.send({ type: 'visibility', visible: true });
  assert.equal(s.e.mode, 'saved');
  s.send({ type: 'visibility', visible: false });
  s.advance(120000);
  s.send({ type: 'visibility', visible: true });
  assert.equal(s.e.mode, 'find');
  const cold = new Sim();
  cold.init(s.e.spot);
  assert.equal(cold.e.mode, 'find');
});

test('R16 Guide me back → Find', () => {
  const s = new Sim();
  parkGood(s);
  s.send({ type: 'guide' });
  assert.equal(s.e.mode, 'find');
});

test('R17 sensors start on Find, stop when hidden and on leaving, start again when visible (acceptance 20)', () => {
  const s = new Sim();
  s.init(makeSpot());
  assert.deepEqual([s.e.gpsOn, s.e.compassOn, s.e.wakeWanted], [true, true, true]);
  s.send({ type: 'visibility', visible: false });
  assert.deepEqual([s.e.gpsOn, s.e.compassOn], [false, false]);
  s.send({ type: 'visibility', visible: true });
  assert.deepEqual([s.e.gpsOn, s.e.compassOn, s.e.wakeWanted], [true, true, true]);
  s.send({ type: 'found' });
  assert.deepEqual([s.e.gpsOn, s.e.compassOn, s.e.wakeWanted], [false, false, false]);
});

test('R18, R19 Ignore compass → walking mode with the compass-ignored banner', () => {
  const s = new Sim();
  s.init(makeSpot(), {}, settings({ ignoreCompass: true }));
  s.fix(0, 100, 8);
  s.orient(180);
  const v = s.e.findView()!;
  assert.equal(v.source, 'walking');
  assert.equal(v.banner!.key, 'banner.compassIgnored');
  assert.equal(v.sub, 'standing');
});

test('R19 a silent compass → walking after 3 s; back to compass when events arrive', () => {
  const s = new Sim();
  s.init(makeSpot());
  s.fix(0, 100, 8);
  s.advance(3000);
  assert.equal(s.e.findView()!.source, 'walking');
  assert.equal(s.e.findView()!.banner!.key, 'banner.noCompass');
  s.orient(180);
  assert.equal(s.e.findView()!.source, 'compass');
});

test('R20 walking mode: grey arrow and find.standing while standing, sentences while walking (acceptance 16)', () => {
  const s = new Sim();
  s.init(makeSpot(), { orientationSupport: 'none' });
  s.fix(0, 100, 5); // car is south
  let v = s.e.findView()!;
  assert.equal(v.sub, 'standing');
  assert.equal(v.grey, true);
  assert.equal(v.hasAngle, false, 'grey ring: no angle yet');
  assert.equal(v.standing!.vars!.dir, 'south');
  s.advance(1000);
  s.fix(0, 95, 5, { speed: 1.3, heading: 180 }); // walking south, towards the car
  v = s.e.findView()!;
  assert.equal(v.sub, 'arrow');
  assert.equal(v.sentence, 'ahead');
  assert.equal(v.banner, null, 'no-compass banner goes once a walking heading exists');
  s.advance(5500);
  v = s.e.findView()!;
  assert.equal(v.sub, 'standing');
  assert.equal(v.hasAngle, true, 'frozen grey arrow at its last angle');
});

test('R21 true north: declination added to compass headings only, never to walking headings (acceptance 12)', () => {
  const on = new Sim(5);
  on.init(makeSpot());
  on.fix(0, -100, 8); // car is north (bearing 0)
  on.orient(355); // magnetic 355 + 5 = true 0
  assert.ok(Math.abs(on.e.arrowAngle()!) < 0.01);
  const off = new Sim(5);
  off.init(makeSpot(), {}, settings({ trueNorth: false }));
  off.fix(0, -100, 8);
  off.orient(355);
  assert.ok(Math.abs(off.e.arrowAngle()! - 5) < 0.01);
  const walk = new Sim(5);
  walk.init(makeSpot(), {}, settings({ ignoreCompass: true }));
  walk.fix(0, -100, 8);
  walk.fix(0, -99, 8, { speed: 1.2, heading: 0 });
  assert.ok(Math.abs(walk.e.arrowAngle()!) < 0.01);
});

test('R22 heading keeps its last value when the phone is held so the heading is undefined', () => {
  const s = new Sim();
  s.init(makeSpot());
  s.fix(0, -100, 8);
  s.orient(90);
  const before = s.e.filter.value;
  s.send({ type: 'orientation', alpha: 30, beta: 135, gamma: 0, absolute: true });
  assert.equal(s.e.filter.value, before);
});

test('R23 wedge: ±θ with a steady compass at 30 m and 100 m; none while standing (acceptance 13)', () => {
  const s = new Sim(0);
  s.init(makeSpot({ accuracyM: 8 }));
  s.fix(0, -30, 8);
  for (let i = 0; i < 20; i++) {
    s.now += 50;
    s.orient(0);
  }
  assert.equal(Math.round(s.e.findView()!.wedge!), 17);
  s.fix(0, -100, 8);
  assert.equal(Math.round(s.e.findView()!.wedge!), 11);
  const w = new Sim();
  w.init(makeSpot(), { orientationSupport: 'none' });
  w.fix(0, -100, 8);
  assert.equal(w.e.findView()!.wedge, null);
});

test('R24 buzz: none before the first touch; one 60 ms pulse; none with Vibration off or in Close view (acceptance 14)', () => {
  const s = new Sim(0);
  s.init(makeSpot());
  s.fix(0, -100, 8);
  s.orient(90);
  s.orient(0);
  assert.equal(s.has('vibrate'), false, 'no touch yet');
  s.send({ type: 'touch' });
  s.orient(90);
  s.now += 4000;
  s.orient(0);
  assert.ok(s.has('vibrate', (f) => f.ms === 60));

  const off = new Sim(0);
  off.init(makeSpot(), { hasBeenActive: true }, settings({ vibration: false }));
  off.fix(0, -100, 8);
  off.orient(0);
  assert.equal(off.has('vibrate'), false);

  const close = new Sim(0);
  close.init(makeSpot(), { hasBeenActive: true });
  close.fix(0, -10, 5);
  close.orient(0);
  assert.equal(close.e.findView()!.close !== null, true);
  assert.equal(close.has('vibrate'), false);
});

test('R25 Close view at 15 m or inside the combined ±m; "within about N m" (acceptance 15)', () => {
  const s = new Sim();
  s.init(makeSpot({ accuracyM: 8 }));
  s.fix(0, -16, 8);
  assert.equal(s.e.findView()!.close, null);
  s.fix(0, -14, 8);
  const v = s.e.findView()!;
  assert.ok(v.close);
  assert.equal(v.close!.n, 30); // 14 + 11.3 = 25.3 → 30
  assert.ok(s.has('announce', (f) => f.text.startsWith('You are near your car.')));
  s.fix(0, -19, 8);
  assert.ok(s.e.findView()!.close, 'stays on below 1.3 T');
  s.fix(0, -20, 8);
  assert.equal(s.e.findView()!.close, null);
});

test('R26 compass care through the engine: steady walking with a 35° difference for 10 s', () => {
  const s = new Sim(0);
  s.init(makeSpot());
  for (let i = 0; i <= 12; i++) {
    s.now += 1000;
    s.orient(35); // compass says 35°, walking north
    s.fix(0, -200 + i * 1.2, 5, { speed: 1.2, heading: 0 });
  }
  assert.equal(s.e.findView()!.banner!.key, 'banner.compassCare');
});

test('R27 screen-on released after 10 min idle; a touch asks again; refusal → banner.screen (acceptance 20)', () => {
  const s = new Sim();
  s.init(makeSpot());
  s.orient(0);
  s.send({ type: 'wake', state: 'held' });
  // Standing still with GPS fixes coming in (R29: the fix stays fresh).
  for (let i = 0; i < 108; i++) {
    s.fix(0, -100, 8);
    s.advance(5000, 5000);
  }
  assert.equal(s.e.findView()!.screenPaused, false);
  for (let i = 0; i < 12; i++) {
    s.fix(0, -100, 8);
    s.advance(5000, 5000);
  }
  assert.equal(s.e.findView()!.screenPaused, true);
  assert.ok(s.has('wake', (f) => !f.on));
  s.clearFx();
  s.send({ type: 'touch' });
  assert.ok(s.has('wake', (f) => f.on));
  s.send({ type: 'wake', state: 'refused' });
  assert.equal(s.e.findView()!.banner!.key, 'banner.screen');
});

test('R27 GPS jitter is not activity; a real move is', () => {
  const s = new Sim();
  s.init(makeSpot());
  s.send({ type: 'wake', state: 'held' });
  s.fix(0, -100, 8);
  for (let i = 0; i < 120; i++) {
    s.advance(5000, 5000);
    s.fix(i % 2 ? 6 : -6, -100, 8); // jitter within 2 × ±m
  }
  assert.equal(s.e.findView()!.screenPaused, true);
  s.fix(0, -60, 8);
  assert.equal(s.e.findView()!.screenPaused, false);
});

test('R28 one banner at a time; the location banner has no × (acceptance 21)', () => {
  const s = new Sim();
  s.init(makeSpot({ poor: true, poorReason: 'weak', accuracyM: 50 }), { orientationSupport: 'none' });
  s.fix(0, -100, 8);
  assert.equal(s.e.findView()!.banner!.key, 'banner.rough.saveHere');
  s.send({ type: 'hideBanner', id: 'rough' });
  assert.equal(s.e.findView()!.banner!.key, 'banner.noCompass');
  s.send({ type: 'geoError', code: 1 });
  assert.equal(s.e.findView()!.banner!.closable, false);
});

test('R29 waiting: no fix → find.waiting; still none after 20 s → banner.noFix (acceptance 21)', () => {
  const s = new Sim();
  s.init(makeSpot());
  s.orient(0);
  assert.equal(s.e.findView()!.sub, 'waiting');
  s.advance(19000);
  assert.equal(s.e.findView()!.banner, null);
  s.advance(1000);
  assert.equal(s.e.findView()!.banner!.key, 'banner.noFix');
});

test('R30 distance, time and ±m on Find', () => {
  const s = new Sim();
  s.init(makeSpot({ accuracyM: 6 }));
  s.fix(0, -238, 8);
  const v = s.e.findView()!;
  assert.equal(v.distText, '240 m');
  assert.deepEqual(v.meta, { key: 'find.meta', vars: { dur: '3 min', m: '10' } });
  s.fix(0, -12000, 8);
  assert.equal(s.e.findView()!.meta!.key, 'find.metaFar');
});

test('R31 Found it: History, sensors off, Undo 10 s restores the spot and Find (acceptance 18)', () => {
  const s = new Sim();
  s.init(makeSpot({ meterEnd: isoLocal(T0 + 3600000), reminderMade: true, reminderFor: isoLocal(T0 + 3600000) }));
  s.send({ type: 'found' });
  const saved = s.saves().at(-1)!.spot;
  assert.equal(saved.status, 'found');
  assert.equal(saved.foundAt, isoLocal(T0));
  assert.equal(saved.guidanceMode, 'compass');
  assert.equal(s.e.mode, 'park');
  assert.equal(s.e.undo!.reminderStays, true);
  s.advance(5000);
  s.send({ type: 'undo' });
  assert.equal(s.e.mode, 'find');
  assert.equal(s.saves().at(-1)!.spot.status, 'active');
  s.send({ type: 'found' });
  s.advance(10500);
  assert.equal(s.e.undo, null, 'Undo window over');
  s.send({ type: 'undo' });
  assert.equal(s.e.mode, 'park');
});

test('R31 guidance mode = walking when walking mode was used; tapping I parked here ends the Undo window', () => {
  const s = new Sim();
  s.init(makeSpot(), {}, settings({ ignoreCompass: true }));
  s.fix(0, -100, 8);
  s.fix(0, -99, 8, { speed: 1.2, heading: 0 });
  s.advance(500);
  s.send({ type: 'found' });
  assert.equal(s.saves().at(-1)!.spot.guidanceMode, 'walking');
  s.send({ type: 'tapPark' });
  assert.equal(s.e.undo, null);
});

test('R32 the meter is set as an absolute end on Saving (before the first fix), Car saved and Find; No time limit clears it', () => {
  const s = new Sim();
  s.init(null);
  s.send({ type: 'tapPark' });
  s.send({ type: 'setMeter', end: T0 + 30 * 60000 });
  s.fix(0, 0, 25);
  assert.equal(s.e.spot!.meterEnd, isoLocal(T0 + 30 * 60000));
  s.send({ type: 'done' });
  s.send({ type: 'setMeter', end: T0 + 120 * 60000 });
  assert.equal(s.e.spot!.meterEnd, isoLocal(T0 + 120 * 60000));
  s.send({ type: 'guide' });
  s.send({ type: 'setMeter', end: null });
  assert.equal(s.e.spot!.meterEnd, null);
  const reloaded = new Sim();
  reloaded.init({ ...s.e.spot!, meterEnd: isoLocal(T0 + 3600000) });
  assert.equal(reloaded.e.meterView().pill.key, 'meter.pill.left', 'the absolute end survives a reload (acceptance 22)');
});

test('R33 rev 3: the "soon" alarm at the lead time, the end alarm once at 0, while visible', () => {
  const s = new Sim();
  s.init(makeSpot({ meterEnd: isoLocal(T0 + 11 * 60000) }), { hasBeenActive: true });
  s.advance(60000, 1000);
  assert.ok(s.has('announce', (f) => f.text === 'Parking: 10 minutes left.') === false);
  assert.ok(s.has('alarm', (f) => f.kind === 'soon' && f.min === 10), 'soon at the 10 min lead');
  s.advance(60000, 1000);
  assert.ok(s.has('announce', (f) => f.text.startsWith('Parking: ')));
  s.advance(9 * 60000, 1000);
  assert.equal(s.e.meterView().pill.key, 'meter.pill.up');
  assert.equal(s.fx.filter((f) => f.type === 'alarm' && f.kind === 'end').length, 1);
  assert.equal(s.fx.filter((f) => f.type === 'alarm' && f.kind === 'soon').length, 1);
  s.advance(60000, 1000);
  assert.equal(s.e.meterView().pill.key, 'meter.pill.upAgo');
});

test('R33 rev 3: no "soon" alarm for a meter set with less than the lead time left; none while hidden', () => {
  const s = new Sim();
  s.init(makeSpot({ meterEnd: isoLocal(T0 + 8 * 60000) }), { hasBeenActive: true });
  s.advance(7 * 60000, 1000);
  assert.equal(s.has('alarm', (f) => f.kind === 'soon'), false);
  const h = new Sim();
  h.init(makeSpot({ meterEnd: isoLocal(T0 + 12 * 60000) }), { hasBeenActive: true });
  h.send({ type: 'visibility', visible: false });
  h.advance(13 * 60000, 5000);
  assert.equal(h.has('alarm'), false, 'a closed app is reached by the calendar or the closed-app alarm');
  assert.ok(h.has('announce', (f) => f.text === 'Time is up.'));
});

test('R34 Add to calendar: calendar file download, reminder made, lead from Settings', () => {
  const s = new Sim();
  s.init(makeSpot({ meterEnd: isoLocal(T0 + 60 * 60000) }), {}, settings({ reminderLeadMin: 15 }));
  s.send({ type: 'remind' });
  const dl = s.fx.find((f) => f.type === 'download') as any;
  assert.equal(dl.name, 'parking-time_1530.ics');
  assert.equal(dl.mime, 'text/calendar;charset=utf-8');
  assert.match(dl.content, /TRIGGER:-PT15M/);
  assert.equal(s.e.spot!.reminderMade, true);
  assert.equal(s.e.meterView().remind, 'made');
  assert.equal(s.e.meterView().note!.key, 'meter.remind.done');
});

test('R35 changing the meter after Add to calendar shows meter.remind.changed and clears reminder made (acceptance 22)', () => {
  const s = new Sim();
  s.init(makeSpot({ meterEnd: isoLocal(T0 + 60 * 60000) }));
  s.send({ type: 'remind' });
  s.send({ type: 'setMeter', end: T0 + 90 * 60000 });
  const v = s.e.meterView();
  assert.equal(v.note!.key, 'meter.remind.changed');
  assert.equal(v.note!.vars!.time, '15:30');
  assert.equal(s.e.spot!.reminderMade, false);
  assert.equal(v.remind, 'button');
});

test('3b test panel: the Copy line lists t= then key=value pairs, "-" for no value', () => {
  const s = new Sim();
  s.init(makeSpot());
  s.fix(0, -240, 8);
  s.orient(10);
  const line = s.e.copyLine();
  assert.match(line, /^t=2026-12-12T14:30:00\+01:00 state=find dist=240\.0 car=8 you=8 comb=11 /);
  assert.match(line, / src=compass nocmp=none close_at=- /);
});
