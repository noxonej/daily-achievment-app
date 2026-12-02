import type { AppState, Quest } from './types';
import { CAT_INFO, DISCOVER, difficultyFor, discoverById, type DiscoverCat, type DiscoverQuest } from '../data/discover';
import { DIFFICULTY_XP } from './xp';
import { hashString } from './hash';
import { daysBetween } from './date';

/**
 * Today's Discover quest (2026-12-01; it replaced the random daily wildcard).
 *
 * - Categories take turns, so learning days (money, mind, science, history, business, tech, the
 *   world) mix with doing days (move, people, create, focus, home). Never more than two learning
 *   days in a row.
 * - Inside a category, quests you've had come back only after the rest of the category was seen.
 * - Once a day you can ask for something else (the next category in the cycle).
 */

// Skills (2026-12-02) sits after Focus, so there are still never more than two learning days in a row.
export const ROTATION: DiscoverCat[] = ['finance', 'body', 'science', 'social', 'psychology', 'creative', 'world', 'business', 'focus', 'skills', 'history', 'home', 'tech'];

/** How many quest ids we remember (enough for the whole pool). */
export const SEEN_MAX = 400;

const EPOCH = '2026-01-05';

export function catForDay(day: string, shift = 0): DiscoverCat {
  const n = daysBetween(EPOCH, day);
  const i = (((n + shift) % ROTATION.length) + ROTATION.length) % ROTATION.length;
  return ROTATION[i];
}

/** The quest for a day: a fresh one from today's category, or the one seen longest ago. */
export function pickDiscover(day: string, seen: string[] = [], shift = 0): DiscoverQuest {
  const cat = catForDay(day, shift);
  const pool = DISCOVER.filter((d) => d.cat === cat);
  const fresh = pool.filter((d) => !seen.includes(d.id));
  if (fresh.length) return fresh[hashString(`${day}:${cat}`) % fresh.length];
  return [...pool].sort((a, b) => seen.lastIndexOf(a.id) - seen.lastIndexOf(b.id))[0];
}

export function discoverQuest(day: string, d: DiscoverQuest): Quest {
  const difficulty = difficultyFor(d.minutes);
  return {
    id: `wildcard-${day}`,
    title: d.title,
    description: d.what,
    frequency: 'daily',
    difficulty,
    xp: DIFFICULTY_XP[difficulty],
    icon: d.icon,
    category: 'Wildcard',
    custom: false,
    archived: false,
    createdAt: new Date().toISOString(),
    wildcardDate: day,
    discoverId: d.id,
    ...(d.photo ? { verify: 'photo' as const } : {}),
  };
}

export function rememberSeen(seen: string[] | undefined, id: string): string[] {
  return [...(seen ?? []).filter((x) => x !== id), id].slice(-SEEN_MAX);
}

/** Label for the card: "Money · 3 min". */
export function discoverLabel(q: Pick<Quest, 'discoverId'>): { cat: string; icon: string; minutes: number; learn: boolean } | null {
  const d = discoverById(q.discoverId);
  if (!d) return null;
  const c = CAT_INFO[d.cat];
  return { cat: c.label, icon: c.icon, minutes: d.minutes, learn: !!d.learn };
}

/** True while today's Discover quest can still be swapped (once a day, and not after it's done). */
export function canSwapDiscover(state: Pick<AppState, 'discover' | 'dayLogs' | 'quests'>, day: string): boolean {
  if (state.discover?.swapDay === day) return false;
  const q = state.quests.find((x) => x.wildcardDate === day);
  if (!q) return false;
  return !state.dayLogs[day]?.completedQuestIds.includes(q.id);
}

/** XP for a knowledge check: full when right first time, half after a wrong answer. */
export function quizXp(fullXp: number, wrongBefore: number): number {
  return wrongBefore > 0 ? Math.max(1, Math.round(fullXp / 2)) : fullXp;
}
