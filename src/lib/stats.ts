import { coinBreakdown } from './coins';
import type { AppState, DayLog, DerivedStats, WeekLog } from './types';
import { addDaysToKey, parseKey, todayKey, weekKey } from './date';
import { levelFromTotalXp } from './xp';
import { isFinished } from './daily5';
import { quizBest } from './quizRewards';

/** Coins for one streak shield, and how many you can hold at once. */
export const SHIELD_PRICE = 250;
export const MAX_SHIELDS = 2;

/** A day keeps the streak going if at least one quest was finished (or skipped with a Skip Pass), like Duolingo. */
export function dayCountsForStreak(log: DayLog | undefined): boolean {
  return !!log && log.completedQuestIds.length > 0;
}

/**
 * Grace days ("rest days"): to reward consistency rather than perfection, one missed day in any
 * 7 keeps the streak alive. It doesn't add to the count, it just doesn't break it. A miss only
 * counts as a rest day when the day after it was active again (or is today, still in progress).
 */
export function graceDays(dayLogs: Record<string, DayLog>, shielded: Set<string> = new Set(), today: string = todayKey()): Set<string> {
  return computeStreaks(dayLogs, shielded, today).grace;
}

// The keys are local calendar dates. Reading the ISO date alone as UTC gives each
// one an integer day number, independent of DST (no 23- or 25-hour gaps).
function dayNumber(key: string) {
  return Date.parse(key) / 86_400_000;
}

function computeStreaks(dayLogs: Record<string, DayLog>, shielded: Set<string>, today: string) {
  // Visit only active dates, even when someone returns after months away. Include
  // today as an endpoint so an unfinished day can bridge a rest day without counting.
  const dates = new Set(shielded);
  for (const date of Object.keys(dayLogs)) {
    if (dayCountsForStreak(dayLogs[date])) dates.add(date);
  }
  const activeToday = dates.has(today);
  dates.add(today);
  const grace = new Set<string>();
  const cutoff = dayNumber(today) - 4000; // same lookback for the current streak
  let lastRest = -Infinity;
  let previous = -Infinity;
  let hasCompletion = false;
  let current = 0;
  let longest = 0;
  let run = 0;
  for (const date of [...dates].sort()) {
    if (date > today) break;
    const day = dayNumber(date);
    if (!Number.isFinite(day)) continue;
    const gap = day - previous;
    if (gap === 2 && hasCompletion && day - 1 - lastRest >= 7) {
      grace.add(addDaysToKey(date, -1));
      lastRest = day - 1;
    } else if (gap > 1) {
      run = 0;
      current = 0;
    }
    if (date === today && !activeToday) break;
    hasCompletion ||= dayCountsForStreak(dayLogs[date]);
    previous = day;
    run++;
    longest = Math.max(longest, run);
    if (day > cutoff) current++;
  }
  return { current, longest, grace };
}

/**
 * Logs dated after tomorrow can only come from a phone clock that was moved forward (the app's
 * clock is checked against the server, lib/clock.ts). Their XP waits until that day really comes:
 * it isn't deleted, it just doesn't count yet (2026-12-06). One day of slack covers time zones.
 */
export function countedLogs<T>(logs: Record<string, T>, latest: string): T[] {
  return Object.entries(logs).filter(([k]) => k <= latest).map(([, v]) => v);
}

/** XP from weekly and monthly challenges you collected (quest overhaul, 2026-12-06). */
export function periodChallengeXp(state: Pick<AppState, 'gen'>, tomorrow = addDaysToKey(todayKey(), 1)): number {
  const wk = weekKey(parseKey(tomorrow));
  const mo = tomorrow.slice(0, 7);
  let xp = 0;
  for (const [key, p] of Object.entries(state.gen?.periods ?? {})) {
    if (key.includes('W') ? key > wk : key > mo) continue;
    for (const v of Object.values(p.claimed ?? {})) if (Number.isFinite(v) && v > 0) xp += Math.min(v, 200);
  }
  return xp;
}

/** Total XP: every counted day and week, bonus XP and collected challenges. */
export function totalXpOf(state: AppState): number {
  const tomorrow = addDaysToKey(todayKey(), 1);
  return xpFromLogs(state, countedLogs(state.dayLogs, tomorrow), countedLogs(state.weekLogs, weekKey(parseKey(tomorrow))), tomorrow);
}

function xpFromLogs(state: AppState, days: DayLog[], weeks: WeekLog[], tomorrow: string): number {
  return (
    days.reduce((s, l) => s + l.xpEarned, 0) +
    weeks.reduce((s, l) => s + l.xpEarned, 0) +
    (state.bonusXp ?? 0) +
    periodChallengeXp(state, tomorrow)
  );
}

export function computeDerivedStats(state: AppState, today = todayKey()): DerivedStats {
  const tomorrow = addDaysToKey(today, 1);
  const dayLogsArr = countedLogs(state.dayLogs, tomorrow);
  const weekLogsArr = countedLogs(state.weekLogs, weekKey(parseKey(tomorrow)));

  const totalXp = xpFromLogs(state, dayLogsArr, weekLogsArr, tomorrow);
  const totalQuestsCompleted =
    dayLogsArr.reduce((s, l) => s + l.completedQuestIds.length - (l.skipped?.length ?? 0), 0) +
    weekLogsArr.reduce((s, l) => s + l.completedQuestIds.length, 0);
  const totalPerfectDays = dayLogsArr.filter((l) => l.perfectDay && l.dailyQuestCount > 0).length;
  const daysActive = dayLogsArr.filter((l) => l.completedQuestIds.length > 0).length;
  const goalsCompleted = state.goals.filter((g) => !!g.completedAt).length;
  const { level } = levelFromTotalXp(totalXp);
  const shielded = new Set(state.shieldedDates ?? []);
  const { current, longest, grace } = computeStreaks(state.dayLogs, shielded, today);
  // Consistency this week (Monday to today), shown instead of only the all-or-nothing streak.
  const dow = (parseKey(today).getDay() + 6) % 7; // same clock as `today`, not raw device time
  let activeThisWeek = 0;
  for (let i = 0; i <= dow; i++) {
    const date = addDaysToKey(today, -i);
    if (dayCountsForStreak(state.dayLogs[date]) || shielded.has(date)) activeThisWeek++;
  }
  const availableShards = coinBreakdown(state, totalXp).balance;
  const perfectWeeks = weekLogsArr.filter((l) => l.perfectWeek && l.weeklyQuestCount > 0).length;
  const chestsEarned = totalPerfectDays + perfectWeeks + (level - 1) + (state.bonusChests ?? 0);
  const chestsAvailable = Math.max(0, chestsEarned - (state.chestsOpened ?? 0));

  return {
    totalXp,
    level,
    currentStreak: current,
    longestStreak: longest,
    totalQuestsCompleted,
    totalPerfectDays,
    goalsCompleted,
    daysActive,
    availableShards,
    chestsEarned,
    chestsAvailable,
    activeThisWeek,
    graceDates: [...grace],
    focusTotal: Object.values(state.focusMinutes ?? {}).reduce((a, b) => a + b, 0),
    kmRun: Math.floor((state.runs ?? []).reduce((a, r) => a + (r.km || 0), 0)),
    chestsOpened: state.chestsOpened ?? 0,
    nightsLogged: state.sleep?.log?.length ?? 0,
    moodDays: Object.keys(state.moods ?? {}).length,
    savingsReached: (state.money?.goals ?? []).filter((g) => (state.money.accounts.find((a) => a.id === g.accountId)?.amount ?? 0) >= g.target).length,
    perfectWeeks,
    curiosFound: Object.keys(state.curios?.found ?? {}).length,
    cardsRead: Object.keys(state.knowledge?.read ?? {}).length,
    lessonsLearned: dayLogsArr.reduce((n, l) => n + Object.values(l.verified ?? {}).filter((v) => v?.kind === 'quiz').length, 0),
    quizBest: quizBest(state.quiz, today),
    quizDays: Math.max(state.quiz?.fin?.length ?? 0, Object.values(state.quiz?.days ?? {}).filter(isFinished).length),
    quizPerfect: state.quiz?.perfect ?? 0,
  };
}
