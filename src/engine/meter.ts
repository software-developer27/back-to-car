// Parking meter: choices, countdown, reminder availability (R32–R36).
import type { StringKey, Vars } from '../data/content';
import { fmtAgo, fmtDur, fmtTime } from './format';

export const MAX_METER_MIN = 1440;

export function endFromMinutes(now: number, minutes: number): number {
  return now + minutes * 60000;
}

export type OtherInput = { kind: 'minutes'; value: string } | { kind: 'end'; value: string };
export type OtherResult = { end: number } | { error: 'meter.other.errMinutes' | 'meter.other.errEnd' };

/**
 * The first whole minute at which the local clock is past a skipped time (`target`, in minutes since
 * midnight). `c` is the same day, at most an hour or so after the gap.
 */
function afterGap(c: number, target: number): number {
  const past = (ms: number) => {
    const d = new Date(ms);
    return d.getHours() * 60 + d.getMinutes() >= target;
  };
  let t = c;
  while (past(t - 60000) && c - t < 3 * 3600000) t -= 60000;
  return t;
}

/** R32: Other accepts 1 to 1440 minutes, or an end time HH:MM (earlier than now means tomorrow). */
export function parseOther(input: OtherInput, now: number): OtherResult {
  if (input.kind === 'minutes') {
    const s = input.value.trim();
    if (!/^\d{1,4}$/.test(s)) return { error: 'meter.other.errMinutes' };
    const n = Number(s);
    if (n < 1 || n > MAX_METER_MIN) return { error: 'meter.other.errMinutes' };
    return { end: endFromMinutes(now, n) };
  }
  const m = input.value.trim().match(/^(\d{1,2})[:.](\d{2})$/);
  if (!m) return { error: 'meter.other.errEnd' };
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return { error: 'meter.other.errEnd' };
  // Revision 3, finding 9: the next moment the local clock shows h:min. On the 25-hour day a time
  // can come twice (the second one may be the next). On the 23-hour day it may not come at all;
  // then the moment just after the gap counts (revision 4, G2: 03:00, not 03:30), as long as that
  // moment is still ahead. The screen shows the end it set.
  const shows = (ms: number) => {
    const d = new Date(ms);
    return d.getHours() === h && d.getMinutes() === min;
  };
  let end: number | null = null;
  for (const day of [0, 1]) {
    const d = new Date(now);
    d.setDate(d.getDate() + day); // keeps the clock time across a daylight-saving change
    d.setHours(h, min, 0, 0);
    const c = d.getTime();
    const around = [c - 3600000, c, c + 3600000].filter(shows);
    // Skipped that day: the moment the clock jumps past h:min.
    const times = around.length ? around : [afterGap(c, h * 60 + min)];
    const ahead = times.filter((x) => x > now);
    if (ahead.length) {
      end = Math.min(...ahead);
      break;
    }
  }
  if (end === null || end - now > 24 * 3600000 || end <= now) return { error: 'meter.other.errEnd' };
  return { end };
}

export interface PillView {
  key: StringKey;
  vars?: Vars;
  warn: boolean;
  up: boolean;
}

/** R33: whole minutes, rounded up. */
export function meterPill(end: number | null, now: number): PillView {
  if (end === null) return { key: 'meter.pill.none', warn: false, up: false };
  const rem = end - now;
  if (rem <= -60000) return { key: 'meter.pill.upAgo', vars: { ago: fmtAgo(-rem) }, warn: true, up: true };
  if (rem <= 0) return { key: 'meter.pill.up', warn: true, up: true };
  if (rem < 60000) return { key: 'meter.pill.lastMinute', warn: true, up: false };
  const m = Math.ceil(rem / 60000);
  if (m >= 10) return { key: 'meter.pill.left', vars: { dur: fmtDur(m) }, warn: false, up: false };
  return { key: 'meter.pill.low', vars: { min: m }, warn: true, up: false };
}

/** Whole minutes left, rounded up (for announcements). */
export const minutesLeft = (end: number, now: number) => Math.ceil((end - now) / 60000);

/** R34: Add to calendar shows while at least 3 min remain. */
export const canRemind = (end: number, now: number) => end - now >= 180000;

/** R34: lead = min(lead setting, whole minutes remaining − 2). */
export function effectiveLead(setting: number, end: number, now: number): number {
  return Math.max(0, Math.min(setting, Math.floor((end - now) / 60000) - 2));
}

export type RemindState = 'button' | 'made' | 'tooLate' | 'none';
export function remindState(end: number | null, now: number, made: boolean): RemindState {
  if (end === null) return 'none';
  if (made) return 'made';
  return canRemind(end, now) ? 'button' : end > now ? 'tooLate' : 'none';
}

export const endsText = (end: number) => ({ time: fmtTime(end) });
