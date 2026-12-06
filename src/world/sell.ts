import type { VehicleSale, WorldState } from '../lib/types';
import { VEHICLES, owns, type Vehicle } from './catalog';

/**
 * Selling vehicles (master plan task 1, 2026-12-03).
 *
 * Coins are worked out from what you earned minus what you spent (lib/coins.ts), and `world.paid`
 * is "what you spent". So selling can't just delete the car from `paid`: that would hand back 100%.
 * Instead every sale is kept in `world.sales` with what was paid and what you got back, and
 * worldSpent() counts `paid − coins back` for each sale. The history in the coin sheet comes from
 * the same list.
 *
 * Prices:
 * - bought with coins: 55% of what you actually paid, rounded down to 10 coins,
 * - free, chest, event or gift (paid 0 or no record): 30% of the catalogue price. Chest-only cars
 *   have no shop price, so their catalogue price is the average shop price of their rarity.
 * - legendaries and the free starter bike can't be sold.
 *
 * Buying something back after selling it gives no purchase XP (see WORLD_BUY), so selling and
 * buying again can't farm XP.
 */
export const SELL_SHARE = 0.55;
export const FREE_SELL_SHARE = 0.3;

const down10 = (n: number) => Math.max(0, Math.floor(n / 10) * 10);

/** Shop price of a vehicle; chest-only ones use the average shop price of their rarity. */
export function cataloguePrice(v: Vehicle): number {
  if (v.unlock.coins > 0) return v.unlock.coins;
  const same = VEHICLES.filter((x) => x.rarity === v.rarity && x.unlock.coins > 0 && !x.unlock.chest && !x.unlock.legendary);
  if (!same.length) return 0;
  return Math.round(same.reduce((s, x) => s + x.unlock.coins, 0) / same.length);
}

export type SellQuote =
  | { ok: true; coins: number; paid: number; basis: 'paid' | 'free' }
  | { ok: false; reason: 'unknown' | 'not-owned' | 'legendary' | 'starter' };

/** What selling this vehicle would give, or why it can't be sold. Pure. */
export function sellQuote(world: WorldState, id: string): SellQuote {
  const v = VEHICLES.find((x) => x.id === id);
  if (!v) return { ok: false, reason: 'unknown' };
  if (v.cls === 'legendary' || v.unlock.legendary) return { ok: false, reason: 'legendary' };
  if (!owns(world, id)) return { ok: false, reason: 'not-owned' };
  // Everyone's free starter is owned with or without a record: selling it would bring it straight back.
  // Checked on the catalogue, not on ownership: a starter you gave away and took back again must not sell.
  const u = v.unlock;
  if (!(id in world.paid) || (u.coins === 0 && u.level <= 1 && !u.milestone && !u.chest && !u.legendary)) return { ok: false, reason: 'starter' };
  const raw = Number(world.paid[id]);
  const paid = Number.isFinite(raw) && raw > 0 ? Math.round(raw) : 0;
  if (paid > 0) return { ok: true, coins: down10(paid * SELL_SHARE), paid, basis: 'paid' };
  return { ok: true, coins: down10(cataloguePrice(v) * FREE_SELL_SHARE), paid: 0, basis: 'free' };
}

/** Whether this item was sold before (buying it again gives no purchase XP). */
export function soldBefore(world: Pick<WorldState, 'sales'> | undefined, id: string): boolean {
  return (world?.sales ?? []).some((s) => s.id === id);
}

/** Applies a sale. Same `tx` twice, or a car you no longer own, changes nothing. Pure. */
export function applySale(world: WorldState, id: string, tx: string, at: string): WorldState {
  if (!tx || (world.sales ?? []).some((s) => s.tx === tx)) return world;
  const q = sellQuote(world, id);
  if (!q.ok) return world;
  const paid = { ...world.paid };
  delete paid[id];
  const sale: VehicleSale = { tx: tx.slice(0, 40), id, paid: q.paid, coins: q.coins, at };
  return withSale(world, paid, sale);
}

/** Giving a vehicle away: free, works for anything you own except legendaries (including the starter). */
export type GiftQuote = { ok: true } | { ok: false; reason: 'unknown' | 'not-owned' | 'legendary' };

export function giveAwayQuote(world: WorldState, id: string): GiftQuote {
  const v = VEHICLES.find((x) => x.id === id);
  if (!v) return { ok: false, reason: 'unknown' };
  if (v.cls === 'legendary' || v.unlock.legendary) return { ok: false, reason: 'legendary' };
  if (!owns(world, id)) return { ok: false, reason: 'not-owned' };
  return { ok: true };
}

/**
 * Gives a vehicle away for 0 coins (2026-12-06). It is kept as a sale with `gift: true` and coins 0, so
 * the coins you spent on it stay spent (no refund, no farming) and its garage spot frees up. Same `tx`
 * twice changes nothing. Pure.
 */
export function applyGiveAway(world: WorldState, id: string, tx: string, at: string): WorldState {
  if (!tx || (world.sales ?? []).some((s) => s.tx === tx)) return world;
  if (!giveAwayQuote(world, id).ok) return world;
  const raw = Number(world.paid[id]);
  const spent = Number.isFinite(raw) && raw > 0 ? Math.round(raw) : 0;
  const paid = { ...world.paid };
  delete paid[id];
  return withSale(world, paid, { tx: tx.slice(0, 40), id, paid: spent, coins: 0, at, gift: true });
}

function withSale(world: WorldState, paid: WorldState['paid'], sale: VehicleSale): WorldState {
  const id = sale.id;
  const next: WorldState = { ...world, paid, sales: [...(world.sales ?? []), sale] };
  if (world.vehicle === id) {
    // The spotlight moves to another car you own (the best one), or back to the default.
    const left = VEHICLES.filter((v) => v.id !== id && owns(next, v.id));
    const worth = (v: Vehicle) => (v.unlock.coins > 0 || v.unlock.chest ? cataloguePrice(v) : 0);
    const best = [...left].sort((a, b) => worth(b) - worth(a))[0];
    next.vehicle = best?.id;
  }
  return next;
}
