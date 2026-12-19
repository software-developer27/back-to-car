// Own simple interface icons drawn in code; no icon font (PROTOCOL_SPEC 7).
const common = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

export const MenuIcon = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true" {...common}>
    <path d="M4 7h16M4 12h16M4 17h16" />
  </svg>
);
export const CloseIcon = ({ size = 22 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...common}>
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);
export const BackIcon = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true" {...common}>
    <path d="M15 5l-7 7 7 7" />
  </svg>
);
export const WarnIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" {...common}>
    <path d="M12 3.5l9.5 16.5h-19z" />
    <path d="M12 10v4.5M12 17.4v.1" />
  </svg>
);
export const InfoIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" {...common}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v6M12 7.6v.1" />
  </svg>
);
export const ClockIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" {...common}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </svg>
);
/** Revision 3: the parking sign on the I parked here button (own drawing). */
export const ParkSign = () => (
  <svg viewBox="0 0 64 64" aria-hidden="true" className="h-full w-full">
    <rect x="4" y="4" width="56" height="56" rx="14" fill="var(--on-accent)" />
    <path d="M21 13h13.5a12.5 12.5 0 0 1 0 25H30v13h-9zM30 21v9h4.5a4.5 4.5 0 0 0 0-9z" fill="var(--accent-lo)" fillRule="evenodd" />
  </svg>
);
export const BellIcon = ({ size = 56 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...common}>
    <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z" />
    <path d="M10 20.5a2 2 0 0 0 4 0M12 3v2" />
  </svg>
);
export const ChevronIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" {...common}>
    <path d="M9 5l7 7-7 7" />
  </svg>
);
