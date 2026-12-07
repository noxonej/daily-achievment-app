/**
 * Shared state helpers for the reducer slices (src/store/slices) and the rest of the app:
 * initial state, content migrations, and small helpers several slices need.
 */
import { cappedXp } from '../lib/xpCap';
import { questStats, type StatId } from '../lib/irlStats';
import { activityKey } from '../lib/questSwap';
import { safeLink } from '../lib/url';
import type { Proven, AppState, DayLog, Difficulty, Frequency, GoalTimeframe, LongTermGoal, PlanItem, Quest, WeekLog, WeekPlan, WeekdayId, MoneyAccount, QuestMeasure, MoneyState, SavingsGoal } from '../lib/types';
import {  todayKey, weekKey } from '../lib/date';
import { nowDate } from '../lib/clock';
import { buildDefaultQuests } from '../data/defaultQuests';
import { buildDefaultGoals } from '../data/defaultGoals';
import { questReward } from '../lib/rewards';
import { CUSTOM_QUEST_XP, builtInXp } from '../lib/questCatalog';
import {  DEFAULT_LOOK, type OwnershipContext } from '../data/avatar';
import { DEFAULT_PREFS, guessLanguage } from '../lib/i18n';
import { createEmptyMoney } from '../lib/money';
import { tidyLayout } from '../world/room/layout';

export function createInitialState(): AppState {
  return {
    quests: buildDefaultQuests(),
    goals: buildDefaultGoals(),
    dayLogs: {},
    weekLogs: {},
    unlockedAchievements: [],
    lastOpenedDate: todayKey(),
    wildcardEnabled: true,
    character: { ...DEFAULT_LOOK },
    unlockedCosmeticIds: [],
    wonCosmeticIds: [],
    chestsOpened: 0,
    bonusShards: 0,
    weekPlan: createEmptyWeekPlan(),
    money: createEmptyMoney(),
    onboarded: false,
    profile: { name: '', focusAreas: [], wakeTime: '07:00', bedTime: '22:30' },
    moods: {},
    focusMinutes: {},
    runs: [],
    contentVersion: CONTENT_VERSION,
    appearance: { accent: 'squzo', background: 'obsidian' },
    dailyBox: { lastOpened: null, lastReward: null },
    prefs: { ...DEFAULT_PREFS, language: guessLanguage() },
    notes: [],
    questSwaps: 0,
    skipPasses: 0,
    streakShields: 0,
    shieldedDates: [],
    bonusChests: 0,
    createdAt: new Date().toISOString(),
  };
}

export function ownership(state: AppState, stats: { level: number; longestStreak: number }): OwnershipContext {
  return {
    bought: state.unlockedCosmeticIds ?? [],
    won: state.wonCosmeticIds ?? [],
    level: stats.level,
    longestStreak: stats.longestStreak,
  };
}

export function createEmptyWeekPlan(): WeekPlan {
  return {
    days: { mon: [], tue: [], wed: [], thu: [], fri: [], sat: [], sun: [] },
    checkedWeekKey: weekKey(),
    checkedIds: [],
  };
}

export function planId(): string {
  return `plan-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

/** Older saves (or partial imports) may be missing the plan or some days; fill the gaps. */
export function normalizePlan(plan: WeekPlan | undefined): WeekPlan {
  const empty = createEmptyWeekPlan();
  if (!plan || typeof plan !== 'object') return empty;
  return {
    days: { ...empty.days, ...(plan.days ?? {}) },
    checkedWeekKey: plan.checkedWeekKey ?? empty.checkedWeekKey,
    checkedIds: Array.isArray(plan.checkedIds) ? plan.checkedIds : [],
    events: Array.isArray(plan.events) ? plan.events : [],
  };
}

export function withPlanDay(state: AppState, day: WeekdayId, items: PlanItem[]): AppState {
  const plan = normalizePlan(state.weekPlan);
  return { ...state, weekPlan: { ...plan, days: { ...plan.days, [day]: items } } };
}

export function normalizeMoney(money: MoneyState | undefined): MoneyState {
  const empty = createEmptyMoney();
  if (!money || typeof money !== 'object') return empty;
  return {
    currency: money.currency || empty.currency,
    setupDone: !!money.setupDone,
    accounts: Array.isArray(money.accounts) ? money.accounts : [],
    categories: Array.isArray(money.categories) ? money.categories : empty.categories,
    expenses: Array.isArray(money.expenses) ? money.expenses : [],
    goals: Array.isArray(money.goals) ? money.goals : [],
    crypto: Array.isArray(money.crypto) ? money.crypto : [],
    cryptoPrices: money.cryptoPrices,
    bills: Array.isArray(money.bills) ? money.bills : [],
    // Links come from typing or a backup file: only http(s) survives (A5).
    wishlist: Array.isArray(money.wishlist) ? money.wishlist.map((w) => (w && w.link !== undefined ? { ...w, link: safeLink(w.link) } : w)) : [],
    income: money.income,
    saveRate: money.saveRate,
    mode: money.mode,
  };
}

export function withMoney(state: AppState, update: (m: MoneyState) => MoneyState): AppState {
  return { ...state, money: update(normalizeMoney(state.money)) };
}

export function adjustAccount(accounts: MoneyAccount[], id: string | undefined, delta: number): MoneyAccount[] {
  return accounts.map((a) => (a.id === id ? { ...a, amount: a.amount + delta } : a));
}

export function cleanTime(time: string | undefined): string | undefined {
  const t = time?.trim();
  return t && /^\d{2}:\d{2}$/.test(t) ? t : undefined;
}

export interface NewQuestInput {
  title: string;
  description?: string;
  frequency: Frequency;
  difficulty: Difficulty;
  icon: string;
  category: string;
  promptForNote?: boolean;
  details?: string;
  noteList?: number;
  noteMinWords?: number;
  measure?: QuestMeasure;
  /** IRL stats it grows (round 2). */
  stats?: Quest['stats'];
  /** How it's proven (overhaul stage 1); missing = automatic. */
  verify?: Quest['verify'];
  /** Picked from Squzo's own lists (library, coach, wealth pack): keeps its difficulty's XP. Missing = custom (5 XP). */
  lib?: boolean;
}

/** True when this goal's account holds only this goal's money (no other goal shares it). */
export function isOwnFund(m: MoneyState, goal: SavingsGoal): boolean {
  const acct = m.accounts.find((a) => a.id === goal.accountId);
  if (!acct || acct.kind !== 'savings') return false;
  if (m.goals.some((g) => g.id !== goal.id && g.accountId === goal.accountId)) return false;
  const n = acct.name.trim().toLowerCase();
  const gn = goal.name.trim().toLowerCase();
  return n === gn || n === `${gn} fund` || n.endsWith(' fund') || n === '52-week challenge' || n === 'emergency fund';
}

export interface NewGoalInput {
  title: string;
  description?: string;
  timeframe: GoalTimeframe;
  target: number;
  unit: string;
  icon: string;
  kind?: LongTermGoal['kind'];
  /** Only used when editing: how much is done so far. */
  progress?: number;
}

// Both recompute functions spread over `existing` first so fields they don't
// touch (notes, freeNote, quickTasks, ...) survive every recompute untouched.
/**
 * Legendary collection XP bonus (percent) for the action being reduced. Set at the top of every
 * reduce call so today's XP always uses the bonus you have right now; past days are never touched.
 */
export let currentBonusPct = 0;
/** Item rarity bonuses per IRL stat for the action being reduced (lib/perks.ts, 2026-12-07). */
export let currentStatPerks: Partial<Record<StatId, number>> = {};
/** Set at the top of every reduce call (see reducer.ts). */
export function setBonusPct(pct: number, perks: Partial<Record<StatId, number>> = {}) {
  currentBonusPct = pct;
  currentStatPerks = perks;
}

/**
 * Item bonus per quest (lib/perks.ts), stamped when the quest is ticked, like the boosts: taking an
 * item off later doesn't change what a quest already earned, and unticking drops the stamp.
 */
export function lockPerks(quests: Quest[], ids: string[], perks: Partial<Record<StatId, number>>, existing?: Record<string, number>): Record<string, number> | undefined {
  const out: Record<string, number> = {};
  for (const id of ids) {
    if (existing?.[id] !== undefined) {
      out[id] = existing[id];
      continue;
    }
    const q = quests.find((x) => x.id === id);
    if (!q || q.custom) continue;
    const pct = Math.max(0, Math.min(100, perks[questStats(q)[0]] ?? 0));
    if (pct > 0) out[id] = pct;
  }
  return Object.keys(out).length ? out : undefined;
}

/** Extra XP from item bonuses, with the same per-type cap as plain XP. Custom quests get none. */
export function perkExtra(earned: Array<{ quest: Quest; xp: number }>, locks: Record<string, number> | undefined, base: number): number {
  if (!locks) return 0;
  const lifted = earned.map((e) => (e.quest.custom ? e : { ...e, xp: e.xp * (1 + (locks[e.quest.id] ?? 0) / 100) }));
  return Math.max(0, Math.round(cappedXp(lifted).xp - base));
}

/**
 * Locks each newly ticked quest's XP for the period (overhaul stage 1): editing a quest's difficulty
 * after ticking it can't raise what it already earned. A lock stays for the whole day/week.
 */
/** Extra XP and coins from boosts for the quests stamped as boosted (custom quests never), at most `cap` each. */
export function boostExtras(earned: Array<{ quest: Quest; xp: number }>, xpIds: string[] | undefined, coinIds: string[] | undefined, cap: number): { xp: number; coins: number } {
  if (!xpIds?.length && !coinIds?.length) return { xp: 0, coins: 0 };
  const x = new Set(xpIds ?? []);
  const c = new Set(coinIds ?? []);
  let xp = 0;
  let coins = 0;
  for (const e of earned) {
    if (e.quest.custom) continue;
    if (x.has(e.quest.id)) xp += e.xp;
    if (c.has(e.quest.id)) coins += e.xp;
  }
  return { xp: Math.min(xp, Math.max(0, cap)), coins: Math.min(coins, Math.max(0, cap)) };
}

function lockXp(quests: Quest[], ids: string[], existing?: Record<string, number>): Record<string, number> | undefined {
  let locked = existing;
  for (const id of ids) {
    if (locked?.[id] !== undefined) continue;
    const q = quests.find((x) => x.id === id);
    if (q) locked = { ...(locked ?? {}), [id]: q.xp };
  }
  return locked;
}

export function recomputeDailyLog(quests: Quest[], completedIds: string[], existing?: Partial<DayLog>): DayLog {
  // The wildcard quest is a bonus and doesn't count toward the "perfect day" requirement.
  const activeDaily = quests.filter((q) => q.frequency === 'daily' && !q.archived && !q.wildcardDate);
  const dateKey = todayKey();
  // Skipped quests (Skip Pass) always stay done for today, but earn nothing.
  const skipped = existing?.skipped ?? [];
  const completedQuestIds = skipped.length ? [...new Set([...completedIds, ...skipped])] : completedIds;
  // Ticked without the proof they need (timer, photo, real steps): done for the day, but no XP.
  const unproven = (existing?.unproven ?? []).filter((id) => completedQuestIds.includes(id));
  const lockedXp = lockXp(quests, completedQuestIds, existing?.lockedXp);
  // One activity, one reward a day (2026-12-01): a second quest that asks for the same thing as one
  // already done today ("Meditate 10 min" twice, with another number) is done, but earns no XP.
  const doneActs = new Set<string>();
  const dupes: string[] = [];
  const earned = completedQuestIds.flatMap((id) => {
    const q = skipped.includes(id) || unproven.includes(id) ? undefined : quests.find((x) => x.id === id);
    if (!q) return [];
    const act = activityKey(q.title);
    if (act && doneActs.has(act)) {
      dupes.push(id);
      return [];
    }
    if (act) doneActs.add(act);
    // Custom quests give exactly their XP: no critical hit (master plan task 4).
    const base = lockedXp?.[id] ?? q.xp;
    return [{ quest: q, xp: q.custom ? base : questReward(dateKey, id, base).xp }];
  });
  // B8: at most DAILY_TYPE_CAP XP a day per quest type (Body, Mind, ...).
  const { xp: xpEarned, lost } = cappedXp(earned);
  // Boosts (lib/boosts.ts): quests finished under an XP boost give their XP once more, under a coin
  // boost their coins once more. Custom quests stay at exactly 5. Never more than the day's capped XP.
  const { xp: boostXp, coins: boostCoins } = boostExtras(earned, existing?.xpBoosted, existing?.coinBoosted, xpEarned);
  const perkPct = lockPerks(quests, completedQuestIds, currentStatPerks, existing?.perkPct);
  const perkXp = perkExtra(earned, perkPct, xpEarned);
  const perfectDay = activeDaily.length > 0 && activeDaily.every((q) => completedQuestIds.includes(q.id));
  return {
    ...existing,
    date: dateKey,
    completedQuestIds,
    xpEarned: Math.round((xpEarned + perkXp) * (existing?.xpBoost ?? 1) * (1 + currentBonusPct / 100)) + boostXp,
    boostCoins: boostCoins || undefined,
    perkXp: perkXp || undefined,
    perkPct,
    ...(currentBonusPct > 0 ? { bonusPct: currentBonusPct } : {}),
    ...(lockedXp ? { lockedXp } : {}),
    unproven: unproven.length ? unproven : undefined,
    dupes: dupes.length ? dupes : undefined,
    xpCapped: lost > 0 ? lost : undefined,
    perfectDay,
    dailyQuestCount: activeDaily.length,
  };
}

export function recomputeWeeklyLog(quests: Quest[], completedQuestIds: string[], existing?: Partial<WeekLog>): WeekLog {
  // The weekly wildcard quest is a bonus and doesn't count toward "perfect week".
  const activeWeekly = quests.filter((q) => q.frequency === 'weekly' && !q.archived && !q.wildcardWeekKey);
  const wKey = weekKey();
  const unproven = (existing?.unproven ?? []).filter((id) => completedQuestIds.includes(id));
  const lockedXp = lockXp(quests, completedQuestIds, existing?.lockedXp);
  const earned = completedQuestIds.flatMap((id) => {
    const q = unproven.includes(id) ? undefined : quests.find((x) => x.id === id);
    return q ? [{ quest: q, xp: q.custom ? lockedXp?.[id] ?? q.xp : questReward(wKey, id, lockedXp?.[id] ?? q.xp).xp }] : [];
  });
  const baseXp = earned.reduce((n, e) => n + e.xp, 0);
  const { xp: boostXp, coins: boostCoins } = boostExtras(earned, existing?.xpBoosted, existing?.coinBoosted, baseXp);
  const xpEarned = baseXp + boostXp;
  const perfectWeek = activeWeekly.length > 0 && activeWeekly.every((q) => completedQuestIds.includes(q.id));
  return {
    ...existing,
    weekKey: wKey,
    completedQuestIds,
    xpEarned,
    boostCoins: boostCoins || undefined,
    ...(lockedXp ? { lockedXp } : {}),
    unproven: unproven.length ? unproven : undefined,
    perfectWeek,
    weeklyQuestCount: activeWeekly.length,
  };
}

/** The current day's (daily) or week's (weekly) log key for a quest. */
export function periodKeyOf(quest: Pick<Quest, 'frequency'>): string {
  return quest.frequency === 'daily' ? todayKey() : weekKey();
}

/**
 * Ticks or unticks a quest for today / this week (overhaul stage 1). With `proof`, it's recorded as
 * proven; a quest that needs proof and has none is marked unproven (done, but no XP).
 */
export function withQuestDone(state: AppState, quest: Quest, done: boolean, proof?: Proven, needsProofNow = false): AppState {
  const daily = quest.frequency === 'daily';
  const key = periodKeyOf(quest);
  const existing: Partial<DayLog & WeekLog> | undefined = daily ? state.dayLogs[key] : state.weekLogs[key];
  const completed = (existing?.completedQuestIds ?? []).filter((id) => id !== quest.id);
  const verified = { ...(existing?.verified ?? {}) };
  if (proof) verified[quest.id] = proof;
  let unproven = (existing?.unproven ?? []).filter((id) => id !== quest.id);
  if (done) {
    completed.push(quest.id);
    if (needsProofNow && !verified[quest.id]) unproven = [...unproven, quest.id];
  }
  const patch = { ...existing, verified: Object.keys(verified).length ? verified : undefined, unproven };
  if (daily) return { ...state, dayLogs: { ...state.dayLogs, [key]: recomputeDailyLog(state.quests, completed, patch) } };
  return { ...state, weekLogs: { ...state.weekLogs, [key]: recomputeWeeklyLog(state.quests, completed, patch) } };
}

export const STARTER_BY_AREA: Record<string, string[]> = {
  health: ['Move your body', 'Drink 2L of water', 'Walk 8,000 steps', 'No junk food'],
  mind: ['Meditate 10 minutes', 'Gratitude x3', 'Journal'],
  study: ['Read 15 pages', 'Journal'],
  money: ['Read 15 pages', 'Tidy your space'],
  work: ['Tidy your space', 'Read 15 pages'],
  sleep: ['Meditate 10 minutes', 'Tidy your space'],
};

/** Four starter daily quests, taking turns between the chosen focus areas. */
export function starterQuestTitles(areas: string[]): string[] {
  const lists = areas.map((a) => STARTER_BY_AREA[a] ?? []).filter((l) => l.length);
  const picked: string[] = [];
  for (let i = 0; picked.length < 4 && i < 4; i++) {
    for (const l of lists) if (l[i] && !picked.includes(l[i]) && picked.length < 4) picked.push(l[i]);
  }
  for (const t of ['Move your body', 'Read 15 pages', 'Drink 2L of water', 'Tidy your space']) if (picked.length < 4 && !picked.includes(t)) picked.push(t);
  return picked;
}

/**
 * Quests finished for real today (Skip Pass skips and quests ticked without the proof they need
 * don't count, e.g. for unlocking the daily box).
 */
export function doneByHand(log: DayLog | undefined): number {
  if (!log) return 0;
  const skipped = new Set([...(log.skipped ?? []), ...(log.unproven ?? [])]);
  return log.completedQuestIds.filter((id) => !skipped.has(id)).length;
}

export const CONTENT_VERSION = 8;
/** Bump to tidy everyone's room again after a placement fix. */
export const LAYOUT_TIDY = 1;

export function mondayKey(): string {
  const d = nowDate();
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return todayKey(d);
}

export function currentProgress(state: AppState, quest: Quest): number {
  const log = quest.frequency === 'daily' ? state.dayLogs[todayKey()] : state.weekLogs[weekKey()];
  return log?.progress?.[quest.id] ?? 0;
}

/** Stores a number-quest total for the current day/week and completes (or un-completes) it against its target. */
export function withProgress(state: AppState, quest: Quest, total: number): AppState {
  const target = quest.measure?.target ?? Infinity;
  if (quest.frequency === 'daily') {
    const key = todayKey();
    const existing = state.dayLogs[key];
    const completed = (existing?.completedQuestIds ?? []).filter((id) => id !== quest.id);
    if (total >= target) completed.push(quest.id);
    const progress = { ...(existing?.progress ?? {}), [quest.id]: total };
    return { ...state, dayLogs: { ...state.dayLogs, [key]: recomputeDailyLog(state.quests, completed, { ...existing, progress }) } };
  }
  const key = weekKey();
  const existing = state.weekLogs[key];
  const completed = (existing?.completedQuestIds ?? []).filter((id) => id !== quest.id);
  if (total >= target) completed.push(quest.id);
  const progress = { ...(existing?.progress ?? {}), [quest.id]: total };
  return { ...state, weekLogs: { ...state.weekLogs, [key]: recomputeWeeklyLog(state.quests, completed, { ...existing, progress }) } };
}

/**
 * One-time upgrades for saves made before newer built-in content existed:
 * v2 adds a daily steps quest and a weekly running quest, and turns the water quest into a glass counter.
 */
/** The accent + background pairs first-run setup used to choose automatically (before v4). */
export const ONBOARDING_LOOKS: Array<[string, string]> = [
  ['emerald', 'aurora'], ['violet', 'candy'], ['ocean', 'deepsea'], ['amber', 'graphite'], ['sunset', 'ember'], ['indigo', 'midnight'], ['cyber', 'nebula'],
];

/** v8 rule for one quest (exported for tests). Only quests saved as custom change. */
export function migrateCustomQuest(q: Quest): Quest {
  if (!q.custom) return q;
  const max = builtInXp(q.twist?.baseTitle ?? q.title);
  if (max !== null) return { ...q, custom: false, xp: Math.min(q.xp, max) };
  return q.xp === CUSTOM_QUEST_XP ? q : { ...q, xp: CUSTOM_QUEST_XP };
}

export function migrateContent(stateIn: AppState): AppState {
  // 2026-12-02: one tidy-up of decorations that ended up overlapping, over the window or on the
  // home's beams. Its own marker (world.tidy), so it doesn't depend on the content version.
  const state = stateIn.world && (stateIn.world.tidy ?? 0) < LAYOUT_TIDY ? { ...stateIn, world: { ...tidyLayout(stateIn.world), tidy: LAYOUT_TIDY } } : stateIn;
  const version = state.contentVersion ?? 1;
  if (version >= CONTENT_VERSION) return state;
  let quests = version >= 2 ? state.quests : state.quests.map((q) =>
    !q.custom && q.title === 'Drink 2L of water' && !q.measure ? { ...q, measure: { unit: 'glasses' as const, target: 8 } } : q,
  );
  for (const extra of version >= 2 ? [] : buildDefaultQuests().filter((q) => q.id === 'default-steps' || q.id === 'default-run')) {
    if (!quests.some((q) => q.id === extra.id)) quests = [...quests, extra];
  }
  // v3 made Nebula the default; v4 (the 2026 redesign) makes Obsidian the default. A theme picked by hand is kept.
  let appearance = state.appearance?.chosen ? state.appearance : { accent: 'squzo' as const, background: 'obsidian' as const };
  // Setup used to pick colours to match your goals (accent + background in pairs). Those weren't picked
  // by hand, so they move to the new Squzo look too. Colours picked in Settings are kept.
  if (version < 4 && appearance.chosen && ONBOARDING_LOOKS.some(([a, b]) => a === appearance.accent && b === appearance.background)) {
    appearance = { ...appearance, accent: 'squzo', background: 'obsidian' };
  }
  // v5: reminders and the daily quote are on for everyone (you can still switch them off in Settings).
  const prefs = version < 5 && state.prefs ? { ...state.prefs, nudges: true, daily: state.prefs.daily === 'off' ? ('quotes' as const) : state.prefs.daily } : state.prefs;
  // v6: the default colour became Squzo blue (the app icon's colour). Flame was the old default, so it moves too.
  if (version < 6 && appearance.accent === 'flame') appearance = { ...appearance, accent: 'squzo' };
  // v7: every quest gives 50% more XP (past days keep what they earned).
  if (version < 7) quests = quests.map((q) => ({ ...q, xp: Math.round((q.xp * 1.5) / 5) * 5 || q.xp }));
  // v8 (2026-12-03): custom quests give 5 XP. Until now every added quest was saved as custom, even
  // ones picked from the library, so a quest whose title is a built-in one becomes a library quest
  // again (never above that quest's own XP); everything else is custom and gives 5 XP from now on.
  // Past days keep the XP they earned (it's stored per day), and today's ticks keep their locked XP.
  if (version < 8) quests = quests.map(migrateCustomQuest);
  return { ...state, quests, runs: state.runs ?? [], appearance, prefs, contentVersion: CONTENT_VERSION };
}
