import type { AppState } from './types';
import { quizStreak, type QuizState } from './daily5';

/**
 * Daily 5 streak rewards (2026-12-09).
 *
 * Every finished Daily 5 already pays coins (3 a right answer, +10 for finishing, +10 more when all
 * five are right). On top of that, quiz days in a row unlock milestones. Weekends never break the
 * streak, so "30 days" is 30 finished quizzes, about six weeks if you skip weekends.
 *
 * - 3, 7 and 14 days pay out by themselves the moment you finish the quiz.
 * - 30, 60 and 100 days are the rare ones: an exclusive item you can't buy or win anywhere else.
 *   You tap to collect them, and when you're signed in the server's own count (functions/quiz.js,
 *   one record per day, its own clock) has to agree, so editing the phone's data can't unlock them.
 *
 * A milestone counts your best streak ever, so forgetting to tap Collect before a streak breaks
 * never loses a reward you earned.
 */

export interface QuizMilestone {
  days: number;
  coins: number;
  /** Exclusive avatar item (src/data/avatar.ts, unlock kind 'quiz'). */
  item?: string;
  /** Needs a tap, and the server's count when signed in. */
  rare?: boolean;
  name: [string, string];
}

export const QUIZ_MILESTONES: QuizMilestone[] = [
  { days: 3, coins: 30, name: ['Warm-up', 'Apšilimas'] },
  { days: 7, coins: 80, name: ['One sharp week', 'Aštri savaitė'] },
  { days: 14, coins: 150, item: 'face-thinker', name: ['Thinker specs', 'Mąstytojo akiniai'] },
  { days: 30, coins: 300, item: 'hw-scholar', rare: true, name: ['Scholar cap', 'Mokslininko kepurė'] },
  { days: 60, coins: 600, item: 'pet-sageowl', rare: true, name: ['Sage owl', 'Išmintingoji pelėda'] },
  { days: 100, coins: 1000, item: 'hw-goldscholar', rare: true, name: ['Golden scholar cap', 'Auksinė mokslininko kepurė'] },
];

export const QUIZ_ITEMS = QUIZ_MILESTONES.filter((m) => m.item).map((m) => m.item!);

/** Best quiz streak so far (today's streak included). */
export function quizBest(quiz: QuizState | undefined, today: string): number {
  return Math.max(quiz?.best ?? 0, quizStreak(quiz, today));
}

export type MilestoneState = 'collected' | 'ready' | 'locked';

export function milestoneState(quiz: QuizState | undefined, today: string, m: QuizMilestone): MilestoneState {
  if (quiz?.claimed?.[m.days]) return 'collected';
  return quizBest(quiz, today) >= m.days ? 'ready' : 'locked';
}

/** The next milestone you haven't reached yet (null when all are done). */
export function nextMilestone(quiz: QuizState | undefined, today: string): QuizMilestone | null {
  const best = quizBest(quiz, today);
  return QUIZ_MILESTONES.find((m) => best < m.days) ?? null;
}

/** Rare milestones that are reached but not collected yet. */
export function readyRare(quiz: QuizState | undefined, today: string): QuizMilestone[] {
  return QUIZ_MILESTONES.filter((m) => m.rare && milestoneState(quiz, today, m) === 'ready');
}

/**
 * Pays one milestone into the state: coins, the item, and a note that it's collected. Returns the
 * same state when it isn't reached yet or was already collected.
 */
export function collectMilestone(state: AppState, today: string, days: number): AppState {
  const m = QUIZ_MILESTONES.find((x) => x.days === days);
  const quiz = state.quiz;
  if (!m || !quiz || milestoneState(quiz, today, m) !== 'ready') return state;
  const won = state.wonCosmeticIds ?? [];
  return {
    ...state,
    quiz: { ...quiz, claimed: { ...(quiz.claimed ?? {}), [m.days]: today } },
    bonusShards: (state.bonusShards ?? 0) + m.coins,
    wonCosmeticIds: m.item && !won.includes(m.item) ? [...won, m.item] : won,
  };
}

/** The small milestones (not rare) pay out by themselves after a finished quiz. */
export function collectAuto(state: AppState, today: string): AppState {
  let next = state;
  for (const m of QUIZ_MILESTONES) if (!m.rare) next = collectMilestone(next, today, m.days);
  return next;
}

/**
 * Whether a rare milestone may be collected now. Signed out: the phone's own count is all there is
 * (nothing about it is shown to anyone else). Signed in: the server must have counted the days too.
 */
export function rareCheck(quiz: QuizState | undefined, m: QuizMilestone, signedIn: boolean): { ok: true } | { ok: false; serverBest: number | null } {
  if (!m.rare || !signedIn) return { ok: true };
  const s = quiz?.server;
  if (s && s.best >= m.days) return { ok: true };
  return { ok: false, serverBest: s ? s.best : null };
}

/**
 * Quiz badges that friends can see only when the server counted them (firestore.rules checks
 * quiz/{uid}.best before a showcase can feature them).
 */
export const SERVER_BADGES: Record<string, number> = { 'quiz-streak-30': 30, 'quiz-streak-60': 60, 'quiz-streak-100': 100 };
