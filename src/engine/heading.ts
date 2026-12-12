// Compass heading for any hold, smoothing and the no-compass checks (PROTOCOL_SPEC 5.3, R19, R22).
import { circularRange, deg, norm360, rad } from './geo';

export interface HeadingSample {
  heading: number;
  length: number;
}

/** Horizontal part of the phone's top vector plus its back vector (5.3). alpha, beta, gamma in degrees. */
export function compassHeading(alpha: number, beta: number, gamma: number): HeadingSample {
  const a = rad(alpha);
  const b = rad(beta);
  const g = rad(gamma);
  const E = -Math.sin(a) * Math.cos(b) - Math.cos(a) * Math.sin(g) - Math.sin(a) * Math.sin(b) * Math.cos(g);
  const N = Math.cos(a) * Math.cos(b) - Math.sin(a) * Math.sin(g) + Math.cos(a) * Math.sin(b) * Math.cos(g);
  return { heading: norm360(deg(Math.atan2(E, N))), length: Math.hypot(E, N) };
}

/** Below this horizontal length the heading keeps its last value (R22). */
export const MIN_HORIZONTAL = 0.25;

/** Low-pass on sine and cosine, α = 1 − e^(−Δt ÷ τ) with τ = 0.25 s (R22). */
export class HeadingFilter {
  private s = 0;
  private c = 0;
  private last: number | null = null;
  value: number | null = null;
  constructor(private readonly tauMs = 250) {}

  update(heading: number, t: number): number {
    const hs = Math.sin(rad(heading));
    const hc = Math.cos(rad(heading));
    if (this.last === null || this.value === null) {
      this.s = hs;
      this.c = hc;
    } else {
      const dt = Math.max(0, t - this.last);
      const alpha = 1 - Math.exp(-dt / this.tauMs);
      this.s += alpha * (hs - this.s);
      this.c += alpha * (hc - this.c);
    }
    this.last = t;
    this.value = norm360(deg(Math.atan2(this.s, this.c)));
    return this.value;
  }
  reset(): void {
    this.last = null;
    this.value = null;
  }
}

export type NoCompassReason = 'none' | 'null' | 'silent' | 'frozen' | 'switch';
export type OrientationSupport = 'absolute' | 'relative-only' | 'none';

interface OriSample {
  t: number;
  alpha: number;
  beta: number;
  gamma: number;
}

/**
 * R19 (revision 2). Detects a missing, null, silent or frozen compass, or a denied sensor permission.
 * Once detected (other than silent), walking mode lasts for the rest of the session (page lifetime).
 * The Ignore compass switch is applied live, so it can be turned off again while testing.
 */
export class CompassMonitor {
  private sticky: NoCompassReason | null = null;
  private startedAt: number | null = null;
  private lastValidAt: number | null = null;
  private everValid = false;
  private window: OriSample[] = [];
  ignore = false;

  setSupport(s: OrientationSupport): void {
    if (s === 'none') this.sticky = 'none';
  }
  /** A denied sensor permission counts as no compass (reason none). */
  denied(): void {
    this.sticky = 'none';
  }
  /** The listener was attached: the 3 s silence count starts (again) now. */
  start(now: number): void {
    this.startedAt = now;
    this.lastValidAt = null;
    this.window = [];
  }
  stop(): void {
    this.startedAt = null;
  }

  /** Feed one orientation event. Returns true if it can be used as a compass reading. */
  sample(now: number, alpha: number | null, beta: number | null, gamma: number | null, absolute: boolean): boolean {
    if (!absolute) return false;
    if (alpha === null || beta === null || gamma === null || !Number.isFinite(alpha) || !Number.isFinite(beta) || !Number.isFinite(gamma)) {
      // Null alpha means "no compass" only before the first valid event; later ones are ignored.
      if (!this.everValid && !this.sticky) this.sticky = 'null';
      return false;
    }
    this.everValid = true;
    this.lastValidAt = now;
    this.window.push({ t: now, alpha, beta, gamma });
    while (this.window.length && this.window[0].t < now - 10000) this.window.shift();
    if (!this.sticky && this.startedAt !== null && now - this.startedAt >= 10000 && this.window.length >= 10 && now - this.window[0].t >= 9500) {
      // Changes as angle differences, so beta going from 179° to −179° counts as 2°.
      const aRange = circularRange(this.window.map((s) => s.alpha));
      const bRange = circularRange(this.window.map((s) => s.beta));
      const gRange = circularRange(this.window.map((s) => s.gamma));
      if (aRange < 0.2 && (bRange > 3 || gRange > 3)) this.sticky = 'frozen';
    }
    return !this.sticky && !this.ignore;
  }

  /** Current reason the compass is not used, or null when it works. */
  reason(now: number): NoCompassReason | null {
    if (this.sticky) return this.sticky;
    if (this.ignore) return 'switch';
    // Silent: no valid event within 3 s of the listener being attached; clears when one arrives.
    if (this.startedAt !== null && this.lastValidAt === null && now - this.startedAt >= 3000) return 'silent';
    return null;
  }
  /** True once a reason other than silent has been seen this session. */
  get walkingForSession(): boolean {
    return this.sticky !== null;
  }
}
