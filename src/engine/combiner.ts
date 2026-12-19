// Park combiner: estimate, stop rules and rough mark (R8–R12, PROTOCOL_SPEC 5.2, revision 3).
//
// Fixes in use (R10): fresh fixes; old fixes only while no fresh fix is in use. A fix that is far
// from the estimate, or reports a speed above 0.8 m/s, waits for the next fix, which decides:
//   settled — the next fix is also far and within the first far fix's ±m plus its own, and either
//             reports 0.8 m/s or less, or (revision 3) reports no speed while both far fixes are
//             much sharper than the fixes in use (a coarse network fix corrected by satellites):
//             the fixes in use far from the first are dropped and both new ones are used;
//   move    — otherwise, two fast fixes in a row, or two far fixes where the second reports no
//             speed or a fast one;
//   stray   — anything else: the waiting fix is dropped.
import type { Fix, Method, PoorReason } from './types';
import { distance, fromLocal, toLocal } from './geo';

/** Revision 3 (your test notes: "we need better lock"): saving runs at least this long before it stops by itself. */
export const MIN_SAVE_MS = 10000;
/** R8(a) revision 3: the run of good fixes must have lasted this long… */
export const HOLD_MS = 5000;
/** …and the best ±m must not have improved by 1 m or more for this long. */
export const STILL_MS = 3000;
/** R8(b) revision 3: the limit once a usable fix exists; without one, R12's 30 s. */
export const MAX_SAVE_MS = 45000;
export const NO_FIX_MS = 30000;
/** Revision 3, finding 1: ±m below 1 m (0 from mock-location tools) counts as 1 m. */
export const MIN_ACC = 1;

/**
 * Revision 3, finding 1: a fix the engine can use. Drops fixes without a finite position or ±m;
 * ±m below 1 m (0 from mock-location tools and Playwright) becomes 1 m, so the spot always passes
 * the loader's check and method B's weights stay finite.
 */
export function cleanFix<T extends Omit<Fix, 'at'>>(f: T): T | null {
  if (!Number.isFinite(f.lat) || !Number.isFinite(f.lon) || f.lat < -90 || f.lat > 90 || f.lon < -180 || f.lon > 180) return null;
  // Revision 4 (G8): also no negative ±m, and no time a calendar cannot show.
  if (!Number.isFinite(f.acc) || f.acc < 0 || Number.isNaN(new Date(f.ts).getTime())) return null;
  const speed = typeof f.speed === 'number' && Number.isFinite(f.speed) && f.speed >= 0 ? f.speed : null;
  const heading = typeof f.heading === 'number' && Number.isFinite(f.heading) ? f.heading : null;
  return { ...f, acc: Math.max(MIN_ACC, f.acc), speed, heading };
}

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

  /** Much sharper than every fix in use: the earlier fixes were the coarse ones. */
  private sharper(f: Fix): boolean {
    const b = this.bestAcc();
    return b !== null && f.acc < 0.8 * b;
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
      // Settled: also far and close to the first far fix; reported slow, or (revision 3) no speed
      // reported while both are much sharper than the fixes in use. The phone went from a coarse
      // network fix to satellites: that is not a move (your note: "saved 25 m after 2–3 s").
      const consistent = this.waitingFar && far && distance(w, f) <= w.acc + f.acc;
      if (consistent && (isSlow(f) || (f.speed === null && this.sharper(w) && this.sharper(f)))) {
        this.used = this.used.filter((u) => !isOld(u) && distance(u, w) <= u.acc + w.acc);
        this.use(w);
        this.use(f);
        return result();
      }
      // Move: two fast fixes in a row, or two far fixes where the second is not reported slow.
      if ((isFast(w) && isFast(f)) || (this.waitingFar && far && !isSlow(f))) {
        this.moveFixes = [w, f];
        this.moved = true;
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
   * R8(a) revision 3: the current unbroken run of fresh fixes in use with ±m ≤ 10 m has at least
   * 2 fixes and its first fix arrived at least 5 s ago, and the best ±m in use has not improved by
   * 1 m or more for 3 s. Old and waiting fixes do not count. (Saving's 10 s minimum is in the session.)
   */
  stableGood(now: number): boolean {
    const fresh = this.used.filter((f) => !isOld(f)).sort((a, b) => a.at - b.at);
    let i = fresh.length;
    while (i > 0 && fresh[i - 1].acc <= 10) i--;
    const run = fresh.slice(i);
    if (run.length < 2 || now - run[0].at < HOLD_MS) return false;
    // Revision 4 (G3): compare with the best ±m of 3 s ago, so many small improvements count together.
    const best = Math.min(...fresh.map((f) => f.acc));
    const before = Math.min(...fresh.filter((f) => f.at <= now - STILL_MS).map((f) => f.acc));
    return best > before - 1;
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
