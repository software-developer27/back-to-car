// JSON backup, import check, Replace and Merge (R39, PROTOCOL_SPEC 5.11).
import type { Settings, Spot } from './types';
import { defaultSettings } from './types';
import { parseIso } from './format';

export const SCHEMA_VERSION = 1;

export interface Backup {
  app: 'back-to-car';
  schemaVersion: number;
  /** Null when missing or invalid in an imported file (5.11 revision 2). */
  exportedAt: string | null;
  spots: Spot[];
  settings: Settings;
}

export function makeBackup(spots: Spot[], settings: Settings, exportedAt: string): string {
  const b: Backup = { app: 'back-to-car', schemaVersion: SCHEMA_VERSION, exportedAt, spots, settings };
  return JSON.stringify(b, null, 2);
}

export type CheckError = 'import.errNotBackup' | 'import.errNewer' | 'import.errDamaged';
export type CheckResult = { ok: true; backup: Backup } | { ok: false; error: CheckError };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown, d: string | null = null) => (typeof v === 'string' ? v : d);
const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const bool = (v: unknown, d = false) => (typeof v === 'boolean' ? v : d);
const isoOrNull = (v: unknown) => (typeof v === 'string' && parseIso(v) !== null ? v : null);

/** Check one spot; unknown fields are ignored, missing optional fields get defaults. Null if invalid. */
export function normaliseSpot(v: unknown): Spot | null {
  if (!isObj(v)) return null;
  const { id, status, savedAt, lat, lon, accuracyM } = v;
  if (typeof id !== 'string' || !id) return null;
  if (status !== 'active' && status !== 'found' && status !== 'replaced') return null;
  if (typeof savedAt !== 'string' || parseIso(savedAt) === null) return null;
  if (typeof lat !== 'number' || !(lat >= -90 && lat <= 90)) return null;
  if (typeof lon !== 'number' || !(lon >= -180 && lon <= 180)) return null;
  if (typeof accuracyM !== 'number' || !(accuracyM > 0) || !Number.isFinite(accuracyM)) return null;
  const pr = v.poorReason;
  const gm = v.guidanceMode;
  const poor = bool(v.poor);
  return {
    id,
    status,
    savedAt,
    lat,
    lon,
    accuracyM,
    fixTime: isoOrNull(v.fixTime) ?? savedAt,
    fixesUsed: Math.max(1, Math.round(num(v.fixesUsed, 1))),
    method: v.method === 'B' ? 'B' : 'A',
    poor,
    // 5.11 revision 2: poor without a reason gets "weak"; not poor gets no reason.
    poorReason: !poor ? null : pr === 'weak' || pr === 'old' || pr === 'moved' ? pr : 'weak',
    leftEarly: bool(v.leftEarly),
    savedAtExit: bool(v.savedAtExit),
    exitSavedAt: isoOrNull(v.exitSavedAt),
    meterEnd: isoOrNull(v.meterEnd),
    reminderMade: bool(v.reminderMade),
    reminderFor: isoOrNull(v.reminderFor),
    foundAt: isoOrNull(v.foundAt),
    guidanceMode: gm === 'compass' || gm === 'walking' ? gm : null,
    updatedAt: isoOrNull(v.updatedAt) ?? savedAt,
  };
}

export function normaliseSettings(v: unknown, fallbackIso: string): Settings {
  const d = defaultSettings(fallbackIso);
  if (!isObj(v)) return d;
  const tst = isObj(v.testing) ? v.testing : {};
  const lead = v.reminderLeadMin;
  const snd = v.alarmSound;
  return {
    vibration: bool(v.vibration, d.vibration),
    reminderLeadMin: lead === 5 || lead === 10 || lead === 15 || lead === 30 ? lead : d.reminderLeadMin,
    // Revision 3: older backups have neither field and get the defaults.
    alarmSound: snd === 'chime' || snd === 'beeps' || snd === 'rising' || snd === 'off' ? snd : d.alarmSound,
    pushAlarm: bool(v.pushAlarm, d.pushAlarm),
    colours: v.colours === 'light' || v.colours === 'dark' || v.colours === 'system' ? v.colours : d.colours,
    testing: {
      panel: bool(tst.panel, d.testing.panel),
      ignoreCompass: bool(tst.ignoreCompass, d.testing.ignoreCompass),
      parkMethod: tst.parkMethod === 'B' ? 'B' : 'A',
      alarmForm: tst.alarmForm === 'A' ? 'A' : 'B',
      trueNorth: bool(tst.trueNorth, d.testing.trueNorth),
    },
    updatedAt: str(v.updatedAt) ?? fallbackIso,
  };
}

/** Import check (5.11). Any failure → nothing changes. */
export function checkBackup(text: string): CheckResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'import.errNotBackup' };
  }
  if (!isObj(raw) || raw.app !== 'back-to-car') return { ok: false, error: 'import.errNotBackup' };
  // schemaVersion must be exactly 1 (5.11 revision 2): above → newer; below or not an integer → damaged.
  const sv = raw.schemaVersion;
  if (typeof sv !== 'number' || !Number.isInteger(sv) || sv < 1) return { ok: false, error: 'import.errDamaged' };
  if (sv > SCHEMA_VERSION) return { ok: false, error: 'import.errNewer' };
  if (!Array.isArray(raw.spots)) return { ok: false, error: 'import.errDamaged' };
  const byId = new Map<string, Spot>();
  for (const s of raw.spots) {
    const n = normaliseSpot(s);
    if (!n) return { ok: false, error: 'import.errDamaged' };
    // An id twice in one file: keep the copy with the later updatedAt.
    const prev = byId.get(n.id);
    if (!prev || (parseIso(n.updatedAt) ?? 0) > (parseIso(prev.updatedAt) ?? 0)) byId.set(n.id, n);
  }
  // A missing or invalid exportedAt is allowed; the summary then has no date.
  const exportedAt = isoOrNull(raw.exportedAt);
  return {
    ok: true,
    backup: { app: 'back-to-car', schemaVersion: sv, exportedAt, spots: [...byId.values()], settings: normaliseSettings(raw.settings, exportedAt ?? '') },
  };
}

/** If more than one spot is active, the newest savedAt stays active and the others become replaced. */
export function enforceOneActive(spots: Spot[], nowIso: string): { spots: Spot[]; demoted: number } {
  const active = spots.filter((s) => s.status === 'active');
  if (active.length <= 1) return { spots, demoted: 0 };
  const keep = active.reduce((a, b) => ((parseIso(b.savedAt) ?? 0) > (parseIso(a.savedAt) ?? 0) ? b : a));
  let demoted = 0;
  const out = spots.map((s) => {
    if (s.status === 'active' && s !== keep) {
      demoted++;
      return { ...s, status: 'replaced' as const, updatedAt: nowIso };
    }
    return s;
  });
  return { spots: out, demoted };
}

/** Merge: new ids are added; for a known id the copy with the later updatedAt wins; settings stay. */
export function mergeSpots(mine: Spot[], theirs: Spot[], nowIso: string) {
  const byId = new Map(mine.map((s) => [s.id, s]));
  let added = 0;
  let updated = 0;
  for (const s of theirs) {
    const cur = byId.get(s.id);
    if (!cur) {
      byId.set(s.id, s);
      added++;
    } else if ((parseIso(s.updatedAt) ?? 0) > (parseIso(cur.updatedAt) ?? 0)) {
      byId.set(s.id, s);
      updated++;
    }
  }
  const { spots, demoted } = enforceOneActive([...byId.values()], nowIso);
  return { spots, added, updated, replacedNote: demoted > 0 };
}
