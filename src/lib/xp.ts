import { rankForLevel } from './ranks';
import { tl } from './i18n';
import { L2 } from './lang';
// XP required to go from level L to L+1 grows linearly, so leveling up
// takes a little more each time without becoming punishing.
export function xpForLevel(level: number): number {
  return 80 + (level - 1) * 30;
}

export function levelFromTotalXp(totalXp: number): {
  level: number;
  xpIntoLevel: number;
  xpForNextLevel: number;
} {
  let level = 1;
  let remaining = totalXp;
  let needed = xpForLevel(level);
  while (remaining >= needed) {
    remaining -= needed;
    level += 1;
    needed = xpForLevel(level);
  }
  return { level, xpIntoLevel: remaining, xpForNextLevel: needed };
}

/** Your rank name (Bronze I … Squzo Legend); see ranks.ts. */
export function titleForLevel(level: number): string {
  return rankForLevel(level).name;
}

/** XP per quest. Raised by half on 2026-11-17 (Jonas: "more XP to get"); see migrateContent v7. */
export const DIFFICULTY_XP: Record<string, number> = {
  easy: 15,
  medium: 30,
  hard: 50,
  epic: 90,
};

/** Share of a purchase's price you get back as XP (2026-11-17: buying things also moves you forward). */
export const BUY_XP_SHARE = 0.1;
/** Most XP one purchase can give back. */
export const BUY_XP_CAP = 1500;
/** XP a purchase of this many coins gives back. */
export const buyXp = (coins: number) => Math.min(BUY_XP_CAP, Math.round(coins * BUY_XP_SHARE));

/** Read at render time, so it follows the chosen language. */
export const DIFFICULTY_LABEL: Record<string, string> = {
  get easy() {
    return tl('diff.easy');
  },
  get medium() {
    return tl('diff.medium');
  },
  get hard() {
    return tl('diff.hard');
  },
  get epic() {
    return tl('diff.epic');
  },
};

export const DIFFICULTY_COLOR: Record<string, string> = {
  easy: 'text-emerald-400 bg-emerald-400/10 border-emerald-400/30',
  medium: 'text-sky-400 bg-sky-400/10 border-sky-400/30',
  hard: 'text-orange-400 bg-orange-400/10 border-orange-400/30',
  epic: 'text-rose-400 bg-rose-400/10 border-rose-400/30',
};

const GEN_TIER_LABEL: Array<[string, string]> = [['Easy', 'Lengva'], ['Medium', 'Vidutinė'], ['Hard', 'Sunki'], ['Advanced', 'Pažengusi']];

/** The difficulty label for a quest card: generated challenges say "Advanced" for their top tier. */
export function difficultyLabel(q: { difficulty: string; gen?: { tier: number; lang?: string } }): string {
  const tier = q.gen ? GEN_TIER_LABEL[q.gen.tier] : undefined;
  if (tier) return L2(tier);
  return DIFFICULTY_LABEL[q.difficulty];
}
