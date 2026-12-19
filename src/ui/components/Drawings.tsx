// Arrow with wedge, Close view and the saving ring, drawn as inline SVG (PROTOCOL_SPEC 3.2, 7).
// The arrow and Close view turn every animation frame from the engine's smoothed heading,
// outside React, with no CSS easing: the turning is information, not decoration.
import { useEffect, useRef, useState } from 'react';
import { useRtStatic } from '../../state/context';
import { tu as t } from '../../data/content';

const R = 96;
const RIM = 96; // Close view rim radius in SVG units
const pt = (deg: number, r: number) => {
  const a = (deg * Math.PI) / 180;
  return [r * Math.sin(a), -r * Math.cos(a)];
};

function sector(half: number, r: number): string {
  const h = Math.min(half, 179.9);
  const [x1, y1] = pt(-h, r);
  const [x2, y2] = pt(h, r);
  return `M0 0 L${x1.toFixed(2)} ${y1.toFixed(2)} A${r} ${r} 0 ${2 * h > 180 ? 1 : 0} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;
}

/** Screen-reader label updated at most every 5 s (5.6); a newer label is applied when the 5 s are up. */
export function useThrottledLabel(label: string, ms = 5000): string {
  const [shown, setShown] = useState(label);
  const last = useRef(0);
  useEffect(() => {
    if (label === shown) return;
    const wait = Math.max(0, last.current + ms - Date.now());
    const id = setTimeout(() => {
      last.current = Date.now();
      setShown(label);
    }, wait);
    return () => clearTimeout(id);
  }, [label, shown, ms]);
  return shown;
}

const ARROW = 'M0 -84 L48 -20 L18 -20 L18 66 L-18 66 L-18 -20 L-48 -20 Z';

export function ArrowView({ wedge, grey, hasAngle, label }: { wedge: number | null; grey: boolean; hasAngle: boolean; label: string }) {
  const rt = useRtStatic();
  const g = useRef<SVGGElement>(null);
  const a11y = useThrottledLabel(label);
  useEffect(() => {
    let id = 0;
    const loop = () => {
      const a = rt.engine.arrowAngle();
      if (a !== null && g.current) g.current.setAttribute('transform', `rotate(${a.toFixed(2)})`);
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [rt]);
  return (
    <svg viewBox="-100 -100 200 200" className="h-full w-full overflow-visible" role="img" aria-label={a11y}>
      {!hasAngle ? (
        <circle r={70} fill="none" stroke="var(--muted)" strokeWidth={10} strokeDasharray="2 14" strokeLinecap="round" />
      ) : (
        <g ref={g}>
          {wedge !== null && !grey && <path d={sector(wedge, R)} fill="var(--accent-soft)" />}
          {/* Arrow at 74 % of the wedge radius, so the wedge shows beyond the tip. */}
          <path d={ARROW} transform="scale(0.74)" fill={grey ? 'var(--muted)' : 'var(--accent)'} stroke="var(--paper)" strokeWidth={2.7} strokeLinejoin="round" />
        </g>
      )}
    </svg>
  );
}

/** To-scale view of the last metres: you in the centre, the car's ±m circle (5.6, R25). */
export function CloseView({ radiusM, grey, northUp, label }: { radiusM: number; grey: boolean; northUp: boolean; label: string }) {
  const rt = useRtStatic();
  const car = useRef<SVGGElement>(null);
  const circ = useRef<SVGCircleElement>(null);
  const a11y = useThrottledLabel(label);
  useEffect(() => {
    let id = 0;
    const loop = () => {
      const geo = rt.engine.closeGeometry();
      if (geo && car.current && circ.current) {
        // The scale uses the rim as drawn, so close.scale on the rim is exact (3.2 revision 2).
        const s = RIM / geo.radiusM;
        // Heading-up, or north-up by the car's bearing before any heading (A5).
        const [x, y] = pt(geo.angle, geo.d * s);
        car.current.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)})`);
        circ.current.setAttribute('r', Math.max(4, geo.c * s).toFixed(2));
      }
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [rt]);
  const accent = grey ? 'var(--muted)' : 'var(--accent)';
  return (
    <svg viewBox="-100 -100 200 200" className="h-full w-full" role="img" aria-label={a11y}>
      <defs>
        <clipPath id="cv-clip">
          <circle r={96} />
        </clipPath>
      </defs>
      <circle r={RIM} fill="var(--card)" stroke="var(--edge)" strokeWidth={1.5} />
      <circle r={RIM / 2} fill="none" stroke="var(--line)" strokeWidth={1} strokeDasharray="3 5" />
      <g clipPath="url(#cv-clip)">
        <g ref={car}>
          <circle ref={circ} r={20} fill={grey ? 'var(--line)' : 'var(--accent-soft)'} stroke={accent} strokeWidth={3} />
          <circle r={6} fill={accent} />
        </g>
      </g>
      {northUp ? (
        // North-up before any heading: N at the top rim instead of the phone notch.
        <text x={0} y={-80} textAnchor="middle" fontSize={14} fontWeight={700} fill="var(--ink)">
          {t('close.north')}
        </text>
      ) : (
        // the way the phone points
        <path d="M0 -99 L-7 -88 L7 -88 Z" fill="var(--ink)" />
      )}
      {/* you */}
      <circle r={10} fill="var(--paper)" />
      <circle r={7} fill="var(--ink)" />
      {/* Inside the rim at the bottom, so the label does not cross the line and is not read as the distance. */}
      <text x={0} y={87} textAnchor="middle" fontSize={11} fill="var(--muted)" stroke="var(--card)" strokeWidth={5} strokeLinejoin="round" paintOrder="stroke" className="tnum">
        {t('close.scale', { n: radiusM })}
      </text>
    </svg>
  );
}

/** Saving ring: the dashed circle is 10 m; the ring tightens toward it (3.2). */
export function AccuracyRing({ frac, good, label }: { frac: number | null; good: boolean; label: string }) {
  const r = frac === null ? null : Math.max(6, frac * R);
  return (
    <svg viewBox="-100 -100 200 200" className="h-full w-full" role="img" aria-label={label}>
      <circle r={R} fill="none" stroke="var(--line)" strokeWidth={1.5} />
      {r === null ? (
        <circle r={R * 0.7} fill="none" stroke="var(--accent)" strokeWidth={6} className="btc-pulse" />
      ) : (
        <circle r={r} fill={good ? 'var(--accent-soft)' : 'none'} stroke="var(--accent)" strokeWidth={6} />
      )}
      <circle r={R * 0.25} fill="none" stroke="var(--ink)" strokeWidth={2} strokeDasharray="4 4" />
      {good && <path d="M-11 0 L-3 8 L12 -8" fill="none" stroke="var(--accent)" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />}
      <circle r={3} fill="var(--ink)" />
    </svg>
  );
}
