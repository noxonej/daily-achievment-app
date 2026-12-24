import { arrows, follow, keyMovement, panTravel, runGait } from './motion';
import { HomeShell } from './shells';
import { Roofs, RoomAir, WindowLight } from './WindowLight';
import { WindowTree } from './FocusTree';
import type { Growth } from './growth';
import { BookOpen, Check, ChevronsUp, Smile, Sunrise } from 'lucide-react';
import { EventLayer } from './EventLayer';
import { EchoTrophy } from './EchoTrophy';
import { activeEvent } from '../../lib/events';
import { cardReadToday } from '../../lib/curios';
import { useDaylight } from '../../lib/daylight';
import { PoseContext, WalkStepContext, type Pose } from '../../components/PixelAvatar';
import { CharacterSprite, HEADROOM, SPRITE_H, SPRITE_W } from '../char/CharacterSprite';
import { CLIPS, DESK_IN_MS, EMOTES, getUpMs, isEmote, type Base, type ClipName, type Seat } from '../char/anim';
import { DeskChair, SCOOT, type DeskChairApi } from './DeskChair';
import { SwivelChairArt, hasSwivel } from './swivel';
import { EmoteIcon, PixelStar } from './EmoteIcons';
import type { Character } from '../../lib/types';
import { RoomPets } from './RoomPets';
import { isReduced, remember, restSpots, useLife, type Life, type Moment, type RestSpot } from './life';
import { RARE_LINES, findEgg, ghostTonight, isElevenEleven, useCombo, type EggId } from './eggs';
import './eggs.css';
import { useBackToClose } from '../../lib/backstack';
import { todayKey } from '../../lib/date';
import { windowPanorama } from '../../lib/panorama';
import { L, Lf } from '../../lib/lang';
import './life.css';
import { Icon } from '../../components/Icon';
import { usePixelated } from '../px/pixelate';
import { memo, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { DecorSlot, PlacedDecor, WorldState } from '../../lib/types';
import { DECOR, DECOR_SLOTS, PROPERTIES, decorFor, type DecorItem } from '../catalog';
import { BEDS, DESKS, SEATS, TABLES, TECH, type DrawProps } from './furniture';
import { ART, COLLECTIBLES, LAMPS, LIGHTS, PLANTS, POSTERS, RUGS, SHELVES, WINDOWS, type Win } from './decor';
import { mix, shade, tint } from './paint';
import { boxOf, isMovable, itemOf, layoutOf, onWall, placeTransform, rectOf, windowRect as layoutWindowRect } from './layout';
import { fullPrefs, t } from '../../lib/prefs';
import { approach, moveWithCollision, solidsOf, steer, walkTarget, WALK_BOUNDS } from './collision';
import { CHAIR_SEAT_BOX, hotspots, isLit, lightKeys, loadSwitches, saveSwitches, water, windowLine, type Hotspot } from './interact';
import { useApp } from '../../store/AppContext';
import { contentText } from '../../lib/contentText';

/**
 * Your room (2026-11-14 World rebuild): a wide, lit room you look into like a stage set.
 * - Drag sideways to look around; tap anything to walk the camera up to it and change it.
 * - Real time of day: sun through the window by day, warm dusk, and at night the room is lit only
 *   by what you own (lamp, ceiling light, monitors, aquarium, neon...), so better things = nicer light.
 * - Little life: plants sway, clouds drift, screens flicker, fish swim, the cat breathes.
 * - Every item is its own model (src/world/room/furniture.tsx and decor.tsx).
 */
export const ROOM_W = 1200;
export const ROOM_H = 560;
/** The room is shown as pixel art at this size (3 scene units per pixel). */
const PX_W = 400;
const PX_H = Math.round((PX_W * ROOM_H) / ROOM_W);

export type TimeOfDay = 'day' | 'dusk' | 'night';

export function timeOfDay(d = new Date()): TimeOfDay {
  const h = d.getHours();
  return h >= 7 && h < 17 ? 'day' : h >= 17 && h < 20 ? 'dusk' : 'night';
}

export function windowRect(tier: number): Win {
  return layoutWindowRect(tier);
}

/** Draw one item of a slot (also used for shop thumbnails). */
export function SlotArt({ item, night, trophies = 0, books = 0, win }: { item: DecorItem; night: boolean; trophies?: number; books?: number; win: Win }) {
  const p: DrawProps = { c: item.color ?? '#8b8f98', a: item.accent ?? shade(item.color ?? '#8b8f98', 0.4), night };
  const m = item.model;
  switch (item.slot) {
    case 'bed':
      return <>{BEDS[m]?.(p)}</>;
    case 'seat':
      return <>{SEATS[m]?.(p)}</>;
    case 'chair':
      // One drawing for every angle (swivel.tsx, 2026-12-06): the room, the shop and the turning chair match.
      return <SwivelChairArt item={item} />;
    case 'desk':
      return <>{DESKS[m]?.(p)}</>;
    case 'tech':
      return <>{TECH[m]?.(p)}</>;
    case 'table':
      return <>{TABLES[m]?.(p)}</>;
    case 'poster':
      return <>{POSTERS[m]?.(p)}</>;
    case 'art':
      return <>{ART[m]?.(p)}</>;
    case 'shelf':
      return <>{SHELVES[m]?.({ ...p, trophies, books })}</>;
    case 'window':
      return <>{WINDOWS[m]?.({ ...p, win })}</>;
    case 'light':
      return <>{LIGHTS[m]?.(p)}</>;
    case 'lamp':
      return <>{LAMPS[m]?.(p)}</>;
    case 'plant':
      return <>{PLANTS[m]?.(p)}</>;
    case 'rug':
      return <>{RUGS[m]?.(p)}</>;
    case 'collectible':
      return <>{COLLECTIBLES[m]?.(p)}</>;
    default:
      return null;
  }
}

/** Shared gradients every room drawing uses. */
export function RoomDefs() {
  return (
    <defs>
      <radialGradient id="rsh">
        <stop offset="0" stopColor="#000" stopOpacity="0.9" />
        <stop offset="1" stopColor="#000" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="ledfall" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="currentColor" stopOpacity="0.6" />
        <stop offset="1" stopColor="currentColor" stopOpacity="0" />
      </linearGradient>
      <radialGradient id="glow">
        <stop offset="0" stopColor="#fff" stopOpacity="1" />
        <stop offset="0.4" stopColor="#fff" stopOpacity="0.35" />
        <stop offset="1" stopColor="#fff" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="aoWall" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#000" stopOpacity="0" />
        <stop offset="1" stopColor="#000" stopOpacity="0.28" />
      </linearGradient>
      <linearGradient id="aoFloor" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#000" stopOpacity="0.35" />
        <stop offset="1" stopColor="#000" stopOpacity="0" />
      </linearGradient>
      <radialGradient id="vignette" cx="0.5" cy="0.45" r="0.75">
        <stop offset="0.55" stopColor="#000" stopOpacity="0" />
        <stop offset="1" stopColor="#000" stopOpacity="0.45" />
      </radialGradient>
    </defs>
  );
}

/** Which slots light the room at night, and where the light comes from. */
function lightsFor(get: (s: DecorSlot) => DecorItem, win: Win, layout: PlacedDecor[], lit: Set<string>, dark: boolean): Array<{ x: number; y: number; r: number; color: string; o: number }> {
  const out: Array<{ x: number; y: number; r: number; color: string; o: number }> = [];
  // Lamps and the ceiling light shine when they are switched on (2026-12-01); everything else
  // that glows (screens, neon, the aquarium, moonlight) only shows in the evening and at night.
  // Decorations that glow light up wherever you put them (offset from their old spot).
  for (const p of layout) {
    const item = itemOf(p);
    if (!item) continue;
    const [rx, ry] = rectOf(item.slot);
    const at = (x: number, y: number, r: number, color: string, o: number) => out.push({ x: x - rx + p.x, y: y - ry + p.y, r, color, o });
    if (item.slot === 'lamp' && lit.has(p.uid)) {
      if (item.model === 'arc') at(490, 240, 210, '#ffcf8a', 0.75);
      else if (item.model === 'tube') at(376, 340, 170, item.color ?? '#7cc7ff', 0.6);
      else if (item.model !== 'none') at(376, 300, 190, '#ffcf8a', 0.75);
    }
    if (!dark) continue;
    if (item.slot === 'art' && item.model === 'neon') at(790, 168, 120, item.color ?? '#7cc7ff', 0.6);
    if (item.slot === 'collectible' && item.model === 'aquarium') at(1154, 356, 120, '#67e8f9', 0.5);
    if (item.slot === 'collectible' && item.model === 'arcade') at(1152, 330, 120, '#93c5fd', 0.5);
    if (item.slot === 'shelf' && item.model === 'glass') at(990, 150, 130, '#fff1cf', 0.45);
  }
  const light = lit.has('light') ? get('light') : { model: 'none', color: undefined };
  if (light.model === 'bulb') out.push({ x: 600, y: 110, r: 300, color: '#ffe2a8', o: 0.45 });
  if (light.model === 'pendant') out.push({ x: 600, y: 160, r: 320, color: '#ffe2a8', o: 0.55 });
  if (light.model === 'chandelier') out.push({ x: 600, y: 140, r: 420, color: '#fff1cf', o: 0.7 });
  if (light.model === 'track') [360, 520, 680, 840].forEach((x) => out.push({ x, y: 160, r: 150, color: '#fff1cf', o: 0.45 }));
  if (light.model === 'fairy') [150, 330, 510, 690].forEach((x) => out.push({ x, y: 70, r: 140, color: '#ffd27a', o: 0.4 }));
  if (light.model === 'led') out.push({ x: 600, y: 30, r: 520, color: light.color ?? '#ffb36b', o: 0.35 });
  if (!dark) return out.sort((a, b) => b.o - a.o).slice(0, 14);
  const tech = get('tech');
  if (tech.model !== 'none' && tech.model !== 'laptop') out.push({ x: 990, y: 295, r: 170, color: '#8fb8ff', o: 0.55 });
  if (tech.model === 'laptop') out.push({ x: 990, y: 315, r: 110, color: '#8fb8ff', o: 0.45 });
  const desk = get('desk');
  if (desk.model === 'gaming') out.push({ x: 990, y: 370, r: 140, color: desk.accent ?? '#7cc7ff', o: 0.35 });
  // Moonlight through the window.
  out.push({ x: win.x + win.w / 2, y: win.y + win.h, r: win.w, color: '#9fb4ff', o: 0.18 });
  // Too many glowing things would be slow to draw: keep the brightest 14.
  return out.sort((a, b) => b.o - a.o).slice(0, 14);
}

/* ---------------------------------------------------------------- wall, floor, window */

function Wall({ item }: { item: DecorItem }) {
  const c = item.color ?? '#e9dcc9';
  const m = item.model;
  return (
    <g>
      <rect x={0} y={0} width={ROOM_W} height={400} fill={c} />
      <rect x={0} y={0} width={ROOM_W} height={400} fill="url(#aoWall)" opacity={0.6} />
      {m === 'brick' && (
        <g stroke={mix(c, '#000', 0.28)} strokeWidth={1.2} opacity={0.55}>
          {Array.from({ length: 27 }, (_, r) => (
            <g key={r}>
              <line x1={0} y1={30 + r * 14} x2={ROOM_W} y2={30 + r * 14} />
              {Array.from({ length: 31 }, (_, i) => (
                <line key={i} x1={i * 40 + (r % 2 ? 20 : 0)} y1={30 + r * 14} x2={i * 40 + (r % 2 ? 20 : 0)} y2={44 + r * 14} />
              ))}
            </g>
          ))}
        </g>
      )}
      {m === 'panels' && (
        <g>
          {Array.from({ length: 41 }, (_, i) => (
            <rect key={i} x={i * 30} y={0} width={2} height={400} fill={shade(c, 0.25)} opacity={0.6} />
          ))}
          <rect x={0} y={240} width={ROOM_W} height={6} fill={shade(c, 0.3)} />
        </g>
      )}
      {m === 'concrete' && (
        <g>
          {Array.from({ length: 4 }, (_, r) => (
            <line key={r} x1={0} y1={30 + r * 92} x2={ROOM_W} y2={30 + r * 92} stroke={shade(c, 0.12)} strokeWidth={1} />
          ))}
          {Array.from({ length: 48 }, (_, i) => (
            <circle key={i} cx={(i % 12) * 100 + 50} cy={76 + Math.floor(i / 12) * 92} r={3} fill={shade(c, 0.2)} opacity={0.6} />
          ))}
        </g>
      )}
      {m === 'acoustic' && (
        <g>
          {Array.from({ length: 6 }, (_, r) =>
            Array.from({ length: 24 }, (_, i) => (
              <rect key={`${r}${i}`} x={i * 50 + 2} y={36 + r * 60} width={46} height={56} rx={3} fill={(i + r) % 2 ? tint(c, 0.06) : shade(c, 0.1)} />
            )),
          )}
        </g>
      )}
      {m === 'subway' && (
        // Subway tiles (2026-12-07): small white bricks with light grout.
        <g stroke={shade(c, 0.14)} strokeWidth={1} opacity={0.85}>
          {Array.from({ length: 30 }, (_, r) => (
            <g key={r}>
              <line x1={0} y1={30 + r * 12} x2={ROOM_W} y2={30 + r * 12} />
              {Array.from({ length: 41 }, (_, i) => (
                <line key={i} x1={i * 30 + (r % 2 ? 15 : 0)} y1={30 + r * 12} x2={i * 30 + (r % 2 ? 15 : 0)} y2={42 + r * 12} />
              ))}
            </g>
          ))}
        </g>
      )}
      {/* ceiling band and crown moulding */}
      <rect x={0} y={0} width={ROOM_W} height={26} fill={shade(c, 0.35)} />
      <rect x={0} y={26} width={ROOM_W} height={4} fill={tint(c, 0.25)} />
      {/* skirting */}
      <rect x={0} y={390} width={ROOM_W} height={12} fill={tint(c, 0.35)} />
      <rect x={0} y={400} width={ROOM_W} height={2} fill={shade(c, 0.3)} />
      {/* corners give depth */}
      <path d="M0 0 L36 26 V402 L0 430 Z" fill={shade(c, 0.22)} />
      <path d={`M${ROOM_W} 0 L${ROOM_W - 36} 26 V402 L${ROOM_W} 430 Z`} fill={shade(c, 0.18)} />
    </g>
  );
}

function Floor({ item }: { item: DecorItem }) {
  const c = item.color ?? '#c9a479';
  const m = item.model;
  const px = (x: number, t: number) => 600 + (x - 600) * (1 + t * 0.45);
  const yAt = (t: number) => 402 + 158 * t;
  return (
    <g>
      <path d={`M36 402 H${ROOM_W - 36} L${ROOM_W} 430 V${ROOM_H} H0 V430 Z`} fill={c} />
      {(m === 'planks' || m === 'herring') && (
        <g stroke={shade(c, 0.22)} strokeWidth={1.3} opacity={0.75}>
          {Array.from({ length: 27 }, (_, i) => {
            const x = -100 + i * 52;
            return <line key={i} x1={x} y1={402} x2={px(x, 1)} y2={ROOM_H} />;
          })}
          {[0.12, 0.27, 0.45, 0.66, 0.9].map((t, r) =>
            Array.from({ length: 26 }, (_, i) => {
              const x = -100 + i * 52 + (r % 2 ? 26 : 0);
              return <line key={`${r}${i}`} x1={px(x, t)} y1={yAt(t)} x2={px(x + 52, t)} y2={yAt(t)} opacity={(i + r) % 3 ? 0.5 : 0} />;
            }),
          )}
        </g>
      )}
      {m === 'herring' &&
        [0.06, 0.2, 0.36, 0.55, 0.78].map((t, r) => (
          <g key={r} stroke={tint(c, 0.12)} strokeWidth={1}>
            {Array.from({ length: 26 }, (_, i) => {
              const x = -100 + i * 52;
              return <line key={i} x1={px(x, t)} y1={yAt(t)} x2={px(x + 26, t + 0.06)} y2={yAt(t + 0.06)} />;
            })}
          </g>
        ))}
      {m === 'tiles' && (
        <g stroke={shade(c, 0.2)} strokeWidth={1.2} opacity={0.7}>
          {Array.from({ length: 17 }, (_, i) => {
            const x = -200 + i * 100;
            return <line key={i} x1={x} y1={402} x2={px(x, 1)} y2={ROOM_H} />;
          })}
          {[0.16, 0.36, 0.6, 0.88].map((t) => (
            <line key={t} x1={0} y1={yAt(t)} x2={ROOM_W} y2={yAt(t)} />
          ))}
        </g>
      )}
      {m === 'checker' && (
        // Checkerboard tiles (2026-12-07), in the floor's perspective.
        <g>
          {[0, 0.16, 0.36, 0.6, 0.88].map((t0, r, ts) => {
            const t1 = ts[r + 1] ?? 1;
            return Array.from({ length: 17 }, (_, i) => {
              if ((i + r) % 2) return null;
              const x = -200 + i * 100;
              return <path key={`${r}-${i}`} d={`M${px(x, t0)} ${yAt(t0)} L${px(x + 100, t0)} ${yAt(t0)} L${px(x + 100, t1)} ${yAt(t1)} L${px(x, t1)} ${yAt(t1)} Z`} fill={item.accent ?? shade(c, 0.6)} />;
            });
          })}
        </g>
      )}
      {m === 'carpet' &&
        Array.from({ length: 140 }, (_, i) => <circle key={i} cx={(i * 97) % ROOM_W} cy={410 + ((i * 53) % 150)} r={1.4} fill={tint(c, 0.15)} opacity={0.5} />)}
      {m === 'flat' && <path d={`M36 402 H${ROOM_W - 36} L${ROOM_W} 470 H0 Z`} fill="#fff" opacity={0.06} />}
      {/* soft shadow where floor meets wall */}
      <rect x={0} y={402} width={ROOM_W} height={40} fill="url(#aoFloor)" />
    </g>
  );
}

function WindowView({ view, time, win }: { view: string; time: TimeOfDay; win: Win }) {
  const { x, y, w, h } = win;
  const base = y + h;
  const night = time === 'night';
  const dusk = time === 'dusk';
  const sky = night ? ['#101941', '#475d96'] : dusk ? ['#624575', '#ffaf76'] : ['#5bb1e3', '#deeff4'];
  const far = night ? '#1a2244' : dusk ? '#6b4a6e' : '#9cb7cc';
  const near = night ? '#10162e' : dusk ? '#4a3150' : '#6f8ea8';
  return (
    <g>
      <defs>
        <linearGradient id="winsky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={sky[0]} />
          <stop offset={dusk ? '.56' : '.84'} stopColor={sky[1]} />
        </linearGradient>
      </defs>
      <rect x={x} y={y} width={w} height={h} fill="url(#winsky)" />
      {night && Array.from({ length: 18 }, (_, i) => <circle key={i} cx={x + ((i * 37) % w)} cy={y + ((i * 23) % (h * 0.45))} r={1.1} fill="#fff" opacity={0.8} className={i % 3 ? '' : 'room-twinkle'} />)}
      {time === 'day' && <circle cx={x + w * 0.78} cy={y + h * 0.2} r={14} fill="#fff6d6" />}
      {dusk && <circle cx={x + w * 0.83} cy={y + h * 0.27} r={16} fill="#ffe59e" />}
      {night && <circle cx={x + w * 0.74} cy={y + h * 0.2} r={11} fill="#f3f0e0" />}
      {!night && (
        <g className="room-clouds" opacity={dusk ? 0.5 : 0.9}>
          <path d={`M${x + 20} ${y + 44} q10 -14 26 -6 q10 -12 24 0 q14 0 12 10 h-62 Z`} fill="#fff" />
          <path d={`M${x + w * 0.55} ${y + 70} q8 -10 20 -4 q8 -10 18 0 q10 0 9 8 h-47 Z`} fill="#fff" opacity={0.8} />
        </g>
      )}
      {(view === 'sea' || view === 'cliffs') && (
        <g>
          <rect x={x} y={y + h * 0.6} width={w} height={h * 0.4} fill={night ? '#0c1838' : dusk ? '#b2626a' : '#2f86c2'} />
          {[0.68, 0.78, 0.9].map((f) => (
            <line key={f} x1={x + 8} y1={y + h * f} x2={x + w - 8} y2={y + h * f} stroke="#fff" strokeOpacity={0.25} strokeDasharray="14 10" className="room-waves" />
          ))}
          {view === 'cliffs' && <path d={`M${x} ${y + h * 0.5} L${x + w * 0.2} ${y + h * 0.56} L${x + w * 0.28} ${base} H${x} Z`} fill={near} />}
        </g>
      )}
      {(view === 'garden' || view === 'hills' || view === 'park') && (
        <g>
          <path d={`M${x} ${base - h * 0.34} Q${x + w * 0.3} ${base - h * 0.52} ${x + w * 0.6} ${base - h * 0.38} T${x + w} ${base - h * 0.42} V${base} H${x} Z`} fill={night ? '#16241f' : dusk ? '#5d4a4a' : '#86b67e'} />
          <path d={`M${x} ${base - h * 0.16} Q${x + w * 0.5} ${base - h * 0.32} ${x + w} ${base - h * 0.2} V${base} H${x} Z`} fill={night ? '#0f1a16' : dusk ? '#3e3438' : '#5d9459'} />
          {[0.16, 0.42, 0.74].map((f) => (
            <g key={f}>
              <rect x={x + w * f - 2} y={base - h * 0.3} width={4} height={h * 0.14} fill="#5a3e2b" />
              <circle cx={x + w * f} cy={base - h * 0.32} r={view === 'park' ? 14 : 11} fill={night ? '#183025' : '#3f7f45'} />
            </g>
          ))}
        </g>
      )}
      {(view === 'forest' || view === 'snow') && (
        <g>
          {view === 'snow' && (
            <>
              <path d={`M${x} ${base - h * 0.3} L${x + w * 0.25} ${y + h * 0.3} L${x + w * 0.45} ${base - h * 0.4} L${x + w * 0.7} ${y + h * 0.22} L${x + w} ${base - h * 0.35} V${base} H${x} Z`} fill={night ? '#3b4a6b' : '#c9d6e8'} />
              <path d={`M${x + w * 0.19} ${y + h * 0.4} L${x + w * 0.25} ${y + h * 0.3} L${x + w * 0.31} ${y + h * 0.4} Z M${x + w * 0.63} ${y + h * 0.33} L${x + w * 0.7} ${y + h * 0.22} L${x + w * 0.77} ${y + h * 0.33} Z`} fill="#fff" />
              <rect x={x} y={base - h * 0.14} width={w} height={h * 0.14} fill={night ? '#c7d2e6' : '#f4f7fb'} />
            </>
          )}
          {view === 'forest' && <rect x={x} y={base - h * 0.16} width={w} height={h * 0.16} fill={night ? '#122018' : '#4f7d3f'} />}
          {[0.08, 0.22, 0.38, 0.55, 0.7, 0.86].map((f, i) => {
            const tx = x + w * f;
            const th = h * (0.32 + (i % 3) * 0.08);
            const leaf = night ? '#0f2a1d' : view === 'snow' ? '#2f5d46' : i % 2 ? '#2f6b3a' : '#3d7f45';
            return (
              <g key={f}>
                <rect x={tx - 2} y={base - h * 0.1} width={4} height={h * 0.08} fill="#5a3e2b" />
                <path d={`M${tx} ${base - h * 0.1 - th} L${tx + 16} ${base - h * 0.1} H${tx - 16} Z`} fill={leaf} />
                {view === 'snow' && <path d={`M${tx} ${base - h * 0.1 - th} L${tx + 6} ${base - h * 0.1 - th * 0.62} H${tx - 6} Z`} fill="#fff" />}
              </g>
            );
          })}
        </g>
      )}
      {view === 'beach' && (
        <g>
          <rect x={x} y={y + h * 0.55} width={w} height={h * 0.25} fill={night ? '#0c1838' : dusk ? '#b2626a' : '#38a3d1'} />
          <path d={`M${x} ${base - h * 0.2} Q${x + w * 0.5} ${base - h * 0.28} ${x + w} ${base - h * 0.2} V${base} H${x} Z`} fill={night ? '#8a7a5a' : '#f2d9a0'} />
          <path d={`M${x + w * 0.78} ${base - h * 0.22} Q${x + w * 0.74} ${base - h * 0.45} ${x + w * 0.8} ${base - h * 0.62}`} stroke="#8b5a2b" strokeWidth={5} fill="none" />
          {[-1, -0.4, 0.4, 1].map((d) => (
            <path key={d} d={`M${x + w * 0.8} ${base - h * 0.62} q${d * 22} -6 ${d * 34} 10`} stroke={night ? '#173b26' : '#2f9a4a'} strokeWidth={6} fill="none" strokeLinecap="round" />
          ))}
          <line x1={x + 8} y1={y + h * 0.66} x2={x + w - 8} y2={y + h * 0.66} stroke="#fff" strokeOpacity={0.35} strokeDasharray="14 10" />
        </g>
      )}
      {view === 'jungle' && (
        <g>
          {[0.1, 0.3, 0.5, 0.72, 0.9].map((f, i) => (
            <g key={f}>
              <circle cx={x + w * f} cy={base - h * (0.25 + (i % 2) * 0.12)} r={h * 0.2} fill={night ? '#0e2418' : i % 2 ? '#2e8b47' : '#3fa45a'} />
              <circle cx={x + w * f + 14} cy={base - h * 0.12} r={h * 0.16} fill={night ? '#0b1d13' : '#24703a'} />
            </g>
          ))}
          {!night && (
            <g>
              <circle cx={x + w * 0.62} cy={y + h * 0.42} r={6} fill="#e11d48" />
              <path d={`M${x + w * 0.62} ${y + h * 0.46} l3 12`} stroke="#2563eb" strokeWidth={4} />
              <circle cx={x + w * 0.62 - 3} cy={y + h * 0.415} r={1.4} fill="#111" />
            </g>
          )}
        </g>
      )}
      {view === 'space' && (
        <g>
          <rect x={x} y={y} width={w} height={h} fill="#05060f" />
          {Array.from({ length: 24 }, (_, i) => (
            <circle key={i} cx={x + ((i * 41) % w)} cy={y + ((i * 29) % (h * 0.7))} r={1.1} fill="#fff" opacity={0.85} />
          ))}
          <circle cx={x + w * 0.3} cy={y + h * 0.32} r={h * 0.13} fill="#2f7de1" />
          <path d={`M${x + w * 0.27} ${y + h * 0.24} q10 4 6 12 q-8 2 -10 -4 Z M${x + w * 0.31} ${y + h * 0.34} q8 2 10 8 q-8 4 -12 -2 Z`} fill="#3fae5a" />
          <path d={`M${x} ${base - h * 0.2} Q${x + w * 0.4} ${base - h * 0.3} ${x + w} ${base - h * 0.22} V${base} H${x} Z`} fill="#9a9aa3" />
          {[0.2, 0.55, 0.8].map((f) => (
            <ellipse key={f} cx={x + w * f} cy={base - h * 0.1} rx={12} ry={4} fill="#6b6b74" />
          ))}
        </g>
      )}
      {view === 'city' && w <= 208 && <Roofs win={win} time={time} />}
      {(view === 'city' && w > 208 || view === 'skyline') &&
        Array.from({ length: 10 }, (_, i) => {
          const bw = w / 10;
          const bh = h * (0.22 + (((i * 53) % 7) / 7) * (view === 'skyline' ? 0.58 : 0.34));
          const bx = x + i * bw;
          return (
            <g key={i}>
              <rect x={bx} y={base - bh} width={bw - 3} height={bh} fill={i % 2 ? far : near} />
              {Array.from({ length: Math.floor(bh / 12) }, (_, r) => (
                <rect key={r} x={bx + 3 + ((r * 5) % Math.max(1, bw - 9))} y={base - bh + 5 + r * 12} width={4} height={5} fill={night ? '#ffd27a' : '#cfe3f3'} opacity={night ? ((r + i) % 3 ? 0.9 : 0.25) : 0.35} />
              ))}
            </g>
          );
        })}
    </g>
  );
}

function WindowFrame({ win, tier }: { win: Win; tier: number }) {
  const { x, y, w, h } = win;
  return (
    <g>
      <rect x={x - 8} y={y - 8} width={w + 16} height={h + 16} rx={4} fill="none" stroke="#573d33" strokeWidth={8} opacity={0.6} />
      <path d={`M${x+4} ${y+4}h${w-8}v7H${x+10}v${h-14}h-6Z`} fill="#243858" opacity=".36" />
      <rect x={x} y={y} width={w} height={h} rx={3} fill="none" stroke="#f6f1ea" strokeWidth={8} />
      <line x1={x + w / 2} y1={y} x2={x + w / 2} y2={y + h} stroke="#f6f1ea" strokeWidth={5} />
      {tier < 6 && <line x1={x} y1={y + h * 0.42} x2={x + w} y2={y + h * 0.42} stroke="#f6f1ea" strokeWidth={4} />}
      {tier < 6 && <>
        <rect x={x - 7} y={y + h + 11} width={w + 20} height={18} fill="#563745" opacity=".18" />
        <rect x={x - 10} y={y + h + 8} width={w + 20} height={9} fill="#80533f" />
        <rect x={x - 14} y={y + h + 2} width={w + 28} height={8} rx={2} fill="#ffe0ad" />
      </>}
      <path d={`M${x + 6} ${y + 6} L${x + w * 0.3} ${y + 6} L${x + 6} ${y + h * 0.5} Z`} fill="#fff" opacity={0.12} />
    </g>
  );
}

/* ---------------------------------------------------------------- the scene */

export interface RoomProps {
  /** Show the walk buttons so you can move your character around the room. */
  walkable?: boolean;
  windowChapter?: number;
  echo?: { wins: number; won: boolean };
  tree?: Growth;
  world: WorldState;
  trophies: number;
  books: number;
  /** Slot the camera is looking at (null = whole room). */
  focus: DecorSlot | null;
  onTapSlot?: (slot: DecorSlot) => void;
  /** Show the tap pins on every spot. */
  editing?: boolean;
  /** Slot that just got something new (plays the drop-in). */
  dropped?: Dropped | null;
  /** The character, stood on the rug. */
  children?: ReactNode;
  /** Forced time of day (screenshots, previews). */
  time?: TimeOfDay;
  /** Decorating mode (2026-11-27): no walking; `overlay` (inside the camera, room-scaled) handles moving things. */
  decorating?: boolean;
  overlay?: ReactNode;
  /** Tap a decoration in the room (outside decorating mode). */
  onTapPlaced?: (uid: string) => void;
  /** A decoration left out of the picture (it is being moved). */
  hide?: string;
  /** Glide the camera to this room x (the decoration you picked up). */
  lookAt?: number | null;
  /** Pets that live in your home (the one you take along walks with your character). */
  pets?: Array<{ id: string; name: string }>;
  onTapPet?: (id: string) => void;
  /** Quests finished today: the character cheers once when this went up since your last visit. */
  cheer?: number;
  /**
   * Living in your home (2026-12-01): taps do everyday things (sleep, sit, switch lamps, water plants,
   * use the desk, look outside) and never change or buy anything. Changing things is Edit home mode.
   */
  live?: boolean;
  /** The desk was used: show today's discovery. */
  onUseDesk?: () => void;
  /** Today's hidden curio on the floor (live mode): walk up to it to pick it up. */
  curio?: { x: number; y: number; name: string; node: ReactNode } | null;
  onFindCurio?: () => void;
  /** The animated character (2026-11-27). Without it, `children` is shown as a still picture. */
  character?: { look: Partial<Character>; mood?: number };
}

/** The character's width in room units (overhaul 2026-11-30: 5.6 units per sprite pixel, was 7: more room around it). */
export const CHAR_W = 180;
/** Walking and running speed, room units per second (matched to the stride of each loop). */
const WALK_SPEED = 250;
const RUN_SPEED = 440;

/** Something that was just placed or bought (plays the drop-in); uid = a decoration in the layout. */
export type Dropped = { slot: DecorSlot; key: number; uid?: string; /** A whole new home. */ whole?: boolean };

/** One decoration drawn on its own, as pixel art like the room (decorating ghost, purchase reveal). */
export function ItemArt({ itemId, tier }: { itemId: string; tier: number }) {
  const item = itemOf({ id: itemId });
  const ref = useRef<SVGSVGElement>(null);
  const [x, y, w, h] = item ? rectOf(item.slot) : [0, 0, 10, 10];
  const pixels = usePixelated(ref, `ghost|${itemId}|${tier}`, Math.max(8, Math.round(w / 3)), Math.max(8, Math.round(h / 3)));
  if (!item) return null;
  const win = windowRect(tier);
  return (
    <>
      <svg ref={ref} viewBox={`${x} ${y} ${w} ${h}`} preserveAspectRatio="none" className="absolute inset-0 w-full h-full" style={{ opacity: pixels ? 0 : 1 }} aria-hidden="true">
        <RoomDefs />
        <SlotArt item={item} night={false} win={win} trophies={3} books={6} />
      </svg>
      {pixels && <img src={pixels} alt="" aria-hidden="true" className="px-art absolute inset-0 w-full h-full" draggable={false} />}
    </>
  );
}

/**
 * A new thing materialising in its real spot (2026-11-27, replaces the gift box): it builds up
 * row by row from the floor behind a bright scan line, in a beam of light, with a few pixel
 * sparks, then settles into the room picture.
 */
function Materialise({ itemId, box, tier, phase }: { itemId: string; box: [number, number, number, number]; tier: number; phase: 'build' | 'settle' }) {
  const [x, y, w, h] = box;
  return (
    <div className={`mat-wrap absolute pointer-events-none is-${phase}`} style={{ left: `${(x / ROOM_W) * 100}%`, top: `${(y / ROOM_H) * 100}%`, width: `${(w / ROOM_W) * 100}%`, height: `${(h / ROOM_H) * 100}%` }} aria-hidden="true">
      <span className="mat-beam" />
      <div className="mat-art absolute inset-0">
        <ItemArt itemId={itemId} tier={tier} />
      </div>
      <span className="mat-scan" />
      {[8, 30, 52, 74, 92, 20, 64].map((l, i) => (
        <span key={i} className="mat-spark" style={{ left: `${l}%`, top: `${[18, 70, 8, 56, 26, 44, 90][i]}%`, animationDelay: `${0.55 + i * 0.08}s` }} />
      ))}
    </div>
  );
}

const CAMERA_EASE = 'transform 0.7s cubic-bezier(.22,.9,.24,1)';


const ORDER: DecorSlot[] = ['light', 'poster', 'art', 'shelf', 'rug', 'bed', 'lamp', 'seat', 'plant', 'table', 'desk', 'tech', 'chair', 'collectible'];

/** A home with nothing in it yet: its walls, window, view, floor and architecture (Homes list + preview). */
export function HomeThumb({ id, className = '' }: { id: string; className?: string }) {
  const property = PROPERTIES.find((p) => p.id === id) ?? PROPERTIES[0];
  const win = windowRect(property.tier);
  const ref = useRef<SVGSVGElement>(null);
  const pixels = usePixelated(ref, `thumb|${id}`, 150, 70);
  const wall = DECOR.find((d) => d.id === property.wall)!;
  const floor = DECOR.find((d) => d.id === property.floor)!;
  return (
    <div className={`relative overflow-hidden ${className}`}>
      <svg ref={ref} viewBox={`0 0 ${ROOM_W} ${ROOM_H}`} preserveAspectRatio="xMidYMid slice" className="absolute inset-0 w-full h-full" style={{ opacity: pixels ? 0 : 1 }} aria-hidden="true">
        <RoomDefs />
        <Wall item={wall} />
        <g clipPath={`url(#tclip-${id})`}>
          <clipPath id={`tclip-${id}`}>
            <rect x={win.x} y={win.y} width={win.w} height={win.h} rx={3} />
          </clipPath>
          <WindowView view={property.view} time="day" win={win} />
        </g>
        <WindowFrame win={win} tier={property.tier} />
        <Floor item={floor} />
        <HomeShell id={property.id} />
      </svg>
      {pixels && <img src={pixels} alt="" aria-hidden="true" className="px-art absolute inset-0 w-full h-full object-cover" draggable={false} />}
    </div>
  );
}

export function Room({ walkable = false, windowChapter, echo, tree, world, trophies, books, focus, onTapSlot, editing = false, dropped = null, children, time: forced, decorating = false, overlay, onTapPlaced, hide, lookAt = null, pets = [], onTapPet, cheer = 0, character, live = false, onUseDesk, curio = null, onFindCurio }: RoomProps) {
  const placing = decorating;
  // Overhaul stage 3: live day and night from the phone's time (lib/daylight.ts), updated every minute.
  const light = useDaylight(forced);
  const season = activeEvent();
  const win = useMemo(() => windowRect((PROPERTIES.find(p => p.id === world.property) ?? PROPERTIES[0]).tier), [world.property]);
  const time = light.art;
  const night = time === 'night';

  /* camera */
  const viewport = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 360, h: 360 });
  const [pan, setPan] = useState<number | null>(null);
  /* walking (2026-11-17): your character can walk left/right and a little forward/back */
  const [pos, setPos] = useState({ x: 608, y: 532 });
  const [facing, setFacing] = useState<1 | -1>(1);
  const [moving, setMoving] = useState(false);
  const [running, setRunning] = useState(false);
  const runRef = useRef(false);
  const [jump, setJump] = useState<{ name: ClipName; key: number } | null>(null);
  const held = useRef<{ dx: number; dy: number; run?: boolean; keyboard?: boolean; to?: { x: number; y: number }; arrive?: () => void; stuck?: number } | null>(null);
  const walkRaf = useRef(0);
  const deskTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [destination, setDestination] = useState<{ x: number; y: number } | null>(null);
  /* daily life (2026-11-24): sit, sleep, small idle moments and reactions (see life.ts) */
  const spots = useMemo(() => restSpots((sl) => decorFor(world, sl)), [world]);
  const [rest, setRest] = useState<RestSpot | null>(() =>
    walkable && night && !remember('session', 'squzo-room-awake') ? spots.find((sp) => sp.kind === 'bed') ?? null : null,
  );
  // The keyboard handler is set up once, so it reads these through refs (never a stale value).
  const restRef = useRef(rest);
  restRef.current = rest;
  const spotsRef = useRef(spots);
  spotsRef.current = spots;
  // Solid furniture on the floor strip; recomputed whenever the room (or its layout) changes.
  const solids = useMemo(() => solidsOf(world), [world]);
  const solidsRef = useRef(solids);
  solidsRef.current = solids;
  // Today's curio: picked up by walking close (checked every walking frame, once per spot).
  const curioRef = useRef(curio);
  curioRef.current = live ? curio : null;
  const onFindRef = useRef(onFindCurio);
  onFindRef.current = onFindCurio;
  const takenRef = useRef<string | null>(null);
  // Lamps you switch (on or off) stay that way for the rest of the day; otherwise they come on at dusk.
  const [switches, setSwitches] = useState(() => loadSwitches(todayKey()));
  const litKeys = useMemo(() => lightKeys(world).filter((k) => isLit(k, switches, time !== 'day')).join(','), [world, switches, time]);
  const hots = useMemo(() => (live ? hotspots(world, windowRect((PROPERTIES.find((p) => p.id === world.property) ?? PROPERTIES[0]).tier)) : []), [live, world]);
  const desk = hots.find((h) => h.kind === 'desk');
  // At a desk the chair means work: sit facing the computer (2026-12-06).
  const lifeState: Life = rest ? (rest.kind === 'bed' ? 'sleep' : rest.desk && character ? 'desk' : 'sit') : 'stand';
  // The desk chair turns (PC rework 2026-12-06): in a room you live in, it is drawn on its own
  // (DeskChair) so it can swivel with you; everywhere else it is part of the room picture.
  const chairItem = decorFor(world, 'chair');
  const swivel = walkable && !!character && hasSwivel(chairItem);
  const chairApi = useRef<DeskChairApi>(null);
  /**
   * Sitting down or getting up on a sofa or chair: where on the floor the character stands and
   * which seat. While it is set, the character's position comes from the sprite's own timeline
   * (onSeat), not from CSS transitions, so body, chair and position move as one.
   */
  const seatPath = useRef<{ floor: { x: number; y: number }; spot: RestSpot } | null>(null);
  const lastSeat = useRef<Seat>({ a: 0, g: 0, s: 0 });
  // Easter eggs (eggs.ts): a found one says "Secret found! n/7" right after its own moment.
  const playRef = useRef<(m: Omit<Moment, 'key'>) => void>(() => {});
  const eggTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const egg = (id: EggId, m: Omit<Moment, 'key'>) => {
    playRef.current(m);
    const line = findEgg(id);
    if (eggTimer.current) clearTimeout(eggTimer.current);
    if (line) eggTimer.current = setTimeout(() => playRef.current({ kind: 'cheer', face: 'starstruck', say: `🥚 ${line}`, ms: 2200 }), m.ms);
  };
  const eggRef = useRef(egg);
  eggRef.current = egg;
  useEffect(() => () => void (eggTimer.current && clearTimeout(eggTimer.current)), []);
  const combo = useCombo(1300);
  const [disco, setDisco] = useState(0);
  const [star, setStar] = useState(0);
  const [ghost, setGhost] = useState(() => walkable && live && ghostTonight(new Date().getHours()));
  useEffect(() => {
    if (!disco) return;
    const id = setTimeout(() => setDisco(0), 4200);
    return () => clearTimeout(id);
  }, [disco]);
  useEffect(() => {
    if (!star) return;
    const id = setTimeout(() => setStar(0), 1800);
    return () => clearTimeout(id);
  }, [star]);
  const rareMoment = useMemo(
    () => () => {
      const [en, lt] = RARE_LINES[Math.floor(Math.random() * RARE_LINES.length)];
      const m: Omit<Moment, 'key'> = { kind: 'shrug', face: 'sideeye', say: L(en, lt), ms: 2600 };
      const line = findEgg('rare');
      if (line) setTimeout(() => playRef.current({ kind: 'cheer', face: 'starstruck', say: `🥚 ${line}`, ms: 2200 }), m.ms);
      return m;
    },
    [],
  );
  const { moment, play, poke, tap, clear } = useLife(lifeState, walkable && !focus && !moving, time !== 'day', rareMoment);
  playRef.current = play;
  // 11:11: make a wish (checked while the room is open, once per 11:11).
  useEffect(() => {
    if (!walkable) return;
    const check = () => {
      if (document.hidden || !isElevenEleven()) return;
      const stamp = `${todayKey()}:${new Date().getHours()}`;
      if (remember('local', 'squzo-egg-1111') === stamp) return;
      remember('local', 'squzo-egg-1111', stamp);
      eggRef.current('wish', { kind: 'think', face: 'starstruck', say: L('11:11, make a wish ✨', '11:11, sugalvok norą ✨'), ms: 2400 });
    };
    const first = setTimeout(check, 1500);
    const id = setInterval(check, 15_000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [walkable]);
  const pose = useMemo<Pose>(() => ({ pose: lifeState === 'desk' ? 'sit' : lifeState, face: moment?.face, blanket: rest?.blanket }), [lifeState, moment?.face, rest?.blanket]);
  // The animation state (see char/anim.ts): a base loop plus one gesture at a time.
  const animBase: Base = lifeState === 'sleep' ? 'sleep' : lifeState === 'sit' ? 'sit' : lifeState === 'desk' ? 'desk' : moving ? (running ? 'run' : 'walk') : 'idle';
  const momentClip = useMemo(() => (moment && moment.kind !== 'none' ? { name: moment.kind as ClipName, key: moment.key } : null), [moment]);
  // A jump or an "admire the new thing" reach wins over an idle moment when it is newer.
  const [admire, setAdmire] = useState<{ name: ClipName; key: number } | null>(null);
  const droppedRef = useRef(dropped);
  droppedRef.current = dropped;
  const clip = [momentClip, jump, admire].reduce<{ name: ClipName; key: number } | null>((a, b) => (b && (!a || b.key > a.key) ? b : a), null);
  useEffect(() => {
    if (droppedRef.current && walkable) setAdmire({ name: 'reach', key: droppedRef.current.key });
  }, [dropped?.key, walkable]);
  // A purchase materialising in its spot: hidden from the room picture while it builds up.
  const [mat, setMat] = useState<(Dropped & { phase: 'build' | 'settle' }) | null>(null);
  useEffect(() => {
    const dropped = droppedRef.current;
    if (!dropped || decorating || isReduced()) return;
    const key = dropped.key;
    setMat({ ...dropped, phase: 'build' });
    const t1 = setTimeout(() => setMat((m) => (m && m.key === key ? { ...m, phase: 'settle' } : m)), dropped.whole ? 900 : 1150);
    const t2 = setTimeout(() => setMat((m) => (m && m.key === key ? null : m)), dropped.whole ? 1300 : 1800);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
    // Parents build `dropped` fresh on every render; only a new key is a new arrival.
  }, [dropped?.key, decorating]);
  const matItem = useMemo(() => {
    if (!mat || mat.whole) return null;
    const placedItem = mat.uid ? layoutOf(world).find((p) => p.uid === mat.uid) : undefined;
    if (placedItem) return { id: placedItem.id, box: boxOf(placedItem), hide: placedItem.uid };
    if (isMovable(mat.slot)) return null;
    const item = decorFor(world, mat.slot);
    return item.model === 'none' ? null : { id: item.id, box: rectOf(mat.slot), hide: `slot:${mat.slot}` };
  }, [mat, world]);
  const sceneHide = hide ?? (mat?.phase === 'build' ? matItem?.hide : undefined);
  const matX = matItem ? matItem.box[0] + matItem.box[2] / 2 : null;
  // One greeting when the room opens: a cheer after finishing quests, or a morning stretch.
  useEffect(() => {
    if (!walkable) return;
    const day = todayKey();
    const seen = Number(remember('local', `squzo-room-cheer:${day}`) ?? 0);
    let id: ReturnType<typeof setTimeout> | undefined;
    // Remembered only once it really plays (so a re-mount can't swallow it).
    if (cheer > seen && !rest) {
      const n = cheer - seen;
      id = setTimeout(() => {
        remember('local', `squzo-room-cheer:${day}`, String(cheer));
        play({ kind: 'cheer', face: 'starstruck', say: Lf(`+${n} ${n === 1 ? 'quest' : 'quests'}!`, `+${n} užd.!`, '+{0} {0|quest|quests}!', [n]), ms: 2000 });
      }, 900);
    } else if (time === 'day' && new Date().getHours() < 11 && remember('local', 'squzo-room-morning') !== day && !rest) {
      id = setTimeout(() => {
        remember('local', 'squzo-room-morning', day);
        play({ kind: 'stretch', face: 'sleepy', say: L('Good morning!', 'Labas rytas!'), ms: 2200 });
      }, 1100);
    }
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Getting up takes a moment (the sprite plays its stand-up frames while it glides off the
  // seat), so a walk waits for it instead of sliding off while still sitting (2026-12-06).
  const upUntil = useRef(0);
  const [leaving, setLeaving] = useState(0);
  useEffect(() => {
    if (!leaving) return;
    const id = setTimeout(() => setLeaving(0), getUpMs('desk') + 40);
    return () => clearTimeout(id);
  }, [leaving]);
  function standUp() {
    const r = restRef.current;
    if (!r) return;
    const up = getUpMs(r.desk && character ? 'desk' : 'sit');
    if (!isReduced() && r.kind !== 'bed') {
      upUntil.current = performance.now() + up;
      setLeaving(Date.now());
    }
    if (r.kind === 'bed') remember('session', 'squzo-room-awake', '1');
    restRef.current = null;
    if (deskTimer.current) clearTimeout(deskTimer.current);
    posRef.current = walkTarget(r.kind === 'bed' ? r.x + 60 : r.x, r.kind === 'chair' ? CHAIR_FRONT : 514, solidsRef.current);
    // Back to where it came from: the sprite's get-up frames carry it there (onSeat).
    seatPath.current = r.kind !== 'bed' && character && !isReduced() ? { floor: posRef.current, spot: r } : null;
    setPos(posRef.current);
    setRest(null);
    clear();
    poke();
  }
  function sitDown(sp: RestSpot) {
    seatPath.current = sp.kind !== 'bed' && character && !isReduced() ? { floor: { ...posRef.current }, spot: sp } : null;
    setRest(sp);
    setFacing(1);
    clear();
    poke();
  }
  /** Tap a bed, couch or chair: walk over and lie down or sit. Tap it again (or yourself) to get up. */
  function goRest(sp: RestSpot) {
    if (restRef.current) {
      const same = restRef.current.kind === sp.kind;
      standUp();
      if (same) return;
    }
    const target = sp.kind === 'bed' ? sp.x + 60 : sp.x;
    goTo(target, sp.kind === 'chair' ? CHAIR_FRONT : 512, () => sitDown(sp));
  }
  /** Walk by yourself to a spot on the floor (round any furniture), then do something there. */
  function goTo(x: number, y: number, arrive?: () => void) {
    if (restRef.current) standUp();
    const to = walkTarget(x, y, solidsRef.current);
    const p = posRef.current;
    if (Math.abs(to.x - p.x) < 4 && Math.abs(to.y - p.y) < 4) {
      if (held.current) stopWalk();
      arrive?.();
      return;
    }
    walk(Math.sign(to.x - p.x) * 0.8, 0);
    setDestination(to);
    if (held.current) Object.assign(held.current, { to, arrive });
  }
  /** Everyday things in your home (live mode): walk over if needed, then do it. */
  function doThing(h: Hotspot) {
    const day = todayKey();
    const dark = time !== 'day';
    const act = () => {
      if (h.kind === 'lamp' || h.kind === 'light') {
        const on = !isLit(h.key, switches, dark);
        const next = { ...switches, [h.key]: on };
        setSwitches(next);
        saveSwitches(day, next);
        setJump({ name: 'reach', key: Date.now() });
        if (combo(`light:${h.key}`) === 6) {
          setDisco(Date.now());
          egg('disco', { kind: 'dance', face: 'grin', say: L('Disco mode! 🪩', 'Disko režimas! 🪩'), ms: 3000 });
        } else play({ kind: 'nod', face: on ? 'grin' : 'calm', say: on ? L('Light on', 'Šviesa įjungta') : L('Light off', 'Šviesa išjungta'), ms: 1300 });
      } else if (h.kind === 'plant') {
        setJump({ name: 'reach', key: Date.now() });
        const first = water(day, h.key);
        if (combo(`plant:${h.key}`) === 5) {
          egg('drown', { kind: 'shrug', face: 'sideeye', say: L('Okay, now it’s swimming 😅', 'Gerai, dabar jis plaukioja 😅'), ms: 2200 });
          poke();
          return;
        }
        play(first ? { kind: 'nod', face: 'grin', say: L('Watered!', 'Palaistyta!'), ms: 1600 } : { kind: 'look', face: 'calm', say: L('Watered today already', 'Šiandien jau palaistyta'), ms: 1600 });
      } else if (h.kind === 'window') {
        setFacing(1);
        if (dark && combo('window') === 5) {
          setStar(Date.now());
          egg('star', { kind: 'look', face: 'starstruck', say: L('A shooting star! Make a wish 🌠', 'Krentanti žvaigždė! Sugalvok norą 🌠'), ms: 2400 });
          poke();
          return;
        }
        play({ kind: 'look', face: 'calm', say: windowLine((PROPERTIES.find((p) => p.id === world.property) ?? PROPERTIES[0]).view, dark), ms: 2200 });
      }
      poke();
    };
    if (h.kind === 'desk') {
      // Sit at the desk (on its chair), then open today's discovery.
      const chair = spotsRef.current.find((sp) => sp.kind === 'chair');
      const open = (delay = 450) => {
        if (deskTimer.current) clearTimeout(deskTimer.current);
        deskTimer.current = setTimeout(() => onUseDesk?.(), delay);
      };
      if (!chair) {
        goTo(1000, 530, open);
        return;
      }
      if (restRef.current?.kind === 'chair') {
        open();
        return;
      }
      if (restRef.current) standUp();
      goTo(chair.x, CHAIR_FRONT, () => {
        sitDown(chair);
        // Let the sit-down and the swivel to the screen play first, then open the discovery.
        open(chair.desk && character && !isReduced() ? DESK_IN_MS + 150 : 450);
      });
      return;
    }
    if (restRef.current) standUp();
    if (h.walkTo) goTo(h.walkTo.x, h.walkTo.y, act);
    else act();
  }
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressed = useRef(false);
  // While walking, position and camera are moved straight on the page every frame (no React render,
  // no camera easing), so it stays smooth on a phone (2026-11-18 fix for "walking is very glitchy").
  const posRef = useRef(pos);
  const panRef = useRef<number | null>(null);
  const charRef = useRef<HTMLDivElement>(null);
  const cameraRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; start: number; cur: number; moved: boolean; v: number; t: number } | null>(null);
  const inertia = useRef(0);
  useLayoutEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth, h = el.clientHeight;
      setSize(old => old.w === w && old.h === h ? old : { w, h });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const k = size.h / ROOM_H;
  const sceneW = ROOM_W * k;
  const minX = size.w - sceneW;
  const clampX = (x: number) => Math.min(0, Math.max(minX, x));
  // The controls sit below the scene, so every corner of the floor is reachable on either side.
  const app = useApp();
  const padSide = fullPrefs(app.state.prefs).walkPad ?? 'right';
  // Your own move (2026-12-02): picked in the emote menu, played when you tap your character.
  const myEmote = isEmote(app.state.prefs?.emote) ? (app.state.prefs!.emote as ClipName) : undefined;
  const [emoteOpen, setEmoteOpen] = useState(false);
  const emoteToggle = useRef<HTMLButtonElement>(null);
  useBackToClose(emoteOpen, () => {
    setEmoteOpen(false);
    emoteToggle.current?.focus({ preventScroll: true });
  });
  useEffect(() => {
    if (!walkable || moving) setEmoteOpen(false);
  }, [walkable, moving]);
  function doEmote(id: ClipName) {
    setEmoteOpen(false);
    const go = () => play({ kind: id, ms: CLIPS[id].steps.reduce((n, st) => n + st.ms, 0) });
    if (restRef.current && (restRef.current.kind === 'bed' || !CLIPS[id].seated)) {
      standUp();
      setTimeout(go, 80);
    } else go();
    poke();
  }
  // Until you look around, the camera frames the character where it is (e.g. asleep in bed at night).
  const tx0 = clampX(pan ?? (size.w / 2 - (rest?.x ?? pos.x) * k));

  /** Where the character is while sitting down / getting up / scooted in, from the sprite's timeline. */
  function seatedStyle(seat: Seat) {
    const sp = seatPath.current ?? (restRef.current && restRef.current.kind !== 'bed' ? { floor: posRef.current, spot: restRef.current } : null);
    if (!sp) return null;
    return glideStyle(sp.floor, sp.spot, seat, !!character);
  }
  /** Every frame from the sprite (CharacterSprite onSeat): move the body and turn the chair. */
  function onSeat(seat: Seat) {
    lastSeat.current = seat;
    const sp = seatPath.current;
    const onChair = (sp?.spot.kind ?? restRef.current?.kind) === 'chair';
    chairApi.current?.set(onChair ? seat.a : 0, onChair ? seat.s : 0);
    if (!sp) return;
    const el = charRef.current;
    if (el) Object.assign(el.style, glideStyle(sp.floor, sp.spot, seat, !!character));
    // Fully up again: the walk takes over from here.
    if (!restRef.current && seat.g <= 0.0001) seatPath.current = null;
  }
  function placeChar() {
    const el = charRef.current;
    if (!el) return;
    const p = posRef.current;
    Object.assign(el.style, charStyle(p, !!character));
  }
  // Read once per gesture so interrupting a zoom or fling starts from the actual picture.
  function visibleCameraX() {
    const el = cameraRef.current;
    if (!el) return tx0;
    const transform = getComputedStyle(el).transform;
    if (!transform || transform === 'none') return tx0;
    return clampX(new DOMMatrixReadOnly(transform).m41);
  }
  function placeCamera(x: number) {
    const el = cameraRef.current;
    if (!el) return;
    el.style.transition = 'none';
    el.style.transform = `translate3d(${x}px, 0px, 0) scale(1)`;
  }
  /** After moving the camera by hand, let the zoom-to-item glide work again. */
  function releaseCamera() {
    requestAnimationFrame(() => {
      if (cameraRef.current && !held.current && !drag.current && !inertia.current) cameraRef.current.style.transition = CAMERA_EASE;
    });
  }
  function walk(dx: number, dy: number) {
    if (restRef.current) standUp();
    if (deskTimer.current) clearTimeout(deskTimer.current);
    cancelAnimationFrame(inertia.current);
    inertia.current = 0;
    setDestination(null);
    setEmoteOpen(false);
    held.current = { dx, dy };
    // Still getting up: wait for that to finish, then set off.
    const wait = upUntil.current - performance.now();
    let started = wait <= 0;
    if (started && dx) setFacing(dx > 0 ? 1 : -1);
    if (started) setMoving(true);
    cancelAnimationFrame(walkRaf.current);
    let last = performance.now();
    // Speeds up over the first moment (2026-12-03) instead of going from standing to full speed
    // in one frame, which looked like the character was yanked along.
    let t0 = last;
    // The camera glides after the character instead of snapping to it. It starts from where the
    // camera really is: the keyboard handler is set up once, so its idea of the framing could be
    // from long ago, and the camera jumped across the room on the first arrow press (2026-12-06).
    let camX = visibleCameraX();
    panRef.current = camX;
    let speed = 0;
    const step = (t: number) => {
      const h = held.current;
      if (!h) return;
      if (!started) {
        if (t < upUntil.current) {
          last = t;
          walkRaf.current = requestAnimationFrame(step);
          return;
        }
        started = true;
        t0 = last = t;
        if (h.dx) setFacing(h.dx > 0 ? 1 : -1);
        setMoving(true);
      }
      const dt = Math.max(0, Math.min(0.05, (t - last) / 1000));
      last = t;
      const p = posRef.current;
      // Walking by itself to something you tapped (2026-11-29; round furniture since 2026-12-01).
      if (h.to) {
        const reached = Math.abs(h.to.x - p.x) < 4 && Math.abs(h.to.y - p.y) < 4;
        if (reached || (h.stuck ?? 0) > .16) {
          stopWalk();
          if (reached) h.arrive?.();
          return;
        }
        const s = steer(p, h.to, solidsRef.current);
        h.dx = s.dx;
        h.dy = s.dy;
        if (s.dx) setFacing(s.dx > 0 ? 1 : -1);
      }
      // Push the stick all the way (or hold Shift) to run.
      const run = h.keyboard ? !!h.run : !h.to && runGait(Math.hypot(h.dx, h.dy), runRef.current);
      if (run !== runRef.current) {
        runRef.current = run;
        setRunning(run);
      }
      const ramp = Math.max(0, Math.min(1, (t - t0) / 200));
      if (!speed) speed = run ? RUN_SPEED : WALK_SPEED;
      speed += ((run ? RUN_SPEED : WALK_SPEED) - speed) * follow(dt, 16);
      const v = speed * (.35 + .65 * (1 - (1 - ramp) ** 2));
      const dx = h.dx * v * dt;
      const dy = h.dy * v * 0.32 * dt;
      const delta = h.to ? approach(p, h.to, dx, dy) : { dx, dy };
      const { x, y } = moveWithCollision(p, delta.dx, delta.dy, solidsRef.current, WALK_BOUNDS);
      if (h.to && dt > 0) h.stuck = Math.abs(x - p.x) < 0.01 && Math.abs(y - p.y) < 0.01 ? (h.stuck ?? 0) + dt : 0;
      posRef.current = { x, y };
      placeChar();
      const cu = curioRef.current;
      if (cu && takenRef.current !== `${cu.x}:${cu.y}` && Math.abs(x - cu.x) < 34 && Math.abs(y - cu.y) < 22) {
        takenRef.current = `${cu.x}:${cu.y}`;
        onFindRef.current?.();
        setJump({ name: 'reach', key: Date.now() });
        play({ kind: 'cheer', face: 'starstruck', say: Lf(`Found: ${cu.name}!`, `Rasta: ${cu.name}!`, 'Found: {0}!', [cu.name]), ms: 2000 });
      }
      const target = clampX(size.w / 2 - x * k);
      camX += (target - camX) * follow(dt);
      panRef.current = camX;
      placeCamera(camX);
      walkRaf.current = requestAnimationFrame(step);
    };
    walkRaf.current = requestAnimationFrame(step);
  }
  function stopWalk() {
    held.current = null;
    cancelAnimationFrame(walkRaf.current);
    // Hand the final spot back to React once, so the next render agrees with the page.
    setPos(posRef.current);
    if (panRef.current != null) setPan(panRef.current);
    setMoving(false);
    setDestination(null);
    releaseCamera();
    runRef.current = false;
    setRunning(false);
    poke();
  }
  const leaveRoom = useEffectEvent(() => {
    if (held.current) stopWalk();
    setEmoteOpen(false);
  });
  useEffect(() => {
    if (!walkable || focus || placing || editing) leaveRoom();
    return () => {
      cancelAnimationFrame(walkRaf.current);
      if (deskTimer.current) clearTimeout(deskTimer.current);
    };
  }, [walkable, focus, placing, editing]);
  useEffect(() => {
    if (!walkable || focus || placing || editing) return;
    const pressed = new Set<string>();
    const movement = (key: string) => arrows.some(k => k === key);
    const drive = (run: boolean) => {
      const { dx, dy } = keyMovement(pressed);
      if (!dx && !dy) {
        if (held.current?.keyboard) stopWalk();
        return;
      }
      if (!held.current?.keyboard) walk(dx, dy);
      if (held.current) Object.assign(held.current, { dx, dy, run, keyboard: true });
      if (dx && performance.now() >= upUntil.current) setFacing(dx > 0 ? 1 : -1);
    };
    const reset = () => {
      pressed.clear();
      if (held.current) stopWalk();
    };
    const down = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey ||
          (e.target as HTMLElement)?.closest?.('input,textarea,button,select,[contenteditable=true]') ||
          document.querySelector('[role=dialog]:not([inert])')) return;
      if (e.key === ' ' && !restRef.current) {
        e.preventDefault();
        if (!e.repeat) setJump({ name: 'jump', key: Date.now() });
        return;
      }
      if (e.key === 'Shift' && pressed.size) return drive(true);
      if (!movement(e.key)) return;
      e.preventDefault();
      if (e.repeat) return;
      pressed.add(e.key);
      drive(e.shiftKey);
    };
    const up = (e: KeyboardEvent) => {
      if (pressed.delete(e.key) || (e.key === 'Shift' && pressed.size)) drive(e.shiftKey);
    };
    const hide = () => { if (document.hidden) reset(); };
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('blur', reset);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      if (held.current?.keyboard) stopWalk();
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('blur', reset);
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [walkable, focus, placing, editing, size.w, k]);

  let cam = { x: moving && panRef.current != null ? panRef.current : tx0, y: 0, s: 1 };
  if (focus && focus !== 'wall' && focus !== 'floor') {
    const r = DECOR_SLOTS.find((s) => s.id === focus)?.rect;
    if (r) {
      const [x, y, w, h] = r;
      const s = Math.min(2.4, Math.max(1.25, Math.min(size.w / (w * k * 1.35), size.h / (h * k * 1.5))));
      let cx = size.w / 2 - (x + w / 2) * k * s;
      let cy = size.h * 0.45 - (y + h / 2) * k * s;
      cx = Math.min(0, Math.max(size.w - sceneW * s, cx));
      cy = Math.min(0, Math.max(size.h - size.h * s, cy));
      cam = { x: cx, y: cy, s };
    }
  }

  useEffect(() => () => cancelAnimationFrame(inertia.current), []);
  const lookX = lookAt ?? matX;
  useEffect(() => {
    if (lookX == null) return;
    const target = clampX(size.w / 2 - lookX * k);
    // Only move if the thing is (partly) off screen.
    const sx = lookX * k + tx0;
    if (sx < 60 || sx > size.w - 60) setPan(target);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lookX]);
  // When the camera zooms back out, keep looking at the same part of the room.
  const lastFocus = useRef(focus);
  useEffect(() => {
    if (lastFocus.current && !focus) {
      const r = DECOR_SLOTS.find((s) => s.id === lastFocus.current)?.rect;
      if (r) setPan(clampX(size.w / 2 - (r[0] + r[2] / 2) * k));
    }
    lastFocus.current = focus;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus]);

  const onDown = (e: React.PointerEvent) => {
    if (focus || !e.isPrimary) return;
    if (inertia.current) setPan(visibleCameraX());
    cancelAnimationFrame(inertia.current);
    inertia.current = 0;
    const start = visibleCameraX();
    drag.current = { x: e.clientX, start, cur: start, moved: false, v: 0, t: performance.now() };
  };
  const onMove = (e: React.PointerEvent) => {
    if (!e.isPrimary) return;
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) > 6) {
      if (held.current) stopWalk();
      d.moved = true;
      if (pressTimer.current) clearTimeout(pressTimer.current);
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    }
    if (d.moved) {
      // Moved straight on the page, no React render per finger move (2026-11-27).
      const now = performance.now();
      const next = clampX(d.start + dx);
      d.v = (next - d.cur) / Math.max(1, now - d.t);
      d.t = now;
      d.cur = next;
      placeCamera(next);
    }
  };
  const onUp = (e: React.PointerEvent) => {
    if (!e.isPrimary) return;
    const d = drag.current;
    drag.current = null;
    if (!d?.moved) return;
    // A little glide after you let go.
    const start = performance.now();
    const velocity = isReduced() || e.type === 'pointercancel' ? 0 : d.v;
    const target = clampX(d.cur + panTravel(velocity, Infinity, start - d.t));
    const step = (t: number) => {
      const x = clampX(d.cur + panTravel(velocity, t - start, start - d.t));
      if (Math.abs(target - x) > .35) {
        placeCamera(x);
        inertia.current = requestAnimationFrame(step);
      } else {
        inertia.current = 0;
        placeCamera(target);
        setPan(target);
        releaseCamera();
      }
    };
    step(start);
    // Swallow the click that ends a drag.
    const swallow = (ev: MouseEvent) => {
      ev.stopPropagation();
      ev.preventDefault();
    };
    window.addEventListener('click', swallow, { capture: true, once: true });
    setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 50);
  };

  const layout = layoutOf(world);
  const controls = walkable && !focus && !placing;

  function walkToTap(e: React.MouseEvent<HTMLDivElement>) {
    if (!live || !controls || (e.target as Element).closest('button,[role="menu"]')) return;
    if (emoteOpen) {
      setEmoteOpen(false);
      return;
    }
    const bounds = cameraRef.current?.getBoundingClientRect();
    if (!bounds || !bounds.width || !bounds.height) return;
    const y = (e.clientY - bounds.top) * ROOM_H / bounds.height;
    if (y >= 405) goTo((e.clientX - bounds.left) * ROOM_W / bounds.width, y);
  }

  return (
    <>
    <div
      ref={viewport}
      onClick={walkToTap}
      className={`room-viewport relative w-full overflow-hidden rounded-[28px] select-none ${controls ? 'h-[calc(100%-88px)]' : 'h-full'}`}
      style={{ touchAction: focus ? 'auto' : 'pan-y', background: '#0b0d12' }}
      // The camera moves the room itself; this box must never scroll. Browsers still scrolled it
      // (overflow: hidden boxes can scroll) when a button inside got focus, and then the whole room,
      // walk pad and buttons slid sideways while walking (the World "glitch", fixed 2026-12-02).
      onScroll={(e) => {
        const el = e.currentTarget;
        if (el.scrollLeft || el.scrollTop) el.scrollTo(0, 0);
      }}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
    >
      <div
        ref={cameraRef}
        className="room-camera absolute left-0 top-0 origin-top-left"
        style={{
          width: sceneW,
          height: size.h,
          transform: `translate3d(${cam.x}px, ${cam.y}px, 0) scale(${cam.s})`,
          transition: moving || drag.current?.moved || inertia.current ? 'none' : CAMERA_EASE,
        }}
      >
        <RoomScene windowChapter={windowChapter} world={world} time={time} focus={focus} trophies={trophies} books={books} dropped={dropped} hide={sceneHide} lit={litKeys} noChair={swivel} />
        {live && !focus && <RoomAir win={win}
          time={time} laptop={decorFor(world, 'tech').model === 'laptop' && sceneHide !== 'slot:tech'} atDesk={lifeState === 'desk'} />}
        {echo && <EchoTrophy world={world} wins={echo.wins} won={echo.won} />}
        {destination && controls && (
          <span aria-hidden="true" className="room-destination" style={{
            left: `${100 * destination.x / ROOM_W}%`, top: `${100 * destination.y / ROOM_H}%`,
          }} />
        )}
        {swivel && sceneHide !== 'slot:chair' && (
          <DeskChair
            ref={chairApi}
            item={chairItem}
            time={time}
            screenOn={decorFor(world, 'tech').model !== 'none'}
            initial={rest?.kind === 'chair' && lifeState === 'desk' ? { a: 180, s: 1 } : { a: 0, s: 0 }}
            dim={!!focus && focus !== 'chair'}
          />
        )}
        {/* Seasonal ambience (Christmas snow and lights), drawn over the room, never saved into it. */}
        {season && <EventLayer ev={season} win={win} dark={light.dark} />}
        {tree && live && controls && <WindowTree tree={tree} win={win} />}
        {/* Daylight layer over the room and the character, so both share the same light. It glides
            between values (60 s), so the light changes like real evening light. */}
        <span className="room-daylight" style={{ backgroundColor: light.tint, opacity: light.tintAlpha, transitionDuration: forced ? '0.9s' : undefined }} aria-hidden="true" />
        {disco > 0 && <span key={disco} className="room-disco" aria-hidden="true" />}
        {star > 0 &&
          (() => {
            const w = windowRect((PROPERTIES.find((p) => p.id === world.property) ?? PROPERTIES[0]).tier);
            return (
              <span className="room-star-wrap" style={{ left: `${(w.x / ROOM_W) * 100}%`, top: `${(w.y / ROOM_H) * 100}%`, width: `${(w.w / ROOM_W) * 100}%`, height: `${(w.h / ROOM_H) * 100}%` }} aria-hidden="true">
                <span key={star} className="room-star" />
              </span>
            );
          })()}
        {ghost && walkable && live && !focus && !placing && (
          <button
            type="button"
            aria-label={L('Something is peeking out…', 'Kažkas žvalgosi…')}
            className="room-ghost absolute"
            onClick={() => {
              setGhost(false);
              egg('ghost', { kind: 'look', face: 'starstruck', say: L('A ghost?! 👻 Was it always here?', 'Vaiduoklis?! 👻'), ms: 2400 });
            }}
          >
            <GhostPx />
          </button>
        )}
        {mat && matItem && <Materialise itemId={matItem.id} box={matItem.box} tier={(PROPERTIES.find((p) => p.id === world.property) ?? PROPERTIES[0]).tier} phase={mat.phase} />}
        {mat?.whole && (
          <span key={mat.key} className={`absolute inset-0 pointer-events-none mat-room-wrap is-${mat.phase}`} aria-hidden="true">
            <span className="mat-room absolute inset-0" />
            <span className="mat-room-scan" />
          </span>
        )}

        {/* at the desk the screen is on: a soft flickering glow while you work (2026-12-06) */}
        {lifeState === 'desk' && decorFor(world, 'tech').model !== 'none' && (
          <span
            aria-hidden="true"
            className="room-screen-glow absolute pointer-events-none"
            style={{ left: `${(880 / ROOM_W) * 100}%`, top: `${(240 / ROOM_H) * 100}%`, width: `${(220 / ROOM_W) * 100}%`, height: `${(110 / ROOM_H) * 100}%`, zIndex: 590 }}
          />
        )}

        {/* your character: standing on the rug, sitting, or asleep in bed */}
        {(character || children) && (
          <div
            ref={charRef}
            className={`absolute pointer-events-none ${rest && !(character && rest.kind !== 'bed') ? 'room-rest' : leaving && !character ? 'room-unrest' : ''} ${decorating || editing ? 'opacity-40' : ''}`}
            style={(character && seatPath.current ? seatedStyle(lastSeat.current) : null) ?? (rest ? restStyle(rest, !!character) : charStyle(posRef.current, !!character))}
          >
            {moment?.say && !moving && (
              <span key={moment.key} className="room-bubble-say absolute left-1/2 -translate-x-1/2 -translate-y-full z-[1]" style={{ top: character ? '22%' : '-0.5rem', maxWidth: Math.min(216, size.w - 24) }} aria-hidden="true">
                {moment.say}
              </span>
            )}
            {lifeState === 'sleep' && !moment?.say && (
              <span className="room-zzz absolute px-label" aria-hidden="true">
                z<span>z</span>
              </span>
            )}
            <div style={{ transform: lifeState === 'sleep' ? 'rotate(-90deg)' : `scaleX(${facing})` }}>
              {character ? (
                <CharacterSprite
                  onSeat={onSeat}
                  look={character.look}
                  mood={character.mood}
                  base={animBase}
                  clip={clip}
                  face={moment?.face}
                  blanket={rest?.blanket}
                />
              ) : (
                <div key={moment?.key ?? 'still'} className={moving ? 'room-walk' : moment && !isReduced() ? `room-life-${moment.kind}` : ''}>
                  <PoseContext.Provider value={pose}>
                    <Stepper moving={moving}>{children}</Stepper>
                  </PoseContext.Provider>
                </div>
              )}
            </div>
            {walkable && !moving && !focus && (
              <button
                type="button"
                onClick={() => {
                  if (restRef.current) standUp();
                  else if (combo('char') === 7) egg('dance', { kind: 'dance', face: 'grin', say: L('Okay, okay! Dance break! 🕺', 'Gerai, gerai! Šokių pertrauka! 🕺'), ms: 2600 });
                  else tap(myEmote);
                }}
                aria-label={lifeState === 'sleep' ? L('Wake up', 'Keltis') : rest ? L('Get up', 'Atsistoti') : L('Say hi to your character', 'Pasisveikink su savo personažu')}
                className={`room-char-tap absolute pointer-events-auto ${character ? 'room-char-tap-big' : ''}`}
              />
            )}
          </div>
        )}

        {/* sit / sleep: tap the bed, couch or chair itself (2026-11-29, was a button above the character).
            Hold it to change that piece instead. */}
        {walkable &&
          !focus &&
          !placing &&
          spots.map((sp) => {
            // In live mode the desk above the chair is a tap of its own, so the chair is just its seat.
            const [x, y, w, h] = live && sp.kind === 'chair' && hots.some((hh) => hh.kind === 'desk') ? CHAIR_SEAT_BOX : rectOf(sp.kind);
            const label = rest?.kind === sp.kind ? (sp.kind === 'bed' ? L('Wake up', 'Keltis') : L('Get up', 'Atsistoti')) : sp.kind === 'bed' ? L('Sleep', 'Miegoti') : L('Sit', 'Sėstis');
            return (
              <button
                key={`rest-${sp.kind}`}
                type="button"
                aria-label={label}
                className="room-rest-spot absolute"
                style={{ left: `${(x / ROOM_W) * 100}%`, top: `${(y / ROOM_H) * 100}%`, width: `${(w / ROOM_W) * 100}%`, height: `${(h / ROOM_H) * 100}%`, zIndex: 3 }}
                onPointerDown={() => {
                  longPressed.current = false;
                  if (pressTimer.current) clearTimeout(pressTimer.current);
                  if (onTapSlot)
                    pressTimer.current = setTimeout(() => {
                      longPressed.current = true;
                      onTapSlot(sp.kind);
                    }, 550);
                }}
                onPointerUp={() => pressTimer.current && clearTimeout(pressTimer.current)}
                onPointerLeave={() => pressTimer.current && clearTimeout(pressTimer.current)}
                onPointerCancel={() => pressTimer.current && clearTimeout(pressTimer.current)}
                onContextMenu={(e) => e.preventDefault()}
                onClick={() => {
                  if (longPressed.current) return;
                  goRest(sp);
                }}
              />
            );
          })}

        {/* everyday things (live mode): lamps, plants, the desk and the window */}
        {live &&
          walkable &&
          !focus &&
          !placing &&
          hots.map((h) => {
            const [x, y, w, hh] = h.box;
            return (
              <button
                key={`hot-${h.key}`}
                type="button"
                aria-label={contentText(h.label)}
                className={`room-hot room-hot-${h.kind} absolute`}
                style={{ left: `${(x / ROOM_W) * 100}%`, top: `${(y / ROOM_H) * 100}%`, width: `${(w / ROOM_W) * 100}%`, height: `${(hh / ROOM_H) * 100}%`, zIndex: h.kind === 'window' ? 2 : 3 }}
                onClick={() => doThing(h)}
              />
            );
          })}

        {/* today's curio, lying on the floor until you walk up to it */}
        {live && walkable && !focus && !placing && curio && takenRef.current !== `${curio.x}:${curio.y}` && (
          <button
            type="button"
            aria-label={`Something on the floor: ${curio.name}`}
            className="room-curio absolute"
            style={{ left: `${(curio.x / ROOM_W) * 100}%`, top: `${(curio.y / ROOM_H) * 100}%`, zIndex: Math.round(curio.y) - 1 }}
            onClick={() => {
              if (restRef.current) standUp();
              goTo(curio.x, curio.y, () => {});
            }}
          >
            {curio.node}
          </button>
        )}

        {/* pets that live here (2026-12-10): each one wanders, naps, greets you and hops when tapped */}
        {!focus && pets.length > 0 && (
          <RoomPets
            pets={pets}
            getChar={() => (restRef.current || !walkable ? null : posRef.current)}
            charAsleep={lifeState === 'sleep'}
            night={night}
            cheer={cheer}
            onTakeAlong={onTapPet}
          />
        )}

        {/* extra items you placed: tap to move or take away */}
        {/* decorations: tap one to change it */}
        {onTapPlaced &&
          !focus &&
          !decorating &&
          layout.map((p) => {
            const [x, y, w, h] = boxOf(p);
            return (
              <button
                key={`t${p.uid}`}
                type="button"
                onClick={() => onTapPlaced(p.uid)}
                aria-label={`${itemOf(p)?.name ?? 'Decoration'}: change`}
                className="absolute rounded-xl"
                style={{ left: `${(x / ROOM_W) * 100}%`, top: `${(y / ROOM_H) * 100}%`, width: `${(w / ROOM_W) * 100}%`, height: `${(h / ROOM_H) * 100}%`, zIndex: onWall(itemOf(p)?.slot ?? 'poster') ? 1 : 2 }}
              />
            );
          })}

        {decorating && overlay}

        {/* tap targets */}
        {onTapSlot &&
          !decorating &&
          DECOR_SLOTS.filter((s) => s.id !== 'wall' && s.id !== 'floor' && !isMovable(s.id)).map((s) => {
            const [x, y, w, h] = s.rect;
            const on = focus === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => onTapSlot(s.id)}
                aria-label={t('world.change', { x: s.label.toLowerCase() })}
                className={`absolute rounded-xl ${on ? 'room-spot-on' : ''}`}
                style={{ left: `${(x / ROOM_W) * 100}%`, top: `${(y / ROOM_H) * 100}%`, width: `${(w / ROOM_W) * 100}%`, height: `${(h / ROOM_H) * 100}%`, zIndex: s.id === 'rug' || s.id === 'window' || s.id === 'light' ? 0 : 1 }}
              >
                {editing && !focus && (
                  // A small icon says what you can change there (was a blank dot, 2026-11-18).
                  <span className="room-pin absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" aria-hidden="true">
                    <Icon name={s.icon} size={12} />
                  </span>
                )}
              </button>
            );
          })}
      </div>

      {emoteOpen && walkable && character && (
        <div className="room-emotes absolute left-2 right-2 top-14 z-[7]" onPointerDown={(e) => e.stopPropagation()} role="menu" aria-label={L('Emotes', 'Emocijos')}>
          <div className="grid grid-cols-5 gap-1.5">
            {EMOTES.map((e) => (
              <div key={e.id} className={`room-emote ${myEmote === e.id ? 'is-mine' : ''}`}>
                <button type="button" role="menuitem" className="room-emote-play" onClick={() => doEmote(e.id)}>
                  <EmoteIcon id={e.id} />
                  <span className="px-label">{L(e.name, e.lt)}</span>
                </button>
                <button
                  type="button"
                  className="room-emote-star"
                  aria-pressed={myEmote === e.id}
                  aria-label={Lf(`Make ${e.name} my move`, `${e.lt}: mano judesys`, 'Make {0} my move', [e.name])}
                  onClick={() => app.dispatch({ type: 'SET_PREFS', prefs: { emote: myEmote === e.id ? undefined : e.id } })}
                >
                  <PixelStar on={myEmote === e.id} />
                </button>
              </div>
            ))}
          </div>
          <p className="room-emotes-hint">{L('Tap to play. ★ = your own move when you tap your character.', 'Paspausk, kad pamatytum. ★ = tavo judesys, kai tave paliečia.')}</p>
        </div>
      )}
      <div className="pointer-events-none absolute inset-0 rounded-[28px] ring-1 ring-inset ring-white/10" />
    </div>
    {controls && (
      <div className="room-controls" data-side={padSide}>
        {character && (
          <button ref={emoteToggle} type="button" onClick={() => { if (moving) stopWalk(); setEmoteOpen(o => !o); }} aria-expanded={emoteOpen} aria-label={L('Emotes', 'Emocijos')}>
            <Smile size={19} />
            <span>{L('Emote', 'Emoc.')}</span>
          </button>
        )}
        {desk && onUseDesk && (
          <button type="button" onClick={() => { setEmoteOpen(false); doThing(desk); }} aria-label={contentText(desk.label)}>
            {cardReadToday(app.state) ? <Check size={19} /> : <BookOpen size={19} />}
            <span>{L('Read', 'Skaityti')}</span>
          </button>
        )}
        {character && (
          <button type="button" onClick={() => { setEmoteOpen(false); if (rest) standUp(); else setJump({ name: 'jump', key: Date.now() }); }}>
            {rest ? <Sunrise size={19} /> : <ChevronsUp size={19} />}
            <span>{rest ? L('Get up', 'Atsistoti') : L('Jump', 'Šokti')}</span>
          </button>
        )}
        <Joystick
          onMove={(dx, dy) => {
            if (!dx && !dy) {
              if (held.current) stopWalk();
              return;
            }
            if (!held.current) walk(dx, dy);
            else {
              if (held.current.to) setDestination(null);
              held.current = { dx, dy };
            }
            if (Math.abs(dx) > 0.25) setFacing(dx > 0 ? 1 : -1);
          }}
          onEnd={stopWalk}
        />
      </div>
    )}
    </>
  );
}


/**
 * The room picture itself (walls, window, furniture, lighting), shown as pixel art. Kept in its own
 * memoised component (2026-11-27) so walking, the walk pad, looking around and the character's
 * animations never re-render the thousands of shapes in it: it only redraws when the room changes.
 */
const RoomScene = memo(function RoomScene({ windowChapter, world, time, focus, trophies, books, dropped, hide, lit: litKeys, noChair = false }: { windowChapter?: number; world: WorldState; time: TimeOfDay; focus: DecorSlot | null; trophies: number; books: number; dropped: Dropped | null; hide?: string; lit: string; noChair?: boolean }) {
  const property = PROPERTIES.find((p) => p.id === world.property) ?? PROPERTIES[0];
  const night = time === 'night';
  const win = windowRect(property.tier);
  const get = (s: DecorSlot) => decorFor(world, s);
  // Free decorating: decorations come from the layout, not from their old fixed spots.
  const layout = layoutOf(world);
  const lit = new Set(litKeys ? litKeys.split(',') : []);
  const lights = lightsFor(get, win, layout, lit, night || time === 'dusk');
  const svgRef = useRef<SVGSVGElement>(null);
  const panorama = useMemo(() => windowChapter === undefined ? undefined : windowPanorama(windowChapter), [windowChapter]);
  const pixels = usePixelated(svgRef, JSON.stringify([world.property, 'shell3', windowChapter, world.decor, world.tints, layout, time, focus, trophies, books, hide, litKeys, noChair]), PX_W, PX_H);
  // Cross-fade when only the time of day changed (overhaul stage 3).
  const [fadeFrom, setFadeFrom] = useState<string | null>(null);
  const lastArt = useRef<{ time: TimeOfDay; pixels: string | null }>({ time, pixels: null });
  useEffect(() => {
    const was = lastArt.current;
    // A time change is rendered before the new raster is available.
    if (!pixels || pixels === was.pixels) return;
    if (was.pixels && was.time !== time && !isReduced()) {
      setFadeFrom(was.pixels);
      const id = setTimeout(() => setFadeFrom(null), 2600);
      lastArt.current = { time, pixels };
      return () => clearTimeout(id);
    }
    setFadeFrom(null);
    lastArt.current = { time, pixels };
  }, [pixels, time]);
  const placed = layout.flatMap((p) => {
    const item = itemOf(p);
    return item && p.uid !== hide ? [{ p, item, bottom: boxOf(p)[1] + boxOf(p)[3] }] : [];
  });
  const fresh = (uid: string) => dropped?.uid === uid;
  const drawPlaced = ({ p, item }: (typeof placed)[number]) => (
    <g key={p.uid} opacity={focus && focus !== item.slot ? 0.35 : 1}>
      <g key={fresh(p.uid) ? `${p.uid}-${dropped!.key}` : p.uid} className={fresh(p.uid) ? 'room-drop' : ''} style={{ transformOrigin: `${boxOf(p)[0] + boxOf(p)[2] / 2}px ${boxOf(p)[1] + boxOf(p)[3]}px` }}>
        <g transform={placeTransform(p)}>
          <SlotArt item={item} night={item.slot === 'lamp' ? lit.has(p.uid) : night} trophies={trophies} books={books} win={win} />
        </g>
      </g>
    </g>
  );
  const fixed = ORDER.filter((s) => !isMovable(s));
  const standing = placed.filter(({ item }) => !onWall(item.slot) && item.slot !== 'rug').sort((a, b) => a.bottom - b.bottom);
  const dimmed = (s: DecorSlot) => !!focus && focus !== s && focus !== 'wall' && focus !== 'floor';
  return (
    <>
        <svg ref={svgRef} viewBox={`0 0 ${ROOM_W} ${ROOM_H}`} width="100%" height="100%" className="block" style={{ display: pixels ? 'none' : 'block' }} role="img" aria-label={t('world.roomIn', { x: property.name })}>
          <RoomDefs />
          <Wall item={get('wall')} />
          <g clipPath="url(#winclip)">
            <clipPath id="winclip">
              <rect x={win.x} y={win.y} width={win.w} height={win.h} rx={3} />
            </clipPath>
            {panorama ? (
              <>
                <image href={panorama} x={win.x} y={win.y} width={win.w} height={win.h} preserveAspectRatio="xMaxYMid slice" />
                {night && <rect x={win.x} y={win.y} width={win.w} height={win.h} fill="#071742" opacity={0.28} />}
              </>
            ) : <WindowView view={property.view} time={time} win={win} />}
          </g>
          <WindowFrame win={win} tier={property.tier} />
          <Floor item={get('floor')} />
          <HomeShell id={property.id} />
          <WindowLight win={win} time={time} mullion={property.tier < 6} />
          <g opacity={dimmed('window') ? 0.35 : 1}>
            {hide !== 'slot:window' && (
              <Placed slot="window" item={get('window')} dropped={dropped}>
                <SlotArt item={get('window')} night={night} win={win} />
              </Placed>
            )}
          </g>
          {/* wall decorations and rugs, then things standing further back than the furniture */}
          {placed.filter(({ item }) => onWall(item.slot) || item.slot === 'rug').map(drawPlaced)}
          {standing.filter((x) => x.bottom < 470).map(drawPlaced)}
          {fixed.map((s) => (
            <g key={s} opacity={dimmed(s) ? 0.35 : 1}>
              {hide !== `slot:${s}` && !(noChair && s === 'chair') && (
                <Placed slot={s} item={get(s)} dropped={dropped}>
                  <SlotArt item={get(s)} night={s === 'light' ? lit.has('light') : night} trophies={trophies} books={books} win={win} />
                </Placed>
              )}
            </g>
          ))}
          {standing.filter((x) => x.bottom >= 470).map(drawPlaced)}

          {/* lighting: darken the room, then add the light of what you own */}
          {time === 'dusk' && <rect width={ROOM_W} height={ROOM_H} fill="#ff9a5a" opacity={0.1} style={{ mixBlendMode: 'multiply' }} />}
          {night && <rect width={ROOM_W} height={ROOM_H} fill="#0c1230" opacity={0.46} style={{ mixBlendMode: 'multiply' }} />}
          {/* each light is a soft pool in its own colour that fades out smoothly (no visible disc edge) */}
          <defs>
            {lights.map((l, i) => (
              <radialGradient key={i} id={`lg${i}`}>
                {[0, 0.18, 0.4, 0.65, 0.85, 1].map((o, j) => (
                  <stop key={o} offset={o} stopColor={l.color} stopOpacity={[0.62, 0.42, 0.2, 0.07, 0.02, 0][j]} />
                ))}
              </radialGradient>
            ))}
          </defs>
          {lights.map((l, i) => (
            <circle key={i} cx={l.x} cy={l.y} r={l.r * 1.15} fill={`url(#lg${i})`} opacity={l.o * (night ? 0.9 : 0.35)} style={{ mixBlendMode: 'screen' }} pointerEvents="none" />
          ))}
          <rect width={ROOM_W} height={ROOM_H} fill="url(#vignette)" pointerEvents="none" />
        </svg>
        {/* the same scene as pixel art (see px/pixelate.ts) */}
        {pixels && <img src={pixels} alt="" aria-hidden="true" className="px-art absolute inset-0 w-full h-full object-contain pointer-events-none" draggable={false} />}
        {/* When the painted look changes with the time of day, the old picture fades out over the new one. */}
        {fadeFrom && <img key={fadeFrom} src={fadeFrom} alt="" aria-hidden="true" className="px-art room-art-fade absolute inset-0 w-full h-full object-contain pointer-events-none" draggable={false} />}
    </>
  );
});

function Placed({ slot, item, dropped, children }: { slot: DecorSlot; item: DecorItem; dropped: { slot: DecorSlot; key: number } | null; children: ReactNode }) {
  const fresh = dropped?.slot === slot;
  const r = DECOR_SLOTS.find((s) => s.id === slot)?.rect;
  return (
    <g key={fresh ? `${item.id}-${dropped!.key}` : item.id} className={fresh ? 'room-drop' : ''} style={r ? { transformOrigin: `${r[0] + r[2] / 2}px ${r[1] + r[3]}px` } : undefined}>
      {children}
      {fresh && r && (
        <g className="room-dust" aria-hidden="true" data-px-skip="">
          {[-1, -0.5, 0, 0.5, 1].map((f, i) => (
            <circle key={i} cx={r[0] + r[2] / 2 + f * r[2] * 0.45} cy={r[1] + r[3] - 6} r={10 + (i % 2) * 5} fill="#fff" opacity={0.5} style={{ animationDelay: `${0.18 + i * 0.03}s`, ['--dx' as string]: `${f * 30}px` }} />
          ))}
        </g>
      )}
    </g>
  );
}

/** A touch pad: put your thumb down and slide it the way you want to walk (2026-11-17). */
function Joystick({ onMove, onEnd }: { onMove: (dx: number, dy: number) => void; onEnd: () => void }) {
  // The knob is moved straight on the page: no React render for every thumb movement (2026-11-27).
  const pad = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLSpanElement>(null);
  const base = useRef<{ x: number; y: number; pointer: number } | null>(null);
  const R = 21;
  const setKnob = (x: number, y: number, on: boolean) => {
    if (knob.current) knob.current.style.transform = `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))`;
    pad.current?.classList.toggle('room-stick-on', on);
  };
  const move = (e: React.PointerEvent) => {
    const b = base.current;
    if (!b || b.pointer !== e.pointerId) return;
    let x = e.clientX - b.x;
    let y = e.clientY - b.y;
    const d = Math.hypot(x, y);
    if (d > R) {
      x = (x / d) * R;
      y = (y / d) * R;
    }
    setKnob(x, y, true);
    // A small dead zone in the middle so a resting thumb doesn't drift.
    if (d < 6) onMove(0, 0);
    else onMove(x / R, y / R);
  };
  const end = (e: React.PointerEvent) => {
    if (base.current?.pointer !== e.pointerId) return;
    base.current = null;
    setKnob(0, 0, false);
    onEnd();
  };
  return (
    <div
      ref={pad}
      role="slider"
      aria-label={t('world.walk')}
      aria-valuenow={0}
      className="room-stick relative shrink-0 rounded-full select-none touch-none"
      onPointerDown={(e) => {
        e.stopPropagation();
        if (base.current) return;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        const r = e.currentTarget.getBoundingClientRect();
        base.current = { pointer: e.pointerId, x: r.left + r.width / 2, y: r.top + r.height / 2 };
        move(e);
      }}
      onPointerMove={(e) => {
        e.stopPropagation();
        move(e);
      }}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
      onContextMenu={(e) => e.preventDefault()}
    >
      <span className="room-stick-arrows" aria-hidden="true" />
      <span ref={knob} className="room-stick-knob" style={{ transform: 'translate(-50%, -50%)' }} aria-hidden="true" />
    </div>
  );
}

/** In front of the desk chair, where the character stands before sitting down (just clear of its base). */
const CHAIR_FRONT = 522;

/**
 * Between standing on the floor spot (g = 0) and sitting in the seat (g = 1), scooted in to the desk
 * by s (2026-12-06). Position and size are blended in room units, so it is one smooth movement
 * that the sprite's sit-down frames play over, instead of a CSS slide that ran on its own clock.
 */
function glideStyle(floor: { x: number; y: number }, spot: RestSpot, seat: Seat, big: boolean) {
  const fw = (big ? CHAR_W : 172) * (0.92 + ((floor.y - 500) / 52) * 0.16);
  const sw = (big ? CHAR_W : 172) * spot.scale * (1 - 0.03 * seat.s);
  const below = (w: number) => (big ? (w / SPRITE_W) * (SPRITE_H - HEADROOM - 30) : 0);
  const g = Math.min(1, Math.max(0, seat.g));
  const fy = floor.y + below(fw);
  const sy = spot.y - seat.s * SCOOT + below(sw);
  const x = floor.x + (spot.x - floor.x) * g;
  const y = fy + (sy - fy) * g;
  const w = fw + (sw - fw) * g;
  return {
    left: `${(x / ROOM_W) * 100}%`,
    bottom: `${((ROOM_H - y) / ROOM_H) * 100}%`,
    width: `${(w / ROOM_W) * 100}%`,
    transform: 'translateX(-50%)',
    zIndex: g > 0 ? '600' : String(Math.round(floor.y)),
  };
}

/** Where the character stands: further back is a little smaller. */
/** Sitting: feet on the spot. Lying down: the sprite's centre on the mattress (it's turned on its side). */
function restStyle(r: RestSpot, big = false) {
  const w = (big ? CHAR_W : 172) * r.scale;
  if (big && r.kind === 'bed') {
    // Lying down: the sprite is turned on its side, so its height runs along the mattress.
    const h = (w * SPRITE_H) / SPRITE_W;
    return {
      left: `${(r.x / ROOM_W) * 100}%`,
      bottom: `${((ROOM_H - r.y - h / 2) / ROOM_H) * 100}%`,
      width: `${(w / ROOM_W) * 100}%`,
      transform: 'translateX(-50%)',
      zIndex: '600',
    };
  }
  // Sitting: the sprite's feet are a little above the bottom of its canvas.
  const feet = big ? (w / SPRITE_W) * (SPRITE_H - HEADROOM - 30) : 0;
  const y = r.kind === 'bed' ? r.y + w / 2 : r.y + feet;
  return {
    left: `${(r.x / ROOM_W) * 100}%`,
    bottom: `${((ROOM_H - y) / ROOM_H) * 100}%`,
    width: `${(w / ROOM_W) * 100}%`,
    transform: 'translateX(-50%)',
    zIndex: '600',
  };
}

function charStyle(p: { x: number; y: number }, big = false) {
  const w = (big ? CHAR_W : 172) * (0.92 + ((p.y - 500) / 52) * 0.16);
  // The sprite's feet sit 2 pixels above the bottom of its canvas (the floor shadow is below them).
  const below = big ? (w / SPRITE_W) * (SPRITE_H - HEADROOM - 30) : 0;
  if (big) {
    const x = 100 * p.x / CHAR_W - 50;
    const y = 100 * (p.y + below - ROOM_H) / (CHAR_W * SPRITE_H / SPRITE_W);
    return {
      left: '0px', bottom: '0px', width: `${100 * CHAR_W / ROOM_W}%`,
      transformOrigin: '50% 100%',
      transform: `translate3d(${x}%, ${y}%, 0) scale(${w / CHAR_W})`,
      zIndex: String(Math.round(p.y)),
    };
  }
  return {
    left: `${(p.x / ROOM_W) * 100}%`,
    bottom: `${((ROOM_H - p.y - below) / ROOM_H) * 100}%`,
    width: `${(w / ROOM_W) * 100}%`,
    transform: 'translateX(-50%)',
    zIndex: String(Math.round(p.y)),
  };
}

/** The walking legs: only this little part re-renders every step, not the whole room. */
function Stepper({ moving, children }: { moving: boolean; children: ReactNode }) {
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    if (!moving) {
      setFrame(0);
      return;
    }
    setFrame(1);
    const id = setInterval(() => setFrame((f) => (f === 1 ? 2 : 1)), 160);
    return () => clearInterval(id);
  }, [moving]);
  return <WalkStepContext.Provider value={frame}>{children}</WalkStepContext.Provider>;
}

/** The tiny ghost that peeks out some nights (easter egg). */
function GhostPx() {
  // 11 x 12 pixel ghost: 1 = body, 2 = eyes/mouth.
  const rows = ['...11111...', '..1111111..', '.111111111.', '.112111211.', '.112111211.', '11111111111', '11111211111', '11111111111', '11111111111', '11111111111', '11.111.1111', '1...1...11.'];
  return (
    <svg viewBox="0 0 11 12" width="100%" height="100%" shapeRendering="crispEdges">
      {rows.flatMap((r, y) => [...r].map((c, x) => (c === '.' ? null : <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={c === '1' ? '#f4f6ff' : '#1d1f2b'} />)))}
    </svg>
  );
}
