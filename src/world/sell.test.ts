import { describe, expect, it } from 'vitest';
import { reducer } from '../store/reducer';
import { createInitialState } from '../store/state';
import { computeDerivedStats } from '../lib/stats';
import type { AppState, WorldState } from '../lib/types';
import { VEHICLES, garageUsed, owns } from './catalog';
import { applySale, cataloguePrice, sellQuote } from './sell';

const base: WorldState = { property: 'room', decor: {}, paid: {} };
const kei = VEHICLES.find((v) => v.id === 'car-kei')!; // 3,000 coins in the shop
const scooter = VEHICLES.find((v) => v.id === 'v-scooter')!; // 400
const chestCar = VEHICLES.find((v) => v.unlock.chest)!;
const legend = VEHICLES.find((v) => v.cls === 'legendary')!;

/** A state with lots of XP (so coins), level high enough for anything, and this world. */
function rich(world: WorldState): AppState {
  const s = createInitialState();
  return { ...s, bonusXp: 200000, world };
}
const coins = (s: AppState) => computeDerivedStats(s).availableShards;

describe('sell prices', () => {
  it('normal purchase: 55% of what was paid, rounded down to 10', () => {
    expect(sellQuote({ ...base, paid: { [kei.id]: 3000 } }, kei.id)).toEqual({ ok: true, coins: 1650, paid: 3000, basis: 'paid' });
    // 55% of 1,234 = 678.7 → 670
    expect(sellQuote({ ...base, paid: { [kei.id]: 1234 } }, kei.id)).toMatchObject({ ok: true, coins: 670 });
    // 55% of 15 = 8.25 → 0
    expect(sellQuote({ ...base, paid: { [kei.id]: 15 } }, kei.id)).toMatchObject({ ok: true, coins: 0 });
  });

  it('free, chest or event (paid 0): 30% of the catalogue price', () => {
    expect(sellQuote({ ...base, paid: { [kei.id]: 0 } }, kei.id)).toEqual({ ok: true, coins: 900, paid: 0, basis: 'free' });
    const q = sellQuote({ ...base, paid: { [chestCar.id]: 0 } }, chestCar.id);
    expect(cataloguePrice(chestCar)).toBeGreaterThan(0);
    expect(q).toMatchObject({ ok: true, basis: 'free', coins: Math.floor((cataloguePrice(chestCar) * 0.3) / 10) * 10 });
  });

  it('a broken or missing price record is treated as free, never as a big number', () => {
    expect(sellQuote({ ...base, paid: { [kei.id]: Number.NaN } }, kei.id)).toMatchObject({ ok: true, basis: 'free', coins: 900 });
    expect(sellQuote({ ...base, paid: { [kei.id]: -500 } }, kei.id)).toMatchObject({ ok: true, basis: 'free' });
  });

  it('legendaries, the free starter, unknown and not-owned vehicles cannot be sold', () => {
    expect(sellQuote({ ...base, paid: { [legend.id]: 0 } }, legend.id)).toEqual({ ok: false, reason: 'legendary' });
    expect(sellQuote(base, 'v-bike')).toEqual({ ok: false, reason: 'starter' });
    expect(sellQuote({ ...base, paid: { 'v-bike': 0 } }, 'v-bike')).toEqual({ ok: false, reason: 'starter' });
    expect(sellQuote(base, 'nope')).toEqual({ ok: false, reason: 'unknown' });
    expect(sellQuote(base, kei.id)).toEqual({ ok: false, reason: 'not-owned' });
  });
});

describe('selling in the app state', () => {
  it('removes the car, frees its garage spot and pays 55% once', () => {
    const s = rich({ ...base, paid: { [kei.id]: 3000 }, vehicle: kei.id });
    const a = reducer(s, { type: 'WORLD_SELL', vehicleId: kei.id, tx: 't1' });
    expect(owns(a.world!, kei.id)).toBe(false);
    expect(garageUsed(a.world!)).toBe(garageUsed(s.world!) - 1);
    expect(coins(a) - coins(s)).toBe(1650);
    expect(a.world!.sales).toEqual([{ tx: 't1', id: kei.id, paid: 3000, coins: 1650, at: expect.any(String) }]);
    // Same request again (double tap, retry): nothing changes.
    expect(reducer(a, { type: 'WORLD_SELL', vehicleId: kei.id, tx: 't1' })).toBe(a);
    // A new request for a car you no longer own: nothing changes either.
    expect(reducer(a, { type: 'WORLD_SELL', vehicleId: kei.id, tx: 't2' })).toBe(a);
  });

  it('a free chest car pays 30% of its catalogue price', () => {
    const s = rich({ ...base, paid: { [chestCar.id]: 0 } });
    const a = reducer(s, { type: 'WORLD_SELL', vehicleId: chestCar.id, tx: 'c' });
    expect(coins(a) - coins(s)).toBe(Math.floor((cataloguePrice(chestCar) * 0.3) / 10) * 10);
  });

  it('legendary: refused, nothing changes', () => {
    const s = rich({ ...base, paid: { [legend.id]: 0 } });
    expect(reducer(s, { type: 'WORLD_SELL', vehicleId: legend.id, tx: 'x' })).toBe(s);
  });

  it('selling the car in the spotlight puts another owned car there', () => {
    const w = applySale({ ...base, paid: { [kei.id]: 3000, [scooter.id]: 400 }, vehicle: kei.id }, kei.id, 'a', 'now');
    expect(w.vehicle).toBe(scooter.id);
    // Selling a car that isn't in the spotlight leaves the spotlight alone.
    const w2 = applySale({ ...base, paid: { [kei.id]: 3000, [scooter.id]: 400 }, vehicle: kei.id }, scooter.id, 'b', 'now');
    expect(w2.vehicle).toBe(kei.id);
    // Only the free bike left: the spotlight goes back to it (an owned car), never to the sold one.
    const w3 = applySale({ ...base, paid: { [kei.id]: 3000 }, vehicle: kei.id }, kei.id, 'c', 'now');
    expect(w3.vehicle).not.toBe(kei.id);
    expect(!w3.vehicle || owns(w3, w3.vehicle)).toBe(true);
  });

  it('sell and buy back: no purchase XP the second time, and no coins appear from nowhere', () => {
    const s = rich(base);
    const bought = reducer(s, { type: 'WORLD_BUY', id: scooter.id });
    expect(owns(bought.world!, scooter.id)).toBe(true);
    const firstXp = (bought.bonusXp ?? 0) - (s.bonusXp ?? 0);
    expect(firstXp).toBe(40); // 10% of 400
    const sold = reducer(bought, { type: 'WORLD_SELL', vehicleId: scooter.id, tx: 's1' });
    const again = reducer(sold, { type: 'WORLD_BUY', id: scooter.id });
    expect(owns(again.world!, scooter.id)).toBe(true);
    expect(again.bonusXp).toBe(sold.bonusXp); // no XP for buying it back
    // 10 cycles: you always lose coins, and XP never moves.
    let x = again;
    for (let i = 0; i < 10; i++) {
      x = reducer(x, { type: 'WORLD_SELL', vehicleId: scooter.id, tx: `loop${i}` });
      x = reducer(x, { type: 'WORLD_BUY', id: scooter.id });
    }
    expect(x.bonusXp).toBe(again.bonusXp);
    expect(coins(x)).toBeLessThan(coins(again));
    expect(x.world!.sales!.length).toBe(11);
  });

  it('older saves without a sales list still work', () => {
    const s = rich({ ...base, paid: { [kei.id]: 3000 } });
    expect(s.world!.sales).toBeUndefined();
    expect(coins(reducer(s, { type: 'WORLD_SELL', vehicleId: kei.id, tx: 'z' })) - coins(s)).toBe(1650);
  });
});

describe('giving a vehicle away for free (2026-12-06)', () => {
  it('a bought car leaves, gives 0 coins, frees its spot and moves the spotlight', () => {
    const s = rich({ ...base, paid: { [kei.id]: 3000, [scooter.id]: 400 }, vehicle: kei.id });
    const a = reducer(s, { type: 'WORLD_GIVE_AWAY', vehicleId: kei.id, tx: 'g1' });
    expect(owns(a.world!, kei.id)).toBe(false);
    expect(garageUsed(a.world!)).toBe(garageUsed(s.world!) - 1);
    expect(coins(a)).toBe(coins(s));
    expect(a.world!.vehicle).not.toBe(kei.id);
    expect(a.world!.sales).toEqual([{ tx: 'g1', id: kei.id, paid: 3000, coins: 0, at: expect.any(String), gift: true }]);
    expect(reducer(a, { type: 'WORLD_GIVE_AWAY', vehicleId: kei.id, tx: 'g1' })).toBe(a);
    expect(reducer(a, { type: 'WORLD_GIVE_AWAY', vehicleId: kei.id, tx: 'g2' })).toBe(a);
  });

  it('the free starter bike can be given away and is no longer owned or selected', () => {
    const s = rich({ ...base, vehicle: 'v-bike' });
    expect(owns(s.world!, 'v-bike')).toBe(true);
    const a = reducer(s, { type: 'WORLD_GIVE_AWAY', vehicleId: 'v-bike', tx: 'b1' });
    expect(owns(a.world!, 'v-bike')).toBe(false);
    expect(a.world!.vehicle).toBeUndefined();
    expect(coins(a)).toBe(coins(s));
  });

  it('taking the free bike back and selling it is still refused (no coin loop)', () => {
    let s = rich({ ...base, vehicle: 'v-bike' });
    s = reducer(s, { type: 'WORLD_GIVE_AWAY', vehicleId: 'v-bike', tx: 'b1' });
    s = reducer(s, { type: 'WORLD_BUY', id: 'v-bike' });
    expect(owns(s.world!, 'v-bike')).toBe(true);
    const before = coins(s);
    expect(reducer(s, { type: 'WORLD_SELL', vehicleId: 'v-bike', tx: 'x' })).toBe(s);
    s = reducer(s, { type: 'WORLD_GIVE_AWAY', vehicleId: 'v-bike', tx: 'b2' });
    expect(owns(s.world!, 'v-bike')).toBe(false);
    expect(coins(s)).toBe(before);
  });

  it('legendaries and things you do not own cannot be given away', () => {
    const s = rich({ ...base, paid: { [legend.id]: 0 } });
    expect(reducer(s, { type: 'WORLD_GIVE_AWAY', vehicleId: legend.id, tx: 'l' })).toBe(s);
    expect(reducer(s, { type: 'WORLD_GIVE_AWAY', vehicleId: kei.id, tx: 'k' })).toBe(s);
  });

  it('selling still works next to giving away', () => {
    const s = rich({ ...base, paid: { [kei.id]: 3000 } });
    expect(coins(reducer(s, { type: 'WORLD_SELL', vehicleId: kei.id, tx: 's' })) - coins(s)).toBe(1650);
  });
});
