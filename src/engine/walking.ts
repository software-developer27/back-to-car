// Walking direction, walking sentences and compass words (R20, PROTOCOL_SPEC 5.5).
import type { Fix } from './types';
import { bearing, circularSd, distance, norm180, norm360 } from './geo';

export interface WalkHeading {
  t: number;
  heading: number;
}

/** R20: heading from coords.heading, or from the course over the last 30 s. */
export class WalkingTracker {
  private fixes: Fix[] = [];
  private headings: WalkHeading[] = [];
  lastUpdate: number | null = null;
  lastHeading: number | null = null;
  everHadHeading = false;

  reset(): void {
    this.fixes = [];
    this.headings = [];
    this.lastUpdate = null;
    this.lastHeading = null;
    this.everHadHeading = false;
  }

  addFix(f: Fix): number | null {
    this.fixes = this.fixes.filter((p) => p.at >= f.at - 30000);
    let h: number | null = null;
    const gpsHeading = f.heading !== null && Number.isFinite(f.heading) ? f.heading : null;
    if (gpsHeading !== null && (f.speed === null || f.speed >= 0.5)) {
      h = norm360(gpsHeading);
    } else {
      // Newest earlier fix (at most 30 s old) at least 2 × the larger ±m away.
      for (let i = this.fixes.length - 1; i >= 0; i--) {
        const p = this.fixes[i];
        if (distance(p, f) >= 2 * Math.max(p.acc, f.acc)) {
          h = bearing(p, f);
          break;
        }
      }
    }
    this.fixes.push(f);
    if (h !== null) {
      this.lastUpdate = f.at;
      this.lastHeading = h;
      this.everHadHeading = true;
      this.headings.push({ t: f.at, heading: h });
      if (this.headings.length > 50) this.headings.shift();
    }
    return h;
  }

  /** Current walking heading: stays current for 5 s after its last update; after that you are standing. */
  current(now: number): number | null {
    if (this.lastUpdate === null || now - this.lastUpdate > 5000) return null;
    return this.lastHeading;
  }
  /** Speed from the last two fixes, for when the phone gives no coords.speed. */
  derivedSpeed(): number | null {
    if (this.fixes.length < 2) return null;
    const a = this.fixes[this.fixes.length - 2];
    const b = this.fixes[this.fixes.length - 1];
    const dt = (b.at - a.at) / 1000;
    return dt > 0 ? distance(a, b) / dt : null;
  }
  lastN(n: number): number[] {
    return this.headings.slice(-n).map((h) => h.heading);
  }
  /** Circular SD of the walking headings of the last `ms`; null with fewer than 2. */
  sdWithin(now: number, ms: number): number | null {
    const hs = this.headings.filter((h) => h.t >= now - ms).map((h) => h.heading);
    return hs.length >= 2 ? circularSd(hs) : null;
  }
}

export type WalkSentence = 'ahead' | 'aheadRight' | 'right' | 'behind' | 'left' | 'aheadLeft';

function sentenceFor(a: number, w: number): WalkSentence {
  const x = Math.abs(a);
  if (x <= w) return 'ahead';
  if (x <= 60) return a > 0 ? 'aheadRight' : 'aheadLeft';
  if (x <= 135) return a > 0 ? 'right' : 'left';
  return 'behind';
}

/** Is angle a still inside sentence s, widened by `slack` degrees at each edge? */
function inside(s: WalkSentence, a: number, w: number, slack: number): boolean {
  const x = Math.abs(a);
  switch (s) {
    case 'ahead':
      return x <= w + slack;
    case 'aheadRight':
      return a > -slack && x >= w - slack && x <= 60 + slack;
    case 'aheadLeft':
      return a < slack && x >= w - slack && x <= 60 + slack;
    case 'right':
      return a > 0 && x >= 60 - slack && x <= 135 + slack;
    case 'left':
      return a < 0 && x >= 60 - slack && x <= 135 + slack;
    case 'behind':
      return x >= 135 - slack;
  }
}

/** Walking sentences with 5° overlap at each edge; changes at most once a second (5.5). */
export class SentencePicker {
  current: WalkSentence | null = null;
  private changedAt = -Infinity;
  reset(): void {
    this.current = null;
    this.changedAt = -Infinity;
  }
  update(angle: number, theta: number, now: number): WalkSentence {
    const a = norm180(angle);
    const w = Math.min(45, Math.max(20, theta));
    const next = sentenceFor(a, w);
    if (this.current === null) {
      this.current = next;
      this.changedAt = now;
    } else if (next !== this.current && !inside(this.current, a, w, 5) && now - this.changedAt >= 1000) {
      this.current = next;
      this.changedAt = now;
    }
    return this.current;
  }
}

const DIRS = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'] as const;
export type DirKey = (typeof DIRS)[number];
/** 8 sectors of 45° centred on north, north-east and so on. */
export function compassWord(bearingDeg: number): DirKey {
  return DIRS[Math.round(norm360(bearingDeg) / 45) % 8];
}

const RELS = ['ahead', 'aheadRight', 'right', 'behindRight', 'behind', 'behindLeft', 'left', 'aheadLeft'] as const;
export type RelKey = (typeof RELS)[number];
/** Screen reader: 8 sectors of 45° around the arrow angle. */
export function relWord(arrowAngle: number): RelKey {
  return RELS[Math.round(norm360(arrowAngle) / 45) % 8];
}
