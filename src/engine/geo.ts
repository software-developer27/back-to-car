// Geo maths (PROTOCOL_SPEC 5.1). Written from the published formulas (haversine and
// initial bearing, as explained by Chris Veness); no code copied.

export const EARTH_R = 6371000;
export const rad = (d: number) => (d * Math.PI) / 180;
export const deg = (r: number) => (r * 180) / Math.PI;

export interface LatLon {
  lat: number;
  lon: number;
}

/** Normalise to 0–360°. */
export function norm360(d: number): number {
  const r = d % 360;
  return r < 0 ? r + 360 : r;
}
/** Normalise to −180…180°. */
export function norm180(d: number): number {
  const r = norm360(d);
  return r > 180 ? r - 360 : r;
}

/** Haversine distance in metres. */
export function distance(a: LatLon, b: LatLon): number {
  const p1 = rad(a.lat);
  const p2 = rad(b.lat);
  const dp = rad(b.lat - a.lat);
  const dl = rad(b.lon - a.lon);
  const h = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * EARTH_R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Initial bearing from a to b, 0–360° from true north. */
export function bearing(a: LatLon, b: LatLon): number {
  const p1 = rad(a.lat);
  const p2 = rad(b.lat);
  const dl = rad(b.lon - a.lon);
  const y = Math.sin(dl) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return norm360(deg(Math.atan2(y, x)));
}

/** Local plane around origin o: x east, y north, in metres. Good to far below GPS error within 50 m. */
export function toLocal(o: LatLon, p: LatLon): { x: number; y: number } {
  return {
    x: EARTH_R * rad(p.lon - o.lon) * Math.cos(rad(o.lat)),
    y: EARTH_R * rad(p.lat - o.lat),
  };
}
export function fromLocal(o: LatLon, x: number, y: number): LatLon {
  return {
    lat: o.lat + deg(y / EARTH_R),
    lon: o.lon + deg(x / (EARTH_R * Math.cos(rad(o.lat)))),
  };
}

/** Circular mean of angles in degrees (359° and 1° average to 0°). Null for an empty list. */
export function circularMean(angles: number[]): number | null {
  if (!angles.length) return null;
  let s = 0;
  let c = 0;
  for (const a of angles) {
    s += Math.sin(rad(a));
    c += Math.cos(rad(a));
  }
  return norm360(deg(Math.atan2(s, c)));
}

/** Circular standard deviation σ = √(−2 ln R̄) in degrees (3c). */
export function circularSd(angles: number[]): number {
  if (angles.length < 2) return 0;
  let s = 0;
  let c = 0;
  for (const a of angles) {
    s += Math.sin(rad(a));
    c += Math.cos(rad(a));
  }
  const rbar = Math.min(1, Math.hypot(s, c) / angles.length);
  if (rbar <= 1e-12) return 180;
  return deg(Math.sqrt(-2 * Math.log(rbar)));
}

/** Smallest absolute difference between two angles, 0–180°. */
export function angleDiff(a: number, b: number): number {
  return Math.abs(norm180(a - b));
}

/** Spread of a list of angles (max minus min around their mean), for the frozen-compass check. */
export function circularRange(angles: number[]): number {
  const m = circularMean(angles);
  if (m === null) return 0;
  let lo = 0;
  let hi = 0;
  for (const a of angles) {
    const d = norm180(a - m);
    lo = Math.min(lo, d);
    hi = Math.max(hi, d);
  }
  return hi - lo;
}
