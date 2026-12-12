// Honesty maths (3c), Close view (R25), buzz (R24) and compass care (R26).
import { angleDiff, circularSd, deg, norm180 } from './geo';

/** Combined ±m: c = √(car² + you²). */
export const combinedAcc = (car: number, you: number) => Math.hypot(car, you);

/** θ_pos = atan(c ÷ (1.51 × distance)), degrees. */
export function thetaPos(c: number, d: number): number {
  if (d <= 0) return 90;
  return deg(Math.atan(c / (1.51 * d)));
}

/** θ_head: circular SD of raw true headings, with a floor (10° compass, 20° walking). */
export function thetaHead(samples: number[], floor: number): number {
  if (samples.length < 2) return floor;
  return Math.max(floor, circularSd(samples));
}

export const theta = (tp: number, th: number) => Math.hypot(tp, th);
export const wedgeHalf = (th: number) => Math.min(th, 90);

/** Close view text radius: N = distance + c, rounded up to 5 m. */
export const closeN = (d: number, c: number) => Math.max(5, Math.ceil((d + c) / 5 - 1e-9) * 5);

const LADDER = [20, 30, 40, 50, 75, 100, 150, 200, 300, 500, 750, 1000];

/** R25 Close view: on at d ≤ T = max(15, c); off at d > 1.3 T. View radius fixed on entry. */
export class CloseViewController {
  on = false;
  radiusM = 20;
  closeAt: number | null = null;
  private cAtRadius = 0;

  static T(c: number): number {
    return Math.max(15, c);
  }
  static radiusFor(c: number): number {
    const need = 1.1 * (1.3 * CloseViewController.T(c) + c);
    return LADDER.find((r) => r >= need) ?? LADDER[LADDER.length - 1];
  }
  reset(): void {
    this.on = false;
    this.closeAt = null;
  }
  /** Returns true if Close view just switched on. */
  update(d: number, c: number): boolean {
    const T = CloseViewController.T(c);
    let entered = false;
    if (!this.on && d <= T) {
      this.on = true;
      entered = true;
      this.closeAt = d;
      this.radiusM = CloseViewController.radiusFor(c);
      this.cAtRadius = c;
    } else if (this.on && d > 1.3 * T) {
      this.on = false;
    }
    if (this.on && !entered && Math.abs(c - this.cAtRadius) > this.cAtRadius / 2) {
      this.radiusM = CloseViewController.radiusFor(c);
      this.cAtRadius = c;
    }
    return entered;
  }
}

/** R24: one 60 ms pulse on entering the window W = min(45°, max(15°, θ)). */
export class BuzzController {
  private armed = true;
  private lastPulse = -Infinity;
  reset(): void {
    this.armed = true;
  }
  /** Returns true when a pulse should fire now. `allowed` covers Vibration, visibility, touch, Find and heading. */
  update(angle: number, th: number, now: number, allowed: boolean): boolean {
    const W = Math.min(45, Math.max(15, th));
    const a = Math.abs(norm180(angle));
    if (!this.armed && a > W + 10 && now - this.lastPulse >= 3000) this.armed = true;
    if (allowed && this.armed && a <= W) {
      this.armed = false;
      this.lastPulse = now;
      return true;
    }
    return false;
  }
}

/**
 * R26 compass care: while walking steadily (speed > 0.8 m/s and walking headings' circular SD < 15°
 * over 5 s) with the compass as source, a difference above 30° for 10 s shows the banner;
 * it goes after the difference stays at or below 20° for 5 s of steady walking.
 */
export class CompassCare {
  active = false;
  private highSince: number | null = null;
  private lowSince: number | null = null;
  reset(): void {
    this.active = false;
    this.highSince = null;
    this.lowSince = null;
  }
  update(now: number, steady: boolean, compassTrue: number | null, walk: number | null): boolean {
    if (!steady || compassTrue === null || walk === null) {
      this.highSince = null;
      this.lowSince = null;
      return this.active;
    }
    const diff = angleDiff(compassTrue, walk);
    if (diff > 30) {
      this.highSince ??= now;
      this.lowSince = null;
      if (!this.active && now - this.highSince >= 10000) this.active = true;
    } else if (diff <= 20) {
      this.lowSince ??= now;
      this.highSince = null;
      if (this.active && now - this.lowSince >= 5000) this.active = false;
    } else {
      this.highSince = null;
      this.lowSince = null;
    }
    return this.active;
  }
}
