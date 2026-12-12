// Banner priority on Find (R28, revision 2): one at a time, the first active one in this order.
import type { StringKey, Vars } from '../data/content';
import type { NoCompassReason } from './heading';
import type { PoorReason } from './types';
import { fmtAcc, fmtDist } from './format';

export type BannerId = 'storage' | 'location' | 'noGeolocation' | 'noFix' | 'far' | 'rough' | 'noCompass' | 'compassCare' | 'screen';

export interface BannerView {
  id: BannerId;
  key: StringKey;
  vars?: Vars;
  closable: boolean;
  action?: 'retry' | 'saveHere';
}

export interface BannerInput {
  noStorage?: boolean; // in-memory mode (R42): first, no ×
  locationRefused: boolean;
  noGeolocation: boolean;
  noFixLong: boolean; // no fix after 20 s (R29)
  distance: number | null;
  rough: { reason: PoorReason; accM: number; saveHereOpen: boolean } | null;
  noCompass: NoCompassReason | null;
  walkingHeadingSeen: boolean;
  compassCare: boolean;
  screenRefused: boolean;
  hidden: ReadonlySet<BannerId>;
}

export function chooseBanner(i: BannerInput): BannerView | null {
  const list: BannerView[] = [];
  if (i.noStorage) list.push({ id: 'storage', key: 'error.noStorage', closable: false });
  // Location problems: no × (R28).
  if (i.noGeolocation) list.push({ id: 'noGeolocation', key: 'banner.noGeolocation', closable: false });
  else if (i.locationRefused) list.push({ id: 'location', key: 'banner.location', closable: false, action: 'retry' });
  else if (i.noFixLong) list.push({ id: 'noFix', key: 'banner.noFix', closable: false });
  if (i.distance !== null && i.distance > 20000) {
    list.push({ id: 'far', key: 'banner.far', vars: { dist: fmtDist(i.distance) }, closable: true });
  }
  if (i.rough) {
    const m = fmtAcc(i.rough.accM);
    if (i.rough.reason === 'moved') list.push({ id: 'rough', key: 'banner.rough.moved', vars: { m }, closable: true });
    else if (i.rough.saveHereOpen) list.push({ id: 'rough', key: 'banner.rough.saveHere', vars: { m }, closable: true, action: 'saveHere' });
    else list.push({ id: 'rough', key: 'banner.rough.late', vars: { m }, closable: true });
  }
  // The no-compass banner also goes once a walking heading exists.
  if (i.noCompass && !i.walkingHeadingSeen) {
    list.push({ id: 'noCompass', key: i.noCompass === 'switch' ? 'banner.compassIgnored' : 'banner.noCompass', closable: true });
  }
  if (i.compassCare) list.push({ id: 'compassCare', key: 'banner.compassCare', closable: true });
  if (i.screenRefused) list.push({ id: 'screen', key: 'banner.screen', closable: true });
  return list.find((b) => !b.closable || !i.hidden.has(b.id)) ?? null;
}
