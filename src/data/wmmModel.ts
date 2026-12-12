// NOAA's WMM2025 coefficient file, bundled with the app so it works offline (PROTOCOL_SPEC 5.4).
// A new model needs only a new WMM.COF file.
import cof from './wmm/WMM.COF?raw';
import { parseCof, declination, isOutdated } from '../engine/wmm';
import { decimalYear } from '../engine/format';

export const wmmModel = parseCof(cof);
export const declinationAt = (lat: number, lon: number, now: number) => declination(wmmModel, lat, lon, decimalYear(now));
export const wmmOutdated = (now: number) => isOutdated(wmmModel, decimalYear(now));
