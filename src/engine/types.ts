// Data model (PROTOCOL_SPEC section 6). Times are ISO 8601 strings with the local offset.

export type SpotStatus = 'active' | 'found' | 'replaced';
export type PoorReason = 'weak' | 'old' | 'moved';
export type Method = 'A' | 'B';
export type GuidanceMode = 'compass' | 'walking';

export interface Spot {
  id: string;
  status: SpotStatus;
  savedAt: string;
  lat: number;
  lon: number;
  accuracyM: number;
  fixTime: string;
  fixesUsed: number;
  method: Method;
  poor: boolean;
  poorReason: PoorReason | null;
  leftEarly: boolean;
  savedAtExit: boolean;
  exitSavedAt: string | null;
  meterEnd: string | null;
  reminderMade: boolean;
  reminderFor: string | null;
  foundAt: string | null;
  guidanceMode: GuidanceMode | null;
  updatedAt: string;
}

export type Colours = 'system' | 'light' | 'dark';
export type LeadMin = 5 | 10 | 15 | 30;
/** Revision 3: the meter alarm's sound while the app is on screen. */
export type AlarmSoundId = 'chime' | 'beeps' | 'rising' | 'off';

export interface Settings {
  vibration: boolean;
  reminderLeadMin: LeadMin;
  /** Revision 3: meter alarm sound (default chime). */
  alarmSound: AlarmSoundId;
  /** Revision 3: closed-app alarm through the optional push server (default off). */
  pushAlarm: boolean;
  colours: Colours;
  testing: {
    panel: boolean;
    ignoreCompass: boolean;
    parkMethod: Method;
    alarmForm: 'A' | 'B';
    trueNorth: boolean;
  };
  updatedAt: string;
}

export const defaultSettings = (updatedAt: string): Settings => ({
  vibration: true,
  reminderLeadMin: 10,
  alarmSound: 'chime',
  pushAlarm: false,
  colours: 'system',
  testing: { panel: false, ignoreCompass: false, parkMethod: 'A', alarmForm: 'B', trueNorth: true },
  updatedAt,
});

/** A position fix as the engine sees it. ts = the fix's own timestamp; at = when it arrived. */
export interface Fix {
  lat: number;
  lon: number;
  acc: number;
  ts: number;
  at: number;
  speed: number | null;
  heading: number | null;
}

/** spot_<savedAt in ms, base 36>_<4 random base-36 characters> */
export function makeSpotId(savedAtMs: number, random: () => number): string {
  let r = '';
  for (let i = 0; i < 4; i++) r += Math.floor(random() * 36).toString(36);
  return `spot_${savedAtMs.toString(36)}_${r}`;
}
