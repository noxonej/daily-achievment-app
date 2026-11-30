import { memo } from 'react';
import type { Win } from './decor';

const ROOM_W = 1200;
const ROOM_H = 560;
import type { SeasonalEvent } from '../../lib/events';

/**
 * Seasonal ambience drawn over the room (overhaul stage 4). It's a separate layer, never part of
 * your saved room, so when the event ends the room is exactly as before.
 *
 * Christmas: snow falling outside the window with snow on the sill, and a garland of lights along
 * the ceiling that glows at night. Everything is in whole "room pixels" (4 units) to match the
 * pixel art, and only transforms/opacity animate (cheap on phones).
 */
export const EventLayer = memo(function EventLayer({ ev, win, dark }: { ev: SeasonalEvent; win: Win; dark: number }) {
  const { snow, lights } = ev.ambience;
  const flakes = 26;
  const bulbs = 22;
  const colors = ['#ef4444', '#fbbf24', '#22c55e', '#60a5fa', '#f472b6'];
  const glow = 0.15 + dark * 0.55;
  const span = ROOM_W - 120;
  const bulbAt = (i: number) => {
    const x = 60 + (i / (bulbs - 1)) * span;
    // The wire hangs in shallow loops between hooks.
    const t = ((i % 4) / 4) * Math.PI;
    return { x: Math.round(x / 4) * 4, y: Math.round((58 + Math.sin(t) * 16) / 4) * 4 };
  };
  return (
    <svg viewBox={`0 0 ${ROOM_W} ${ROOM_H}`} preserveAspectRatio="xMidYMid slice" className="event-layer absolute inset-0 w-full h-full pointer-events-none" shapeRendering="crispEdges" aria-hidden="true">
      {snow && (
        <>
          <defs>
            <clipPath id="ev-win">
              <rect x={win.x + 6} y={win.y + 6} width={win.w - 12} height={win.h - 12} />
            </clipPath>
          </defs>
          <g clipPath="url(#ev-win)">
            {/* snow lying outside, at the bottom of the view */}
            <rect x={win.x} y={win.y + win.h - 22} width={win.w} height={22} fill="#f1f5f9" opacity={0.92} />
            <rect x={win.x} y={win.y + win.h - 26} width={win.w} height={4} fill="#e2e8f0" opacity={0.9} />
            {Array.from({ length: flakes }, (_, i) => {
              const x = win.x + 8 + ((i * 53) % Math.max(8, win.w - 16));
              const size = i % 3 === 0 ? 6 : 4;
              return (
                <rect
                  key={i}
                  className="ev-flake"
                  x={Math.round(x / 2) * 2}
                  y={win.y - 12}
                  width={size}
                  height={size}
                  fill="#fff"
                  style={{ animationDuration: `${6 + (i % 5) * 1.3}s`, animationDelay: `${-((i * 1.7) % 9)}s`, ['--drift' as string]: `${(i % 2 ? 1 : -1) * (6 + (i % 4) * 3)}px`, ['--fall' as string]: `${win.h + 24}px` }}
                />
              );
            })}
          </g>
          {/* snow on the window sill */}
          <rect x={win.x - 12} y={win.y + win.h - 2} width={win.w + 24} height={8} fill="#f8fafc" />
          <rect x={win.x - 4} y={win.y + win.h - 6} width={win.w + 8} height={4} fill="#f8fafc" />
        </>
      )}
      {lights && (
        <g>
          <path
            d={Array.from({ length: bulbs }, (_, i) => bulbAt(i)).map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y - 6}`).join(' ')}
            stroke="#1f3b2a"
            strokeWidth={3}
            fill="none"
            shapeRendering="auto"
          />
          {Array.from({ length: bulbs }, (_, i) => {
            const p = bulbAt(i);
            const c = colors[i % colors.length];
            return (
              <g key={i}>
                <circle className="ev-glow" cx={p.x + 4} cy={p.y + 4} r={18} fill={c} opacity={glow} shapeRendering="auto" style={{ animationDelay: `${-(i % 5) * 0.7}s`, ['--o' as string]: glow }} />
                <rect x={p.x + 1} y={p.y - 6} width={6} height={4} fill="#334155" />
                <rect x={p.x} y={p.y - 2} width={8} height={10} fill={c} />
                <rect x={p.x + 2} y={p.y} width={2} height={4} fill="#fff" opacity={0.6} />
              </g>
            );
          })}
        </g>
      )}
    </svg>
  );
});
