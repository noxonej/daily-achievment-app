import type { DecorSlot, PlacedDecor, WorldState } from '../../lib/types';
import { DECOR, DECOR_SLOTS, PROPERTIES, decorFor, type DecorItem } from '../catalog';
import { ART_BOUNDS } from './artBounds';

/**
 * Free decorating (2026-11-27). Decorations (posters, art, shelves, plants, collectibles, lamps and
 * rugs) are no longer stuck in one spot each: you can put as many as you like (up to MAX_PLACED),
 * the same one more than once, anywhere on the wall or floor. The big pieces stay unique: one bed,
 * one sofa and one desk setup (desk, chair, computer), plus the window and ceiling light.
 *
 * Positions are saved in world.layout (top-left corner in room units, 1200 × 560). Older saves
 * have no layout yet: layoutOf() builds one from the spots they had and their extra shelves.
 */

export const MOVABLE: DecorSlot[] = ['poster', 'art', 'shelf', 'plant', 'collectible', 'lamp', 'rug'];
export const WALL: DecorSlot[] = ['poster', 'art', 'shelf'];
export const MAX_PLACED = 30;
export const isMovable = (slot: DecorSlot) => MOVABLE.includes(slot);
export const onWall = (slot: DecorSlot) => WALL.includes(slot);

const SCALE = { s: 0.7, m: 1, l: 1.35 } as const;

export function rectOf(slot: DecorSlot): [number, number, number, number] {
  return DECOR_SLOTS.find((s) => s.id === slot)!.rect;
}

/** Where everything movable is. Saves without a layout get one made from their old spots. */
export function layoutOf(world: WorldState): PlacedDecor[] {
  if (world.layout) return world.layout;
  const out: PlacedDecor[] = [];
  for (const slot of MOVABLE) {
    const item = decorFor(world, slot);
    if (item.model === 'none') continue;
    const [x, y] = rectOf(slot);
    const size = slot === 'poster' || slot === 'art' ? world.sizes?.[slot] : undefined;
    const p: PlacedDecor = { uid: slot, id: item.id, x, y };
    if (size && size !== 'm') {
      // Old sizes grew from the middle of the spot; keep the picture where it was.
      const [, , w, h] = rectOf(slot);
      const k = SCALE[size];
      p.x = Math.round(x + (w - w * k) / 2);
      p.y = Math.round(y + (h - h * k) / 2);
      p.s = size;
    }
    out.push(p);
  }
  (world.extras ?? []).forEach((e, i) => {
    if (DECOR.some((d) => d.id === e.id)) out.push({ uid: `x${i}`, id: e.id, x: e.x, y: e.y });
  });
  return out;
}

export function itemOf(p: Pick<PlacedDecor, 'id'>): DecorItem | undefined {
  return DECOR.find((d) => d.id === p.id);
}

/** The box an item takes up in the room: [x, y, w, h]. */
export function boxOf(p: Pick<PlacedDecor, 'id' | 'x' | 'y' | 's'>): [number, number, number, number] {
  const item = itemOf(p);
  const [, , w, h] = item ? rectOf(item.slot) : [0, 0, 80, 80];
  const k = SCALE[p.s ?? 'm'];
  return [p.x, p.y, w * k, h * k];
}

/** SVG transform that moves an item drawn at its old spot to where it is placed (and its size). */
export function placeTransform(p: Pick<PlacedDecor, 'id' | 'x' | 'y' | 's'>): string {
  const item = itemOf(p);
  if (!item) return '';
  const [rx, ry] = rectOf(item.slot);
  const k = SCALE[p.s ?? 'm'];
  return `translate(${p.x} ${p.y}) scale(${k}) translate(${-rx} ${-ry})`;
}

/** Keeps an item on its surface: wall things on the wall, floor things standing on the floor. */
export function clampSpot(slot: DecorSlot, x: number, y: number, w: number, h: number): { x: number; y: number } {
  const cx = Math.round(Math.min(1200 - 36 - w, Math.max(36, x)));
  if (onWall(slot)) return { x: cx, y: Math.round(Math.min(388 - h, Math.max(34, y))) };
  if (slot === 'rug') return { x: cx, y: Math.round(Math.min(556 - h, Math.max(410, y))) };
  // Standing things: their feet between the back of the floor and the front edge.
  // (2026-12-01: no further forward than 526, so the front of the room stays free to walk past.)
  const feet = Math.min(526, Math.max(430, y + h));
  return { x: cx, y: Math.round(feet - h) };
}

type Box = [number, number, number, number];

/** The window's glass for a home tier (moved here from Room.tsx so placement can avoid it). */
export function windowRect(tier: number): { x: number; y: number; w: number; h: number } {
  if (tier >= 6) return { x: 420, y: 46, w: 300, h: 262 };
  const w = 176 + tier * 16;
  const h = 150 + tier * 12;
  return { x: 570 - w / 2, y: 70 - tier * 4, w, h };
}

/** Where the drawing really is (not the whole slot box): what you see, at its size. */
export function artBoxOf(p: Pick<PlacedDecor, 'id' | 'x' | 'y' | 's'>): Box {
  const item = itemOf(p);
  const b = item && ART_BOUNDS[`${item.slot}:${item.model}`];
  if (!b) return boxOf(p);
  const k = SCALE[p.s ?? 'm'];
  return [p.x + b[0] * k, p.y + b[1] * k, b[2] * k, b[3] * k];
}

/** The drawings of the big fixed furniture (bed, sofa, desk, chair, screens, table). */
function furnitureArt(world: WorldState, slots: DecorSlot[] = ['bed', 'seat', 'desk', 'chair', 'tech', 'table']): Box[] {
  const out: Box[] = [];
  for (const slot of slots) {
    const item = decorFor(world, slot);
    if (item.model === 'none') continue;
    const [x, y] = rectOf(slot);
    out.push(artBoxOf({ id: item.id, x, y }));
  }
  return out;
}

/** The window with its frame, sill and curtains for this home. */
function windowBox(world: WorldState): Box {
  const tier = (PROPERTIES.find((p) => p.id === world.property) ?? PROPERTIES[0]).tier;
  const w = windowRect(tier);
  const model = decorFor(world, 'window').model;
  const m = model === 'curtains' || model === 'velvet' || model === 'sheer' ? 34 : 12;
  return [w.x - m, w.y - 14, w.w + 2 * m, w.h + 34];
}

/**
 * Each home's own architecture that nothing should hang on or poke into (2026-12-02): the attic's
 * slanted ceiling, the chalet's A-frame beams, pillars and columns at the sides, the treehouse
 * branch. Things used to be put right on top of these when you moved home or bought something.
 */
export function shellHit(property: string, [x, y, w, h]: Box, wall: boolean): string | null {
  const r = x + w;
  switch (property) {
    case 'attic': {
      // The slopes run from (470, 0) down to the side walls at y 360.
      const edge = (yy: number) => (yy >= 360 ? 0 : 470 * (1 - yy / 360) + 10);
      if (x < edge(y) || r > 1200 - edge(y)) return 'the ceiling';
      return null;
    }
    case 'chalet': {
      const beam = (xx: number) => (xx <= 600 ? 120 - xx / 5 : (xx - 600) / 5) + 16;
      if (y < beam(x) || y < beam(r) || (x < 600 && r > 600 && y < 16)) return 'the beams';
      if (x < 34 || r > 1166) return 'the wall';
      return null;
    }
    case 'cabin':
      if (y < 64 && [60, 380, 760, 1100].some((bx) => r > bx && x < bx + 30)) return 'the beams';
      return null;
    case 'treehouse':
      if (wall && ((x < 180 && y < 84) || (r > 836 && y < 132))) return 'the branches';
      return null;
    case 'beachhut':
      return y < 50 ? 'the roof' : null;
    case 'city':
      return wall && x < 86 ? 'the pillar' : null;
    case 'loft':
      return wall && (x < 46 || r > 1154) ? 'the pillar' : null;
    case 'lighthouse': {
      // Portholes low on the sides and the ship's wheel up on the right (shells.tsx).
      if (y < 26) return 'the ceiling';
      const hit = (bx: number, by: number, bw: number, bh: number) => x < bx + bw && r > bx && y < by + bh && y + h > by;
      if (wall && (hit(112, 274, 76, 76) || hit(1012, 274, 76, 76))) return 'the porthole';
      if (wall && hit(284, 84, 92, 92)) return "the ship's wheel";
      return null;
    }
    case 'villa':
    case 'mansion':
      return wall && (x < 56 || r > 1144) ? 'the column' : null;
    case 'room':
      return wall && r > 1124 && y + h > 276 ? 'the radiator' : null;
    default:
      return null;
  }
}

function overlapShare(a: Box, b: Box): number {
  const ix = Math.max(0, Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]));
  const iy = Math.max(0, Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]));
  return (ix * iy) / Math.max(1, Math.min(a[2] * a[3], b[2] * b[3]));
}

/** Where a standing thing touches the floor, with a little depth (so things can't stand in a row behind each other). */
function feetOf([x, y, w, h]: Box): Box {
  return [x + w * 0.12, y + h - 34, w * 0.76, 34];
}

/** Big furniture's floor footprint (things can't stand inside a bed or sofa). */
function furnitureFeet(world: WorldState): Box[] {
  const out: Box[] = [];
  for (const slot of ['bed', 'seat', 'desk', 'chair', 'table'] as DecorSlot[]) {
    if (decorFor(world, slot).model === 'none') continue;
    const [x, y, w, h] = rectOf(slot);
    out.push([x + 10, y + h - 40, w - 20, 40]);
  }
  return out;
}

/**
 * Why a spot doesn't work (or null when it's fine): overlapping another decoration, the window,
 * the home's architecture or a big piece of furniture.
 *
 * `strict` is for spots the app picks by itself (buying, gifts, tidying up): then things also keep
 * clear of the furniture's drawing and the front of the floor, so nothing ends up in front of the
 * sofa or on top of the desk. When you drag something yourself, only real overlaps count.
 */
export function blockedBy(world: WorldState, layout: PlacedDecor[], cand: Pick<PlacedDecor, 'id' | 'x' | 'y' | 's'> & { uid?: string }, strict = false): string | null {
  const item = itemOf(cand);
  if (!item) return 'unknown';
  return overlapsDecor(layout, cand, strict) ?? hardBlocked(world, cand) ?? (strict ? untidy(world, cand) : null);
}

/** Another decoration in the way (on the same surface). */
function overlapsDecor(layout: PlacedDecor[], cand: Pick<PlacedDecor, 'id' | 'x' | 'y' | 's'> & { uid?: string }, strict = false): string | null {
  const item = itemOf(cand);
  if (!item) return 'unknown';
  const art = artBoxOf(cand);
  const wall = onWall(item.slot);
  const rug = item.slot === 'rug';
  const standing = !wall && !rug;
  for (const o of layout) {
    if (o.uid === cand.uid) continue;
    const oi = itemOf(o);
    if (!oi) continue;
    const other = artBoxOf(o);
    if (wall && onWall(oi.slot) && overlapShare(art, other) > 0.04) return oi.name;
    if (rug && oi.slot === 'rug' && overlapShare(art, other) > 0.3) return oi.name;
    if (standing && !onWall(oi.slot) && oi.slot !== 'rug') {
      if (overlapShare(feetOf(art), feetOf(other)) > 0.2) return oi.name;
      // Standing in a row (one behind the other) hides the back one.
      if (overlapShare(art, other) > (strict ? 0.25 : 0.55)) return oi.name;
    }
  }
  return null;
}

/** Never OK, wherever the room is: over the window, on the home's beams or ceiling, inside furniture. */
function hardBlocked(world: WorldState, cand: Pick<PlacedDecor, 'id' | 'x' | 'y' | 's'>): string | null {
  const item = itemOf(cand);
  if (!item) return 'unknown';
  const art = artBoxOf(cand);
  const wall = onWall(item.slot);
  const rug = item.slot === 'rug';
  if (wall && overlapShare(art, windowBox(world)) > 0.04) return 'the window';
  if (!rug) {
    const shell = shellHit(world.property, art, wall);
    if (shell) return shell;
  }
  if (!wall && !rug) for (const f of furnitureFeet(world)) if (overlapShare(boxFeet(boxOf(cand)), f) > 0.25) return 'the furniture';
  return null;
}

/** Fine but untidy: standing in the walkway or in the furniture's way, or a picture behind furniture. */
function untidy(world: WorldState, cand: Pick<PlacedDecor, 'id' | 'x' | 'y' | 's'>): string | null {
  const item = itemOf(cand);
  if (!item || item.slot === 'rug') return null;
  const art = artBoxOf(cand);
  if (onWall(item.slot)) {
    for (const f of furnitureArt(world)) if (overlapShare(art, f) > 0.15) return 'the furniture';
    return null;
  }
  if (art[1] + art[3] > 492) return 'the walkway';
  for (const f of furnitureArt(world, ['bed', 'seat', 'desk', 'chair', 'table'])) if (overlapShare(art, f) > 0.2) return 'the furniture';
  return null;
}

/** The base strip of a standing thing's slot box (the old footprint, kept for furniture checks). */
function boxFeet([x, y, w, h]: Box): Box {
  return [x + w * 0.12, y + h - 26, w * 0.76, 26];
}

/**
 * How cluttered a spot would look (0 = nothing in the way): how much of the item's drawing would
 * cover, or be covered by, other decorations and the furniture, plus a little for standing in the
 * walkway at the front of the room. Standing *behind* furniture counts double: from the front it
 * looks like the thing is floating on the wall above the sofa.
 */
function clutter(layout: PlacedDecor[], cand: Pick<PlacedDecor, 'id' | 'x' | 'y' | 's'>, furniture: Box[]): number {
  const item = itemOf(cand);
  if (!item) return 99;
  const art = artBoxOf(cand);
  const wall = onWall(item.slot);
  const rug = item.slot === 'rug';
  const feet = art[1] + art[3];
  let n = 0;
  for (const o of layout) {
    const oi = itemOf(o);
    if (!oi) continue;
    if (rug !== (oi.slot === 'rug')) continue;
    const share = overlapShare(art, artBoxOf(o));
    n += wall === onWall(oi.slot) ? share : share * 0.6;
  }
  if (!rug)
    for (const f of furniture) {
      const share = overlapShare(art, f);
      n += share * (wall ? 1.4 : feet < f[1] + f[3] - 8 ? 2 : 1.6);
    }
  if (!wall && !rug && feet > 492) n += 0.25;
  return n;
}

/** Every spot worth trying for an item: across the whole wall or floor it belongs on. */
function spotsFor(slot: DecorSlot, w: number, h: number): Array<{ x: number; y: number }> {
  const ys: number[] = [];
  if (onWall(slot)) for (let y = 34; y <= 388 - h; y += 20) ys.push(y);
  else if (slot === 'rug') for (let y = 410; y <= 556 - h; y += 15) ys.push(y);
  else for (let feet = 430; feet <= 526; feet += 16) ys.push(feet - h);
  const out: Array<{ x: number; y: number }> = [];
  for (let x = 36; x <= 1164 - w; x += 20) for (const y of ys) out.push(clampSpot(slot, x, y, w, h));
  return out;
}

/**
 * A free spot for a new item (2026-12-02 rework): of all the spots on its wall or floor, the least
 * cluttered one that doesn't overlap anything, nearest its usual spot when several look the same.
 * Spots over the window or on the home's beams are never used. Before, it took the first spot that
 * technically didn't overlap, so a filling room ended up with lamps stacked behind each other,
 * plants in front of the sofa and posters on the attic ceiling.
 */
export function freeSpot(world: WorldState, layout: PlacedDecor[], id: string, s?: PlacedDecor['s']): { x: number; y: number } {
  const item = itemOf({ id });
  if (!item) return { x: 600, y: 300 };
  const [rx, ry] = rectOf(item.slot);
  const [, , w, h] = boxOf({ id, x: 0, y: 0, s });
  const home = clampSpot(item.slot, rx, ry, w, h);
  const furniture = furnitureArt(world);
  let best = home;
  let bestScore = Infinity;
  for (const t of spotsFor(item.slot, w, h)) {
    const cand = { id, s, ...t };
    if (hardBlocked(world, cand)) continue;
    // A real overlap only when there's nowhere else; distance only breaks ties.
    const score = (overlapsDecor(layout, cand) ? 1000 : 0) + Math.round(clutter(layout, cand, furniture) * 20) + Math.hypot(t.x - home.x, t.y - home.y) / 2000;
    if (score < bestScore) {
      bestScore = score;
      best = t;
    }
  }
  return best;
}

/**
 * Tidy up (2026-12-02): anything that overlaps something, hangs over the window or sits on the
 * home's beams or ceiling moves to the nearest good spot. Everything else stays exactly where you
 * put it. Runs once on old saves and whenever you move to another home (the window and walls
 * change shape between homes).
 */
export function tidyLayout(world: WorldState): WorldState {
  if (!world.layout) {
    // Old saves without a layout: only make one if something actually needs to move.
    const tidied = tidyList(world, layoutOf(world));
    return tidied ? { ...world, layout: tidied } : world;
  }
  const tidied = tidyList(world, world.layout);
  return tidied ? { ...world, layout: tidied } : world;
}

function tidyList(world: WorldState, layout: PlacedDecor[]): PlacedDecor[] | null {
  const kept: PlacedDecor[] = [];
  let changed = false;
  for (const p of layout) {
    const item = itemOf(p);
    if (!item) {
      kept.push(p);
      continue;
    }
    const [, , w, h] = boxOf({ ...p, x: 0, y: 0 });
    let q: PlacedDecor = { ...p, ...clampSpot(item.slot, p.x, p.y, w, h) };
    if (blockedBy(world, kept, q)) q = { ...q, ...freeSpot(world, kept, p.id, p.s) };
    if (q.x !== p.x || q.y !== p.y) changed = true;
    kept.push(q);
  }
  return changed ? kept : null;
}
