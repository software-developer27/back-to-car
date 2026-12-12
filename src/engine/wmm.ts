// World Magnetic Model point calculation (PROTOCOL_SPEC 5.4), written from the WMM technical
// report and NOAA's reference C code structure. Coefficients: NOAA's WMM.COF, parsed at start.
// Tested against every value in NOAA's WMM2025 test-value file (tests/wmm.test.ts).

const A_WGS84 = 6378.137; // km
const EPSSQ = 0.0066943799901413169961; // first eccentricity squared, WGS84
const RE = 6371.2; // geomagnetic reference radius, km

export interface WmmModel {
  epoch: number;
  name: string;
  releaseDate: string;
  nMax: number;
  /** Indexed by n(n+1)/2 + m */
  g: Float64Array;
  h: Float64Array;
  gd: Float64Array;
  hd: Float64Array;
}

export function parseCof(text: string): WmmModel {
  const lines = text.split(/\r?\n/);
  const head = lines[0].trim().split(/\s+/);
  const epoch = Number(head[0]);
  if (!Number.isFinite(epoch)) throw new Error('WMM.COF: bad header');
  const rows: number[][] = [];
  for (const line of lines.slice(1)) {
    const s = line.trim();
    if (!s || s.startsWith('9999')) break;
    const v = s.split(/\s+/).map(Number);
    if (v.length < 6 || v.some((x) => !Number.isFinite(x))) throw new Error(`WMM.COF: bad line "${s}"`);
    rows.push(v);
  }
  const nMax = Math.max(...rows.map((r) => r[0]));
  const size = ((nMax + 1) * (nMax + 2)) / 2;
  const g = new Float64Array(size);
  const h = new Float64Array(size);
  const gd = new Float64Array(size);
  const hd = new Float64Array(size);
  for (const [n, m, gv, hv, gdv, hdv] of rows) {
    const i = (n * (n + 1)) / 2 + m;
    g[i] = gv;
    h[i] = hv;
    gd[i] = gdv;
    hd[i] = hdv;
  }
  return { epoch, name: head[1] ?? 'WMM', releaseDate: head[2] ?? '', nMax, g, h, gd, hd };
}

export interface FieldResult {
  x: number; // north, nT
  y: number; // east, nT
  z: number; // down, nT
  declination: number; // degrees, east positive
}

/**
 * Magnetic field at a geodetic position.
 * @param latDeg geodetic latitude, @param lonDeg longitude, @param altKm height above the WGS84 ellipsoid,
 * @param year decimal year.
 */
export function field(model: WmmModel, latDeg: number, lonDeg: number, altKm: number, year: number): FieldResult {
  const { nMax } = model;
  const lat = (latDeg * Math.PI) / 180;
  const lon = (lonDeg * Math.PI) / 180;

  // Geodetic to geocentric spherical (WGS84).
  const sinLat = Math.sin(lat);
  const cosLat = Math.cos(lat);
  const rc = A_WGS84 / Math.sqrt(1 - EPSSQ * sinLat * sinLat);
  const xp = (rc + altKm) * cosLat;
  const zp = (rc * (1 - EPSSQ) + altKm) * sinLat;
  const r = Math.hypot(xp, zp);
  const phig = Math.asin(zp / r);

  // Schmidt semi-normalised associated Legendre functions and their derivatives w.r.t. latitude.
  const size = ((nMax + 1) * (nMax + 2)) / 2;
  const P = new Float64Array(size);
  const dP = new Float64Array(size);
  const x = Math.sin(phig);
  const z = Math.sqrt((1 - x) * (1 + x));
  P[0] = 1;
  dP[0] = 0;
  for (let n = 1; n <= nMax; n++) {
    for (let m = 0; m <= n; m++) {
      const i = (n * (n + 1)) / 2 + m;
      if (n === m) {
        const i1 = ((n - 1) * n) / 2 + m - 1;
        P[i] = z * P[i1];
        dP[i] = z * dP[i1] + x * P[i1];
      } else if (n === 1 && m === 0) {
        const i1 = ((n - 1) * n) / 2 + m;
        P[i] = x * P[i1];
        dP[i] = x * dP[i1] - z * P[i1];
      } else {
        const i1 = ((n - 2) * (n - 1)) / 2 + m;
        const i2 = ((n - 1) * n) / 2 + m;
        if (m > n - 2) {
          P[i] = x * P[i2];
          dP[i] = x * dP[i2] - z * P[i2];
        } else {
          const k = ((n - 1) * (n - 1) - m * m) / ((2 * n - 1) * (2 * n - 3));
          P[i] = x * P[i2] - k * P[i1];
          dP[i] = x * dP[i2] - z * P[i2] - k * dP[i1];
        }
      }
    }
  }
  // Gauss-normalised to Schmidt semi-normalised; derivative from colatitude to latitude.
  const norm = new Float64Array(size);
  norm[0] = 1;
  for (let n = 1; n <= nMax; n++) {
    const i0 = (n * (n + 1)) / 2;
    norm[i0] = (norm[((n - 1) * n) / 2] * (2 * n - 1)) / n;
    for (let m = 1; m <= n; m++) {
      const i = i0 + m;
      norm[i] = norm[i - 1] * Math.sqrt(((n - m + 1) * (m === 1 ? 2 : 1)) / (n + m));
    }
  }
  for (let i = 1; i < size; i++) {
    P[i] *= norm[i];
    dP[i] = -dP[i] * norm[i];
  }

  // Spherical harmonic sum at the given time.
  const dt = year - model.epoch;
  let bx = 0;
  let by = 0;
  let bz = 0;
  for (let n = 1; n <= nMax; n++) {
    const rr = Math.pow(RE / r, n + 2);
    for (let m = 0; m <= n; m++) {
      const i = (n * (n + 1)) / 2 + m;
      const g = model.g[i] + dt * model.gd[i];
      const h = model.h[i] + dt * model.hd[i];
      const cm = Math.cos(m * lon);
      const sm = Math.sin(m * lon);
      bz -= rr * (g * cm + h * sm) * (n + 1) * P[i];
      by += rr * (g * sm - h * cm) * m * P[i];
      bx -= rr * (g * cm + h * sm) * dP[i];
    }
  }
  const cosPhi = Math.cos(phig);
  if (Math.abs(cosPhi) < 1e-10) {
    // Geographic pole: east component and declination are undefined here.
    return { x: NaN, y: NaN, z: NaN, declination: NaN };
  }
  by /= cosPhi;

  // Rotate from geocentric to geodetic.
  const psi = phig - lat;
  const X = bx * Math.cos(psi) - bz * Math.sin(psi);
  const Z = bx * Math.sin(psi) + bz * Math.cos(psi);
  const D = (Math.atan2(by, X) * 180) / Math.PI;
  return { x: X, y: by, z: Z, declination: D };
}

/** Declination in degrees, east positive, at altitude 0 (R21). */
export function declination(model: WmmModel, latDeg: number, lonDeg: number, year: number): number {
  return field(model, latDeg, lonDeg, 0, year).declination;
}

/** The model is out of date after 2029-12-31 (5.4). */
export function isOutdated(model: WmmModel, year: number): boolean {
  return year >= model.epoch + 5;
}
