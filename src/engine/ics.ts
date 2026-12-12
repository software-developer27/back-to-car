// Calendar file for the meter reminder (R34, PROTOCOL_SPEC 5.9). No location in the file.
import { t } from '../data/content';
import { fmtHHMM } from './format';

export interface IcsInput {
  form: 'A' | 'B';
  now: number;
  meterEnd: number;
  leadMin: number;
  random: () => number;
}

const pad = (n: number) => String(n).padStart(2, '0');
export function icsUtc(ms: number): string {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
}

const enc = new TextEncoder();
/** Fold a content line at 75 octets; continuation lines start with one space (RFC 5545 3.1). */
export function fold(line: string): string[] {
  if (enc.encode(line).length <= 75) return [line];
  const out: string[] = [];
  let cur = '';
  let limit = 75;
  for (const ch of line) {
    if (enc.encode(cur + ch).length > limit) {
      out.push(cur);
      cur = ' ' + ch;
      limit = 75;
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

export function buildIcs(i: IcsInput): string {
  let rnd = '';
  for (let k = 0; k < 6; k++) rnd += Math.floor(i.random() * 36).toString(36);
  const stamp = icsUtc(i.now);
  const lead = Math.max(0, Math.round(i.leadMin));
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:${t('ics.prodid')}`,
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${stamp}-${rnd}@back-to-car`,
    `DTSTAMP:${stamp}`,
  ];
  if (i.form === 'B') {
    lines.push(`DTSTART:${icsUtc(i.meterEnd)}`, `DTEND:${icsUtc(i.meterEnd + 15 * 60000)}`);
  } else {
    lines.push(`DTSTART:${stamp}`, `DTEND:${icsUtc(i.meterEnd)}`);
  }
  lines.push(
    `SUMMARY:${t('ics.summary')}`,
    `DESCRIPTION:${t('ics.description')}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${lead === 0 ? t('ics.alarmNow') : t('ics.alarm', { lead })}`,
    i.form === 'B' ? `TRIGGER:-PT${lead}M` : `TRIGGER;RELATED=END:-PT${lead}M`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  );
  return lines.flatMap(fold).join('\r\n') + '\r\n';
}

/** parking-meter_HHMM.ics, local end time */
export const icsFileName = (meterEnd: number) => t('file.ics', { HHMM: fmtHHMM(meterEnd) });
