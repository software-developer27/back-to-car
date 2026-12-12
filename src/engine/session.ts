// The main screen's state machine (PROTOCOL_SPEC 3.1, rules R1–R35).
// Pure: no browser APIs. Time comes in with every event; sensor readings come in as events;
// the engine answers with effects (start GPS, buzz, save the spot…) that the runtime carries out.

import { t, type StringKey, type Vars } from '../data/content';
import type { Fix, Settings, Spot } from './types';
import { makeSpotId } from './types';
import { ParkCombiner, type Estimate, type ParkResult, type StopReason } from './combiner';
import { CompassMonitor, HeadingFilter, compassHeading, MIN_HORIZONTAL, type NoCompassReason, type OrientationSupport } from './heading';
import { WalkingTracker, SentencePicker, compassWord, relWord, type WalkSentence } from './walking';
import { BuzzController, CloseViewController, CompassCare, closeN, combinedAcc, theta, thetaHead, thetaPos, wedgeHalf } from './guidance';
import { chooseBanner, type BannerId, type BannerView } from './banners';
import { bearing, distance, norm180, norm360 } from './geo';
import { fmtAcc, fmtDist, fmtDistSpoken, fmtDur, fmtTime, isoLocal, parseIso, walkingMinutes } from './format';
import { meterPill, minutesLeft, remindState, effectiveLead, canRemind, type PillView, type RemindState } from './meter';
import { buildIcs, icsFileName } from './ics';

export type Mode = 'park' | 'saving' | 'saved' | 'find' | 'exit';
export type GeoPerm = 'granted' | 'prompt' | 'denied' | 'unsupported';
export interface Msg {
  key: StringKey;
  vars?: Vars;
}

export interface EnvInfo {
  geoPermission: GeoPerm;
  hasGeolocation: boolean;
  needsSensorPermission: boolean;
  orientationSupport: OrientationSupport;
  canVibrate: boolean;
  hasBeenActive: boolean;
  visible: boolean;
}

export type EngineEvent =
  | { type: 'init'; now: number; spot: Spot | null; env: EnvInfo; settings: Settings }
  | { type: 'settings'; now: number; settings: Settings }
  | { type: 'geoPermission'; now: number; state: GeoPerm }
  | { type: 'tapPark'; now: number }
  | { type: 'fix'; now: number; fix: Omit<Fix, 'at'> }
  | { type: 'geoError'; now: number; code: number }
  | { type: 'orientation'; now: number; alpha: number | null; beta: number | null; gamma: number | null; absolute: boolean }
  | { type: 'tick'; now: number }
  | { type: 'done'; now: number }
  | { type: 'cancel'; now: number }
  | { type: 'guide'; now: number }
  | { type: 'start'; now: number }
  | { type: 'retryLocation'; now: number }
  | { type: 'saveHere'; now: number }
  | { type: 'found'; now: number }
  | { type: 'undo'; now: number }
  | { type: 'visibility'; now: number; visible: boolean }
  | { type: 'touch'; now: number }
  | { type: 'wake'; now: number; state: 'held' | 'refused' | 'released' }
  | { type: 'setMeter'; now: number; end: number | null }
  | { type: 'remind'; now: number }
  | { type: 'hideBanner'; now: number; id: BannerId };

export type Effect =
  | { type: 'gps'; on: true; timeout: number }
  | { type: 'gps'; on: false }
  | { type: 'compass'; on: boolean }
  | { type: 'wake'; on: boolean }
  | { type: 'vibrate'; ms: number }
  | { type: 'persist' }
  | { type: 'requestSensorPermission' }
  | { type: 'save'; spot: Spot }
  | { type: 'delete'; id: string }
  | { type: 'download'; name: string; mime: string; content: string }
  | { type: 'announce'; text: string };

export interface Deps {
  declination: (lat: number, lon: number, now: number) => number;
  random: () => number;
}

interface SavingState {
  combiner: ParkCombiner;
  tapAt: number;
  clockStart: number | null;
  isExit: boolean;
  returnTo: 'saved' | 'find';
  spotCreated: boolean;
  lastWriteAt: number;
  dirty: boolean;
  pendingMeterEnd: number | null;
}

interface MeterNote {
  msg: Msg;
  forEnd: number | null;
}

const ORDER_SAVING = ['state', 'since', 'acc_now', 'acc_best', 't10', 'fixes', 'method', 'lat', 'lon', 'age', 'poor', 'gps', 'cmp', 'wake', 'vib', 'fix_min', 'ori_hz'];
const ORDER_SAVED = [...ORDER_SAVING.slice(0, 11), 'form', 'lead', 'meter_end', 'gps', 'cmp', 'wake', 'vib'];
const ORDER_FIND = ['state', 'dist', 'car', 'you', 'comb', 'mag', 'true', 'decl', 'trueN', 'walk', 'diff', 'th', 'thpos', 'thhead', 'src', 'nocmp', 'close_at', 'find_s', 'form', 'lead', 'meter_end', 'age', 'poor', 'gps', 'cmp', 'wake', 'vib', 'fix_min', 'ori_hz'];
const ORDER_PARK = ['state', 'gps', 'cmp', 'wake', 'vib'];

export class SessionEngine {
  mode: Mode = 'park';
  now = 0;
  settings!: Settings;
  env: EnvInfo = {
    geoPermission: 'prompt',
    hasGeolocation: true,
    needsSensorPermission: false,
    orientationSupport: 'absolute',
    canVibrate: true,
    hasBeenActive: false,
    visible: true,
  };
  spot: Spot | null = null;
  touched = false;
  visible = true;

  // sensors as requested by the engine
  gpsOn = false;
  compassOn = false;
  wakeWanted = false;
  wakeHeld = false;

  // Park
  parkMessage: Msg | null = null;
  parkBanner: 'location' | 'noGeolocation' | null = null;
  undo: { spot: Spot; until: number; reminderStays: boolean } | null = null;

  // Saving / Exit saving
  saving: SavingState | null = null;
  lastSavingPanel: Record<string, string> | null = null;

  // Car saved
  savedOutcome: Msg | null = null;
  hiddenAt: number | null = null;

  // Find (session-level)
  readonly compass = new CompassMonitor();
  walkingUsed = false;
  // Find (per visit)
  findStartedAt: number | null = null;
  sensorsStarted = false;
  startReason: 'location' | 'sensors' | null = null;
  lastFix: Fix | null = null;
  firstFixAnnounced = false;
  declinationDeg: number | null = null;
  rawMag: number | null = null;
  readonly filter = new HeadingFilter();
  rawTrue: { t: number; h: number }[] = [];
  readonly walking = new WalkingTracker();
  readonly sentence = new SentencePicker();
  readonly close = new CloseViewController();
  readonly buzz = new BuzzController();
  readonly care = new CompassCare();
  hiddenBanners = new Set<BannerId>();
  locationRefused = false;
  screenRefused = false;
  screenPaused = false;
  lastActivityAt = 0;
  activityPos: Fix | null = null;
  frozenAngle: number | null = null;
  fixTimes: number[] = [];
  oriTimes: number[] = [];

  // Meter
  meterNote: MeterNote | null = null;
  private meterWasUp = new Set<string>();
  private meterWasLow = new Set<string>();

  private fx: Effect[] = [];

  constructor(private readonly deps: Deps) {}

  // ───────────────────────── events ─────────────────────────

  handle(ev: EngineEvent): Effect[] {
    this.fx = [];
    this.now = ev.now;
    switch (ev.type) {
      case 'init':
        this.onInit(ev.spot, ev.env, ev.settings);
        break;
      case 'settings':
        this.settings = ev.settings;
        this.compass.ignore = ev.settings.testing.ignoreCompass;
        break;
      case 'geoPermission':
        this.env.geoPermission = ev.state;
        if (ev.state !== 'prompt' && this.saving && this.saving.clockStart === null) this.saving.clockStart = this.now;
        if (ev.state === 'denied') this.onLocationRefused();
        break;
      case 'tapPark':
        this.onTapPark();
        break;
      case 'fix':
        this.onFix({ ...ev.fix, at: this.now });
        break;
      case 'geoError':
        if (ev.code === 1) this.onLocationRefused();
        break;
      case 'orientation':
        this.onOrientation(ev.alpha, ev.beta, ev.gamma, ev.absolute);
        break;
      case 'tick':
        this.onTick();
        break;
      case 'done':
        if (this.saving) this.finishSaving('done');
        break;
      case 'cancel':
        if (this.saving) this.cancelSaving();
        break;
      case 'guide':
        if (this.mode === 'saved') this.enterFind();
        break;
      case 'start':
        if (this.mode === 'find' && !this.sensorsStarted) {
          if (this.env.needsSensorPermission) this.fx.push({ type: 'requestSensorPermission' });
          this.startFindSensors();
        }
        break;
      case 'retryLocation':
        if (this.mode === 'find') {
          this.locationRefused = false;
          this.setGps(false);
          this.startFindSensors();
        }
        break;
      case 'saveHere':
        if ((this.mode === 'saved' || this.mode === 'find') && this.saveHereOpen()) this.enterSaving(true, this.mode);
        break;
      case 'found':
        if (this.mode === 'find') this.onFound();
        break;
      case 'undo':
        this.onUndo();
        break;
      case 'visibility':
        this.onVisibility(ev.visible);
        break;
      case 'touch':
        this.onTouch();
        break;
      case 'wake':
        this.onWake(ev.state);
        break;
      case 'setMeter':
        this.onSetMeter(ev.end);
        break;
      case 'remind':
        this.onRemind();
        break;
      case 'hideBanner':
        this.hiddenBanners.add(ev.id);
        break;
    }
    return this.fx;
  }

  private onInit(spot: Spot | null, env: EnvInfo, settings: Settings): void {
    this.env = { ...env };
    this.settings = settings;
    this.compass.ignore = settings.testing.ignoreCompass;
    this.compass.setSupport(env.orientationSupport);
    this.touched = env.hasBeenActive;
    this.visible = env.visible;
    this.spot = spot && spot.status === 'active' ? spot : null;
    // R1: no active spot → Park; an active spot → Find.
    if (this.spot) this.enterFind();
    else this.enterPark(null);
  }

  // ───────────────────────── transitions ─────────────────────────

  private setGps(on: boolean, timeout = 60000): void {
    if (on) {
      if (this.gpsOn) this.fx.push({ type: 'gps', on: false });
      this.fx.push({ type: 'gps', on: true, timeout });
      this.gpsOn = true;
    } else if (this.gpsOn) {
      this.fx.push({ type: 'gps', on: false });
      this.gpsOn = false;
    }
  }
  private setCompass(on: boolean): void {
    if (on !== this.compassOn) {
      this.fx.push({ type: 'compass', on });
      this.compassOn = on;
      if (on) this.compass.start(this.now);
      else this.compass.stop();
    }
  }
  private setWake(on: boolean): void {
    if (on) {
      this.wakeWanted = true;
      if (!this.wakeHeld) this.fx.push({ type: 'wake', on: true });
    } else {
      if (this.wakeWanted || this.wakeHeld) this.fx.push({ type: 'wake', on: false });
      this.wakeWanted = false;
      this.wakeHeld = false;
    }
  }
  private stopAll(): void {
    this.setGps(false);
    this.setCompass(false);
    this.setWake(false);
  }

  private enterPark(message: Msg | null): void {
    this.stopAll();
    this.leaveFindVisit();
    this.mode = 'park';
    this.saving = null;
    this.parkMessage = message;
    this.meterNote = null;
  }

  private enterSaving(isExit: boolean, returnTo: Mode): void {
    this.stopAll();
    this.leaveFindVisit();
    this.mode = isExit ? 'exit' : 'saving';
    const prompting = this.env.geoPermission === 'prompt';
    this.saving = {
      combiner: new ParkCombiner(this.settings.testing.parkMethod, this.now),
      tapAt: this.now,
      // R8(b): 30 s after the tap, or after you answered Chrome's location question if it asked.
      clockStart: prompting ? null : this.now,
      isExit,
      returnTo: returnTo === 'find' ? 'find' : 'saved',
      spotCreated: false,
      lastWriteAt: -Infinity,
      dirty: false,
      pendingMeterEnd: null,
    };
    this.lastSavingPanel = null;
    if (!isExit) this.fx.push({ type: 'persist' }); // R6, R41
    if (this.env.needsSensorPermission) this.fx.push({ type: 'requestSensorPermission' });
    this.setGps(true, 30000);
  }

  private enterSaved(outcome: Msg | null): void {
    this.stopAll(); // R15
    this.mode = 'saved';
    this.saving = null;
    this.savedOutcome = outcome;
    this.hiddenAt = this.visible ? null : this.now;
    if (this.spot) this.announce(t('a11y.say.saved', { m: fmtAcc(this.spot.accuracyM) }));
  }

  private enterFind(): void {
    this.stopAll();
    this.leaveFindVisit();
    this.mode = 'find';
    this.findStartedAt = this.now;
    this.sensorsStarted = false;
    this.startReason = null;
    this.lastActivityAt = this.now;
    this.screenPaused = false;
    // R2
    if (!this.env.hasGeolocation) return;
    if (this.env.geoPermission === 'denied') {
      this.locationRefused = true;
      return;
    }
    if (this.env.geoPermission === 'prompt') {
      this.startReason = 'location';
      return;
    }
    if (this.env.needsSensorPermission) {
      this.startReason = 'sensors';
      return;
    }
    this.startFindSensors();
  }

  private startFindSensors(): void {
    this.sensorsStarted = true;
    this.startReason = null;
    this.findStartedAt ??= this.now;
    if (!this.visible) return;
    this.setGps(true, 60000); // R17
    this.setCompass(true);
    this.setWake(true);
  }

  /** Reset what belongs to one visit of Find; banners hidden with × come back (R28). */
  private leaveFindVisit(): void {
    this.findStartedAt = null;
    this.sensorsStarted = false;
    this.startReason = null;
    this.lastFix = null;
    this.firstFixAnnounced = false;
    this.declinationDeg = null;
    this.rawMag = null;
    this.filter.reset();
    this.rawTrue = [];
    this.walking.reset();
    this.sentence.reset();
    this.close.reset();
    this.buzz.reset();
    this.care.reset();
    this.hiddenBanners = new Set();
    this.locationRefused = false;
    this.screenRefused = false;
    this.screenPaused = false;
    this.frozenAngle = null;
    this.activityPos = null;
    this.fixTimes = [];
    this.oriTimes = [];
  }

  // ───────────────────────── Park and Saving ─────────────────────────

  private onTapPark(): void {
    if (this.mode !== 'park') return;
    this.undo = null; // R31: tapping Park here ends the Undo window
    this.parkMessage = null;
    if (!this.env.hasGeolocation) {
      this.parkBanner = 'noGeolocation';
      return;
    }
    this.parkBanner = null;
    this.enterSaving(false, 'saved');
  }

  private onLocationRefused(): void {
    if (this.mode === 'saving' || this.mode === 'exit') {
      const s = this.saving!;
      if (!s.isExit) {
        if (s.spotCreated && this.spot) this.fx.push({ type: 'delete', id: this.spot.id });
        this.spot = null;
        this.enterPark(null);
        this.parkBanner = 'location';
      } else {
        this.finishSaving('done');
      }
    } else if (this.mode === 'find') {
      this.locationRefused = true;
      this.setGps(false);
    }
  }

  private onFix(f: Fix): void {
    this.fixTimes.push(f.at);
    this.fixTimes = this.fixTimes.filter((x) => x >= this.now - 60000);
    if (this.locationRefused) this.locationRefused = false;
    if (this.saving) {
      const s = this.saving;
      if (s.clockStart === null) s.clockStart = this.now;
      const { changed, moved } = s.combiner.addFix(f);
      this.lastFix = f;
      if (moved) {
        this.finishSaving('moved');
        return;
      }
      if (!s.isExit) {
        const e = s.combiner.estimate();
        if (e && !s.spotCreated) {
          this.createSpot(e);
        } else if (e && changed) {
          this.applyEstimate(e);
          s.dirty = true;
          this.flushWrite(false);
        }
      }
      if (s.combiner.stableGood(this.now)) this.finishSaving('good');
      return;
    }
    if (this.mode !== 'find') return;
    this.lastFix = f;
    const spot = this.spot;
    if (!spot) return;
    if (this.declinationDeg === null) {
      // R21: computed once per Find visit at the first fix, altitude 0.
      this.declinationDeg = this.deps.declination(f.lat, f.lon, this.now);
    }
    if (!this.firstFixAnnounced) {
      this.firstFixAnnounced = true;
      this.announce(t('a11y.say.find', { distSpoken: fmtDistSpoken(distance(f, spot)) }));
    }
    this.walking.addFix(f);
    // R27: a move beyond max(10 m, 2 × ±m) counts as activity.
    if (!this.activityPos || distance(this.activityPos, f) > Math.max(10, 2 * f.acc)) {
      this.activityPos = f;
      this.lastActivityAt = this.now;
      if (this.screenPaused) {
        this.screenPaused = false;
        this.setWake(true);
      }
    }
    // R26
    const speed = f.speed ?? this.walking.derivedSpeed();
    const sd = this.walking.sdWithin(this.now, 5000);
    const steady = speed !== null && speed > 0.8 && sd !== null && sd < 15;
    const src = this.source();
    this.care.update(this.now, steady && src === 'compass', src === 'compass' ? this.filter.value : null, this.walking.current(this.now));
    // R25
    const d = distance(f, spot);
    const c = combinedAcc(spot.accuracyM, f.acc);
    if (this.close.update(d, c)) this.announce(t('a11y.say.close', { n: closeN(d, c) }));
    if (src === 'walking') this.evalBuzz();
  }

  private createSpot(e: Estimate): void {
    const s = this.saving!;
    const savedAt = isoLocal(s.tapAt);
    this.spot = {
      id: makeSpotId(s.tapAt, this.deps.random),
      status: 'active',
      savedAt,
      lat: round7(e.lat),
      lon: round7(e.lon),
      accuracyM: e.acc,
      fixTime: isoLocal(e.fixTime),
      fixesUsed: e.fixesUsed,
      method: e.method,
      poor: false,
      poorReason: null,
      leftEarly: false,
      savedAtExit: false,
      exitSavedAt: null,
      meterEnd: s.pendingMeterEnd !== null ? isoLocal(s.pendingMeterEnd) : null,
      reminderMade: false,
      reminderFor: null,
      foundAt: null,
      guidanceMode: null,
      updatedAt: isoLocal(this.now),
    };
    s.spotCreated = true;
    s.dirty = true;
    this.flushWrite(true); // R7: at once
  }

  private applyEstimate(e: Estimate): void {
    if (!this.spot) return;
    Object.assign(this.spot, {
      lat: round7(e.lat),
      lon: round7(e.lon),
      accuracyM: e.acc,
      fixTime: isoLocal(e.fixTime),
      fixesUsed: e.fixesUsed,
      method: e.method,
    });
  }

  /** R7: storage writes at most once a second while Saving. */
  private flushWrite(force: boolean): void {
    const s = this.saving;
    if (!s || !s.dirty || !this.spot) return;
    if (!force && this.now - s.lastWriteAt < 1000) return;
    this.saveSpot();
    s.lastWriteAt = this.now;
    s.dirty = false;
  }

  private saveSpot(): void {
    if (!this.spot) return;
    this.spot.updatedAt = isoLocal(this.now);
    this.fx.push({ type: 'save', spot: { ...this.spot } });
  }

  private finishSaving(reason: StopReason): void {
    const s = this.saving!;
    const result = s.combiner.finish(reason, this.now);
    this.lastSavingPanel = this.panelSaving();
    this.setGps(false);
    if (!s.isExit) {
      if (!result) {
        // R12
        this.enterPark({ key: reason === 'hidden' ? 'park.hiddenBeforeFix' : 'park.noPosition' });
        return;
      }
      if (!this.spot) this.createSpot(result);
      this.applyResult(result);
      this.saveSpot();
      this.enterSaved(this.outcomeFor(result));
      return;
    }
    // Exit saving (R13)
    const spot = this.spot!;
    let outcome: Msg;
    if (!result) outcome = { key: 'saved.exitNoPosition' };
    else if (!result.poor || result.acc < spot.accuracyM) {
      this.applyResult(result, false);
      spot.savedAtExit = true;
      spot.exitSavedAt = isoLocal(s.tapAt);
      this.saveSpot();
      outcome = { key: 'saved.exitUpdated', vars: { m: fmtAcc(result.acc) } };
    } else outcome = { key: 'saved.exitKept', vars: { m: fmtAcc(spot.accuracyM) } };
    this.enterSaved(outcome);
  }

  private applyResult(r: ParkResult, setLeftEarly = true): void {
    const spot = this.spot!;
    this.applyEstimate(r);
    spot.poor = r.poor;
    spot.poorReason = r.poorReason;
    if (setLeftEarly) spot.leftEarly = r.leftEarly;
  }

  private outcomeFor(r: ParkResult): Msg | null {
    const m = fmtAcc(r.acc);
    if (r.poorReason === 'weak') return { key: 'saved.weak', vars: { m } };
    if (r.poorReason === 'old') return { key: 'saved.old', vars: { m, min: Math.max(1, Math.floor(r.ageMs / 60000)) } };
    if (r.poorReason === 'moved') return { key: 'saved.moved', vars: { m } };
    return null;
  }

  private cancelSaving(): void {
    const s = this.saving!;
    this.setGps(false);
    if (s.isExit) {
      // R13: keeps the old spot and returns to where you came from.
      this.saving = null;
      if (s.returnTo === 'find') this.enterFind();
      else this.enterSaved(null);
      return;
    }
    // R8(f): deletes the spot and returns to Park.
    if (s.spotCreated && this.spot) this.fx.push({ type: 'delete', id: this.spot.id });
    this.spot = null;
    this.enterPark(null);
  }

  /** R13, R14: rough with reason weak or old, less than 30 min since it was saved. */
  saveHereOpen(): boolean {
    const s = this.spot;
    if (!s || !s.poor || (s.poorReason !== 'weak' && s.poorReason !== 'old')) return false;
    const at = parseIso(s.savedAt);
    return at !== null && this.now - at < 30 * 60000;
  }

  // ───────────────────────── Find ─────────────────────────

  source(): 'compass' | 'walking' {
    return this.compass.reason(this.now) === null ? 'compass' : 'walking';
  }

  private onOrientation(alpha: number | null, beta: number | null, gamma: number | null, absolute: boolean): void {
    this.oriTimes.push(this.now);
    while (this.oriTimes.length && this.oriTimes[0] < this.now - 2000) this.oriTimes.shift();
    if (this.mode !== 'find' || !this.compassOn) return;
    const usable = this.compass.sample(this.now, alpha, beta, gamma, absolute);
    if (!usable || alpha === null || beta === null || gamma === null) return;
    const hs = compassHeading(alpha, beta, gamma);
    if (hs.length < MIN_HORIZONTAL) return; // R22: keep the last value
    this.rawMag = hs.heading;
    const trueH = norm360(hs.heading + (this.settings.testing.trueNorth && this.declinationDeg !== null ? this.declinationDeg : 0));
    this.filter.update(trueH, this.now);
    this.rawTrue.push({ t: this.now, h: trueH });
    while (this.rawTrue.length && this.rawTrue[0].t < this.now - 2000) this.rawTrue.shift();
    this.evalBuzz();
  }

  currentHeading(): number | null {
    return this.source() === 'compass' ? this.filter.value : this.walking.current(this.now);
  }

  /** Arrow angle = bearing to the car − heading, −180…180°; the frozen angle while standing (5.6). */
  arrowAngle(): number | null {
    if (!this.spot || !this.lastFix) return null;
    const h = this.currentHeading();
    if (h === null) return this.frozenAngle;
    const a = norm180(bearing(this.lastFix, this.spot) - h);
    this.frozenAngle = a;
    return a;
  }

  thetaNow(): { th: number; thPos: number; thHead: number } | null {
    if (!this.spot || !this.lastFix) return null;
    const d = distance(this.lastFix, this.spot);
    const c = combinedAcc(this.spot.accuracyM, this.lastFix.acc);
    const thPos = thetaPos(c, d);
    const thHead =
      this.source() === 'compass' ? thetaHead(this.rawTrue.map((r) => r.h), 10) : thetaHead(this.walking.lastN(5), 20);
    return { th: theta(thPos, thHead), thPos, thHead };
  }

  private evalBuzz(): void {
    const a = this.mode === 'find' && this.currentHeading() !== null ? this.arrowAngle() : null;
    const th = this.thetaNow();
    if (a === null || !th) return;
    const allowed = this.settings.vibration && this.env.canVibrate && this.visible && this.touched && !this.close.on;
    if (this.buzz.update(a, th.th, this.now, allowed)) this.fx.push({ type: 'vibrate', ms: 60 });
  }

  private onFound(): void {
    const spot = this.spot!;
    const before = { ...spot };
    spot.status = 'found';
    spot.foundAt = isoLocal(this.now);
    spot.guidanceMode = this.walkingUsed ? 'walking' : 'compass';
    this.saveSpot();
    const meterEnd = parseIso(spot.reminderFor);
    const reminderStays = spot.reminderMade && meterEnd !== null && meterEnd > this.now;
    this.spot = null;
    this.enterPark(null);
    this.undo = { spot: before, until: this.now + 10000, reminderStays };
    this.announce(t('a11y.say.found'));
  }

  private onUndo(): void {
    if (this.mode !== 'park' || !this.undo || this.now > this.undo.until) return;
    this.spot = { ...this.undo.spot, status: 'active', foundAt: null, guidanceMode: null };
    this.undo = null;
    this.saveSpot();
    this.enterFind();
  }

  // ───────────────────────── time, visibility, touch ─────────────────────────

  private onTick(): void {
    if (this.undo && this.now > this.undo.until) this.undo = null;
    if (this.saving) {
      const s = this.saving;
      this.flushWrite(false);
      if (s.clockStart !== null && this.now - s.clockStart >= 30000) this.finishSaving('timeout');
    }
    if (this.mode === 'find') {
      if (this.source() === 'walking' && this.walking.current(this.now) !== null) this.walkingUsed = true;
      // R27: release screen-on after 10 min idle.
      if (this.wakeWanted && !this.screenPaused && this.now - this.lastActivityAt >= 10 * 60000) {
        this.screenPaused = true;
        this.setWake(false);
      }
    }
    this.checkMeter();
  }

  private checkMeter(): void {
    const spot = this.spot;
    const endIso = spot?.meterEnd ?? null;
    const end = parseIso(endIso);
    if (!spot || end === null || !endIso) return;
    if (this.mode !== 'saved' && this.mode !== 'find') return;
    const rem = end - this.now;
    if (rem > 0 && rem < 10 * 60000 && !this.meterWasLow.has(endIso)) {
      this.meterWasLow.add(endIso);
      this.announce(t('a11y.say.meterLow', { min: minutesLeft(end, this.now) }));
    }
    if (rem <= 0 && rem > -5000 && !this.meterWasUp.has(endIso)) {
      // R33: one 300 ms buzz at 0, if visible, touched and Vibration on.
      this.meterWasUp.add(endIso);
      if (this.visible && this.touched && this.settings.vibration && this.env.canVibrate) this.fx.push({ type: 'vibrate', ms: 300 });
      this.announce(t('a11y.say.timeUp'));
    }
    if (rem <= -5000) this.meterWasUp.add(endIso);
  }

  private onVisibility(visible: boolean): void {
    this.visible = visible;
    if (!visible) {
      if (this.saving) {
        this.finishSaving('hidden'); // R8(e), R12
        return;
      }
      if (this.mode === 'saved') this.hiddenAt = this.now;
      if (this.mode === 'find') {
        // The browser stops them anyway when hidden (R17); stop explicitly.
        this.setGps(false);
        this.setCompass(false);
        if (this.wakeWanted || this.wakeHeld) this.fx.push({ type: 'wake', on: false });
        this.wakeHeld = false;
      }
      return;
    }
    if (this.mode === 'saved') {
      // R16: back after at least 2 min → Find; shorter → stays on Car saved.
      if (this.hiddenAt !== null && this.now - this.hiddenAt >= 120000) this.enterFind();
      this.hiddenAt = null;
      return;
    }
    if (this.mode === 'find' && this.sensorsStarted && !this.locationRefused) {
      this.setGps(true, 60000);
      this.setCompass(true);
      this.screenPaused = false;
      this.lastActivityAt = this.now;
      this.setWake(true); // R27: asked whenever Find becomes visible
    }
  }

  private onTouch(): void {
    this.touched = true; // R3 unlocks buzz
    if (this.mode !== 'find') return;
    this.lastActivityAt = this.now;
    this.activityPos = this.lastFix;
    if (this.sensorsStarted && this.visible) {
      if (this.screenPaused) this.screenPaused = false;
      if (!this.wakeHeld) this.setWake(true); // R3, R27: retry what is missing
      if (this.env.needsSensorPermission) this.fx.push({ type: 'requestSensorPermission' });
    }
  }

  private onWake(state: 'held' | 'refused' | 'released'): void {
    if (state === 'held') {
      this.wakeHeld = true;
      this.screenRefused = false;
      if (!this.wakeWanted) this.fx.push({ type: 'wake', on: false });
    } else if (state === 'refused') {
      this.wakeHeld = false;
      if (this.mode === 'find') this.screenRefused = true;
    } else {
      this.wakeHeld = false;
    }
  }

  // ───────────────────────── Meter ─────────────────────────

  private onSetMeter(end: number | null): void {
    if (this.saving && !this.saving.isExit && !this.spot) {
      this.saving.pendingMeterEnd = end;
      return;
    }
    const spot = this.spot;
    if (!spot || !(this.mode === 'saving' || this.mode === 'saved' || this.mode === 'find')) return;
    const newIso = end === null ? null : isoLocal(end);
    if (newIso === spot.meterEnd) return;
    this.meterNote = null;
    if (spot.reminderMade && spot.reminderFor) {
      // R35
      const old = parseIso(spot.reminderFor)!;
      this.meterNote = { msg: { key: 'meter.remind.changed', vars: { time: fmtTime(old) } }, forEnd: end };
      spot.reminderMade = false;
      spot.reminderFor = null;
    }
    spot.meterEnd = newIso;
    if (this.saving) this.saving.dirty = true;
    this.saveSpot();
  }

  private onRemind(): void {
    const spot = this.spot;
    const end = parseIso(spot?.meterEnd);
    if (!spot || end === null || !canRemind(end, this.now)) return;
    const lead = effectiveLead(this.settings.reminderLeadMin, end, this.now);
    const content = buildIcs({ form: this.settings.testing.alarmForm, now: this.now, meterEnd: end, leadMin: lead, random: this.deps.random });
    this.fx.push({ type: 'download', name: icsFileName(end), mime: 'text/calendar;charset=utf-8', content });
    spot.reminderMade = true;
    spot.reminderFor = spot.meterEnd;
    this.meterNote = { msg: { key: 'meter.remind.done' }, forEnd: end };
    this.saveSpot();
  }

  private announce(text: string): void {
    this.fx.push({ type: 'announce', text });
  }

  // ───────────────────────── views ─────────────────────────

  meterEnd(): number | null {
    if (this.saving && !this.saving.isExit && !this.spot) return this.saving.pendingMeterEnd;
    return parseIso(this.spot?.meterEnd);
  }

  meterView(): { end: number | null; pill: PillView; remind: RemindState; note: Msg | null } {
    const end = this.meterEnd();
    const made = !!this.spot?.reminderMade;
    const note = this.meterNote && this.meterNote.forEnd === end ? this.meterNote.msg : null;
    return { end, pill: meterPill(end, this.now), remind: remindState(end, this.now, made), note };
  }

  savingView() {
    const s = this.saving;
    if (!s) return null;
    const best = s.combiner.bestAcc();
    const ringFrac = best === null ? null : Math.min(1, 0.25 * Math.sqrt(best / 10));
    let status: Msg = { key: 'saving.waiting' };
    if (best !== null) status = { key: best <= 10 ? 'saving.final' : 'saving.improving', vars: { m: fmtAcc(best) } };
    return {
      isExit: s.isExit,
      status,
      bestAcc: best,
      ringFrac,
      good: best !== null && best <= 10,
      dots: s.combiner.dots(),
      estimate: s.combiner.estimate(),
    };
  }

  savedView() {
    const spot = this.spot;
    if (!spot) return null;
    return {
      title: { key: 'saved.title' as const, vars: { time: fmtTime(parseIso(spot.savedAt)!), m: fmtAcc(spot.accuracyM) } },
      outcome: this.savedOutcome,
      saveHere: this.saveHereOpen(),
    };
  }

  findView() {
    const spot = this.spot;
    if (this.mode !== 'find' || !spot) return null;
    const fix = this.lastFix;
    const src = this.source();
    const nocmp = this.compass.reason(this.now);
    const d = fix ? distance(fix, spot) : null;
    const c = fix ? combinedAcc(spot.accuracyM, fix.acc) : null;
    const noFixLong = !fix && this.sensorsStarted && this.findStartedAt !== null && this.now - this.findStartedAt >= 20000;
    const banner: BannerView | null = chooseBanner({
      locationRefused: this.locationRefused,
      noGeolocation: !this.env.hasGeolocation,
      noFixLong,
      distance: d,
      rough: spot.poor && spot.poorReason ? { reason: spot.poorReason, accM: spot.accuracyM, saveHereOpen: this.saveHereOpen() } : null,
      noCompass: nocmp,
      walkingHeadingSeen: this.walking.everHadHeading,
      compassCare: this.care.active,
      screenRefused: this.screenRefused,
      hidden: this.hiddenBanners,
    });
    let sub: 'waiting' | 'start' | 'arrow' | 'standing' | 'noHeading' = 'waiting';
    if (this.startReason) sub = 'start';
    else if (!fix) sub = 'waiting';
    else if (this.currentHeading() !== null) sub = 'arrow';
    else sub = src === 'walking' ? 'standing' : 'noHeading';
    const th = this.thetaNow();
    const angle = this.arrowAngle();
    const brg = fix ? bearing(fix, spot) : null;
    const dir = brg !== null ? t(`dir.${compassWord(brg)}` as StringKey) : '';
    let sentence: WalkSentence | null = null;
    if (sub === 'arrow' && src === 'walking' && angle !== null && th) sentence = this.sentence.update(angle, th.th, this.now);
    const walkMin = d !== null ? walkingMinutes(d) : null;
    const closeOn = !!(fix && this.close.on);
    return {
      sub,
      startReason: this.startReason,
      source: src,
      dist: d,
      distText: d !== null ? fmtDist(d) : '',
      meta:
        d === null || c === null
          ? null
          : walkMin === null
            ? ({ key: 'find.metaFar', vars: { m: fmtAcc(c) } } as Msg)
            : ({ key: 'find.meta', vars: { dur: fmtDur(walkMin), m: fmtAcc(c) } } as Msg),
      wedge: sub === 'arrow' && th ? wedgeHalf(th.th) : null,
      sentence,
      standing: sub === 'standing' ? ({ key: 'find.standing', vars: { dir } } as Msg) : null,
      grey: sub === 'standing' || sub === 'noHeading',
      hasAngle: angle !== null,
      banner,
      buzzHint: !this.touched && this.settings.vibration && this.env.canVibrate,
      screenPaused: this.screenPaused,
      close: closeOn && d !== null && c !== null ? { radiusM: this.close.radiusM, n: closeN(d, c), c } : null,
      a11y:
        d === null
          ? ''
          : sub === 'arrow' && angle !== null
            ? t('a11y.arrow', { rel: t(`a11y.rel.${relWord(angle)}` as StringKey), distSpoken: fmtDistSpoken(d) })
            : t('a11y.arrowStanding', { dir, distSpoken: fmtDistSpoken(d) }),
    };
  }

  /** Close view geometry for drawing: the car relative to you, heading up (5.6). */
  closeGeometry(): { d: number; c: number; angle: number | null; radiusM: number } | null {
    if (!this.spot || !this.lastFix || !this.close.on) return null;
    return {
      d: distance(this.lastFix, this.spot),
      c: combinedAcc(this.spot.accuracyM, this.lastFix.acc),
      angle: this.arrowAngle(),
      radiusM: this.close.radiusM,
    };
  }

  // ───────────────────────── test panel (3b) ─────────────────────────

  private fmt(v: number | null | undefined, digits = 0): string {
    return v === null || v === undefined || !Number.isFinite(v) ? '-' : digits ? v.toFixed(digits) : String(Math.round(v));
  }

  private common(): Record<string, string> {
    const vibReady = this.settings.vibration && this.env.canVibrate && this.touched;
    const spot = this.spot;
    return {
      gps: this.gpsOn ? 'on' : 'off',
      cmp: this.compassOn ? 'on' : 'off',
      wake: this.wakeHeld ? 'on' : 'off',
      vib: vibReady ? 'ready' : 'off',
      fix_min: String(this.fixTimes.filter((x) => x >= this.now - 60000).length),
      ori_hz: this.fmt(this.oriTimes.length / 2, 1),
      age: this.lastFix ? this.fmt((this.now - this.lastFix.ts) / 1000) : '-',
      poor: spot ? (spot.poor ? (spot.poorReason ?? 'weak') : 'no') : '-',
      form: this.settings.testing.alarmForm,
      lead: (() => {
        const end = this.meterEnd();
        return end !== null && end > this.now ? String(effectiveLead(this.settings.reminderLeadMin, end, this.now)) : '-';
      })(),
      meter_end: (() => {
        const end = this.meterEnd();
        return end !== null ? fmtTime(end) : '-';
      })(),
    };
  }

  private panelSaving(): Record<string, string> {
    const s = this.saving!;
    const e = s.combiner.estimate();
    return {
      state: s.isExit ? 'exit' : 'saving',
      since: this.fmt((this.now - s.tapAt) / 1000),
      acc_now: this.fmt(this.lastFix?.acc, 1),
      acc_best: this.fmt(s.combiner.bestAcc(), 1),
      t10: this.fmt(s.combiner.t10(), 1),
      fixes: e ? String(e.fixesUsed) : '-',
      method: s.combiner.method,
      lat: e ? e.lat.toFixed(7) : '-',
      lon: e ? e.lon.toFixed(7) : '-',
    };
  }

  /** Values for the test panel, in Copy order. */
  panel(): [string, string][] {
    const common = this.common();
    let values: Record<string, string>;
    let order: string[];
    if (this.saving) {
      values = { ...common, ...this.panelSaving() };
      order = ORDER_SAVING;
    } else if (this.mode === 'saved') {
      values = { ...common, ...(this.lastSavingPanel ?? {}), state: 'saved' };
      order = ORDER_SAVED;
    } else if (this.mode === 'find') {
      const spot = this.spot!;
      const fix = this.lastFix;
      const th = this.thetaNow();
      const trueH = this.filter.value;
      const walk = this.walking.current(this.now);
      values = {
        ...common,
        state: this.close.on && fix ? 'close' : 'find',
        dist: fix ? this.fmt(distance(fix, spot), 1) : '-',
        car: this.fmt(spot.accuracyM),
        you: this.fmt(fix?.acc),
        comb: fix ? this.fmt(combinedAcc(spot.accuracyM, fix.acc)) : '-',
        mag: this.fmt(this.rawMag, 1),
        true: this.fmt(trueH, 1),
        decl: this.fmt(this.declinationDeg, 1),
        trueN: this.settings.testing.trueNorth ? 'on' : 'off',
        walk: this.fmt(walk),
        diff: trueH !== null && walk !== null ? this.fmt(norm180(trueH - walk), 1) : '-',
        th: this.fmt(th?.th),
        thpos: this.fmt(th?.thPos),
        thhead: this.fmt(th?.thHead),
        src: this.source(),
        nocmp: this.compass.reason(this.now) ?? 'none',
        close_at: this.fmt(this.close.closeAt),
        find_s: this.findStartedAt !== null ? this.fmt((this.now - this.findStartedAt) / 1000) : '-',
      };
      order = ORDER_FIND;
    } else {
      values = { ...common, state: 'park' };
      order = ORDER_PARK;
    }
    return order.map((k) => [k, values[k] ?? '-']);
  }

  /** The single Copy line: t=<ISO> then key=value pairs (3b). */
  copyLine(): string {
    return [`t=${isoLocal(this.now)}`, ...this.panel().map(([k, v]) => `${k}=${v}`)].join(' ');
  }

  nocmpReason(): NoCompassReason | null {
    return this.compass.reason(this.now);
  }
}

const round7 = (x: number) => Math.round(x * 1e7) / 1e7;
