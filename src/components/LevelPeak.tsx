import { useId, type CSSProperties, type ReactNode } from 'react';
import type { TierStyle } from '../lib/ranks';

// 7 × 10 block numerals. Keeping the cuts and the counters on one grid means
// even the roll from 99 to 100 fits before any web fonts finish downloading.
const DIGITS = [
  'M1 0H6V1H7V9H6V10H1V9H0V1H1Z M2 2V8H5V2Z',
  'M3 0H5V8H7V10H0V8H3V3H1V2H2V1H3Z',
  'M1 0H6V1H7V5H6V6H2V8H7V10H0V5H1V4H5V2H2V3H0V1H1Z',
  'M0 0H6V1H7V4H6V6H7V9H6V10H0V8H5V6H2V4H5V2H0Z',
  'M0 0H2V5H4V0H6V5H7V7H6V10H4V7H0Z',
  'M0 0H7V2H2V4H6V5H7V9H6V10H0V8H5V6H0Z',
  'M1 0H6V2H2V4H6V5H7V9H6V10H1V9H0V1H1Z M2 6V8H5V6Z',
  'M0 0H7V4H6V6H5V8H4V10H2V7H3V5H4V3H5V2H0Z',
  'M1 0H6V1H7V4H6V6H7V9H6V10H1V9H0V6H1V4H0V1H1Z M2 2V4H5V2Z M2 6V8H5V6Z',
  'M1 0H6V1H7V9H6V10H1V8H5V6H1V5H0V1H1Z M2 2V4H5V2Z',
];

function Numeral({ value, old = false }: { value: number; old?: boolean }) {
  const id = useId().replace(/:/g, '');
  const digits = String(value).split('').map((d, i) => <path key={i} transform={`translate(${i * 8} 0)`} d={DIGITS[Number(d)]} />);
  return (
    <svg viewBox={`-1 -1 ${digits.length * 8 + 1} 13`} fillRule="evenodd" className={old ? 'lvl-old' : 'lvl-new'}>
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="#fff" />
          <stop offset=".12" stopColor="var(--t2)" />
          <stop offset=".5" stopColor="var(--t2)" />
          <stop offset=".5" stopColor="var(--t1)" />
          <stop offset="1" stopColor="var(--t1)" />
        </linearGradient>
      </defs>
      <g transform="translate(0 0.8)" stroke="#0a0c15" strokeWidth=".56" fill="var(--t3)">{digits}</g>
      <g stroke="var(--t2)" strokeWidth=".14" fill={`url(#${id})`}>{digits}</g>
    </svg>
  );
}

// These planes move once, at different speeds, as the climber arrives.
// The skyline stays out of the way of the number and the summit is at y=74.
function Ridge() {
  const id = useId().replace(/:/g, '');
  return (
    <svg className="lvl-ridge" viewBox="0 0 256 96" preserveAspectRatio="none" shapeRendering="crispEdges">
      <defs>
        <path id={id} d="M0 0h2v3h2v3H3v2h3v3H4v2h4v3H2v4H0v-4h-6v-3h4v-2h-2v-3h3V6h-1V3h2Z" />
      </defs>
      <g className="lvl-far">
        <path fill="var(--t1)" opacity=".34" d="M0 44h16v-6h10v-6h8v-6h8v-6h6v-6h8v6h6v5h7v7h9v7h8v6h7v6h13v6h9v4h24v-6h8v-6h11v-7h9v-6h9v-5h7v-8h8v6h6v6h7v7h9v5h9v-6h9v-6h12v-5h13v55H0Z" />
        <path fill="var(--t2)" opacity=".5" d="M48 14h8v6h6v5h7v7h9v7H65v-4h-6v-6h-7v-5h-6v4h-6v4h-6v-6h8v-6h6Z M183 23h8v6h6v6h-6v-3h-5v5h-7v4h-9v-5h6v-5h7Z" />
        <path fill="var(--t2)" opacity=".42" d="M86 24h18v2H86Z M91 21h7v3h-7Z M146 32h13v1h-13Z M227 17h17v2h-17Z M231 15h6v2h-6Z" />
      </g>
      <g className="lvl-near">
        <path fill="var(--ridge)" d="M0 26h9v5h11v6h12v6h16v6h14v4h10v6h13v5h17v4h51v-5h21v-6h14v-5h9v-5h12v-6h8v-6h10v-6h7v-4h9v7h7v4h6v49H0Z" />
        <path fill="#0b101e" d="M0 41h15v6h12v5h15v6h12v5h13v5h12v5h13v4h73v-4h13v-6h15v-4h12v-7h17v-6h14v-6h20v48H0Z" />
        <g fill="#0b101e">
          <use href={`#${id}`} transform="translate(32 28) scale(1.3)" />
          <use href={`#${id}`} x="47" y="39" />
          <use href={`#${id}`} transform="translate(56 50) scale(.8)" />
          <use href={`#${id}`} x="199" y="45" />
          <use href={`#${id}`} transform="translate(215 26) scale(1.6)" />
          <use href={`#${id}`} x="228" y="31" />
        </g>
      </g>
      <path fill="var(--t3)" d="M78 83h12v-5h9v-4h58v4h9v5h12v7H78Z" />
      <path fill="var(--t2)" d="M99 74h58v2H99Z M90 78h8v2h-8Z M157 78h9v2h-9Z" />
      <path fill="#090d18" d="M0 81h83v4h14v-3h13v-4h7v4h22v-2h12v4h18v-3h87v15H0Z" />
    </svg>
  );
}

type PeakProps = { level: number; previous: number; spark: TierStyle['spark']; children: ReactNode; reduced: boolean };

export function LevelPeak({ level, previous, spark, children, reduced }: PeakProps) {
  return (
    <div aria-hidden="true">
      <div className="lvl-numbers">
        {!reduced && Array.from({ length: 10 }, (_, i) => (
          <i key={i} className={`lvl-spark is-${spark}`}
            style={{ '--angle': `${i * 36 + 18}deg`, '--delay': `${420 + i % 3 * 40}ms` } as CSSProperties} />
        ))}
        {!reduced && <Numeral value={previous} old />}
        <Numeral value={level} />
      </div>
      <div className="lvl-peak">
        <Ridge />
        <div className="lvl-climber">{children}</div>
      </div>
    </div>
  );
}
