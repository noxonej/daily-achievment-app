import { describe, expect, it } from 'vitest';
import { createInitialState } from '../store/state';
import { computeDerivedStats } from './stats';
import { coinBreakdown, coinPace, daysToAfford, shopOutlook } from './coins';
import { DECOR } from '../world/catalog';
import type { AppState, DayLog } from './types';

/** Coins explainer (2026-12-01): the breakdown must always match the balance shown everywhere. */
const log = (xp: number): DayLog => ({ date: '', completedQuestIds: ['a'], xpEarned: xp, dailyQuestCount: 1, perfectDay: false }) as unknown as DayLog;

describe('coins', () => {
  it('breakdown adds up to the same balance as the stats', () => {
    const cheap = DECOR.find((d) => d.unlock.coins > 0 && !d.unlock.chest && !d.unlock.milestone)!;
    const s: AppState = {
      ...createInitialState(),
      dayLogs: { '2026-11-30': log(400), '2026-12-01': log(200) },
      bonusShards: 150,
      shieldCoinsSpent: 250,
      world: { ...(createInitialState().world ?? ({} as NonNullable<AppState['world']>)), paid: { [cheap.id]: cheap.unlock.coins } } as NonNullable<AppState['world']>,
    };
    const stats = computeDerivedStats(s);
    const b = coinBreakdown(s, stats.totalXp);
    expect(b.balance).toBe(stats.availableShards);
    expect(b.fromXp + b.bonus - b.style - b.world - b.rewards - b.shields).toBe(b.balance);
    expect(b.world).toBe(cheap.unlock.coins);
  });

  it('pace is the 7-day average, and days to afford follow from it', () => {
    const s = { dayLogs: { '2026-12-01': log(70), '2026-11-28': log(70) } } as unknown as AppState;
    expect(coinPace(s, '2026-12-01')).toBe(20);
    expect(daysToAfford(500, 100, 20)).toBe(20);
    expect(daysToAfford(50, 100, 20)).toBe(0);
    expect(daysToAfford(500, 100, 0)).toBeNull();
  });

  it('shop outlook only counts things coins alone can buy at your level', () => {
    const s = createInitialState();
    const o = shopOutlook(s, 1_000_000, 1);
    for (const x of o.cheapest) expect(x.coins).toBeGreaterThan(0);
    const none = shopOutlook(s, 0, 1);
    expect(none.affordable).toBe(0);
    expect(none.next?.coins).toBeGreaterThan(0);
  });
});
