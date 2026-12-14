import type { ReactNode } from 'react';
import type { AvatarItem } from '../data/avatar';
import { L } from '../lib/lang';

/* Scene backgrounds behind the character (shared by every character style). */

export function star(cx: number, cy: number, outer: number, inner: number, points = 5): string {
  let d = '';
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (Math.PI / points) * i - Math.PI / 2;
    d += `${i === 0 ? 'M' : 'L'}${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
  }
  return d + 'Z';
}

/** Only the id is needed here (for unique gradient ids). */
type Ctx = { id: string };

/** Where the character's feet are in the 100×100 picture (full-body view). */
export const GROUND_Y = 89.5;

type GroundSpec = ['band', string, string] | ['platform', string, string] | ['cloud'] | null;

/**
 * What the character stands on in each scene (2026-12-02): before this, many scenes had nothing
 * under the feet, so the character looked like it was floating. Bands are a floor or ground strip,
 * platforms a rock or stage in open space, clouds a puffy cloud in the sky.
 */
const GROUND: Record<string, GroundSpec> = {
  gradient: ['band', '#64748b', '#1e293b'],
  y2k: ['band', '#f5d0fe', '#c4b5fd'],
  comic: ['band', '#1b1512', '#f59e0b'],
  bubbles: ['band', '#fae8ff', '#d8b4fe'],
  desktop: null,
  sunset: ['band', '#be185d', '#831843'],
  ocean: ['band', '#fde68a', '#f59e0b'],
  forest: ['band', '#4ade80', '#166534'],
  sakura: ['band', '#fbcfe8', '#9d174d'],
  galaxy: ['platform', '#a5b4fc', '#4338ca'],
  neon: ['band', '#e879f9', '#2e1065'],
  gold: ['platform', '#fde68a', '#b45309'],
  sky: ['cloud'],
  beach: ['band', '#fde68a', '#fbbf24'],
  mountains: ['band', '#a5b4fc', '#3730a3'],
  city: ['band', '#64748b', '#1e293b'],
  lava: ['platform', '#78716c', '#292524'],
  aurora: ['band', '#f1f5f9', '#94a3b8'],
  blackhole: ['platform', '#c4b5fd', '#4c1d95'],
  park: ['band', '#4ade80', '#15803d'],
  gym: ['band', '#d97706', '#92400e'],
  desert: ['band', '#fcd34d', '#d97706'],
  snow: ['band', '#ffffff', '#cbd5e1'],
  underwater: ['band', '#fde68a', '#d97706'],
  arcade: ['band', '#f0abfc', '#3b0764'],
  rooftop: ['band', '#a78bfa', '#2e1065'],
  moon: ['band', '#e2e8f0', '#94a3b8'],
  castle: ['band', '#a8a29e', '#57534e'],
  clouds: ['cloud'],
  crystal: ['platform', '#e9d5ff', '#6d28d9'],
  library: ['band', '#92400e', '#451a03'],
};

function Ground({ spec }: { spec: GroundSpec }) {
  if (!spec) return null;
  const y = GROUND_Y;
  if (spec[0] === 'cloud')
    return (
      <g fill="#fff">
        <ellipse cx="50" cy={y + 3.5} rx="30" ry="5" />
        <circle cx="36" cy={y + 1.5} r="6" />
        <circle cx="50" cy={y} r="7" />
        <circle cx="64" cy={y + 1.5} r="6" />
        <ellipse cx="50" cy={y + 6} rx="28" ry="2.6" fill="#e0e7ff" />
      </g>
    );
  const [kind, top, fill] = spec;
  if (kind === 'platform')
    return (
      <g>
        <path d={`M24 ${y + 1} L76 ${y + 1} L68 ${y + 9} L32 ${y + 9}Z`} fill={fill} />
        <ellipse cx="50" cy={y + 1} rx="26" ry="3" fill={top} />
        <ellipse cx="50" cy={y + 1} rx="26" ry="3" fill="none" stroke="#000" strokeOpacity=".25" strokeWidth=".6" />
      </g>
    );
  return (
    <g>
      <rect x="0" y={y} width="100" height={100 - y} fill={fill} />
      <rect x="0" y={y} width="100" height="1.3" fill={top} />
      {[6, 22, 41, 63, 80, 94].map((x, i) => (
        <rect key={x} x={x} y={y + 3 + (i % 3) * 2} width="3" height="1" fill="#000" opacity=".14" />
      ))}
    </g>
  );
}

/** `ground`: draw what the character stands on (only for the full-body view, where the feet show). */
export function Backdrop({ item, x, ground = false }: { item: AvatarItem; x: Ctx; ground?: boolean }) {
  const g = `${x.id}bg`;
  const grad = (a: string, b: string, angle: 'v' | 'd' = 'd') => (
    <linearGradient id={g} x1="0" y1="0" x2={angle === 'd' ? 1 : 0} y2="1">
      <stop offset="0" stopColor={a} />
      <stop offset="1" stopColor={b} />
    </linearGradient>
  );
  let defs: ReactNode;
  let extra: ReactNode = null;
  switch (item.style) {
    case 'y2k':
      defs = grad('#f9a8d4', '#7dd3fc', 'v');
      extra = (
        <>
          <circle cx="80" cy="22" r="16" fill="#fff" opacity=".18" />
          {([[16, 18, 6], [84, 70, 5], [12, 74, 3.4], [70, 10, 2.6], [30, 8, 2.2]] as const).map(([cx, cy, r]) => (
            <path key={cx} d={star(cx, cy, r, r * 0.28, 4)} fill="#fff" stroke="#c4b5fd" strokeWidth=".5" />
          ))}
          <path d="M0 90 Q25 84 50 90 T100 90 V100 H0Z" fill="#c4b5fd" opacity=".55" />
        </>
      );
      break;
    case 'comic':
      // pop-art halftone with a burst behind the head
      defs = (
        <>
          <radialGradient id={g} cx=".5" cy=".42" r=".75">
            <stop offset="0" stopColor="#fde047" />
            <stop offset="1" stopColor="#f97316" />
          </radialGradient>
          <pattern id={`${g}d`} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
            <circle cx="2" cy="2" r="1" fill="#dc2626" opacity=".55" />
          </pattern>
        </>
      );
      extra = (
        <>
          <rect width="100" height="100" fill={`url(#${g}d)`} />
          <path d={star(50, 44, 52, 30, 14)} fill="#fef08a" opacity=".85" />
          <path d={star(50, 44, 52, 30, 14)} fill="none" stroke="#1b1512" strokeWidth=".8" opacity=".5" />
        </>
      );
      break;
    case 'bubbles':
      defs = grad('#c4b5fd', '#f0abfc', 'v');
      extra = (
        <g>
          {([[16, 24, 9], [84, 30, 7], [78, 76, 10], [14, 72, 6], [40, 10, 4], [62, 12, 3]] as const).map(([cx, cy, r]) => (
            <g key={cx}>
              <circle cx={cx} cy={cy} r={r} fill="#fff" fillOpacity=".18" stroke="#fff" strokeOpacity=".8" strokeWidth=".7" />
              <path d={`M${cx - r * 0.55} ${cy - r * 0.2} Q${cx - r * 0.45} ${cy - r * 0.6} ${cx - r * 0.1} ${cy - r * 0.62}`} stroke="#fff" strokeWidth=".9" fill="none" strokeLinecap="round" />
            </g>
          ))}
        </g>
      );
      break;
    case 'desktop':
      // a retro computer screen with a window and a cursor
      defs = grad('#38bdf8', '#1d4ed8', 'v');
      extra = (
        <g>
          <rect x="6" y="8" width="34" height="24" rx="1.5" fill="#e2e8f0" stroke="#1b1512" strokeWidth=".8" />
          <rect x="6" y="8" width="34" height="5" rx="1.5" fill="#4f46e5" />
          <rect x="34" y="9.2" width="2.6" height="2.6" fill="#f87171" />
          <path d="M10 18 H34 M10 22 H28 M10 26 H31" stroke="#94a3b8" strokeWidth="1.2" />
          <path d="M80 12 l0 9 l2.4 -2.2 l1.6 3.4 l1.4 -.7 l-1.6 -3.3 l3.2 -.1Z" fill="#fff" stroke="#1b1512" strokeWidth=".6" strokeLinejoin="round" />
          <rect x="0" y="89.5" width="100" height="10.5" fill="#cbd5e1" />
          <rect x="0" y="89.5" width="100" height="1.2" fill="#f8fafc" />
          <rect x="2" y="92" width="12" height="5" rx="1" fill="#4ade80" stroke="#1b1512" strokeWidth=".5" />
        </g>
      );
      break;
    case 'sunset':
      defs = grad('#fb923c', '#db2777', 'v');
      extra = (
        <>
          <circle cx="50" cy="78" r="26" fill="#fde68a" opacity=".85" />
          {[70, 76, 82].map((y) => (
            <rect key={y} x="20" y={y} width="60" height="2.2" fill="#f97316" opacity=".55" />
          ))}
        </>
      );
      break;
    case 'ocean':
      defs = grad('#38bdf8', '#1e3a8a', 'v');
      extra = (
        <>
          {[
            [16, 70, 3],
            [24, 50, 2],
            [82, 40, 2.6],
            [88, 66, 1.8],
            [12, 30, 1.6],
          ].map(([cx, cy, r]) => (
            <circle key={`${cx}${cy}`} cx={cx} cy={cy} r={r} fill="none" stroke="#fff" strokeOpacity=".45" strokeWidth=".8" />
          ))}
          <path d="M0 86 Q12 82 25 86 T50 86 T75 86 T100 86 V100 H0Z" fill="#1e40af" opacity=".55" />
        </>
      );
      break;
    case 'forest':
      defs = grad('#86efac', '#166534', 'v');
      extra = (
        <g fill="#14532d" opacity=".55">
          <path d="M0 100 L10 62 L20 100Z M12 100 L24 54 L36 100Z M66 100 L78 56 L90 100Z M82 100 L92 64 L102 100Z" />
        </g>
      );
      break;
    case 'sakura':
      defs = grad('#fbcfe8', '#be185d', 'v');
      extra = (
        <g fill="#fff" opacity=".75">
          {[
            [14, 20, 20],
            [84, 28, -30],
            [20, 62, 50],
            [88, 70, 10],
            [72, 12, 70],
            [8, 44, -10],
          ].map(([cx, cy, rot]) => (
            <ellipse key={`${cx}${cy}`} cx={cx} cy={cy} rx="2.6" ry="1.4" transform={`rotate(${rot} ${cx} ${cy})`} />
          ))}
        </g>
      );
      break;
    case 'galaxy':
      defs = (
        <radialGradient id={g} cx=".3" cy=".25" r="1">
          <stop offset="0" stopColor="#7c3aed" />
          <stop offset=".55" stopColor="#1e1b4b" />
          <stop offset="1" stopColor="#020617" />
        </radialGradient>
      );
      extra = (
        <>
          {[
            [12, 14, 0.9],
            [86, 18, 1.2],
            [22, 40, 0.6],
            [80, 46, 0.7],
            [92, 76, 0.9],
            [8, 72, 1.1],
            [64, 8, 0.6],
            [36, 10, 0.8],
          ].map(([cx, cy, r]) => (
            <circle key={`${cx}${cy}`} cx={cx} cy={cy} r={r} fill="#fff" opacity=".9" />
          ))}
          <path d={star(84, 34, 2.4, 0.8, 4)} fill="#fde68a" />
          <circle cx="14" cy="88" r="7" fill="#f472b6" opacity=".8" />
          <ellipse cx="14" cy="88" rx="12" ry="2.6" fill="none" stroke="#fbcfe8" strokeWidth="1" opacity=".8" />
        </>
      );
      break;
    case 'neon':
      defs = grad('#2e1065', '#020617', 'v');
      extra = (
        <g stroke="#e879f9" strokeWidth=".6" opacity=".7">
          {[60, 68, 77, 88].map((y) => (
            <line key={y} x1="0" y1={y} x2="100" y2={y} />
          ))}
          {[-40, -15, 10, 35, 60, 85, 110, 135].map((x2) => (
            <line key={x2} x1="50" y1="52" x2={x2} y2="100" stroke="#22d3ee" />
          ))}
          <line x1="0" y1="52" x2="100" y2="52" stroke="#f0abfc" strokeWidth="1" />
        </g>
      );
      break;
    case 'gold':
      defs = (
        <radialGradient id={g} cx=".5" cy=".35" r=".8">
          <stop offset="0" stopColor="#fef3c7" />
          <stop offset=".5" stopColor="#f59e0b" />
          <stop offset="1" stopColor="#78350f" />
        </radialGradient>
      );
      extra = (
        <g fill="#fff" opacity=".18">
          {[0, 30, 60, 90, 120, 150].map((a) => (
            <rect key={a} x="48" y="-30" width="4" height="160" transform={`rotate(${a} 50 50)`} />
          ))}
        </g>
      );
      break;
    case 'sky':
      defs = grad('#7dd3fc', '#2563eb', 'v');
      extra = (
        <g fill="#fff" opacity=".85">
          <ellipse cx="18" cy="20" rx="10" ry="4.5" />
          <ellipse cx="24" cy="17" rx="6" ry="4.5" />
          <ellipse cx="80" cy="34" rx="11" ry="4.5" />
          <ellipse cx="86" cy="31" rx="6" ry="4" />
        </g>
      );
      break;
    case 'beach':
      defs = grad('#7dd3fc', '#e0f2fe', 'v');
      extra = (
        <>
          <circle cx="82" cy="18" r="8" fill="#fde047" />
          <rect x="0" y="62" width="100" height="16" fill="#0ea5e9" />
          <path d="M0 64 Q12 61 25 64 T50 64 T75 64 T100 64" stroke="#fff" strokeOpacity=".7" strokeWidth="1" fill="none" />
          <path d="M0 76 Q30 70 60 76 T100 74 V100 H0Z" fill="#fcd34d" />
          <path d="M10 76 Q12 60 8 48 M8 48 q-8 -2 -12 4 M8 48 q8 -3 12 3 M8 48 q-2 -8 4 -10" stroke="#15803d" strokeWidth="2" fill="none" strokeLinecap="round" />
        </>
      );
      break;
    case 'mountains':
      defs = grad('#c7d2fe', '#6366f1', 'v');
      extra = (
        <>
          <path d="M-10 80 L22 34 L46 72 L68 40 L110 86 V100 H-10Z" fill="#4338ca" opacity=".85" />
          <path d="M22 34 L16 43 L22 41 L27 44 Z M68 40 L62 48 L68 46 L74 50 Z" fill="#fff" />
          <path d="M-10 92 L30 66 L60 88 L84 70 L110 94 V100 H-10Z" fill="#312e81" />
        </>
      );
      break;
    case 'city':
      defs = grad('#1e1b4b', '#0f172a', 'v');
      extra = (
        <>
          <circle cx="80" cy="16" r="5" fill="#fef9c3" opacity=".9" />
          <g fill="#020617">
            {[
              [0, 58, 14],
              [14, 46, 12],
              [26, 62, 10],
              [64, 50, 12],
              [76, 40, 12],
              [88, 56, 14],
            ].map(([bx, by, bw]) => (
              <rect key={bx} x={bx} y={by} width={bw} height={100 - by} />
            ))}
          </g>
          <g fill="#facc15" opacity=".85">
            {[
              [3, 62],
              [8, 70],
              [17, 50],
              [21, 58],
              [17, 66],
              [67, 56],
              [71, 64],
              [79, 46],
              [83, 54],
              [79, 62],
              [92, 60],
              [96, 68],
            ].map(([wx, wy]) => (
              <rect key={`${wx}${wy}`} x={wx} y={wy} width="2" height="2.6" />
            ))}
          </g>
        </>
      );
      break;
    case 'lava':
      defs = grad('#450a0a', '#0c0a09', 'v');
      extra = (
        <>
          <path d="M0 80 Q20 74 40 82 T80 78 T100 80 V100 H0Z" fill="#ea580c" />
          <path d="M0 86 Q25 80 50 88 T100 86 V100 H0Z" fill="#f97316" />
          <path d="M10 30 L18 44 L14 52 M86 20 L80 36 L88 46" stroke="#f97316" strokeWidth="1.4" fill="none" opacity=".8" />
          {[
            [20, 70, 1.4],
            [70, 66, 1],
            [44, 72, 1.2],
          ].map(([cx, cy, r]) => (
            <circle key={cx} cx={cx} cy={cy} r={r} fill="#fde047" />
          ))}
        </>
      );
      break;
    case 'aurora':
      defs = grad('#0f172a', '#020617', 'v');
      extra = (
        <>
          <path d="M-5 40 Q20 18 45 34 T100 22 L100 46 Q75 56 50 44 T-5 60Z" fill="#22c55e" opacity=".45" />
          <path d="M-5 30 Q25 12 50 26 T105 16 L105 30 Q78 40 52 32 T-5 42Z" fill="#a855f7" opacity=".4" />
          {[
            [12, 12],
            [30, 8],
            [64, 10],
            [88, 6],
            [76, 60],
            [8, 70],
          ].map(([cx, cy]) => (
            <circle key={`${cx}${cy}`} cx={cx} cy={cy} r=".8" fill="#fff" />
          ))}
          <path d="M0 88 L18 76 L34 86 L52 74 L72 86 L88 76 L100 84 V100 H0Z" fill="#020617" />
        </>
      );
      break;
    case 'blackhole':
      defs = (
        <radialGradient id={g} cx=".5" cy=".42" r=".75">
          <stop offset="0" stopColor="#000" />
          <stop offset=".22" stopColor="#000" />
          <stop offset=".3" stopColor="#f97316" />
          <stop offset=".38" stopColor="#7c3aed" />
          <stop offset=".7" stopColor="#0b0420" />
          <stop offset="1" stopColor="#020008" />
        </radialGradient>
      );
      extra = (
        <>
          <ellipse cx="50" cy="42" rx="46" ry="7" fill="none" stroke="#fdba74" strokeWidth="2.4" opacity=".7" transform="rotate(-12 50 42)" />
          <ellipse cx="50" cy="42" rx="40" ry="4" fill="none" stroke="#fff" strokeWidth=".8" opacity=".6" transform="rotate(-12 50 42)" />
          {[
            [10, 12],
            [86, 16],
            [14, 78],
            [90, 70],
            [72, 90],
          ].map(([cx, cy]) => (
            <circle key={`${cx}${cy}`} cx={cx} cy={cy} r=".8" fill="#fff" />
          ))}
        </>
      );
      break;
    // ---------------------------------------------------------- 2026-12-02 style drop
    case 'park':
      defs = grad('#bae6fd', '#e0f2fe', 'v');
      extra = (
        <>
          <circle cx="82" cy="16" r="7" fill="#fde047" />
          <ellipse cx="22" cy="18" rx="9" ry="3.6" fill="#fff" opacity=".9" />
          <rect x="11" y="52" width="3" height="38" fill="#7c4a2a" />
          <circle cx="12.5" cy="46" r="13" fill="#22c55e" />
          <circle cx="6" cy="54" r="8" fill="#16a34a" />
          <circle cx="20" cy="54" r="8" fill="#16a34a" />
          <rect x="70" y="76" width="22" height="2.4" fill="#92400e" />
          <rect x="70" y="80" width="22" height="2.4" fill="#92400e" />
          <rect x="72" y="82" width="1.8" height="8" fill="#451a03" />
          <rect x="88" y="82" width="1.8" height="8" fill="#451a03" />
          <path d="M0 84 Q30 76 60 82 T100 80 V92 H0Z" fill="#86efac" />
        </>
      );
      break;
    case 'gym':
      defs = grad('#334155', '#1e293b', 'v');
      extra = (
        <>
          <rect x="0" y="0" width="100" height="10" fill="#0f172a" />
          {[14, 50, 86].map((x) => (
            <rect key={x} x={x - 6} y="10" width="12" height="2" fill="#fef9c3" opacity=".9" />
          ))}
          <rect x="6" y="28" width="30" height="38" fill="#475569" stroke="#0f172a" strokeWidth=".8" />
          <rect x="8" y="30" width="26" height="34" fill="#94a3b8" opacity=".35" />
          <rect x="70" y="58" width="24" height="2" fill="#94a3b8" />
          {[70, 76, 88, 94].map((x) => (
            <rect key={x} x={x - 1.5} y="52" width="3" height="14" rx="1" fill="#111827" />
          ))}
          <rect x="74" y="66" width="16" height="2" fill="#64748b" />
          <rect x="76" y="68" width="2" height="22" fill="#64748b" />
          <rect x="86" y="68" width="2" height="22" fill="#64748b" />
          <text x="21" y="50" textAnchor="middle" fontSize="7" fontWeight="900" fill="#facc15" fontFamily="sans-serif">
            {L('GO!', 'PIRMYN!')}
          </text>
        </>
      );
      break;
    case 'desert':
      defs = grad('#fdba74', '#fef3c7', 'v');
      extra = (
        <>
          <circle cx="76" cy="26" r="11" fill="#fff7ed" opacity=".9" />
          <path d="M-5 80 Q20 66 45 78 T100 72 V92 H-5Z" fill="#f59e0b" opacity=".55" />
          <path d="M14 88 V66 M14 74 h-5 v-6 M14 70 h5 v-8" stroke="#15803d" strokeWidth="3.4" strokeLinecap="round" fill="none" />
          <path d="M86 88 V72 M86 78 h4 v-5" stroke="#15803d" strokeWidth="2.8" strokeLinecap="round" fill="none" />
        </>
      );
      break;
    case 'snow':
      defs = grad('#c7d2fe', '#f1f5f9', 'v');
      extra = (
        <>
          <path d="M-10 84 L20 50 L44 80 L66 56 L110 86 V92 H-10Z" fill="#e2e8f0" />
          <path d="M20 50 L14 58 L26 58 Z M66 56 L61 62 L71 62 Z" fill="#fff" />
          <path d="M84 88 L84 82 M78 82 L84 66 L90 82Z" fill="#166534" stroke="#166534" strokeWidth="1.4" />
          <path d="M80 76 L84 70 L88 76" stroke="#fff" strokeWidth="1.2" fill="none" />
          {[[10, 12], [28, 24], [44, 8], [62, 18], [78, 10], [90, 30], [16, 38], [54, 34], [36, 44], [70, 40]].map(([cx, cy]) => (
            <circle key={`${cx}${cy}`} cx={cx} cy={cy} r=".9" fill="#fff" />
          ))}
        </>
      );
      break;
    case 'underwater':
      defs = grad('#22d3ee', '#1e3a8a', 'v');
      extra = (
        <>
          <path d="M0 0 L18 0 L34 70 Z M40 0 L54 0 L60 64 Z M70 0 L84 0 L76 60 Z" fill="#fff" opacity=".08" />
          <path d="M12 90 Q8 78 13 70 Q18 62 12 54 M16 90 Q20 80 16 72" stroke="#22c55e" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <path d="M84 90 Q88 80 83 72 Q79 64 85 56" stroke="#16a34a" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          <g>
            <ellipse cx="78" cy="26" rx="5" ry="3" fill="#fb923c" />
            <path d="M82.5 26 l4 -3 v6Z" fill="#fb923c" />
            <circle cx="76" cy="25" r=".8" fill="#111827" />
            <ellipse cx="22" cy="40" rx="3.6" ry="2.2" fill="#facc15" />
            <path d="M18.6 40 l-3 -2.2 v4.4Z" fill="#facc15" />
          </g>
          {[[30, 20, 1.6], [34, 12, 1.1], [64, 44, 1.3], [66, 36, 0.9]].map(([cx, cy, r]) => (
            <circle key={`${cx}${cy}`} cx={cx} cy={cy} r={r} fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth=".6" />
          ))}
        </>
      );
      break;
    case 'arcade':
      defs = grad('#1e1b4b', '#0f0a1f', 'v');
      extra = (
        <>
          {[8, 74].map((x, i) => (
            <g key={x}>
              <rect x={x} y="36" width="18" height="54" rx="1.5" fill={i ? '#7c3aed' : '#db2777'} />
              <rect x={x + 3} y="42" width="12" height="12" fill="#0f172a" />
              <rect x={x + 4.5} y="44" width="9" height="8" fill={i ? '#22d3ee' : '#a3e635'} opacity=".85" />
              <rect x={x + 3} y="60" width="12" height="4" fill="#111827" />
              <circle cx={x + 6} cy="62" r="1.2" fill="#ef4444" />
              <circle cx={x + 11} cy="62" r="1" fill="#facc15" />
              <rect x={x} y="32" width="18" height="5" rx="1" fill="#facc15" />
            </g>
          ))}
          {[6, 12, 18].map((y, i) => (
            <rect key={y} x="0" y={y} width="100" height=".8" fill={['#f0abfc', '#22d3ee', '#facc15'][i]} opacity=".5" />
          ))}
        </>
      );
      break;
    case 'rooftop':
      defs = grad('#f97316', '#7c3aed', 'v');
      extra = (
        <>
          <circle cx="70" cy="44" r="14" fill="#fde68a" opacity=".9" />
          <g fill="#3b0764" opacity=".85">
            {[[0, 56, 12], [12, 46, 10], [22, 60, 12], [36, 52, 9], [58, 58, 10], [68, 48, 12], [82, 54, 18]].map(([bx, by, bw]) => (
              <rect key={bx} x={bx} y={by} width={bw} height={100 - by} />
            ))}
          </g>
          <g fill="#fde68a" opacity=".7">
            {[[3, 60], [15, 52], [26, 66], [70, 54], [86, 60], [92, 66]].map(([wx, wy]) => (
              <rect key={`${wx}${wy}`} x={wx} y={wy} width="2" height="2.6" />
            ))}
          </g>
          <rect x="0" y="80" width="100" height="10" fill="#1e1b4b" />
          {[4, 18, 32, 46, 60, 74, 88].map((x) => (
            <rect key={x} x={x} y="80" width="1.6" height="10" fill="#4c1d95" />
          ))}
          <rect x="0" y="79" width="100" height="1.6" fill="#6d28d9" />
        </>
      );
      break;
    case 'moon':
      defs = grad('#020617', '#1e1b4b', 'v');
      extra = (
        <>
          <circle cx="78" cy="22" r="11" fill="#38bdf8" />
          <path d="M71 18 q4 -3 8 0 q3 4 8 2 M70 26 q5 2 9 -1" stroke="#22c55e" strokeWidth="2.2" fill="none" />
          {[[10, 10], [26, 22], [44, 8], [58, 30], [12, 46], [90, 50], [36, 40]].map(([cx, cy]) => (
            <circle key={`${cx}${cy}`} cx={cx} cy={cy} r=".8" fill="#fff" />
          ))}
          <path d="M14 90 V70 M14 70 h10 v6 h-10" stroke="#e2e8f0" strokeWidth="1" fill="none" />
          <rect x="15" y="70.5" width="9" height="5" fill="#ef4444" />
          <rect x="15" y="70.5" width="4" height="2.5" fill="#1d4ed8" />
        </>
      );
      break;
    case 'castle':
      defs = grad('#57534e', '#292524', 'v');
      extra = (
        <>
          {[10, 50, 90].map((x) => (
            <path key={x} d={`M${x - 9} 90 V34 Q${x} 20 ${x + 9} 34 V90Z`} fill="#1c1917" />
          ))}
          {[10, 90].map((x) => (
            <g key={x}>
              <rect x={x - 1} y="46" width="2" height="8" fill="#78350f" />
              <path d={`M${x} 46 q-3 -4 0 -8 q3 4 0 8Z`} fill="#f97316" />
              <path d={`M${x} 45 q-1.4 -2 0 -4 q1.4 2 0 4Z`} fill="#fde047" />
            </g>
          ))}
          <rect x="34" y="14" width="32" height="5" fill="#b91c1c" />
          <path d="M38 19 V50 L44 44 L50 50 L56 44 L62 50 V19Z" fill="#b91c1c" />
          <path d="M50 26 l3 6 h-6Z" fill="#facc15" />
          <rect x="30" y="80" width="40" height="10" fill="#991b1b" />
          <rect x="30" y="80" width="40" height="1.4" fill="#facc15" />
        </>
      );
      break;
    case 'library': {
      // Grand library (2026-12-07): tall shelves of books, an arched window and a reading lamp.
      defs = grad('#3b2415', '#1c120b', 'v');
      const cols = ['#b91c1c', '#1d4ed8', '#15803d', '#a16207', '#7c3aed', '#0f766e', '#be185d', '#f59e0b'];
      extra = (
        <>
          {[0, 76].map((x0) => (
            <g key={x0}>
              <rect x={x0} y="6" width="24" height="84" fill="#5b3a21" />
              {[16, 34, 52, 70].map((y, r) => (
                <g key={y}>
                  {Array.from({ length: 6 }, (_, i) => (
                    <rect key={i} x={x0 + 2 + i * 3.6} y={y - 9 - ((i + r) % 3)} width="3" height={9 + ((i + r) % 3)} fill={cols[(i * 3 + r + x0) % cols.length]} />
                  ))}
                  <rect x={x0} y={y} width="24" height="2.4" fill="#7c4a23" />
                </g>
              ))}
            </g>
          ))}
          <path d="M34 62 V22 Q50 6 66 22 V62Z" fill="#1e3a5f" />
          <path d="M34 62 V22 Q50 6 66 22 V62Z" fill="none" stroke="#7c4a23" strokeWidth="2.4" />
          <path d="M50 10 V62 M34 36 H66" stroke="#7c4a23" strokeWidth="1.4" />
          <circle cx="58" cy="22" r="3" fill="#fef3c7" opacity=".85" />
          {[[40, 18], [44, 28], [61, 42]].map(([cx, cy]) => (
            <path key={`${cx}${cy}`} d={star(cx, cy, 1.4, 0.4, 4)} fill="#fff" opacity=".8" />
          ))}
          <ellipse cx="50" cy="40" rx="30" ry="22" fill="#fbbf24" opacity=".08" />
        </>
      );
      break;
    }
    case 'clouds':
      defs = (
        <linearGradient id={g} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fde68a" />
          <stop offset=".45" stopColor="#fbcfe8" />
          <stop offset="1" stopColor="#c4b5fd" />
        </linearGradient>
      );
      extra = (
        <>
          <circle cx="50" cy="40" r="26" fill="#fff" opacity=".22" />
          {[0, 30, 60, 90, 120, 150].map((a) => (
            <rect key={a} x="49" y="0" width="2" height="80" fill="#fff" opacity=".14" transform={`rotate(${a} 50 40)`} />
          ))}
          <g fill="#fff">
            <path d="M70 34 h16 v-10 l-3 -4 h-10 l-3 4Z" opacity=".85" />
            <rect x="72" y="14" width="3" height="10" />
            <rect x="81" y="14" width="3" height="10" />
            <path d="M72 14 l1.5 -3 l1.5 3Z M81 14 l1.5 -3 l1.5 3Z" fill="#facc15" />
            <ellipse cx="78" cy="36" rx="14" ry="4" />
            <ellipse cx="16" cy="24" rx="12" ry="4" opacity=".9" />
            <ellipse cx="22" cy="21" rx="7" ry="4" opacity=".9" />
            <ellipse cx="10" cy="62" rx="10" ry="3.4" opacity=".8" />
            <ellipse cx="92" cy="66" rx="10" ry="3.4" opacity=".8" />
          </g>
          {[[34, 12], [62, 8], [8, 44], [90, 48]].map(([cx, cy]) => (
            <path key={`${cx}${cy}`} d={star(cx, cy, 2.2, 0.6, 4)} fill="#fff" />
          ))}
        </>
      );
      break;
    case 'crystal':
      defs = (
        <radialGradient id={g} cx=".5" cy=".45" r=".8">
          <stop offset="0" stopColor="#4c1d95" />
          <stop offset="1" stopColor="#0b0420" />
        </radialGradient>
      );
      extra = (
        <>
          <path d="M0 0 H100 V10 L92 22 L84 12 L74 26 L64 10 L54 18 L44 8 L34 24 L24 10 L14 20 L6 8 L0 16Z" fill="#1e1b4b" />
          {([[8, 90, 8, 30, '#22d3ee'], [20, 90, 6, 20, '#a78bfa'], [80, 90, 7, 34, '#f0abfc'], [92, 90, 6, 22, '#22d3ee'], [70, 90, 4, 14, '#a78bfa']] as const).map(([x, y, w, h, c]) => (
            <g key={x}>
              <path d={`M${x - w / 2} ${y} L${x - w / 2} ${y - h * 0.7} L${x} ${y - h} L${x + w / 2} ${y - h * 0.7} L${x + w / 2} ${y}Z`} fill={c} opacity=".85" />
              <path d={`M${x} ${y} L${x} ${y - h}`} stroke="#fff" strokeOpacity=".5" strokeWidth=".7" />
            </g>
          ))}
          {[[30, 40], [64, 34], [50, 18], [40, 60], [60, 62]].map(([cx, cy]) => (
            <path key={`${cx}${cy}`} d={star(cx, cy, 1.8, 0.5, 4)} fill="#e9d5ff" />
          ))}
        </>
      );
      break;
    default:
      defs = grad(item.c1 ?? '#334155', item.c2 ?? '#0f172a');
      extra = <circle cx="50" cy="30" r="40" fill="#fff" opacity=".05" />;
  }
  return (
    <>
      <defs>{defs}</defs>
      <rect width="100" height="100" fill={`url(#${g})`} />
      {extra}
      {ground && <Ground spec={item.style in GROUND ? GROUND[item.style] : GROUND.gradient} />}
    </>
  );
}
