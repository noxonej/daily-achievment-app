/**
 * Prices in days of effort (2026-12-08). A coin price only means something next to what you earn,
 * so new shop items are priced as "days of a typical player's income" and rounded:
 *
 *   of every 10 new items: 4 Easy (1–2 days), 3 Medium (about a week), 2 Hard (2–4 weeks),
 *   1 Legendary (2–3 months).
 *
 * D, a typical day's coins, is set from the app's own numbers (1 XP = 1 coin): a casual player
 * earns about 120–160 a day, an engaged one 330–370. Measure the real pace with coinPace
 * (lib/coins.ts) and change DAILY_INCOME when there is data. These are starting guesses.
 */
export const DAILY_INCOME = 150;

export type EffortTier = 'easy' | 'medium' | 'hard' | 'legendary';

export const EFFORT_DAYS: Record<EffortTier, readonly [number, number]> = {
  easy: [1, 2],
  medium: [4, 7],
  hard: [14, 28],
  legendary: [60, 90],
};

/** A price for a tier: `at` 0 is the cheap end of its range, 1 the dear end. Rounded to 50. */
export function effortPrice(tier: EffortTier, at = 0.5, income = DAILY_INCOME): number {
  const [lo, hi] = EFFORT_DAYS[tier];
  return Math.max(50, Math.round(((lo + (hi - lo) * at) * income) / 50) * 50);
}

/** How many days of effort a price is, for showing "≈ 5 days" next to it. */
export function daysOfEffort(coins: number, income = DAILY_INCOME): number {
  return Math.max(1, Math.round(coins / Math.max(1, income)));
}
