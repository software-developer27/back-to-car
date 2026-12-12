import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BuzzController, CloseViewController, CompassCare, closeN, combinedAcc, theta, thetaHead, thetaPos, wedgeHalf } from './guidance';
import { chooseBanner, type BannerInput } from './banners';
import { SentencePicker, WalkingTracker, compassWord, relWord } from './walking';
import { fromLocal } from './geo';

const th = (car: number, you: number, d: number, floor: number) => theta(thetaPos(combinedAcc(car, you), d), thetaHead([], floor));
const r1 = (x: number) => Math.round(x * 10) / 10;

test('3c examples: θ with ±8 m at both ends, compass and walking (acceptance 13, R23)', () => {
  assert.equal(Math.round(th(8, 8, 30, 10)), 17);
  assert.equal(Math.round(th(8, 8, 50, 10)), 13);
  assert.equal(Math.round(th(8, 8, 100, 10)), 11);
  assert.equal(Math.round(th(8, 8, 500, 10)), 10);
  assert.equal(Math.round(th(8, 8, 30, 20)), 24);
  assert.equal(Math.round(th(8, 8, 50, 20)), 22);
  assert.equal(r1(th(8, 8, 100, 20)), 20.5);
  assert.equal(Math.round(th(8, 8, 500, 20)), 20);
  assert.equal(Math.round(th(60, 60, 100, 10)), 31);
  assert.equal(Math.round(th(60, 60, 500, 10)), 12);
  assert.equal(wedgeHalf(120), 90);
});

test('θ_head is the circular SD with a floor', () => {
  assert.equal(thetaHead([100], 10), 10);
  assert.equal(thetaHead([100, 100.5], 10), 10);
  assert.ok(thetaHead([60, 100, 140], 10) > 30);
});

test('R25 Close view: on at max(15 m, c), off above 1.3 T; radius from the ladder; N rounded up to 5', () => {
  const cv = new CloseViewController();
  const c = combinedAcc(8, 8); // 11.3 → T = 15
  assert.equal(cv.update(16, c), false);
  assert.equal(cv.update(15, c), true);
  assert.equal(cv.closeAt, 15);
  assert.equal(cv.radiusM, 40); // 1.1 × (19.5 + 11.3) = 33.9 → 40
  cv.update(19, c);
  assert.equal(cv.on, true, 'stays on until 1.3 T');
  cv.update(19.6, c);
  assert.equal(cv.on, false);
  const rough = combinedAcc(60, 60); // 84.9
  const cv2 = new CloseViewController();
  assert.equal(cv2.update(86, rough), false);
  assert.equal(cv2.update(84.8, rough), true, 'takes over at 85 m');
  assert.equal(closeN(14, 10), 25);
  assert.equal(closeN(15, 5), 20);
});

test('R24 buzz: one pulse on entering; re-armed only after leaving by 10° and 3 s', () => {
  const b = new BuzzController();
  assert.equal(b.update(40, 10, 0, true), false);
  assert.equal(b.update(10, 10, 100, true), true);
  assert.equal(b.update(5, 10, 200, true), false, 'no second pulse inside the window');
  assert.equal(b.update(30, 10, 1000, true), false); // left by 15° but < 3 s
  assert.equal(b.update(5, 10, 1500, true), false, 'not re-armed yet');
  assert.equal(b.update(30, 10, 3200, true), false); // now re-armed
  assert.equal(b.update(5, 10, 3300, true), true);
  const off = new BuzzController();
  assert.equal(off.update(0, 10, 0, false), false, 'not allowed: no pulse (Vibration off, no touch, Close view…)');
  const wide = new BuzzController();
  assert.equal(wide.update(44, 60, 0, true), true, 'window capped at 45°');
  const narrow = new BuzzController();
  assert.equal(narrow.update(16, 5, 0, true), false, 'window at least 15°');
});

test('R26 compass care: 10 s above 30° shows it, not at 25°; 5 s at ≤ 20° hides it', () => {
  const cc = new CompassCare();
  for (let t = 0; t <= 10000; t += 1000) cc.update(t, true, 135, 100);
  assert.equal(cc.active, true);
  const cc2 = new CompassCare();
  for (let t = 0; t <= 20000; t += 1000) cc2.update(t, true, 125, 100);
  assert.equal(cc2.active, false);
  for (let t = 11000; t <= 15000; t += 1000) cc.update(t, true, 118, 100);
  assert.equal(cc.active, true);
  cc.update(16000, true, 118, 100);
  assert.equal(cc.active, false);
  const cc3 = new CompassCare();
  for (let t = 0; t <= 6000; t += 1000) cc3.update(t, true, 140, 100);
  cc3.update(7000, false, 140, 100); // not steady: timer resets
  for (let t = 8000; t <= 15000; t += 1000) cc3.update(t, true, 140, 100);
  assert.equal(cc3.active, false);
});

const base: BannerInput = {
  locationRefused: false,
  noGeolocation: false,
  noFixLong: false,
  distance: 100,
  rough: null,
  noCompass: null,
  walkingHeadingSeen: false,
  compassCare: false,
  screenRefused: false,
  hidden: new Set(),
};

test('R28 banners: one at a time in order; × hides; location banner has no ×', () => {
  const all: BannerInput = {
    ...base,
    locationRefused: true,
    distance: 25000,
    rough: { reason: 'weak', accM: 45, saveHereOpen: true },
    noCompass: 'none',
    compassCare: true,
    screenRefused: true,
  };
  assert.equal(chooseBanner(all)!.id, 'location');
  assert.equal(chooseBanner(all)!.closable, false);
  assert.equal(chooseBanner(all)!.action, 'retry');
  assert.equal(chooseBanner({ ...all, locationRefused: false })!.id, 'far');
  assert.equal(chooseBanner({ ...all, locationRefused: false, hidden: new Set(['far']) })!.id, 'rough');
  assert.equal(chooseBanner({ ...all, locationRefused: false, distance: 100 })!.action, 'saveHere');
  assert.equal(chooseBanner({ ...all, locationRefused: false, distance: 100, rough: null })!.id, 'noCompass');
  assert.equal(chooseBanner({ ...all, locationRefused: false, distance: 100, rough: null, walkingHeadingSeen: true })!.id, 'compassCare');
  assert.equal(chooseBanner({ ...base, screenRefused: true })!.key, 'banner.screen');
  assert.equal(chooseBanner({ ...base, noFixLong: true })!.key, 'banner.noFix');
  assert.equal(chooseBanner({ ...base, noCompass: 'switch' })!.key, 'banner.compassIgnored');
  assert.equal(chooseBanner({ ...base, rough: { reason: 'weak', accM: 45, saveHereOpen: false } })!.key, 'banner.rough.late');
  assert.equal(chooseBanner({ ...base, rough: { reason: 'moved', accM: 45, saveHereOpen: true } })!.key, 'banner.rough.moved');
  assert.equal(chooseBanner({ ...base, distance: 20001 })!.vars!.dist, '20 km');
  assert.equal(chooseBanner({ ...base, distance: 20000 }), null, 'far only above 20 km (R4)');
  assert.equal(chooseBanner({ ...base, noGeolocation: true, locationRefused: true })!.key, 'banner.noGeolocation');
});

test('R20 walking heading: coords.heading when moving, else the course from an earlier fix', () => {
  const O = { lat: 46.05, lon: 14.5 };
  const w = new WalkingTracker();
  const f = (x: number, y: number, at: number, acc = 5, speed: number | null = 0, heading: number | null = null) => {
    const p = fromLocal(O, x, y);
    return { lat: p.lat, lon: p.lon, acc, ts: at, at, speed, heading };
  };
  assert.equal(w.addFix(f(0, 0, 0, 5, 1.2, 77)), 77);
  assert.equal(w.addFix(f(0, 0, 1000, 5, 0.3, 77)), null, 'heading ignored below 0.5 m/s, no course yet');
  const h = w.addFix(f(0, 12, 2000, 5, 0.3, NaN));
  assert.ok(h !== null && Math.abs(h) < 0.5, 'course north over 12 m (≥ 2 × 5 m)');
  assert.equal(w.current(2000 + 5000), h);
  assert.equal(w.current(2000 + 5001), null, 'standing after 5 s');
});

test('5.5 walking sentences with 5° overlap and at most one change a second', () => {
  const s = new SentencePicker();
  assert.equal(s.update(0, 10, 0), 'ahead');
  assert.equal(s.update(23, 10, 2000), 'ahead', 'inside the 5° overlap (w = 20°)');
  assert.equal(s.update(30, 10, 2500), 'aheadRight');
  assert.equal(s.update(100, 10, 3000), 'aheadRight', 'changes at most once a second');
  assert.equal(s.update(100, 10, 3600), 'right');
  assert.equal(s.update(-100, 10, 5000), 'left');
  assert.equal(s.update(170, 10, 7000), 'behind');
  assert.equal(s.update(-40, 10, 9000), 'aheadLeft');
});

test('compass words and screen reader directions: 8 sectors of 45°', () => {
  assert.equal(compassWord(0), 'n');
  assert.equal(compassWord(22), 'n');
  assert.equal(compassWord(23), 'ne');
  assert.equal(compassWord(225), 'sw');
  assert.equal(compassWord(350), 'n');
  assert.equal(relWord(0), 'ahead');
  assert.equal(relWord(-90), 'left');
  assert.equal(relWord(135), 'behindRight');
});
