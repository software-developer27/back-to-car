// One interface for real and simulated sensors (PROTOCOL_SPEC 5.12, 5.13).
import type { EnvInfo, GeoPerm } from '../engine/session';
import type { Fix } from '../engine/types';

export type RawFix = Omit<Fix, 'at'>;
export interface OriSample {
  alpha: number | null;
  beta: number | null;
  gamma: number | null;
  absolute: boolean;
}

export interface SensorHub {
  env(): Promise<EnvInfo>;
  onGeoPermission(cb: (s: GeoPerm) => void): void;
  startGps(timeout: number, onFix: (f: RawFix) => void, onError: (code: number) => void): void;
  stopGps(): void;
  startCompass(onSample: (s: OriSample) => void): void;
  stopCompass(): void;
  requestWake(): Promise<'held' | 'refused'>;
  releaseWake(): void;
  onWakeReleased(cb: () => void): void;
  /** A single pulse in ms, or a pattern (revision 3: the meter alarm); 0 stops. */
  vibrate(ms: number | number[]): void;
  /** granted or denied when the browser answered; unknown when it needs a tap first. */
  requestSensorPermission(): Promise<'granted' | 'denied' | 'unknown'>;
  persist(): Promise<boolean>;
  persisted(): Promise<boolean | null>;
  hasBeenActive(): boolean;
}

export interface Clock {
  now(): number;
}
