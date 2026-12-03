import type { AppState } from './types';
import { addDaysToKey, todayKey } from './date';
import { findItem, paidFor } from '../data/avatar';
import { DECOR, PROPERTIES, VEHICLES, owns, worldSpent, type Unlock } from '../world/catalog';

/**
 * Where coins come from and where they went (2026-12-01).
 *
 * Coins are game points: every XP you earn is one coin, plus bonus coins from chests, daily
 * rewards, invites and gifts. They are not real money and can't be cashed out. The real money
 * you track lives in the Money tab and never mixes with coins.
 *
 * stats.ts uses coinBreakdown() for the balance, so the explainer and the balance always agree.
 */
export interface CoinBreakdown {
  /** XP from quests and bonuses (1 XP = 1 coin). */
  fromXp: number;
  /** Chests, daily rewards, invites, gifts, proof bonuses. */
  bonus: number;
  /** Outfits and style. */
  style: number;
  /** Home, furniture, cars, garage. */
  world: number;
  /** Your own real-life rewards bought with coins. */
  rewards: number;
  /** Streak shields. */
  shields: number;
  balance: number;
}

export function coinBreakdown(state: AppState, totalXp: number): CoinBreakdown {
  // Items that no longer exist cost nothing, so coins spent on retired items are refunded automatically.
  const style = (state.unlockedCosmeticIds ?? []).reduce((sum, id) => sum + paidFor(findItem(id), state.purchases?.[id]), 0);
  const rewards = (state.redemptions ?? []).reduce((n, r) => n + r.cost, 0);
  const world = worldSpent(state);
  const shields = state.shieldCoinsSpent ?? 0;
  // Coin boost on quests (lib/boosts.ts): stored per day, so unticking a quest takes it back.
  const boosted = Object.values(state.dayLogs ?? {}).reduce((n, l) => n + (l.boostCoins ?? 0), 0) + Object.values(state.weekLogs ?? {}).reduce((n, l) => n + (l.boostCoins ?? 0), 0);
  const bonus = (state.bonusShards ?? 0) + boosted;
  const balance = Math.max(0, totalXp + bonus - style - rewards - world - shields);
  return { fromXp: totalXp, bonus, style, world, rewards, shields, balance };
}

/** Average coins from quests per day over the last 7 days (today included), at least 0. */
export function coinPace(state: Pick<AppState, 'dayLogs'>, today = todayKey()): number {
  let sum = 0;
  for (let i = 0; i < 7; i++) sum += state.dayLogs[addDaysToKey(today, -i)]?.xpEarned ?? 0;
  return Math.round(sum / 7);
}

export interface ShopPick {
  id: string;
  name: string;
  kind: 'decor' | 'vehicle' | 'home';
  coins: number;
  /** Level it unlocks at. */
  level: number;
}

/** Can be bought with coins alone (no chest, legendary, event or milestone). */
function buyable(u: Unlock): boolean {
  return !u.chest && !u.legendary && !u.event && !u.milestone && u.coins > 0;
}

/** What coins can buy now, and the next thing worth saving for. */
export function shopOutlook(state: AppState, balance: number, level: number): { affordable: number; cheapest: ShopPick[]; next: ShopPick | null } {
  const world = state.world;
  const all: ShopPick[] = [
    ...DECOR.filter((d) => buyable(d.unlock)).map((d) => ({ id: d.id, name: d.name, kind: 'decor' as const, coins: d.unlock.coins, level: d.unlock.level })),
    ...VEHICLES.filter((v) => buyable(v.unlock)).map((v) => ({ id: v.id, name: v.name, kind: 'vehicle' as const, coins: v.unlock.coins, level: v.unlock.level })),
    ...PROPERTIES.filter((p) => buyable(p.unlock)).map((p) => ({ id: p.id, name: p.name, kind: 'home' as const, coins: p.unlock.coins, level: p.unlock.level })),
  ].filter((x) => !world || !owns(world, x.id));
  const ok = all.filter((x) => x.coins <= balance && x.level <= level).sort((a, b) => b.coins - a.coins);
  // Next goal: the cheapest thing open at your level that coins can't reach yet; failing that, the
  // next thing a level-up opens.
  const byCoins = (a: ShopPick, b: ShopPick) => a.coins - b.coins || a.level - b.level;
  const next =
    all.filter((x) => x.coins > balance && x.level <= level).sort(byCoins)[0] ??
    all.filter((x) => x.level > level).sort((a, b) => a.level - b.level || a.coins - b.coins)[0] ??
    null;
  return { affordable: ok.length, cheapest: ok.slice(0, 3), next };
}

/** Days of quests to reach a price at your pace (null if you haven't earned lately). */
export function daysToAfford(price: number, balance: number, pace: number): number | null {
  if (price <= balance) return 0;
  if (pace <= 0) return null;
  return Math.ceil((price - balance) / pace);
}
