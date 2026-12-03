import type { Action } from '../store/actions';
import type { AppState, BoostKind, Boosts, DayLog, WeekLog } from './types';
import { now } from './clock';

/**
 * XP boost ×2 and coin boost ×2 (master plan task 5, 2026-12-03).
 *
 * - You get them from chests (about 10% XP boost, 8% coin boost), the Christmas calendar and the
 *   weekly friends competition. They wait in state.boosts until you switch one on yourself.
 * - One XP boost and one coin boost can run at the same time, each for 24 hours.
 * - Times come from lib/clock.ts now(): the server's time when the app has seen it, and it never
 *   runs backwards, so turning the phone's clock back can't stretch a boost. Turning it forward only
 *   ends it sooner. Restarting the app changes nothing: start and end are saved.
 * - XP boost: every quest you finish while it runs gives its XP twice (custom quests stay at 5).
 *   It never touches coins from rewards. Coin boost: those quests give their coins twice (without
 *   more XP), and coin rewards (daily reward, daily box coins, calendar coins, knowledge card,
 *   curios) pay double. Gifts, sales and invites are never doubled.
 * - Which quest was finished under which boost is stamped on the day when it's ticked (reducer
 *   wrapper below), so a boost that ends later doesn't change what was already earned, and
 *   unticking takes the bonus away again.
 */
export const BOOST_MS = 24 * 60 * 60 * 1000;
export const XP_BOOST_CHEST_CHANCE = 0.1;
export const COIN_BOOST_CHEST_CHANCE = 0.08;

export const EMPTY_BOOSTS: Boosts = { xp: 0, coin: 0 };

export function boostsOf(state: Pick<AppState, 'boosts'>): Boosts {
  const b = state.boosts;
  return { xp: Math.max(0, Math.floor(b?.xp ?? 0)), coin: Math.max(0, Math.floor(b?.coin ?? 0)), active: b?.active };
}

/** Milliseconds left on a running boost (0 when off). */
export function boostLeft(state: Pick<AppState, 'boosts'>, kind: BoostKind, at: number = now()): number {
  const a = state.boosts?.active?.[kind];
  if (!a || !Number.isFinite(a.end) || !Number.isFinite(a.start)) return 0;
  // A boost can't run longer than 24 h from its start, whatever is saved.
  const end = Math.min(a.end, a.start + BOOST_MS);
  return at < end ? end - Math.max(at, a.start) : 0;
}

export function boostOn(state: Pick<AppState, 'boosts'>, kind: BoostKind, at: number = now()): boolean {
  return boostLeft(state, kind, at) > 0;
}

/** Adds boosts to your inventory (never switches them on). */
export function grantBoost(state: AppState, kind: BoostKind | 'both', n = 1): AppState {
  const b = boostsOf(state);
  const add = Math.max(0, Math.min(10, Math.floor(n)));
  return {
    ...state,
    boosts: {
      ...b,
      xp: b.xp + (kind === 'xp' || kind === 'both' ? add : 0),
      coin: b.coin + (kind === 'coin' || kind === 'both' ? add : 0),
    },
  };
}

/** Switches one on: only if you own one and that kind isn't already running. */
export function activateBoost(state: AppState, kind: BoostKind, at: number = now()): AppState {
  const b = boostsOf(state);
  if (b[kind] <= 0 || boostOn(state, kind, at)) return state;
  return { ...state, boosts: { ...b, [kind]: b[kind] - 1, active: { ...(b.active ?? {}), [kind]: { start: at, end: at + BOOST_MS } } } };
}

/** Rolls a chest boost: 'xp' ~10%, 'coin' ~8%, otherwise null. */
export function rollChestBoost(rand: () => number = Math.random): BoostKind | null {
  const r = rand();
  if (r < XP_BOOST_CHEST_CHANCE) return 'xp';
  if (r < XP_BOOST_CHEST_CHANCE + COIN_BOOST_CHEST_CHANCE) return 'coin';
  return null;
}

/** Rewards whose coins a coin boost doubles. */
const COIN_REWARDS = new Set<Action['type']>(['CLAIM_CHECK_IN', 'OPEN_DAILY_BOX', 'CLAIM_EVENT_DAY', 'READ_KNOWLEDGE', 'FIND_CURIO']);

type Recompute<L> = (quests: AppState['quests'], ids: string[], existing: Partial<L>) => L;

function stamp<L extends DayLog | WeekLog>(prev: L | undefined, next: L | undefined, xpOn: boolean, coinOn: boolean, quests: AppState['quests'], recompute: Recompute<L>): L | undefined {
  if (!next || prev?.completedQuestIds === next.completedQuestIds) return next;
  const before = new Set(prev?.completedQuestIds ?? []);
  const done = new Set(next.completedQuestIds);
  const fresh = next.completedQuestIds.filter((id) => !before.has(id));
  let xp = (next.xpBoosted ?? []).filter((id) => done.has(id));
  let coin = (next.coinBoosted ?? []).filter((id) => done.has(id));
  if (xpOn) xp = [...new Set([...xp, ...fresh])];
  if (coinOn) coin = [...new Set([...coin, ...fresh])];
  const same = (a: string[], b: string[] | undefined) => a.length === (b?.length ?? 0) && a.every((x, i) => b?.[i] === x);
  if (same(xp, next.xpBoosted) && same(coin, next.coinBoosted)) return next;
  return recompute(quests, next.completedQuestIds, { ...next, xpBoosted: xp.length ? xp : undefined, coinBoosted: coin.length ? coin : undefined });
}

/**
 * Runs after every action (store/reducer.ts): stamps newly finished quests with the boosts that are
 * on right now, and doubles the coins of coin rewards while a coin boost runs.
 */
export function withBoosts(
  prev: AppState,
  next: AppState,
  action: Action,
  keys: { day: string; week: string },
  recomputeDay: Recompute<DayLog>,
  recomputeWeek: Recompute<WeekLog>,
  at: number = now(),
): AppState {
  if (next === prev) return next;
  const xpOn = boostOn(next, 'xp', at);
  const coinOn = boostOn(next, 'coin', at);
  let out = next;
  if (coinOn && COIN_REWARDS.has(action.type)) {
    const gained = (next.bonusShards ?? 0) - (prev.bonusShards ?? 0);
    if (gained > 0) out = { ...out, bonusShards: (out.bonusShards ?? 0) + gained };
  }
  const day = stamp(prev.dayLogs[keys.day], next.dayLogs[keys.day], xpOn, coinOn, next.quests, recomputeDay);
  if (day && day !== next.dayLogs[keys.day]) out = { ...out, dayLogs: { ...out.dayLogs, [keys.day]: day } };
  const week = stamp(prev.weekLogs[keys.week], next.weekLogs[keys.week], xpOn, coinOn, next.quests, recomputeWeek);
  if (week && week !== next.weekLogs[keys.week]) out = { ...out, weekLogs: { ...out.weekLogs, [keys.week]: week } };
  return out;
}

/** "23 h 4 min", "12 min" — for the timers. */
export function formatLeft(ms: number, lt = false): string {
  const m = Math.max(0, Math.ceil(ms / 60000));
  const h = Math.floor(m / 60);
  const mm = m % 60;
  if (h === 0) return `${mm} min`;
  return lt ? `${h} val. ${mm} min` : `${h} h ${mm} min`;
}
