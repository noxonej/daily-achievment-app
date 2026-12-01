import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { reducer } from '../store/reducer';
import { createInitialState } from '../store/state';
import { _resetClock } from './clock';
import { addDaysToKey, todayKey } from './date';
import { CARD_COINS, CURIOS, CURIO_COINS, cardFor, curioFor } from './curios';
import { KNOWLEDGE } from '../data/knowledge';
import { computeDerivedStats } from './stats';
import { DECOR, canUnlock } from '../world/catalog';

/** Free things to find (2026-12-01): once a day, no farming, milestones unlock free furniture. */
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 2, 12, 0, 0));
  _resetClock();
});
afterEach(() => vi.useRealTimers());

const base = () => ({ ...createInitialState(), onboarded: true });

describe('curios', () => {
  it('one a day: the second pick-up changes nothing', () => {
    const s = base();
    const a = reducer(s, { type: 'FIND_CURIO' });
    expect(a.bonusShards - s.bonusShards).toBe(CURIO_COINS);
    expect(a.curios?.found[todayKey()]).toBe(curioFor(todayKey()).curio.id);
    expect(reducer(a, { type: 'FIND_CURIO' })).toBe(a);
  });

  it('the day decides the curio and its spot, inside the room', () => {
    for (let i = 0; i < 60; i++) {
      const { curio, x, y } = curioFor(addDaysToKey('2026-12-01', i));
      expect(CURIOS).toContain(curio);
      expect(x).toBeGreaterThanOrEqual(300);
      expect(x).toBeLessThanOrEqual(900);
      expect(y).toBeGreaterThanOrEqual(500);
      expect(y).toBeLessThanOrEqual(540);
    }
  });
});

describe('knowledge cards', () => {
  it('has unique, well-formed cards', () => {
    expect(new Set(KNOWLEDGE.map((k) => k.id)).size).toBe(KNOWLEDGE.length);
    expect(KNOWLEDGE.length).toBeGreaterThanOrEqual(60);
    for (const k of KNOWLEDGE) {
      expect(k.fact.length).toBeGreaterThan(30);
      expect(k.why.length).toBeGreaterThan(15);
    }
  });

  it('goes through every card before one comes back', () => {
    const seen = new Set<string>();
    for (let i = 0; i < KNOWLEDGE.length; i++) seen.add(cardFor(addDaysToKey('2026-12-01', i)).id);
    expect(seen.size).toBe(KNOWLEDGE.length);
  });

  it('reading pays once a day', () => {
    const s = base();
    const a = reducer(s, { type: 'READ_KNOWLEDGE' });
    expect(a.bonusShards - s.bonusShards).toBe(CARD_COINS);
    expect(reducer(a, { type: 'READ_KNOWLEDGE' })).toBe(a);
  });
});

describe('free furniture milestones', () => {
  it('the curio cabinet opens after 7 curios, for 0 coins', () => {
    const cabinet = DECOR.find((d) => d.id === 'shelf-curio')!;
    expect(cabinet.unlock.coins).toBe(0);
    const s = base();
    expect(canUnlock(cabinet.unlock, computeDerivedStats(s)).ok).toBe(false);
    const found = Object.fromEntries(Array.from({ length: 7 }, (_, i) => [addDaysToKey('2026-11-20', i), 'coin']));
    const stats = computeDerivedStats({ ...s, curios: { found } });
    expect(stats.curiosFound).toBe(7);
    expect(canUnlock(cabinet.unlock, stats).ok).toBe(true);
  });
});
