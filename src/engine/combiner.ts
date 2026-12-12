// Park combiner: estimate, stop rules and rough mark (R8–R12, PROTOCOL_SPEC 5.2, revision 2).
//
// Fixes in use (R10): fresh fixes; old fixes only while no fresh fix is in use. A fix that is far
// from the estimate, or reports a speed above 0.8 m/s, waits for the next fix, which decides:
//   move    — two fast fixes in a row, or two far fixes where the second reports no speed or a fast one;
//   settled — the next fix is also far, slow, and within the first far fix's ±m plus its own:
//             the fixes in use far from the first are dropped and both new ones are used;
//   stray   — anything else: the waiting fix is dropped.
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
  /** Age of the fix used, in ms at the end (for saved.old and the test panel). */
  ageMs: number;
}

const OLD_MS = 60000;
export const FAST_MPS = 0.8; // [unsure] tune in the Saving check
export const isOld = (f: Fix) => f.at - f.ts > OLD_MS;
const isFast = (f: Fix) => f.speed !== null && f.speed > FAST_MPS;
const isSlow = (f: Fix) => f.speed !== null && f.speed <= FAST_MPS;

export class ParkCombiner {
  readonly all: Fix[] = [];
  private used: Fix[] = [];
  private waiting: Fix | null = null;
  private waitingFar = false;
  private moveFixes: Fix[] = [];
  private firstGood: number | null = null;
  moved = false;

  constructor(
    readonly method: Method,
    readonly tapAt: number,
    /** Exit saving (R13): never gets reason "moved". */
    readonly isExit = false,
  ) {}

  private hasFreshInUse(): boolean {
    return this.used.some((f) => !isOld(f));
  }

  private isFar(f: Fix): boolean {
    const e = this.estimate();
    return e !== null && distance(e, f) > e.acc + f.acc;
  }

  private use(f: Fix): void {
    this.used.push(f);
    if (!isOld(f) && f.acc <= 10 && this.firstGood === null) this.firstGood = f.at;
  }

  /** Add a fix; returns whether the estimate changed and whether it showed a move (R8 d). */
  addFix(f: Fix): { changed: boolean; moved: boolean } {
    if (this.moved) return { changed: false, moved: true };
    this.all.push(f);
    const before = this.estimate();
    const result = () => ({ changed: !sameEstimate(before, this.estimate()), moved: this.moved });

    // R10: an old fix is used only while no fresh fix is in use; it never judges or is judged.
    if (isOld(f)) {
      if (!this.hasFreshInUse()) this.use(f);
      return result();
    }

    // The first fresh fix is never judged as far against old fixes.
    const onlyOld = this.used.length > 0 && !this.hasFreshInUse();
    const far = !onlyOld && this.isFar(f);
    const w = this.waiting;

    if (w) {
      this.waiting = null;
      // Move: two fast fixes in a row, or two far fixes where the second is not reported slow.
      if ((isFast(w) && isFast(f)) || (this.waitingFar && far && !isSlow(f))) {
        this.moveFixes = [w, f];
        this.moved = true;
        return result();
      }
      // Settled: also far, slow, and close to the first far fix.
      if (this.waitingFar && far && isSlow(f) && distance(w, f) <= w.acc + f.acc) {
        this.used = this.used.filter((u) => !isOld(u) && distance(u, w) <= u.acc + w.acc);
        this.use(w);
        this.use(f);
        return result();
      }
      // Otherwise the waiting fix was a stray: dropped. The new fix is judged on its own.
    }

    if (isFast(f) || far) {
      this.waiting = f;
      this.waitingFar = far;
      return result();
    }
    if (onlyOld) this.used = []; // the first fresh fix replaces the old ones at once
    this.use(f);
    return result();
  }

  /** R9 over the fixes in use: A = smallest ±m (newest on a tie); B = weighted mean around the best fix. */
  estimate(): Estimate | null {
    return estimateOf(this.used, this.method);
  }

  hasUsable(): boolean {
    return this.used.length > 0 || this.waiting !== null;
  }

  /**
   * R8(a): the current unbroken run of fresh fixes in use with ±m ≤ 10 m has at least 2 fixes,
   * and its first fix arrived at least 3 s ago. Old and waiting fixes do not count.
   */
  stableGood(now: number): boolean {
    const fresh = this.used.filter((f) => !isOld(f)).sort((a, b) => a.at - b.at);
    let i = fresh.length;
    while (i > 0 && fresh[i - 1].acc <= 10) i--;
    const run = fresh.slice(i);
    return run.length >= 2 && now - run[0].at >= 3000;
  }

  /** Final result (R10, R11). Null when nothing usable was received (R12). */
  finish(reason: StopReason, now: number): ParkResult | null {
    let fixes = this.used;
    if (reason !== 'moved' && this.waiting && !this.hasFreshInUse()) {
      // A waiting fix counts only if saving ends for another reason while no fresh fix is in use.
      fixes = isOld(this.waiting) ? [...this.used, this.waiting] : [this.waiting];
    }
    let e = estimateOf(fixes, this.method);
    if (!e && reason === 'moved' && this.moveFixes.length) {
      // Moved off while no fix was in use: the first move fix is saved (R10; the build's Deviation 2).
      e = estimateOf([this.moveFixes[0]], this.method);
    }
    if (!e) return null;
    const poor = e.acc > 30 || e.old;
    let poorReason: PoorReason | null = null;
    if (poor) {
      if (e.old) poorReason = 'old';
      else if (reason === 'moved' && now - this.tapAt <= 10000 && !this.isExit) poorReason = 'moved';
      else poorReason = 'weak';
    }
    return { ...e, poor, poorReason, leftEarly: reason === 'moved', ageMs: now - e.fixTime };
  }

  /** All fixes with a flag for the fix dots in the test panel. */
  dots(): { lat: number; lon: number; used: boolean }[] {
    return this.all.map((f) => ({ lat: f.lat, lon: f.lon, used: this.used.includes(f) }));
  }
  bestAcc(): number | null {
    return this.used.length ? Math.min(...this.used.map((f) => f.acc)) : null;
  }
  /** Seconds from the tap to the first fresh fix in use of ±10 m or better (test panel t10). */
  t10(): number | null {
    return this.firstGood === null ? null : (this.firstGood - this.tapAt) / 1000;
  }
}

function estimateOf(c: Fix[], method: Method): Estimate | null {
  if (!c.length) return null;
  let best = c[0];
  for (const f of c) if (f.acc < best.acc || (f.acc === best.acc && f.ts >= best.ts)) best = f;
  if (method === 'A') {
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

function sameEstimate(a: Estimate | null, b: Estimate | null): boolean {
  if (!a || !b) return a === b;
  return a.lat === b.lat && a.lon === b.lon && a.acc === b.acc && a.fixesUsed === b.fixesUsed;
}
