import { memo, useId } from 'react';
import type { WorldState } from '../../lib/types';
import { decorFor, PROPERTIES } from '../catalog';
import { artBoxOf, layoutOf, rectOf, shellHit, windowRect } from './layout';

// A small wall shelf, outside even the widest curtains. Try both sides of the
// window before looking farther out. Never move a player's decorations to fit it.
function shelfSpot(world: WorldState) {
  const win = windowRect((PROPERTIES.find(p => p.id === world.property) ?? PROPERTIES[0]).tier);
  const occupied = layoutOf(world).map(artBoxOf);
  for (const slot of ['bed', 'seat', 'desk', 'chair', 'tech', 'table'] as const) {
    const item = decorFor(world, slot);
    const [x, y] = rectOf(slot);
    if (item.model !== 'none') occupied.push(artBoxOf({ id: item.id, x, y }));
  }
  for (let gap = 64; gap < 500; gap += 24) {
    for (const y of [132, 108, 156, 180, 204, 228, 252, 276]) {
      for (const x of [win.x + win.w + gap, win.x - gap - 96]) {
        if (x < 36 || x + 96 > 1164) continue;
        if (shellHit(world.property, [x, y, 96, 96], true)) continue;
        if (!occupied.some(([l, t, w, h]) => x < l + w + 6 && l < x + 102 && y < t + h + 6 && t < y + 102)) {
          return { x, y };
        }
      }
    }
  }
}

/** One lamp in the brass base for each of the past seven days that meets
 * today's target. The crystal grows from its tip, staying fixed to its stand. */
export const EchoTrophy = memo(function EchoTrophy({ world, wins, won }: { world: WorldState; wins: number; won: boolean }) {
  const glow = useId();
  const spot = shelfSpot(world);
  if (!spot) return null;
  const size = (10 + wins) / 16;
  return (
    <svg aria-hidden="true" className="room-echo-trophy absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 1200 560" shapeRendering="crispEdges">
      <g transform={`translate(${spot.x} ${spot.y}) scale(4)`}>
        {won && (
          <>
            <defs>
              <radialGradient id={glow}>
                <stop stopColor="#ebffff" />
                <stop offset=".48" stopColor="#53e9ff" stopOpacity=".56" />
                <stop offset="1" stopColor="#5ec7ff" stopOpacity="0" />
              </radialGradient>
            </defs>
            <circle cx="12" cy="10" r="15" fill={`url(#${glow})`} />
            <path className="room-twinkle" fill="#ffffda" d="M4 3h1v1h1v1H5v1H4V5H3V4h1zM20 6h1v1h1v1h-1v1h-1V8h-1V7h1z" />
          </>
        )}
        <path d="M1 22h22v2H1z" fill="#211935" opacity=".34" />
        <path d="M4 12h2v2h2v1h8v-1h2v-2h2v3h-2v2h2v1h3v5H1v-5h3v-1h2v-2H4z" fill="#46243a" />
        <path d="M5 12h1v2h2v1h8v-1h2v-2h1v3h-2v2H7v-2H5zM4 17h16v1H4z" fill="#d78237" />
        <path d="M7 16h10v1H7zM2 18h20v1H2z" fill="#ffe490" />
        <path d="M2 19h20v3H2z" fill="#492c41" />
        {Array.from({ length: 7 }, (_, i) => (
          <rect key={i} x={2 + i * 3} y={20} width="2" height="1" fill={i < wins ? '#fff39a' : '#87614d'} />
        ))}
        <g transform={`translate(12 17) scale(${size}) translate(0 -8)`}>
          <path fill="#142845" d="M-1-8H1v3h1v2h2v1h2v1h2v2H6v1H4v1H2v2H1v3h-2V5h-1V3h-2V2h-2V1h-2v-2h2v-1h2v-1h2v-2h1z" />
          <path fill="#2a83c0" d="M0-7L2-2L7 0L2 2L0 7L-2 2L-7 0L-2-2Z" />
          <path fill="#a2fbff" d="M0-7V0H-7L-2-2ZM0 7L2 2L7 0H0Z" />
          <path fill="#39d5ed" d="M0-7L2-2L0 0ZM0 0L-2 2L-7 0Z" />
          <path fill="#fff" d="M-1-3h2v2h2v2H1v2h-2V1h-2v-2h2z" />
        </g>
      </g>
    </svg>
  );
});
