import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildIcs, icsFileName } from './ics';
import { spotsToCsv } from './csv';
import { checkBackup, makeBackup, mergeSpots } from './backup';
import { parseOther, meterPill, effectiveLead, remindState } from './meter';
import { defaultSettings, type Spot } from './types';
import { csvHeader } from '../data/content';

const NOW = Date.parse('2026-12-12T12:30:00Z'); // 13:30 local
const END = Date.parse('2026-12-12T14:30:00Z'); // 15:30 local
const fixedRandom = (chars: string) => {
  const vals = [...chars].map((c) => (parseInt(c, 36) + 0.5) / 36);
  let i = 0;
  return () => vals[i++ % vals.length];
};

test('5.9 calendar file, form B, matches the spec example byte for byte (440 bytes)', () => {
  const ics = buildIcs({ form: 'B', now: NOW, meterEnd: END, leadMin: 10, random: fixedRandom('7f3a9c') });
  const expected =
    [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//back-to-car//meter//EN',
      'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT',
      'UID:20261212T123000Z-7f3a9c@back-to-car',
      'DTSTAMP:20261212T123000Z',
      'DTSTART:20261212T143000Z',
      'DTEND:20261212T144500Z',
      'SUMMARY:Parking time ends',
      'DESCRIPTION:Made by Back to Car. Delete this event if you leave early.',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'DESCRIPTION:Parking time ends in 10 min',
      'TRIGGER:-PT10M',
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n') + '\r\n';
  assert.equal(ics, expected);
  assert.equal(Buffer.byteLength(ics), 440);
  assert.equal(icsFileName(END), 'parking-time_1530.ics');
});

test('acceptance 23: both forms pass the calendar-file checks', () => {
  for (const form of ['A', 'B'] as const) {
    for (const lead of [0, 5, 30]) {
      const ics = buildIcs({ form, now: NOW, meterEnd: END, leadMin: lead, random: Math.random });
      assert.ok(!/[^\r]\n/.test(ics) && !/\r(?!\n)/.test(ics), 'CRLF only');
      for (const line of ics.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75, 'lines ≤ 75 octets');
      for (const m of ics.matchAll(/^(DTSTART|DTEND|DTSTAMP):(\S+)$/gm)) assert.match(m[2], /^\d{8}T\d{6}Z$/);
      assert.match(ics, /^UID:\d{8}T\d{6}Z-[0-9a-z]{6}@back-to-car$/m);
      assert.match(ics, /BEGIN:VALARM\r\nACTION:DISPLAY\r\nDESCRIPTION:[^\r]+\r\nTRIGGER[^\r]+\r\nEND:VALARM/);
      assert.ok(!/GEO|LOCATION|46\.|14\./.test(ics.replace(/\d{8}T\d{6}Z/g, '')), 'no location in the file');
      if (form === 'A') {
        assert.match(ics, new RegExp(`TRIGGER;RELATED=END:-PT${lead}M`));
        assert.match(ics, /DTSTART:20261212T123000Z\r\nDTEND:20261212T143000Z/);
      } else assert.match(ics, new RegExp(`\r\nTRIGGER:-PT${lead}M`));
      if (lead === 0) assert.match(ics, /DESCRIPTION:Parking time ends now/);
    }
  }
});

test('R32 Other: 1–1440 minutes or an end time; earlier means tomorrow', () => {
  assert.deepEqual(parseOther({ kind: 'minutes', value: '0' }, NOW), { error: 'meter.other.errMinutes' });
  assert.deepEqual(parseOther({ kind: 'minutes', value: '1441' }, NOW), { error: 'meter.other.errMinutes' });
  assert.deepEqual(parseOther({ kind: 'minutes', value: '1440' }, NOW), { end: NOW + 1440 * 60000 });
  assert.deepEqual(parseOther({ kind: 'minutes', value: '15' }, NOW), { end: NOW + 15 * 60000 });
  assert.deepEqual(parseOther({ kind: 'end', value: '15:30' }, NOW), { end: END });
  const tomorrow = parseOther({ kind: 'end', value: '09:00' }, NOW) as { end: number };
  assert.equal(tomorrow.end, Date.parse('2026-12-13T08:00:00Z'));
  assert.deepEqual(parseOther({ kind: 'end', value: '25:00' }, NOW), { error: 'meter.other.errEnd' });
  assert.deepEqual(parseOther({ kind: 'end', value: 'soon' }, NOW), { error: 'meter.other.errEnd' });
});

test('R33 countdown in whole minutes, rounded up', () => {
  const m = (ms: number) => meterPill(NOW + ms, NOW);
  assert.equal(m(95 * 60000).key, 'meter.pill.left');
  assert.equal(m(95 * 60000).vars!.dur, '1 h 35 min');
  assert.equal(m(9 * 60000 + 1).vars!.dur, '10 min');
  assert.deepEqual([m(9 * 60000).key, m(9 * 60000).vars!.min, m(9 * 60000).warn], ['meter.pill.low', 9, true]);
  assert.equal(m(59000).key, 'meter.pill.lastMinute');
  assert.equal(m(0).key, 'meter.pill.up');
  assert.equal(m(-30000).key, 'meter.pill.up');
  assert.deepEqual([m(-12 * 60000).key, m(-12 * 60000).vars!.ago], ['meter.pill.upAgo', '12 min']);
  assert.equal(meterPill(null, NOW).key, 'meter.pill.none');
});

test('R34 Add to calendar needs 3 min left; lead = min(setting, minutes left − 2); R36 default 10', () => {
  assert.equal(defaultSettings('x').reminderLeadMin, 10);
  assert.equal(remindState(NOW + 180000, NOW, false), 'button');
  assert.equal(remindState(NOW + 179000, NOW, false), 'tooLate');
  assert.equal(remindState(NOW + 179000, NOW, true), 'made');
  assert.equal(effectiveLead(10, NOW + 60 * 60000, NOW), 10);
  assert.equal(effectiveLead(10, NOW + 8 * 60000, NOW), 6);
  assert.equal(effectiveLead(30, NOW + 3 * 60000, NOW), 1);
});

const spot = (o: Partial<Spot>): Spot => ({
  id: 'spot_a',
  status: 'found',
  savedAt: '2026-12-12T14:32:05+01:00',
  lat: 46.0500001,
  lon: 14.5,
  accuracyM: 6,
  fixTime: '2026-12-12T14:32:09+01:00',
  fixesUsed: 1,
  method: 'A',
  poor: false,
  poorReason: null,
  leftEarly: false,
  savedAtExit: false,
  exitSavedAt: null,
  meterEnd: null,
  reminderMade: false,
  reminderFor: null,
  foundAt: '2026-12-12T15:17:05+01:00',
  guidanceMode: 'compass',
  updatedAt: '2026-12-12T15:17:05+01:00',
  ...o,
});

test('R38 CSV: header from CONTENT 8, one row per spot, yes/no, empty for none, parked minutes', () => {
  const csv = spotsToCsv([spot({}), spot({ id: 'spot_b', status: 'active', foundAt: null, guidanceMode: null, poor: true, poorReason: 'weak' })]);
  const lines = csv.trimEnd().split('\r\n');
  assert.equal(lines[0], csvHeader);
  assert.equal(lines.length, 3);
  assert.equal(
    lines[1],
    'spot_a,found,2026-12-12T14:32:05+01:00,2026-12-12T15:17:05+01:00,45,46.0500001,14.5000000,6,2026-12-12T14:32:09+01:00,1,A,no,,no,no,,,no,compass',
  );
  assert.match(lines[2], /^spot_b,active,[^,]+,,,46\.0500001,.*,yes,weak,no,no,,,no,$/);
});

test('R39 backup check: not a backup, newer, damaged; unknown fields ignored, defaults filled', () => {
  const s = defaultSettings('2026-12-12T14:00:00+01:00');
  const good = makeBackup([spot({})], s, '2026-12-12T16:00:00+01:00');
  const r = checkBackup(good);
  assert.ok(r.ok);
  assert.deepEqual(r.ok && r.backup.spots[0], spot({}));
  assert.deepEqual(checkBackup('nope'), { ok: false, error: 'import.errNotBackup' });
  assert.deepEqual(checkBackup('{"app":"other"}'), { ok: false, error: 'import.errNotBackup' });
  assert.deepEqual(checkBackup('{"app":"back-to-car","schemaVersion":2,"spots":[]}'), { ok: false, error: 'import.errNewer' });
  assert.deepEqual(checkBackup('{"app":"back-to-car","schemaVersion":1,"spots":{}}'), { ok: false, error: 'import.errDamaged' });
  const bad = JSON.parse(good);
  bad.spots[0].lat = 91;
  assert.deepEqual(checkBackup(JSON.stringify(bad)), { ok: false, error: 'import.errDamaged' });
  const extra = JSON.parse(good);
  extra.spots[0].colour = 'red';
  delete extra.spots[0].guidanceMode;
  const r2 = checkBackup(JSON.stringify(extra));
  assert.ok(r2.ok && r2.backup.spots[0].guidanceMode === null && !('colour' in r2.backup.spots[0]));
});

test('R39 merge: new ids added, later updatedAt wins, two active spots → newest stays active', () => {
  const mine = [spot({ id: 'a', status: 'active', savedAt: '2026-12-12T10:00:00+01:00', foundAt: null })];
  const theirs = [
    spot({ id: 'b', status: 'active', savedAt: '2026-12-12T12:00:00+01:00', foundAt: null }),
    spot({ id: 'a', status: 'active', savedAt: '2026-12-12T10:00:00+01:00', updatedAt: '2026-12-01T00:00:00+01:00', foundAt: null }),
  ];
  const m = mergeSpots(mine, theirs, '2026-12-12T16:00:00+01:00');
  assert.equal(m.added, 1);
  assert.equal(m.updated, 0);
  assert.equal(m.replacedNote, true);
  assert.equal(m.spots.find((s) => s.id === 'b')!.status, 'active');
  assert.equal(m.spots.find((s) => s.id === 'a')!.status, 'replaced');
});

test('R38 file names use the local date (CONTENT 8)', async () => {
  const { csvFileName, backupFileName, rawFileName } = await import('./csv');
  const late = Date.parse('2026-12-12T23:30:00Z'); // already 13 Dec in Slovenia
  assert.equal(csvFileName(late), 'back-to-car-data_2026-12-13.csv');
  assert.equal(backupFileName(late), 'back-to-car-backup_2026-12-13.json');
  assert.equal(rawFileName(late), 'back-to-car-raw_2026-12-13.json');
});

test('5.11 A15: the schemaVersion 0 file is rejected; with 1 it imports and the spot gets reason weak', () => {
  const file = (v: unknown) =>
    `{"app":"back-to-car","schemaVersion":${JSON.stringify(v)},"spots":[{"id":"x","status":"active","savedAt":"2026-12-12T10:00:00Z","lat":46,"lon":14,"accuracyM":50,"poor":true}]}`;
  assert.deepEqual(checkBackup(file(0)), { ok: false, error: 'import.errDamaged' });
  assert.deepEqual(checkBackup(file(1.5)), { ok: false, error: 'import.errDamaged' });
  assert.deepEqual(checkBackup(file('1')), { ok: false, error: 'import.errDamaged' });
  assert.deepEqual(checkBackup(file(2)), { ok: false, error: 'import.errNewer' });
  const r = checkBackup(file(1));
  assert.ok(r.ok);
  assert.equal(r.ok && r.backup.spots[0].poorReason, 'weak');
  assert.equal(r.ok && r.backup.exportedAt, null, 'a missing exportedAt is allowed');
});

test('5.11 A15: poor false gets reason null; an id twice in one file keeps the later updatedAt', () => {
  const s = (o: object) => ({ id: 'x', status: 'found', savedAt: '2026-12-12T10:00:00Z', lat: 46, lon: 14, accuracyM: 5, ...o });
  const r = checkBackup(
    JSON.stringify({
      app: 'back-to-car',
      schemaVersion: 1,
      exportedAt: 'not a date',
      spots: [s({ poor: false, poorReason: 'weak', updatedAt: '2026-12-12T12:00:00Z' }), s({ accuracyM: 9, updatedAt: '2026-12-12T11:00:00Z' })],
    }),
  );
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.equal(r.backup.spots.length, 1);
  assert.equal(r.backup.spots[0].accuracyM, 5);
  assert.equal(r.backup.spots[0].poorReason, null);
  assert.equal(r.backup.exportedAt, null, 'an invalid exportedAt counts as missing');
});
