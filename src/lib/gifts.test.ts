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

describe('50k gift for Jonce (2026-12-03)', () => {
  const g = GIFTS.find((x) => x.id === 'test-jonce-2026-12-50k')!;

  it('exists with the exact amount and recipient checks', () => {
    expect(g).toEqual({ id: 'test-jonce-2026-12-50k', emailSha256: OWNER, amount: 50000, name: 'jonce' });
    // Only the hash is stored: no plain email anywhere in the gift list.
    expect(JSON.stringify(GIFTS)).not.toMatch(/@/);
  });

  it('reaches only the owner account named Jonce', () => {
    expect(giftsMatching(OWNER, ['Jonce']).map((x) => x.id)).toContain(g.id);
    expect(giftsMatching(OWNER, ['jonas', 'Jonas']).map((x) => x.id)).not.toContain(g.id);
    expect(giftsMatching(OWNER, []).map((x) => x.id)).not.toContain(g.id);
    expect(giftsMatching(OTHER, ['Jonce'])).toEqual([]);
  });

  it('pays 50,000 once, even if claimed again or alongside the older gifts', () => {
    const start = createInitialState();
    const a = reducer(start, { type: 'GIFT_COINS', id: g.id, amount: g.amount, chests: g.chests });
    expect(computeDerivedStats(a).availableShards - computeDerivedStats(start).availableShards).toBe(50000);
    expect(a.gifts).toContain(g.id);
    expect(reducer(a, { type: 'GIFT_COINS', id: g.id, amount: g.amount, chests: g.chests })).toBe(a);
    // An older gift paid earlier doesn't block this one, and this one doesn't pay twice.
    const old = reducer(start, { type: 'GIFT_COINS', id: 'test-jonce-2026-12-10k', amount: 10000 });
    const both = reducer(old, { type: 'GIFT_COINS', id: g.id, amount: g.amount });
    expect(computeDerivedStats(both).availableShards - computeDerivedStats(start).availableShards).toBe(60000);
    expect(reducer(both, { type: 'GIFT_COINS', id: g.id, amount: g.amount })).toBe(both);
  });
});
