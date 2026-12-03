import type { Difficulty, Quest } from './types';
import { DIFFICULTY_XP } from './xp';
import { QUEST_LIBRARY } from '../data/questLibrary';
import { buildDefaultQuests } from '../data/defaultQuests';
import { WILDCARD_POOL } from '../data/wildcardPool';
import { WEEKLY_WILDCARD_POOL } from '../data/weeklyWildcardPool';
import { DISCOVER, difficultyFor } from '../data/discover';

/**
 * Built-in quests and custom quests (master plan task 4, 2026-12-03).
 *
 * - Quests from Squzo's own lists (library, starter quests, wild cards, Discover) give their
 *   difficulty's XP.
 * - Quests you make yourself, or library quests whose title you changed, are custom quests and give
 *   exactly CUSTOM_QUEST_XP. No critical hits, no picking "Epic" to get more.
 *
 * The server can't see quest titles (only an id, a day and a number are sent), so the app sends a
 * library key: the built-in title as a slug. The server has the same table (functions/questCatalog.json,
 * kept in sync by questCatalog.test.ts) and caps each claim at that quest's XP, or at 5 when the key is
 * missing or unknown. One library key counts once a day, so copies of the same quest don't add up.
 */
export const CUSTOM_QUEST_XP = 5;

/** "Walk 10,000 steps" → "walk-10-000-steps". Same function on the server (functions/claims.js). */
export function questSlug(title: string): string {
  return title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

let table: Record<string, number> | null = null;

/** Every built-in quest's slug → its highest base XP. */
export function builtInXpTable(): Record<string, number> {
  if (table) return table;
  const t: Record<string, number> = {};
  const add = (title: string, d: Difficulty) => {
    const k = questSlug(title);
    if (k) t[k] = Math.max(t[k] ?? 0, DIFFICULTY_XP[d] ?? 0);
  };
  for (const q of QUEST_LIBRARY) add(q.title, q.difficulty);
  for (const q of buildDefaultQuests()) add(q.title, q.difficulty);
  for (const q of WILDCARD_POOL) add(q.title, q.difficulty);
  for (const q of WEEKLY_WILDCARD_POOL) add(q.title, q.difficulty);
  for (const d of DISCOVER) add(d.title, difficultyFor(d.minutes));
  table = Object.fromEntries(Object.entries(t).sort(([a], [b]) => a.localeCompare(b)));
  return table;
}

/** XP a built-in quest with this title gives, or null if it isn't a built-in title. */
export function builtInXp(title: string): number | null {
  return builtInXpTable()[questSlug(title)] ?? null;
}

/** The library key the server checks, or undefined for custom quests. */
export function libKey(q: Pick<Quest, 'title' | 'custom' | 'twist'>): string | undefined {
  if (q.custom) return undefined;
  const k = questSlug(q.twist?.baseTitle ?? q.title);
  return k && builtInXpTable()[k] !== undefined ? k : undefined;
}

/** A quest's XP under the rule: custom = 5, built-in = its difficulty's XP, never more than the table. */
export function ruledXp(q: Pick<Quest, 'title' | 'custom' | 'twist' | 'difficulty'>): number {
  if (q.custom) return CUSTOM_QUEST_XP;
  const max = builtInXp(q.twist?.baseTitle ?? q.title);
  if (max === null) return CUSTOM_QUEST_XP;
  return Math.min(max, DIFFICULTY_XP[q.difficulty] ?? max);
}
