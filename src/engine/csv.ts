// CSV export (R38, PROTOCOL_SPEC 5.11): header from CONTENT section 8, RFC 4180 quoting.
import { csvHeader, t } from '../data/content';
import type { Spot } from './types';
import { fmtYmd, parseIso } from './format';

function cell(v: string | number | boolean | null | undefined): string {
  if (v === null || v === undefined) return '';
  const s = typeof v === 'boolean' ? (v ? 'yes' : 'no') : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/**
 * Revision 3, finding 10: free text (an id from an imported file) that a spreadsheet would run as
 * a formula gets a leading apostrophe. Numbers are not touched, so negative coordinates stay numbers.
 */
function text(v: string): string {
  return /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
}

export function parkedMinutes(s: Spot): number | null {
  const a = parseIso(s.savedAt);
  const b = parseIso(s.foundAt);
  if (a === null || b === null) return null;
  return Math.max(0, Math.round((b - a) / 60000));
}

export function spotsToCsv(spots: Spot[]): string {
  const rows = [csvHeader];
  const sorted = [...spots].sort((a, b) => (parseIso(a.savedAt) ?? 0) - (parseIso(b.savedAt) ?? 0));
  for (const s of sorted) {
    rows.push(
      [
        text(s.id),
        s.status,
        s.savedAt,
        s.foundAt,
        parkedMinutes(s),
        s.lat.toFixed(7),
        s.lon.toFixed(7),
        s.accuracyM,
        s.fixTime,
        s.fixesUsed,
        s.method,
        s.poor,
        s.poorReason,
        s.leftEarly,
        s.savedAtExit,
        s.exitSavedAt,
        s.meterEnd,
        s.reminderMade,
        s.guidanceMode,
      ]
        .map(cell)
        .join(','),
    );
  }
  return rows.join('\r\n') + '\r\n';
}

/** File names with the local date (R38, CONTENT section 8). */
export const csvFileName = (ms: number) => t('file.csv', { 'YYYY-MM-DD': fmtYmd(ms) });
export const backupFileName = (ms: number) => t('file.json', { 'YYYY-MM-DD': fmtYmd(ms) });
export const rawFileName = (ms: number) => t('file.raw', { 'YYYY-MM-DD': fmtYmd(ms) });
