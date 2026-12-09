import { describe, expect, it } from 'vitest';
import { BOX_SHIELD_CAP, BOX_TABLE, boxOdds, rollBox, type BoxReward } from './dailyBox';
import { CHECKIN_REWARDS, checkInReward, claimCheckIn } from './checkIn';
import { createInitialState } from '../store/state';
import { rewardsSlice } from '../store/slices/rewards';
import { DEFAULT_WORLD, PARTS, boxParts, owns, partRarity } from '../world/catalog';
import { todayKey } from './date';
import type { AppState } from './types';

/** Old odds (before 2026-12-09), to prove nothing got worse except shields. */
const OLD = { coins: 25 * 0.27 + 50 * 0.18 + 100 * 0.07, xp: 0.19, swap: 0.12, shield: 0.08, skip: 0.03, chest: 0.04, cosmetic: 0.02 };
const total = BOX_TABLE.reduce((s, e) => s + e.weight, 0);
const chance = (f: (r: BoxReward) => boolean) => BOX_TABLE.filter((e) => f(e.reward)).reduce((s, e) => s + e.weight, 0) / total;

describe('daily box balance (2026-12-09)', () => {
  it('shields are rarer, swaps more common, odds still add up', () => {
    expect(Math.round(boxOdds().reduce((s, o) => s + o.pct, 0))).toBe(100);
    expect(chance((r) => r.kind === 'shield')).toBeLessThan(OLD.shield);
    expect(chance((r) => r.kind === 'swap')).toBeGreaterThan(OLD.swap);
    expect(chance((r) => r.kind === 'swap')).toBeGreaterThan(chance((r) => r.kind === 'shield') * 3);
  });

  it('nothing else got worse: coins on average, XP boosts, skips, chests, the mythic item', () => {
    const coins = BOX_TABLE.reduce((s, e) => s + (e.reward.kind === 'shards' ? e.reward.amount * e.weight : 0), 0) / total;
    expect(coins).toBeGreaterThanOrEqual(OLD.coins);
    expect(chance((r) => r.kind === 'xpBoost')).toBeGreaterThanOrEqual(OLD.xp);
    expect(chance((r) => r.kind === 'skip')).toBeGreaterThanOrEqual(OLD.skip);
    expect(chance((r) => r.kind === 'chest')).toBeGreaterThanOrEqual(OLD.chest);
    expect(chance((r) => r.kind === 'cosmetic')).toBeGreaterThanOrEqual(OLD.cosmetic);
  });

  it('a garage part comes from the parts you can use; none left means coins', () => {
    const at = (kind: BoxReward['kind']) => {
      let acc = 0;
      for (const e of BOX_TABLE) {
        if (e.reward.kind === kind) return (acc + e.weight / 2) / total;
        acc += e.weight;
      }
      throw new Error(kind);
    };
    const r = rollBox([], () => at('part'), { parts: [{ id: 'part-rim-mesh', name: 'Mesh' }] });
    expect(r).toEqual({ kind: 'part', partId: 'part-rim-mesh', name: 'Mesh' });
    expect(rollBox([], () => at('part'), { parts: [] })).toEqual({ kind: 'shards', amount: 150 });
    // a full shield belt gets a swap
    expect(rollBox([], () => at('shield'), { shields: BOX_SHIELD_CAP })).toEqual({ kind: 'swap' });
    expect(rollBox([], () => at('shield'), { shields: 0 })).toEqual({ kind: 'shield' });
  });

  it('box parts: only what fits a vehicle you own, never exclusive or legendary', () => {
    const world = { ...DEFAULT_WORLD, paid: { 'v-coupe': 1 } };
    const pool = boxParts(world);
    expect(pool.length).toBeGreaterThan(10);
    for (const p of pool) {
      expect(p.only).toBeUndefined();
      expect(partRarity(p)).not.toBe('legendary');
      expect(owns(world, p.id)).toBe(false);
    }
    // nothing owned to fit it on: nothing to give
    expect(boxParts({ ...DEFAULT_WORLD, paid: {} }).some((p) => p.kind === 'spoiler')).toBe(false);
  });
});

describe('opening the box gives a part', () => {
  const today = todayKey();
  const ready = (world = { ...DEFAULT_WORLD, paid: { 'v-coupe': 1 } as Record<string, number> }): AppState => {
    const s = createInitialState();
    const q = s.quests[0];
    return { ...s, world, dayLogs: { ...s.dayLogs, [today]: { date: today, completedQuestIds: [q.id], xp: 0 } as never } };
  };

  it('the part is yours, for free, and the box is used', () => {
    const s = ready();
    const part = boxParts(s.world!)[0];
    const next = rewardsSlice(s, { type: 'OPEN_DAILY_BOX', reward: { kind: 'part', partId: part.id, name: part.name } })!;
    expect(next.world?.paid[part.id]).toBe(0);
    expect(owns(next.world!, part.id)).toBe(true);
    expect(next.dailyBox.lastOpened).toBe(today);
  });

  it("can't be used to grab an exclusive or a part you can't use", () => {
    const s = ready();
    const excl = PARTS.find((p) => p.only)!;
    expect(rewardsSlice(s, { type: 'OPEN_DAILY_BOX', reward: { kind: 'part', partId: excl.id } })).toBe(s);
    const spoiler = PARTS.find((p) => p.kind === 'spoiler' && p.unlock.coins > 0)!;
    const noCar = ready({ ...DEFAULT_WORLD, paid: {} });
    expect(rewardsSlice(noCar, { type: 'OPEN_DAILY_BOX', reward: { kind: 'part', partId: spoiler.id } })).toBe(noCar);
  });

  it('a shield with a full belt turns into a swap', () => {
    const s = { ...ready(), streakShields: BOX_SHIELD_CAP, questSwaps: 0 };
    const next = rewardsSlice(s, { type: 'OPEN_DAILY_BOX', reward: { kind: 'shield' } })!;
    expect(next.streakShields).toBe(BOX_SHIELD_CAP);
    expect(next.questSwaps).toBe(1);
  });
});

describe('7-day check-in, day 5', () => {
  it('a shield when you have none, a swap when you already have one', () => {
    expect(CHECKIN_REWARDS[4].kind).toBe('shield');
    expect(checkInReward(5, 0).kind).toBe('shield');
    expect(checkInReward(5, 1).kind).toBe('swap');
    // other days never change
    for (const d of [1, 2, 3, 4, 6, 7]) expect(checkInReward(d, 2)).toEqual(CHECKIN_REWARDS[d - 1]);
  });

  it('claiming uses the same rule', () => {
    const today = todayKey();
    const yesterday = new Date(Date.parse(`${today}T12:00:00`) - 86400000).toISOString().slice(0, 10);
    const c = claimCheckIn({ checkIn: { day: 4, last: yesterday, inARow: 4 }, streakShields: 1 }, today);
    expect(c?.reward.kind).toBe('swap');
    const d = claimCheckIn({ checkIn: { day: 4, last: yesterday, inARow: 4 }, streakShields: 0 }, today);
    expect(d?.reward.kind).toBe('shield');
  });
});
