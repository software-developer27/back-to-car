// Browser sensors: Geolocation, device orientation, Screen Wake Lock, Vibration, Storage
// (PROTOCOL_SPEC 5.3, 5.7). Every feature is checked before use; missing ones are reported, not assumed.
import type { EnvInfo, GeoPerm } from '../engine/session';
import type { OrientationSupport } from '../engine/heading';
import type { OriSample, RawFix, SensorHub } from './types';

type DOEWithPermission = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<'granted' | 'denied'> };
interface WakeLockSentinelLike {
  released: boolean;
  release(): Promise<void>;
  addEventListener(type: 'release', cb: () => void): void;
}

export class RealSensors implements SensorHub {
  private watchId: number | null = null;
  private oriHandler: ((e: Event) => void) | null = null;
  private oriEvent: string | null = null;
  private wake: WakeLockSentinelLike | null = null;
  private wakeReleasedCb: (() => void) | null = null;
  private sensorPermission: 'granted' | 'denied' | 'unknown' | null = null;

  private orientationSupport(): OrientationSupport {
    if (typeof window === 'undefined') return 'none';
    if ('ondeviceorientationabsolute' in window) return 'absolute';
    if ('ondeviceorientation' in window) return 'relative-only';
    return 'none';
  }

  /**
   * R2. Chrome 158 (desktop and Android emulation, checked 2026-12-12) also has
   * DeviceOrientationEvent.requestPermission and answers "granted" without a tap. So ask once
   * without a tap: only a browser that refuses without a gesture (iPhone Safari) gets the Start
   * button. "denied" means no compass for this site: walking mode, no Start button.
   */
  private async probeSensorPermission(): Promise<void> {
    if (this.sensorPermission !== null) return;
    const D = (globalThis as { DeviceOrientationEvent?: DOEWithPermission }).DeviceOrientationEvent;
    if (!D || typeof D.requestPermission !== 'function') {
      this.sensorPermission = 'granted';
      return;
    }
    try {
      const r = await Promise.race([D.requestPermission(), new Promise<'timeout'>((res) => setTimeout(() => res('timeout'), 1000))]);
      this.sensorPermission = r === 'granted' ? 'granted' : r === 'denied' ? 'denied' : 'unknown';
    } catch {
      this.sensorPermission = 'unknown'; // needs a tap
    }
  }

  async env(): Promise<EnvInfo> {
    await this.probeSensorPermission();
    const hasGeolocation = 'geolocation' in navigator && window.isSecureContext;
    let geoPermission: GeoPerm = 'unsupported';
    try {
      const st = await navigator.permissions?.query({ name: 'geolocation' as PermissionName });
      if (st) geoPermission = st.state as GeoPerm;
    } catch {
      geoPermission = 'unsupported';
    }
    return {
      geoPermission,
      hasGeolocation,
      needsSensorPermission: this.sensorPermission === 'unknown',
      orientationSupport: this.sensorPermission === 'denied' ? 'none' : this.orientationSupport(),
      canVibrate: typeof navigator.vibrate === 'function',
      hasBeenActive: this.hasBeenActive(),
      visible: document.visibilityState === 'visible',
    };
  }

  onGeoPermission(cb: (s: GeoPerm) => void): void {
    navigator.permissions
      ?.query({ name: 'geolocation' as PermissionName })
      .then((st) => {
        st.addEventListener('change', () => cb(st.state as GeoPerm));
      })
      .catch(() => {});
  }

  startGps(timeout: number, onFix: (f: RawFix) => void, onError: (code: number) => void): void {
    this.stopGps();
    if (!('geolocation' in navigator)) {
      onError(2);
      return;
    }
    this.watchId = navigator.geolocation.watchPosition(
      (p) =>
        onFix({
          lat: p.coords.latitude,
          lon: p.coords.longitude,
          acc: p.coords.accuracy,
          ts: p.timestamp,
          speed: p.coords.speed ?? null,
          heading: p.coords.heading !== null && Number.isFinite(p.coords.heading) ? p.coords.heading : null,
        }),
      // Never show the browser's own error text (5.7).
      (e) => onError(e.code),
      { enableHighAccuracy: true, maximumAge: 0, timeout },
    );
  }
  stopGps(): void {
    if (this.watchId !== null) navigator.geolocation.clearWatch(this.watchId);
    this.watchId = null;
  }

  startCompass(onSample: (s: OriSample) => void): void {
    this.stopCompass();
    const support = this.orientationSupport();
    if (support === 'none') return;
    const name = support === 'absolute' ? 'deviceorientationabsolute' : 'deviceorientation';
    const handler = (e: Event) => {
      const o = e as DeviceOrientationEvent;
      onSample({ alpha: o.alpha, beta: o.beta, gamma: o.gamma, absolute: name === 'deviceorientationabsolute' ? true : o.absolute === true });
    };
    window.addEventListener(name, handler);
    this.oriHandler = handler;
    this.oriEvent = name;
  }
  stopCompass(): void {
    if (this.oriHandler && this.oriEvent) window.removeEventListener(this.oriEvent, this.oriHandler);
    this.oriHandler = null;
    this.oriEvent = null;
  }

  async requestWake(): Promise<'held' | 'refused'> {
    const wl = (navigator as Navigator & { wakeLock?: { request(t: 'screen'): Promise<WakeLockSentinelLike> } }).wakeLock;
    if (!wl) return 'refused';
    if (this.wake && !this.wake.released) return 'held';
    try {
      const s = await wl.request('screen');
      this.wake = s;
      s.addEventListener('release', () => {
        if (this.wake === s) this.wake = null;
        this.wakeReleasedCb?.();
      });
      return 'held';
    } catch {
      return 'refused';
    }
  }
  releaseWake(): void {
    const s = this.wake;
    this.wake = null;
    s?.release().catch(() => {});
  }
  onWakeReleased(cb: () => void): void {
    this.wakeReleasedCb = cb;
  }

  vibrate(ms: number | number[]): void {
    try {
      navigator.vibrate?.(ms);
    } catch {
      /* not allowed yet */
    }
  }

  async requestSensorPermission(): Promise<'granted' | 'denied' | 'unknown'> {
    const D = (globalThis as { DeviceOrientationEvent?: DOEWithPermission }).DeviceOrientationEvent;
    if (!D || typeof D.requestPermission !== 'function') return 'granted';
    try {
      this.sensorPermission = (await D.requestPermission()) === 'granted' ? 'granted' : 'denied';
      return this.sensorPermission;
    } catch {
      return 'unknown'; // needs a tap; the next touch asks again (R3)
    }
  }

  async persist(): Promise<boolean> {
    try {
      if (await navigator.storage?.persisted?.()) return true;
      return (await navigator.storage?.persist?.()) ?? false;
    } catch {
      return false;
    }
  }
  async persisted(): Promise<boolean | null> {
    try {
      const v = await navigator.storage?.persisted?.();
      return typeof v === 'boolean' ? v : null;
    } catch {
      return null;
    }
  }

  hasBeenActive(): boolean {
    const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
    return ua ? ua.hasBeenActive : false;
  }
}
