import { describe, expect, it } from 'vitest';
import { GIFTS, giftsMatching } from './gifts';
import { reducer } from '../store/reducer';
import { createInitialState } from '../store/state';
import { computeDerivedStats } from './stats';

/** The Jonce test gift (2026-12-01) must reach only the owner's account named Jonce, once. */
const OWNER = GIFTS[0].emailSha256;
const OTHER = 'f'.repeat(64);

describe('test gift for Jonce', () => {
  it('needs both the owner account and the name Jonce', () => {
    expect(giftsMatching(OWNER, ['Jonce']).map((g) => g.id)).toContain('test-jonce-2026-12');
    expect(giftsMatching(OWNER, [undefined, ' JONCE ']).map((g) => g.id)).toContain('test-jonce-2026-12');
    expect(giftsMatching(OWNER, ['Jonas']).map((g) => g.id)).not.toContain('test-jonce-2026-12');
    expect(giftsMatching(OTHER, ['Jonce'])).toEqual([]);
    expect(giftsMatching(OTHER, [])).toEqual([]);
  });

  it('pays 5,000 coins and 3 chests exactly once, and leaves the start balance alone', () => {
    const start = createInitialState();
    expect(start.bonusShards).toBe(0);
    const g = GIFTS.find((x) => x.id === 'test-jonce-2026-12')!;
    const a = reducer(start, { type: 'GIFT_COINS', id: g.id, amount: g.amount, chests: g.chests });
    const before = computeDerivedStats(start);
    const after = computeDerivedStats(a);
    expect(after.availableShards - before.availableShards).toBe(5000);
    expect(after.chestsAvailable - before.chestsAvailable).toBe(3);
    expect(reducer(a, { type: 'GIFT_COINS', id: g.id, amount: g.amount, chests: g.chests })).toBe(a);
    expect(createInitialState().bonusShards).toBe(0);
  });
});

describe('10k gift for Jonce (2026-12-02)', () => {
  it('reaches only the owner account named Jonce and pays 10,000 once', () => {
    expect(giftsMatching(OWNER, ['Jonce']).map((g) => g.id)).toContain('test-jonce-2026-12-10k');
    expect(giftsMatching(OWNER, ['Jonas']).map((g) => g.id)).not.toContain('test-jonce-2026-12-10k');
    expect(giftsMatching(OTHER, ['Jonce'])).toEqual([]);
    const start = createInitialState();
    const g = GIFTS.find((x) => x.id === 'test-jonce-2026-12-10k')!;
    const a = reducer(start, { type: 'GIFT_COINS', id: g.id, amount: g.amount, chests: g.chests });
    expect(computeDerivedStats(a).availableShards - computeDerivedStats(start).availableShards).toBe(10000);
    expect(reducer(a, { type: 'GIFT_COINS', id: g.id, amount: g.amount, chests: g.chests })).toBe(a);
  });
});
