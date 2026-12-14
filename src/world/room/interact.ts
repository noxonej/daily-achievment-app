import type { WorldState } from '../../lib/types';
import { PROPERTIES, decorFor } from '../catalog';
import { boxOf, itemOf, layoutOf } from './layout';
import { remember } from './life';
import { contentText } from '../../lib/contentText';

/**
 * Everyday things you can do in your home (2026-12-01), kept apart from decorating and shopping.
 * In the room you just live: tap the bed to sleep, the sofa or chair to sit, a lamp to switch it,
 * the desk to sit down and read today's discovery, a plant to water it, the window to look out.
 * Changing or buying things happens only in Edit home mode.
 */

export type HotKind = 'lamp' | 'light' | 'desk' | 'plant' | 'window';

export interface Hotspot {
  key: string;
  kind: HotKind;
  /** Tap area in room units [x, y, w, h]. */
  box: [number, number, number, number];
  /** Where the character walks to first (feet); none = happens straight away. */
  walkTo?: { x: number; y: number };
  label: string;
}

/** Desk top and screen, and the seat part of the desk chair (so the two taps don't overlap). */
export const DESK_BOX: [number, number, number, number] = [860, 236, 260, 168];
export const CHAIR_SEAT_BOX: [number, number, number, number] = [922, 404, 156, 112];
const feetX = (x: number) => Math.min(1100, Math.max(100, Math.round(x)));

export function hotspots(world: WorldState, win: { x: number; y: number; w: number; h: number }): Hotspot[] {
  const out: Hotspot[] = [];
  for (const p of layoutOf(world)) {
    const item = itemOf(p);
    if (!item || item.model === 'none') continue;
    if (item.slot !== 'lamp' && item.slot !== 'plant') continue;
    const box = boxOf(p);
    const cx = box[0] + box[2] / 2;
    out.push({
      key: p.uid,
      kind: item.slot,
      box,
      // Stand beside it (not on top of it), on the side nearer the middle of the room.
      walkTo: { x: feetX(cx + (cx < 600 ? 1 : -1) * (box[2] / 2 + 18)), y: 510 },
      label: item.slot === 'lamp' ? `${item.name}: switch on or off` : `${item.name}: water it`,
    });
  }
  const property = PROPERTIES.find((p) => p.id === world.property) ?? PROPERTIES[0];
  out.push({ key: 'window', kind: 'window', box: [win.x + 20, win.y + 20, win.w - 40, win.h - 40], walkTo: { x: feetX(win.x + win.w / 2), y: 504 }, label: `Window: look outside (${property.view})` });
  if (decorFor(world, 'desk').model !== 'none' || decorFor(world, 'tech').model !== 'none') {
    // The desk top and screen (the chair in front of it is a seat of its own).
    out.push({ key: 'desk', kind: 'desk', box: DESK_BOX, label: 'Desk: sit down and read today’s discovery' });
  }
  // The fixture itself, hanging from the ceiling (drawn after the window so it wins where they overlap).
  if (decorFor(world, 'light').model !== 'none') out.push({ key: 'light', kind: 'light', box: [550, 0, 100, 140], label: 'Ceiling light: switch on or off' });
  return out;
}

/** Keys of everything that gives light and can be switched: placed lamps and the ceiling light. */
export function lightKeys(world: WorldState): string[] {
  const keys = layoutOf(world)
    .filter((p) => itemOf(p)?.slot === 'lamp' && itemOf(p)?.model !== 'none')
    .map((p) => p.uid);
  if (decorFor(world, 'light').model !== 'none') keys.push('light');
  return keys;
}

/** Lights you switched today ("on" / "off"); otherwise lights are on in the evening and at night. */
export function loadSwitches(day: string): Record<string, boolean> {
  try {
    const raw = remember('local', `squzo-lights:${day}`);
    const v = raw ? JSON.parse(raw) : {};
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
}

export function saveSwitches(day: string, v: Record<string, boolean>) {
  remember('local', `squzo-lights:${day}`, JSON.stringify(v));
}

export function isLit(key: string, switches: Record<string, boolean>, dark: boolean): boolean {
  return switches[key] ?? dark;
}

/** Plants watered today (once a day each). */
export function wateredToday(day: string): string[] {
  try {
    const v = JSON.parse(remember('local', `squzo-watered:${day}`) ?? '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

export function water(day: string, key: string): boolean {
  const list = wateredToday(day);
  if (list.includes(key)) return false;
  remember('local', `squzo-watered:${day}`, JSON.stringify([...list, key]));
  return true;
}

const VIEW_LINE: Record<string, [string, string]> = {
  city: ['Busy street down there.', 'City lights are on.'],
  park: ['Kids playing in the park.', 'The park is quiet now.'],
  skyline: ['What a skyline.', 'The city never sleeps.'],
  garden: ['The garden looks good.', 'Fireflies in the garden.'],
  hills: ['Green hills for miles.', 'Stars over the hills.'],
  sea: ['Waves all the way out.', 'Moonlight on the sea.'],
  cliffs: ['Long way down!', 'Wind on the cliffs.'],
  forest: ['Smells like pine.', 'An owl out there.'],
  snow: ['Fresh snow today.', 'Snow under the stars.'],
  beach: ['Beach day?', 'Hear the waves?'],
  space: ['Earth looks tiny.', 'So many stars.'],
  jungle: ['Parrots again!', 'The jungle at night…'],
};

export function windowLine(view: string, dark: boolean): string {
  const v = VIEW_LINE[view] ?? VIEW_LINE.city;
  return contentText(dark ? v[1] : v[0]);
}
