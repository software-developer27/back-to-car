// Simulated sensors and clock for preview mode (PROTOCOL_SPEC 3b, 5.13).
import type { EnvInfo, GeoPerm } from '../engine/session';
import type { OriSample, RawFix, SensorHub, Clock } from './types';
import { fromLocal, type LatLon } from '../engine/geo';

export class SimClock implements Clock {
  private offset = 0;
  private readonly startPerf = performance.now();
  constructor(private readonly base: number) {}
  now(): number {
    return Math.round(this.base + (performance.now() - this.startPerf) + this.offset);
  }
  advance(ms: number): void {
    this.offset += ms;
  }
}

export type CompassMode = 'works' | 'missing' | 'null' | 'silent' | 'frozen';

export interface SimConfig {
  origin: LatLon;
  /** Your position in metres east/north of origin, and its ±m. */
  you: { x: number; y: number; acc: number; speed?: number | null; heading?: number | null } | null;
  compass: CompassMode;
  heading: number; // magnetic heading of the simulated phone
  geoPermission: GeoPerm;
  needsSensorPermission?: boolean;
  sensorAnswer?: 'granted' | 'denied';
  wake: 'ok' | 'refused';
  canVibrate?: boolean;
  touched?: boolean;
}

export class SimSensors implements SensorHub {
  private gpsTimer: ReturnType<typeof setInterval> | null = null;
  private oriTimer: ReturnType<typeof setInterval> | null = null;
  private onFix: ((f: RawFix) => void) | null = null;
  private onOri: ((s: OriSample) => void) | null = null;
  private wakeHeld = false;
  constructor(
    public cfg: SimConfig,
    private readonly clock: Clock,
  ) {}

  async env(): Promise<EnvInfo> {
    return {
      geoPermission: this.cfg.geoPermission,
      hasGeolocation: true,
      needsSensorPermission: !!this.cfg.needsSensorPermission,
      orientationSupport: this.cfg.compass === 'missing' ? 'none' : 'absolute',
      canVibrate: this.cfg.canVibrate ?? true,
      hasBeenActive: !!this.cfg.touched,
      visible: true,
    };
  }
  onGeoPermission(): void {}

  /** Emit one fix now (if GPS runs). */
  emitFix(): void {
    const y = this.cfg.you;
    if (!this.onFix || !y) return;
    const p = fromLocal(this.cfg.origin, y.x, y.y);
    this.onFix({ lat: p.lat, lon: p.lon, acc: y.acc, ts: this.clock.now(), speed: y.speed ?? 0, heading: y.heading ?? null });
  }
  emitOrientation(): void {
    if (!this.onOri) return;
    const c = this.cfg.compass;
    if (c === 'silent' || c === 'missing') return;
    if (c === 'null') this.onOri({ alpha: null, beta: null, gamma: null, absolute: true });
    else if (c === 'frozen') this.onOri({ alpha: 42, beta: 10 + Math.random() * 10, gamma: 0, absolute: true });
    else this.onOri({ alpha: (360 - this.cfg.heading) % 360, beta: 0, gamma: 0, absolute: true });
  }

  startGps(_timeout: number, onFix: (f: RawFix) => void): void {
    this.stopGps();
    this.onFix = onFix;
    this.gpsTimer = setInterval(() => this.emitFix(), 1000);
    setTimeout(() => this.emitFix(), 50);
  }
  stopGps(): void {
    if (this.gpsTimer) clearInterval(this.gpsTimer);
    this.gpsTimer = null;
    this.onFix = null;
  }
  startCompass(onSample: (s: OriSample) => void): void {
    this.stopCompass();
    this.onOri = onSample;
    this.oriTimer = setInterval(() => this.emitOrientation(), 33);
  }
  stopCompass(): void {
    if (this.oriTimer) clearInterval(this.oriTimer);
    this.oriTimer = null;
    this.onOri = null;
  }
  async requestWake(): Promise<'held' | 'refused'> {
    this.wakeHeld = this.cfg.wake === 'ok';
    return this.wakeHeld ? 'held' : 'refused';
  }
  releaseWake(): void {
    this.wakeHeld = false;
  }
  onWakeReleased(): void {}
  vibrate(_ms?: number | number[]): void {}
  async requestSensorPermission(): Promise<'granted' | 'denied' | 'unknown'> {
    this.cfg.needsSensorPermission = false;
    return this.cfg.sensorAnswer ?? 'granted';
  }
  async persist(): Promise<boolean> {
    return true;
  }
  async persisted(): Promise<boolean | null> {
    return true;
  }
  hasBeenActive(): boolean {
    return !!this.cfg.touched;
  }
}
