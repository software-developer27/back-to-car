// Park combiner: estimate, stop rules and rough mark (R8–R12, PROTOCOL_SPEC 5.2).
import type { Fix, Method, PoorReason } from './types';
import { distance, fromLocal, toLocal } from './geo';

export type StopReason = 'good' | 'timeout' | 'done' | 'moved' | 'hidden' | 'cancel';

export interface Estimate {
  lat: number;
  lon: number;
  acc: number;
  fixTime: number;
  fixesUsed: number;
  method: Method;
  old: boolean;
}

export interface ParkResult extends Estimate {
  poor: boolean;
  poorReason: PoorReason | null;
  leftEarly: boolean;
  /** Age of the fix used, in ms at the end (for saved.old). */
  ageMs: number;
}

const OLD_MS = 60000;
const isOld = (f: Fix) => f.at - f.ts > OLD_MS;

export class ParkCombiner {
  readonly all: Fix[] = [];
  private used: Fix[] = [];
  private pending: Fix | null = null;
  private moveFixes: Fix[] = [];
  moved = false;

  constructor(
    readonly method: Method,
    readonly tapAt: number,
  ) {}

  private isMoveFix(f: Fix): boolean {
    if (f.speed !== null && f.speed > 0.8) return true;
    const e = this.estimate();
    return e !== null && distance(e, f) > e.acc + f.acc;
  }

  /**
   * Add a fix. A fix that looks like movement is held until the next fix: two in a row end
   * Saving by R8(d) and are not used (R10); a single stray one is used after all.
   */
  addFix(f: Fix): { changed: boolean; moved: boolean } {
    if (this.moved) return { changed: false, moved: true };
    this.all.push(f);
    const before = this.estimate();
    const move = this.isMoveFix(f);
    if (this.pending) {
      if (move) {
        this.moveFixes = [this.pending, f];
        this.pending = null;
        this.moved = true;
        return { changed: false, moved: true };
      }
      this.used.push(this.pending);
      this.pending = null;
    }
    if (move) this.pending = f;
    else this.used.push(f);
    const after = this.estimate();
    return { changed: !sameEstimate(before, after), moved: false };
  }

  /** Include a held fix when Saving ends for another reason (it did not trigger R8 d). */
  flushPending(): void {
    if (this.pending) {
      this.used.push(this.pending);
      this.pending = null;
    }
  }

  private candidates(): Fix[] {
    const fresh = this.used.filter((f) => !isOld(f));
    return fresh.length ? fresh : this.used;
  }

  /** R9: method A = smallest ±m (newest on a tie); method B = weighted mean around the best fix. */
  estimate(): Estimate | null {
    const c = this.candidates();
    if (!c.length) return null;
    let best = c[0];
    for (const f of c) if (f.acc < best.acc || (f.acc === best.acc && f.ts >= best.ts)) best = f;
    if (this.method === 'A') {
      return { lat: best.lat, lon: best.lon, acc: best.acc, fixTime: best.ts, fixesUsed: 1, method: 'A', old: isOld(best) };
    }
    const members = c.filter((f) => f.acc <= 1.5 * best.acc && distance(best, f) <= best.acc + f.acc);
    let sx = 0;
    let sy = 0;
    let sw = 0;
    for (const f of members) {
      const w = 1 / (f.acc * f.acc);
      const p = toLocal(best, f);
      sx += w * p.x;
      sy += w * p.y;
      sw += w;
    }
    const m = fromLocal(best, sx / sw, sy / sw);
    return { lat: m.lat, lon: m.lon, acc: best.acc, fixTime: best.ts, fixesUsed: members.length, method: 'B', old: isOld(best) };
  }

  hasUsable(): boolean {
    return this.used.length > 0 || this.pending !== null;
  }

  /** R8(a): every fix of the last 3 s had ±m ≤ 10 m, with at least 2 such fixes. */
  stableGood(now: number): boolean {
    const recent = this.all.filter((f) => f.at > now - 3000);
    return recent.length >= 2 && recent.every((f) => f.acc <= 10);
  }

  /** Final result (R11). Null when nothing usable was received (R12). */
  finish(reason: StopReason, now: number): ParkResult | null {
    if (reason !== 'moved') this.flushPending();
    let e = this.estimate();
    if (!e && reason === 'moved' && this.moveFixes.length) {
      // Moved off before any other fix: keep the first of the movement fixes as a rough spot
      // rather than lose the car [AI idea, noted in the README].
      const f = this.moveFixes[0];
      e = { lat: f.lat, lon: f.lon, acc: f.acc, fixTime: f.ts, fixesUsed: 1, method: this.method, old: isOld(f) };
    }
    if (!e) return null;
    const poor = e.acc > 30 || e.old;
    let poorReason: PoorReason | null = null;
    if (poor) {
      if (e.old) poorReason = 'old';
      else if (reason === 'moved' && now - this.tapAt <= 10000) poorReason = 'moved';
      else poorReason = 'weak';
    }
    return { ...e, poor, poorReason, leftEarly: reason === 'moved', ageMs: now - e.fixTime };
  }

  /** All fixes with a flag for the fix dots in the test panel. */
  dots(): { lat: number; lon: number; used: boolean }[] {
    return this.all.map((f) => ({ lat: f.lat, lon: f.lon, used: this.used.includes(f) }));
  }
  bestAcc(): number | null {
    const c = this.candidates();
    return c.length ? Math.min(...c.map((f) => f.acc)) : null;
  }
  /** Seconds from the tap to the first fix of ±10 m or better (test panel t10). */
  t10(): number | null {
    const f = this.all.find((x) => x.acc <= 10);
    return f ? (f.at - this.tapAt) / 1000 : null;
  }
}

function sameEstimate(a: Estimate | null, b: Estimate | null): boolean {
  if (!a || !b) return a === b;
  return a.lat === b.lat && a.lon === b.lon && a.acc === b.acc && a.fixesUsed === b.fixesUsed;
}
