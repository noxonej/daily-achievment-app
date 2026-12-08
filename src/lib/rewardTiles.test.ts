import { describe, expect, it } from 'vitest';
import { rewardTiles } from './rewardTiles';
import { createInitialState } from '../store/state';
import type { AppState } from './types';

const dec3 = new Date(2026, 11, 3, 12);
const feb3 = new Date(2027, 1, 3, 12);
const tile = (s: AppState, id: string, at = dec3) => rewardTiles(s, '2026-12-03', at).find((t) => t.id === id);

describe('Today reward tiles (master plan task 3)', () => {
  it('new account: daily reward ready, box waits for a quest, calendar only while Christmas runs', () => {
    const s = createInitialState();
    expect(tile(s, 'checkin')).toMatchObject({ ready: true });
    expect(tile(s, 'box')).toMatchObject({ ready: false });
    expect(tile(s, 'event')).toMatchObject({ ready: false });
    expect(tile(s, 'event', feb3)).toBeUndefined();
  });

  it('after a quest by hand, the box and the door are ready; once used they are not', () => {
    const s = createInitialState();
    const q = s.quests.find((x) => x.frequency === 'daily')!;
    const done: AppState = { ...s, dayLogs: { '2026-12-03': { date: '2026-12-03', completedQuestIds: [q.id], xpEarned: 10, perfectDay: false, dailyQuestCount: 5 } } };
    expect(tile(done, 'box')).toMatchObject({ ready: true });
    expect(tile(done, 'event')).toMatchObject({ ready: true });
    const used: AppState = { ...done, dailyBox: { ...(done.dailyBox ?? {}), lastOpened: '2026-12-03' } as AppState['dailyBox'], events: { 'xmas-2026': [3] }, checkIn: { last: '2026-12-03', day: 1, inARow: 1 } as AppState['checkIn'] };
    expect(tile(used, 'box')).toMatchObject({ ready: false });
    expect(tile(used, 'event')).toMatchObject({ ready: false });
    expect(tile(used, 'checkin')).toMatchObject({ ready: false });
  });

  it('weekly tile counts only this week’s main weekly quests, and is hidden without any', () => {
    const s = createInitialState();
    const weekly = s.quests.filter((q) => q.frequency === 'weekly' && !q.wildcardWeekKey);
    expect(tile(s, 'weekly')?.status).toContain(`0 of ${weekly.length}`);
    expect(tile({ ...s, quests: s.quests.filter((q) => q.frequency !== 'weekly') }, 'weekly')).toBeUndefined();
  });
});

describe('box tiers and odds', () => {
  it('shows only three tiers, and the odds add up to 100%', async () => {
    const { boxOdds, boxTier } = await import('./dailyBox');
    const odds = boxOdds();
    expect(Math.round(odds.reduce((s, o) => s + o.pct, 0))).toBe(100);
    expect(new Set(odds.map((o) => o.tier))).toEqual(new Set(['everyday', 'rare', 'mythic']));
    expect(boxTier({ kind: 'shards', amount: 25 })).toBe('everyday');
    expect(boxTier({ kind: 'shield' })).toBe('rare');
    expect(boxTier({ kind: 'cosmetic', itemId: 'x' })).toBe('mythic');
  });
});
