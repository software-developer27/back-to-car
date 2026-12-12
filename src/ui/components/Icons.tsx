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
export const ChevronIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" {...common}>
    <path d="M9 5l7 7-7 7" />
  </svg>
);
