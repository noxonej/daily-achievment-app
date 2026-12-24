import type { WorldState } from '../../lib/types';
import { decorFor } from '../catalog';
import { boxOf, itemOf, layoutOf, onWall } from './layout';

/**
 * Furniture collision (2026-12-01).
 *
 * The room is a stage seen from the front: the character walks left/right and a little forward/back
 * on a strip of floor (feet between y 500 at the back and 552 at the front, in room units). Most big
 * furniture (bed, sofa, desk) stands behind that strip. Things whose feet are on the strip (the coffee
 * table, the desk chair, and plants, lamps or collectibles you moved forward) are solid: each one has a
 * footprint on the floor that the character's feet can't enter.
 *
 * - Footprints come from where things really are (fixed spots and the saved layout), so moving a
 *   decoration moves its footprint too.
 * - A footprint never reaches the front edge of the strip (FRONT_LANE), so there is always a way round
 *   in front: nothing can wall the character in, whatever the layout.
 * - Movement is tried one axis at a time, so you slide along an edge instead of stopping dead, and
 *   near a corner the character slips round it (no getting stuck on corners).
 */

export interface Solid {
  id: string;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

export interface Bounds {
  loX: number;
  hiX: number;
  loY: number;
  hiY: number;
}

/** Half the width of the character's feet, and half their depth (room units). */
export const FOOT_HALF = 24;
export const FOOT_DEPTH = 4;
/** The walkable strip (feet y). */
export const BAND_TOP = 500;
export const BAND_BOTTOM = 552;
export const WALK_BOUNDS = { loX: 90, hiX: 1110, loY: BAND_TOP, hiY: BAND_BOTTOM };
/** No footprint goes further forward than this, so the front of the room always stays open. */
export const FRONT_LANE = 532;
/** Things standing further back than this are behind the walkable strip. */
const IN_BAND_FROM = 488;
/** How far (room units) the character slips sideways round a corner instead of stopping. */
const SLIP = 12;

/** Feet line of the coffee table and desk chair drawings. */
const FIXED_FEET = 508;
const FIXED_HALF: Record<'table' | 'chair', Record<string, number>> = {
  table: { crate: 42, round: 62, glass: 68, slab: 70, marble: 52, default: 60 },
  // Swivel chairs drawn to the character's size (2026-12-06): the star base is about 84 wide.
  chair: { stool: 32, office: 42, racer: 42, throne: 44, ergo: 42, egg: 36, windsor: 34, mesh: 42, default: 42 },
};

/** A footprint for something standing with its feet at `feet`, spanning x..x+w (trimmed to its base). */
function footprint(id: string, x: number, w: number, feet: number, trim = 0.16): Solid | null {
  if (feet < IN_BAND_FROM) return null;
  const y1 = Math.min(feet + 10, FRONT_LANE);
  const y0 = Math.min(feet - 34, y1 - 8);
  return { id, x0: x + w * trim, x1: x + w * (1 - trim), y0, y1 };
}

/** Everything solid on the walkable strip, for this room as it is now. */
export function solidsOf(world: WorldState): Solid[] {
  const out: Solid[] = [];
  for (const slot of ['table', 'chair'] as const) {
    const model = decorFor(world, slot).model;
    if (model === 'none') continue;
    // Measured from the drawings in furniture.tsx (their shadows): centre x and half width.
    const half = FIXED_HALF[slot][model] ?? FIXED_HALF[slot].default;
    const cx = slot === 'table' ? 570 : 1000;
    const s = footprint(`slot:${slot}`, cx - half, half * 2, FIXED_FEET, 0);
    if (s) out.push(s);
  }
  for (const p of layoutOf(world)) {
    const item = itemOf(p);
    if (!item || item.model === 'none' || onWall(item.slot) || item.slot === 'rug') continue;
    const [x, y, w, h] = boxOf(p);
    const s = footprint(p.uid, x, w, y + h, 0.22);
    if (s) out.push(s);
  }
  return out;
}

/** The solid the feet at (x, y) stand in, if any. */
export function hit(x: number, y: number, solids: Solid[]): Solid | null {
  for (const s of solids) {
    if (x + FOOT_HALF > s.x0 && x - FOOT_HALF < s.x1 && y + FOOT_DEPTH > s.y0 && y - FOOT_DEPTH < s.y1) return s;
  }
  return null;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * One step of movement from `p` by (dx, dy), stopped by furniture and the room's bounds.
 * X first (with a slip round corners), then y.
 */
export function moveWithCollision(p: { x: number; y: number }, dx: number, dy: number, solids: Solid[], b: Bounds): { x: number; y: number; blockedX: boolean; blockedY: boolean } {
  let { x, y } = p;
  let blockedX = false;
  let blockedY = false;
  // If something was just put where you stand, step out of it first (never stuck inside).
  if (hit(x, y, solids)) {
    const out = nearestFree(p, solids, b);
    x = out.x;
    y = out.y;
  }
  if (dx) {
    const nx = clamp(x + dx, b.loX, b.hiX);
    const s = hit(nx, y, solids);
    if (!s) x = nx;
    else {
      blockedX = true;
      // Up against its side.
      x = dx > 0 ? Math.max(x, Math.min(nx, s.x0 - FOOT_HALF - 0.01)) : Math.min(x, Math.max(nx, s.x1 + FOOT_HALF + 0.01));
      // Corner: if the edge is only just in the way, slide round it rather than stopping.
      const toFront = s.y1 + FOOT_DEPTH + 0.01 - y;
      const toBack = y - (s.y0 - FOOT_DEPTH - 0.01);
      const slip = Math.abs(dx) * 0.9;
      if (!dy && toFront <= SLIP && y + toFront <= b.hiY) dy = Math.min(slip, toFront);
      else if (!dy && toBack <= SLIP && y - toBack >= b.loY) dy = -Math.min(slip, toBack);
    }
  }
  if (dy) {
    const ny = clamp(y + dy, b.loY, b.hiY);
    const s = hit(x, ny, solids);
    if (!s) y = ny;
    else {
      blockedY = true;
      y = dy > 0 ? Math.max(y, Math.min(ny, s.y0 - FOOT_DEPTH - 0.01)) : Math.min(y, Math.max(ny, s.y1 + FOOT_DEPTH + 0.01));
    }
  }
  return { x, y, blockedX, blockedY };
}

/** The closest spot where the feet are free (forward first, since the front is always open). */
export function nearestFree(p: { x: number; y: number }, solids: Solid[], b: Bounds): { x: number; y: number } {
  if (!hit(p.x, p.y, solids)) return p;
  for (let d = 1; d <= 80; d += 1) {
    const tries = [
      { x: p.x, y: p.y + d },
      { x: p.x - d, y: p.y },
      { x: p.x + d, y: p.y },
      { x: p.x, y: p.y - d },
    ];
    for (const c of tries) {
      if (c.x < b.loX || c.x > b.hiX || c.y < b.loY || c.y > b.hiY) continue;
      if (!hit(c.x, c.y, solids)) return c;
    }
  }
  return { x: p.x, y: b.hiY };
}

/** Project taps and furniture targets onto the reachable floor, including the edges of the room. */
export function walkTarget(x: number, y: number, solids: Solid[]) {
  const p = { x: clamp(x, WALK_BOUNDS.loX, WALK_BOUNDS.hiX), y: clamp(y, BAND_TOP, BAND_BOTTOM) };
  return nearestFree(p, solids, WALK_BOUNDS);
}

/**
 * Steering for walking by yourself to a spot (tap the sofa, a lamp, a hidden curio...):
 * head straight for it, and when something is in the way, step forward into the open front lane first.
 */
export function steer(p: { x: number; y: number }, to: { x: number; y: number }, solids: Solid[]): { dx: number; dy: number } {
  const gx = to.x - p.x;
  const gy = to.y - p.y;
  const dx = Math.abs(gx) < 3 ? 0 : Math.sign(gx) * 0.8;
  let dy = Math.abs(gy) < 3 ? 0 : Math.sign(gy) * 0.8;
  if (dx && hit(p.x + Math.sign(dx) * 6, p.y, solids)) dy = 0.8;
  // Don't come back from the front lane while something is still between you and the target.
  else if (dy < 0 && dx) {
    const lo = Math.min(p.x, to.x);
    const hi = Math.max(p.x, to.x);
    if (solids.some((s) => s.x1 + FOOT_HALF > lo && s.x0 - FOOT_HALF < hi && p.y - 6 < s.y1 + FOOT_DEPTH)) dy = 0;
  }
  return { dx, dy };
}

/** At low frame rates one step can exceed the remaining distance. Never overshoot
 * the destination, but allow steering away from it to walk around furniture. */
export function approach(p: { x: number; y: number }, to: { x: number; y: number }, dx: number, dy: number) {
  const limit = (step: number, left: number) => step * left > 0 && Math.abs(step) > Math.abs(left) ? left : step;
  return { dx: limit(dx, to.x - p.x), dy: limit(dy, to.y - p.y) };
}
