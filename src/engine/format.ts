// Number, time and date formats from CONTENT section 0 and PROTOCOL_SPEC 3c.
// Pure functions. Local time comes from the Date object (tests run with TZ=Europe/Ljubljana).

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Thousands separator only from 10 000 up (CONTENT 0); a narrow no-break space. */
export function groupInt(n: number): string {
  const s = String(Math.round(n));
  if (Math.abs(n) < 10000) return s;
  return s.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

/** ±m rounded up: whole metres; above 100 m, to 10 m. Never smaller than reported (3c). */
export function roundAccuracy(m: number): number {
  const whole = Math.ceil(m - 1e-9);
  if (whole <= 100) return Math.max(whole, 1);
  return Math.ceil(m / 10 - 1e-9) * 10;
}
export const fmtAcc = (m: number): string => groupInt(roundAccuracy(m));

export interface DistParts {
  value: string;
  unit: 'm' | 'km';
}

/** Distance bands (3c): under 100 m to 5 m; to 1 km to 10 m; to 10 km to 0.1 km; beyond, whole km.
 *  A value that rounds into the next band uses that band. */
export function distParts(d: number): DistParts {
  const r5 = Math.round(d / 5) * 5;
  if (r5 < 100) return { value: String(r5), unit: 'm' };
  const r10 = Math.round(d / 10) * 10;
  if (r10 < 1000) return { value: String(r10), unit: 'm' };
  const tenths = Math.round(d / 100) / 10;
  if (tenths < 10) return { value: tenths.toFixed(1), unit: 'km' };
  return { value: groupInt(Math.round(d / 1000)), unit: 'km' };
}
export function fmtDist(d: number): string {
  const p = distParts(d);
  return `${p.value} ${p.unit}`;
}
export function fmtDistSpoken(d: number): string {
  const p = distParts(d);
  return `${p.value.replace(' ', '')} ${p.unit === 'm' ? 'metres' : 'kilometres'}`;
}

/** Walking time: distance ÷ 83 m per minute, rounded, at least 1 min; null beyond 10 km (3c). */
export function walkingMinutes(d: number): number | null {
  if (d > 10000) return null;
  return Math.max(1, Math.round(d / 83));
}

/** Duration in whole minutes: "N min", "H h M min" or "H h" (CONTENT 0). */
export function fmtDur(min: number): string {
  const m = Math.max(0, Math.round(min));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r === 0 ? `${h} h` : `${h} h ${r} min`;
}

/** Time since, in the largest whole unit, at least 1 min (CONTENT 0). */
export function fmtAgo(ms: number): string {
  const min = Math.max(1, Math.floor(ms / 60000));
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} h`;
  const d = Math.floor(h / 24);
  return d === 1 ? '1 day' : `${d} days`;
}

const pad = (n: number, w = 2) => String(n).padStart(w, '0');

/** 24-hour clock, local: 14:32 */
export function fmtTime(ms: number): string {
  const d = new Date(ms);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
/** Sat 12 Dec */
export function fmtDate(ms: number): string {
  const d = new Date(ms);
  return `${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}
/** 12 Dec 2026 */
export function fmtDateLong(ms: number): string {
  const d = new Date(ms);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}
/** 2026-12-12 (local), for file names */
export function fmtYmd(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
/** 1530 (local), for the calendar file name */
export function fmtHHMM(ms: number): string {
  const d = new Date(ms);
  return `${pad(d.getHours())}${pad(d.getMinutes())}`;
}

/** ISO 8601 with the local offset: 2026-12-12T14:32:05+01:00 (data model, section 6). */
export function isoLocal(ms: number): string {
  const d = new Date(ms);
  const off = -d.getTimezoneOffset();
  const sign = off >= 0 ? '+' : '-';
  const a = Math.abs(off);
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` +
    `T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}` +
    `${sign}${pad(Math.floor(a / 60))}:${pad(a % 60)}`
  );
}
export function parseIso(s: string | null | undefined): number | null {
  if (!s) return null;
  const v = Date.parse(s);
  return Number.isFinite(v) ? v : null;
}

/** Decimal year for the magnetic model. */
export function decimalYear(ms: number): number {
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  const start = Date.UTC(y, 0, 1);
  const end = Date.UTC(y + 1, 0, 1);
  return y + (ms - start) / (end - start);
}
