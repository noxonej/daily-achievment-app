import { rankForLevel } from '../lib/ranks';

/** A single XP award can cross multiple levels, including the start of a new rank. */
export function levelReveal(level: number, previousLevel = level - 1) {
  const previous = Math.max(1, Math.min(previousLevel, level - 1));
  const rank = rankForLevel(level);
  const next = rank.nextLevel ? rankForLevel(rank.nextLevel) : null;
  const rankedUp = previous < rank.startLevel;
  // Include both ends. The unlit marks should equal the levels remaining.
  const steps = next ? Array.from({ length: next.startLevel - rank.startLevel + 1 }, (_, i) => {
    const value = rank.startLevel + i;
    return { value, reached: value <= level, fresh: value > previous && value <= level };
  }) : [];
  return {
    previous, gained: level - previous, rank, rankedUp, next,
    remaining: next ? next.startLevel - level : 0, steps,
  };
}
