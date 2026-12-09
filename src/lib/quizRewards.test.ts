import { afterEach, describe, expect, it, vi } from 'vitest';
import { COINS_FINISH, COINS_PER_RIGHT, PERFECT_BONUS, answerDaily5, daily5Coins, pickDaily5, quizLesson, quizStreak, type QuizState } from './daily5';
import { QUIZ_MILESTONES, collectAuto, collectMilestone, milestoneState, nextMilestone, quizBest, rareCheck } from './quizRewards';
import { addDaysToKey, parseKey } from './date';
import { reducer } from '../store/reducer';
import { createInitialState } from '../store/state';
import { featuredBadges } from './showcase';
import { computeDerivedStats } from './stats';
import { ACHIEVEMENTS } from '../data/achievements';
import { AVATAR_ITEMS, boxPool, chestPool, isOwned } from '../data/avatar';
import type { AppState } from './types';

const START = '2026-12-07'; // a Monday

/** Finishes the quiz on `day` (all right unless `wrong`). */
function finish(q: QuizState | undefined, day: string, wrong = false): QuizState {
  for (const id of pickDaily5(q, day, 's')) {
    const l = quizLesson(id)!.learn!;
    q = answerDaily5(q, day, id, wrong ? (l.answer + 1) % l.options.length : l.answer, undefined, 's');
  }
  return q!;
}

/** Finishes `n` weekdays in a row (weekends skipped, which never break the streak). */
function weekdays(n: number, q?: QuizState): { q: QuizState; day: string } {
  let day = START;
  let done = 0;
  for (;;) {
    const dow = parseKey(day).getDay();
    if (dow !== 0 && dow !== 6) {
      q = finish(q, day);
      if (++done === n) return { q: q!, day };
    }
    day = addDaysToKey(day, 1);
  }
}

const withQuiz = (quiz: QuizState): AppState => ({ ...createInitialState(), quiz, bonusShards: 0, wonCosmeticIds: [] });

afterEach(() => vi.useRealTimers());

describe('Daily 5 rewards', () => {
  it('pays coins per right answer, for finishing, and a bonus for all five right', () => {
    const perfect = finish(undefined, START);
    expect(daily5Coins(perfect.days[START])).toBe(5 * COINS_PER_RIGHT + COINS_FINISH + PERFECT_BONUS);
    const missed = finish(undefined, START, true);
    expect(daily5Coins(missed.days[START])).toBe(COINS_FINISH);
    expect(perfect.perfect).toBe(1);
    expect(missed.perfect ?? 0).toBe(0);
  });

  it('remembers finished days past the 60-day trim, so a 70-day streak still counts', () => {
    const { q, day } = weekdays(70);
    expect(Object.keys(q.days).length).toBeLessThan(70);
    expect(quizStreak(q, day)).toBe(70);
    expect(q.best).toBe(70);
  });

  it('3, 7 and 14 days pay out by themselves, once; 30 waits for a tap', () => {
    const { q, day } = weekdays(30);
    let s = collectAuto(withQuiz(q), day);
    const small = QUIZ_MILESTONES.filter((m) => !m.rare);
    expect(s.bonusShards).toBe(small.reduce((a, m) => a + m.coins, 0));
    expect(s.wonCosmeticIds).toContain('face-thinker');
    expect(collectAuto(s, day)).toBe(s);
    const thirty = QUIZ_MILESTONES.find((m) => m.days === 30)!;
    expect(milestoneState(s.quiz, day, thirty)).toBe('ready');
    s = collectMilestone(s, day, 30);
    expect(s.wonCosmeticIds).toContain('hw-scholar');
    expect(milestoneState(s.quiz, day, thirty)).toBe('collected');
    expect(collectMilestone(s, day, 30)).toBe(s);
    // 60 isn't reached yet.
    expect(collectMilestone(s, day, 60)).toBe(s);
    expect(nextMilestone(s.quiz, day)?.days).toBe(60);
  });

  it('a broken streak keeps rewards you already reached (best streak counts)', () => {
    const { q, day } = weekdays(8);
    const later = addDaysToKey(day, 10);
    expect(quizStreak(q, later)).toBe(0);
    expect(quizBest(q, later)).toBe(8);
    expect(milestoneState(q, later, QUIZ_MILESTONES[1])).toBe('ready');
  });

  it('signed in, rare ones need the server to have counted the days', () => {
    const m = QUIZ_MILESTONES.find((x) => x.days === 30)!;
    const { q } = weekdays(30);
    expect(rareCheck(q, m, false)).toEqual({ ok: true });
    expect(rareCheck(q, m, true)).toEqual({ ok: false, serverBest: null });
    expect(rareCheck({ ...q, server: { streak: 12, best: 12, at: 0 } }, m, true)).toEqual({ ok: false, serverBest: 12 });
    expect(rareCheck({ ...q, server: { streak: 30, best: 30, at: 0 } }, m, true)).toEqual({ ok: true });
  });

  it('the reducer pays the day and the small milestones when the fifth answer is in', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    let s: AppState = withQuiz(weekdays(2).q);
    const day = '2026-12-09'; // Wednesday, the 3rd weekday
    vi.setSystemTime(new Date(`${day}T12:00:00`));
    const before = s.bonusShards ?? 0;
    for (const id of pickDaily5(s.quiz, day, s.createdAt ?? '')) s = reducer(s, { type: 'ANSWER_DAILY5', id, choice: quizLesson(id)!.learn!.answer });
    expect(quizStreak(s.quiz, day)).toBe(3);
    expect((s.bonusShards ?? 0) - before).toBe(5 * COINS_PER_RIGHT + COINS_FINISH + PERFECT_BONUS + 30);
    expect(s.quiz?.claimed?.[3]).toBe(day);
    // Claiming 30 days without 30 does nothing.
    expect(reducer(s, { type: 'CLAIM_QUIZ_MILESTONE', days: 30 })).toBe(s);
    // Server numbers are kept within sane bounds.
    const sv = reducer(s, { type: 'QUIZ_SERVER', streak: 3, best: 1e9 });
    expect(sv.quiz?.server).toMatchObject({ streak: 3, best: 3650 });
  });
});

describe('Daily 5 badges and exclusive items', () => {
  it('badges unlock from quiz stats', () => {
    const { q } = weekdays(30);
    const stats = computeDerivedStats(withQuiz(q));
    expect(stats.quizBest).toBe(30);
    expect(stats.quizDays).toBe(30);
    expect(stats.quizPerfect).toBe(30);
    const earned = ACHIEVEMENTS.filter((a) => a.category === 'Quiz' && a.check(stats)).map((a) => a.id);
    expect(earned).toEqual(expect.arrayContaining(['quiz-first', 'quiz-streak-7', 'quiz-streak-14', 'quiz-perfect-10', 'quiz-streak-30']));
    expect(earned).not.toContain('quiz-streak-60');
  });

  it('rare quiz badges are featured on the profile only once the server counted them', () => {
    const base = { ...createInitialState(), unlockedAchievements: [{ id: 'quiz-streak-30', unlockedAt: '2026-12-09' }, { id: 'quiz-streak-7', unlockedAt: '2026-12-01' }] };
    expect(featuredBadges(base)).toEqual(['quiz-streak-7']);
    const counted = { ...base, quiz: { cards: {}, days: {}, server: { streak: 30, best: 30, at: 0 } } };
    expect(featuredBadges(counted)).toContain('quiz-streak-30');
  });

  it('quiz items exist, are never in the shop, chests or box, and only count as owned once won', () => {
    const ctx = { bought: [], won: [], level: 999, longestStreak: 999 };
    for (const m of QUIZ_MILESTONES.filter((x) => x.item)) {
      const item = AVATAR_ITEMS.find((i) => i.id === m.item);
      expect(item, m.item).toBeTruthy();
      expect(item!.unlock).toEqual({ kind: 'quiz', days: m.days });
      expect(isOwned(item!, ctx)).toBe(false);
      expect(isOwned(item!, { ...ctx, won: [m.item!] })).toBe(true);
      expect(chestPool(ctx).some((i) => i.id === m.item)).toBe(false);
      expect(boxPool(ctx).some((i) => i.id === m.item)).toBe(false);
    }
  });
});
