import type { AppState } from './types';
import { hashString } from './hash';
import { daysBetween, todayKey } from './date';
import { KNOWLEDGE, type KnowledgeCard } from '../data/knowledge';

/**
 * Free things to find (2026-12-01).
 *
 * - Curios: one small thing is hidden on the floor of your home each day. Walk up to it to pick it
 *   up (+CURIO_COINS). Twelve kinds to collect; finding them unlocks free furniture.
 * - Knowledge card: one short, true fact a day (data/knowledge.ts), read on Today or at the desk
 *   (+CARD_COINS). Reading cards unlocks free furniture too.
 *
 * Both are once a day, by the app's trusted day key, so they can't be farmed.
 */
export const CURIO_COINS = 15;
export const CARD_COINS = 5;
/** How many days we remember (enough for years of milestones, still small). */
const KEEP = 800;

export interface Curio {
  id: string;
  name: string;
  /** Short line shown when you find it. */
  line: string;
  /** Pixel colours: body and shine. */
  c: string;
  hi: string;
}

export const CURIOS: Curio[] = [
  { id: 'coin', name: 'Old coin', line: 'Someone spent this a hundred years ago.', c: '#c8902e', hi: '#f6d77a' },
  { id: 'fossil', name: 'Fossil shell', line: 'Millions of years old. Still in one piece.', c: '#a39784', hi: '#e0d6c3' },
  { id: 'shell', name: 'Seashell', line: 'You can almost hear the sea.', c: '#e7b9a4', hi: '#fbe6db' },
  { id: 'feather', name: 'Blue feather', line: 'A jay must have flown past the window.', c: '#3f7fc0', hi: '#9cc9f0' },
  { id: 'marble', name: 'Glass marble', line: 'A swirl of colour, caught in glass.', c: '#3aa38c', hi: '#b5efe0' },
  { id: 'key', name: 'Brass key', line: 'It opens something. Nobody knows what.', c: '#b8892f', hi: '#f0cf72' },
  { id: 'stamp', name: 'Postage stamp', line: 'It travelled across the world on a letter.', c: '#c2463e', hi: '#f2b2a6' },
  { id: 'meteorite', name: 'Meteorite crumb', line: 'It fell from space. Really.', c: '#4b4a52', hi: '#9897a3' },
  { id: 'compass', name: 'Pocket compass', line: 'It always knows which way is north.', c: '#8b6446', hi: '#e8dcc8' },
  { id: 'watch', name: 'Pocket watch', line: 'Still ticking after all these years.', c: '#9aa0a8', hi: '#e6e9ee' },
  { id: 'bottle', name: 'Message in a bottle', line: '"Keep going." That\'s all it says.', c: '#4f9a5c', hi: '#bfe8c4' },
  { id: 'crystal', name: 'Amethyst crystal', line: 'It grew slowly, a tiny bit at a time.', c: '#8457c4', hi: '#d6bff5' },
];

export const curioById = (id: string | undefined): Curio | undefined => CURIOS.find((c) => c.id === id);

/** Today's curio and where on the floor it lies (room units; the caller moves it clear of furniture). */
export function curioFor(day: string): { curio: Curio; x: number; y: number } {
  const h = hashString(`curio:${day}`);
  // Kept to the middle of the room: near the walls the camera stops and the walk pad can block the way.
  return { curio: CURIOS[h % CURIOS.length], x: 300 + (hashString(`curio-x:${day}`) % 600), y: 512 + (h % 3) * 12 };
}

export function foundToday(state: Pick<AppState, 'curios'>, day = todayKey()): boolean {
  return !!state.curios?.found?.[day];
}

/** How many of each kind you have. */
export function curioCounts(state: Pick<AppState, 'curios'>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const id of Object.values(state.curios?.found ?? {})) out[id] = (out[id] ?? 0) + 1;
  return out;
}

/** Keeps the newest KEEP days. */
export function trimDays<T>(rec: Record<string, T>): Record<string, T> {
  const keys = Object.keys(rec).sort();
  if (keys.length <= KEEP) return rec;
  return Object.fromEntries(keys.slice(-KEEP).map((k) => [k, rec[k]]));
}

const EPOCH = '2026-01-01';

/** Today's knowledge card: goes through the whole list before any card comes back. */
export function cardFor(day: string): KnowledgeCard {
  const n = daysBetween(EPOCH, day);
  // A fixed shuffle (by id hash), then one a day, so neighbouring days mix topics.
  const order = [...KNOWLEDGE].sort((a, b) => hashString(a.id) - hashString(b.id));
  return order[((n % order.length) + order.length) % order.length];
}

export function cardReadToday(state: Pick<AppState, 'knowledge'>, day = todayKey()): boolean {
  return !!state.knowledge?.read?.[day];
}
