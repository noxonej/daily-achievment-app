import { afterEach, describe, expect, it } from 'vitest';
import { reducer } from '../store/reducer';
import { createInitialState } from '../store/state';
import { computeDerivedStats } from './stats';
import { todayKey } from './date';
import { _resetClock } from './clock';
import { BOOST_MS, activateBoost, boostLeft, boostOn, grantBoost, rollChestBoost } from './boosts';
import type { AppState, Quest } from './types';
import { isCriticalHit } from './rewards';

const H = 3600_000;
const T0 = Date.UTC(2026, 11, 3, 10, 0);
afterEach(() => _resetClock());

const lib = (id: string, title: string): Quest => ({ id, title, frequency: 'daily', difficulty: 'medium', xp: 30, icon: '📖', category: 'Mind', custom: false, archived: false, createdAt: '' });
const custom = (id: string): Quest => ({ ...lib(id, 'My own thing'), custom: true, xp: 5 });

/** Ids that don't get a critical hit today, so the numbers don't depend on luck or the date. */
const calm = (n: number) => Array.from({ length: 200 }, (_, i) => `q${i}`).filter((id) => !isCriticalHit(todayKey(), id)).slice(0, n);
const [A, B] = calm(2);
function base(): AppState {
  const s = createInitialState();
  return { ...s, quests: [lib(A, 'Read 15 pages'), lib(B, 'Stretch 10 minutes'), custom('c')] };
}
const xpToday = (s: AppState) => s.dayLogs[todayKey()]?.xpEarned ?? 0;
const coins = (s: AppState) => computeDerivedStats(s).availableShards;
const tick = (s: AppState, id: string) => reducer(s, { type: 'TOGGLE_QUEST', questId: id });
/** Switches a boost on at a given time without the real clock. */
const on = (s: AppState, kind: 'xp' | 'coin', at = Date.now()) => activateBoost(grantBoost(s, kind), kind, at);

describe('boost inventory and timers', () => {
  it('getting a boost never switches it on', () => {
    const s = grantBoost(base(), 'both');
    expect(s.boosts).toMatchObject({ xp: 1, coin: 1 });
    expect(boostOn(s, 'xp', T0)).toBe(false);
  });

  it('runs exactly 24 h from activation, one of each kind at a time', () => {
    let s = grantBoost(grantBoost(base(), 'xp', 2), 'coin');
    s = activateBoost(s, 'xp', T0);
    expect(s.boosts).toMatchObject({ xp: 1, coin: 1 });
    expect(boostLeft(s, 'xp', T0 + H)).toBe(23 * H);
    // A second XP boost can't start while one runs; a coin boost can.
    expect(activateBoost(s, 'xp', T0 + H)).toBe(s);
    s = activateBoost(s, 'coin', T0 + H);
    expect(boostOn(s, 'coin', T0 + 2 * H) && boostOn(s, 'xp', T0 + 2 * H)).toBe(true);
    expect(boostOn(s, 'xp', T0 + BOOST_MS)).toBe(false);
    // After it ends, the next one can start.
    expect(activateBoost(s, 'xp', T0 + BOOST_MS).boosts?.xp).toBe(0);
    // Without one in the inventory nothing happens.
    const none = base();
    expect(activateBoost(none, 'xp', T0)).toBe(none);
  });

  it('a tampered save can never give more than 24 h', () => {
    const s: AppState = { ...base(), boosts: { xp: 0, coin: 0, active: { xp: { start: T0, end: T0 + 999 * H } } } };
    expect(boostOn(s, 'xp', T0 + 25 * H)).toBe(false);
    expect(boostLeft(s, 'xp', T0)).toBe(BOOST_MS);
  });

  it('turning the phone clock back does not add time (the trusted clock never runs backwards)', () => {
    _resetClock({ active: true, max: T0 + 20 * H });
    // The device says it's T0 again, but the clock guard remembers it was already T0+20h.
    const s = on(base(), 'xp', T0);
    expect(s.boosts?.active?.xp?.start).toBe(T0);
    expect(boostLeft(s, 'xp')).toBeLessThanOrEqual(4 * H + 2 * 60_000);
  });

  it('chest odds: about 10% XP, 8% coin', () => {
    expect(rollChestBoost(() => 0.05)).toBe('xp');
    expect(rollChestBoost(() => 0.15)).toBe('coin');
    expect(rollChestBoost(() => 0.5)).toBeNull();
    let x = 0;
    let c = 0;
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 20000; i++) {
      const r = rollChestBoost(rand);
      if (r === 'xp') x++;
      if (r === 'coin') c++;
    }
    expect(x / 20000).toBeCloseTo(0.1, 1);
    expect(c / 20000).toBeCloseTo(0.08, 1);
  });
});

describe('boosts on rewards', () => {
  it('XP boost doubles quest XP but not coins from rewards; custom quests stay 5', () => {
    const plain = tick(tick(base(), A), 'c');
    const boosted = tick(tick(on(base(), 'xp'), A), 'c');
    expect(xpToday(plain)).toBe(30 + 5);
    expect(xpToday(boosted)).toBe(60 + 5);
    // Coins from a reward are not doubled by an XP boost.
    const r1 = reducer(boosted, { type: 'READ_KNOWLEDGE' });
    expect(r1.bonusShards! - boosted.bonusShards!).toBe(5);
  });

  it('coin boost doubles quest coins and coin rewards, never XP', () => {
    const s = on(base(), 'coin');
    const done = tick(s, A);
    expect(xpToday(done)).toBe(30);
    expect(coins(done) - coins(s)).toBe(60);
    const read = reducer(done, { type: 'READ_KNOWLEDGE' });
    expect(read.bonusShards! - done.bonusShards!).toBe(10);
    // Gifts are never doubled.
    const gift = reducer(done, { type: 'GIFT_COINS', id: 'g', amount: 100 });
    expect(gift.bonusShards! - done.bonusShards!).toBe(100);
  });

  it('both boosts at once: XP ×2 and coins ×2 separately', () => {
    const s = on(on(base(), 'xp'), 'coin');
    const done = tick(s, A);
    expect(xpToday(done)).toBe(60);
    // 60 XP = 60 coins, plus 30 from the coin boost.
    expect(coins(done) - coins(s)).toBe(90);
  });

  it('unticking takes the boost bonus back; quests finished before the boost stay unboosted', () => {
    const before = tick(base(), B);
    const s = on(before, 'xp');
    const a = tick(s, A);
    expect(xpToday(a)).toBe(30 + 60);
    const undone = tick(a, A);
    expect(xpToday(undone)).toBe(30);
    expect(undone.dayLogs[todayKey()].xpBoosted ?? []).toEqual([]);
  });

  it('a quest finished under a boost keeps it after the boost ends (it was earned)', () => {
    const s = tick(on(base(), 'xp'), A);
    const ended: AppState = { ...s, boosts: { ...s.boosts!, active: {} } };
    // Another change to today's log recomputes it: the stamp stays.
    const after = tick(ended, B);
    expect(xpToday(after)).toBe(60 + 30);
  });

  it('older saves without boosts work', () => {
    const s = base();
    expect(s.boosts).toBeUndefined();
    expect(xpToday(tick(s, A))).toBe(30);
    expect(reducer(s, { type: 'ACTIVATE_BOOST', kind: 'xp' })).toBe(s);
  });

  it('chest boost goes to the inventory and uses the chest', () => {
    const s: AppState = { ...base(), bonusChests: 1 };
    const opened = reducer(s, { type: 'OPEN_CHEST', itemId: null, boost: 'coin' });
    expect(opened.boosts).toMatchObject({ coin: 1, xp: 0 });
    expect(opened.chestsOpened).toBe(1);
    expect(computeDerivedStats(opened).chestsAvailable).toBe(computeDerivedStats(s).chestsAvailable - 1);
  });
});
