import { describe, expect, it } from 'vitest';
import { COINS_FINISH, COINS_PER_RIGHT, DAILY5_COUNT, INTERVALS, LEARN, answerDaily5, nextCard, optionOrder, pickDaily5, quizLesson, quizStreak, topicAccuracy, type QuizState } from './daily5';
import { addDaysToKey } from './date';
import { reducer } from '../store/reducer';
import { createInitialState } from '../store/state';
import { todayKey } from './date';

const DAY = '2026-12-07'; // a Monday

/** Plays `days` days, answering right unless `wrong(id)` says otherwise. */
function play(days: number, wrong: (id: string, i: number) => boolean = () => false) {
  let q: QuizState | undefined;
  const log: string[][] = [];
  for (let i = 0; i < days; i++) {
    const day = addDaysToKey(DAY, i);
    const ids = pickDaily5(q, day, 's');
    log.push(ids);
    for (const id of ids) {
      const l = quizLesson(id)!.learn!;
      q = answerDaily5(q, day, id, wrong(id, i) ? (l.answer + 1) % 3 : l.answer, undefined, 's');
    }
  }
  return { q: q!, log };
}

describe('Daily 5', () => {
  it('gives five different questions, all new on the first day, from at least two topics', () => {
    const ids = pickDaily5(undefined, DAY);
    expect(ids).toHaveLength(DAILY5_COUNT);
    expect(new Set(ids).size).toBe(DAILY5_COUNT);
    expect(new Set(ids.map((id) => quizLesson(id)!.cat)).size).toBeGreaterThanOrEqual(2);
    expect(pickDaily5(undefined, DAY)).toEqual(ids);
  });

  it('right answers come back after 1, 3, 7, 14, 30 days; a wrong one tomorrow', () => {
    let c = nextCard(undefined, true, DAY);
    expect(c.due).toBe(addDaysToKey(DAY, INTERVALS[0]));
    c = nextCard(c, true, DAY);
    expect(c.due).toBe(addDaysToKey(DAY, INTERVALS[1]));
    c = nextCard(c, false, DAY);
    expect(c).toMatchObject({ box: 0, due: addDaysToKey(DAY, 1), wrong: 1 });
  });

  it('mixes reviews in once they are due, and a missed question returns the next day', () => {
    const missed = new Set<string>();
    const { log } = play(10, (id, i) => {
      if (i === 0 && missed.size < 1) {
        missed.add(id);
        return true;
      }
      return false;
    });
    expect(log[1]).toContain([...missed][0]);
    const day2 = log[1].filter((id) => log[0].includes(id));
    expect(day2.length).toBeGreaterThanOrEqual(1);
    expect(day2.length).toBeLessThanOrEqual(DAILY5_COUNT);
  });

  it('an answer counts once, and only for today’s questions', () => {
    const ids = pickDaily5(undefined, DAY);
    const l = quizLesson(ids[0])!.learn!;
    const a = answerDaily5(undefined, DAY, ids[0], l.answer);
    expect(answerDaily5(a, DAY, ids[0], l.answer)).toBe(a);
    const other = LEARN.find((d) => !ids.includes(d.id))!;
    expect(answerDaily5(a, DAY, other.id, 0)).toBe(a);
    expect(answerDaily5(a, DAY, ids[1], 7)).toBe(a);
  });

  it('weekends never break the quiz streak', () => {
    // Mon–Fri done, Sat+Sun missed, Mon done.
    const q: QuizState = { cards: {}, days: {} };
    for (const i of [0, 1, 2, 3, 4, 7]) q.days[addDaysToKey(DAY, i)] = { ids: ['a'], answers: [{ id: 'a', choice: 0, right: true }] };
    expect(quizStreak(q, addDaysToKey(DAY, 7))).toBe(6);
    delete q.days[addDaysToKey(DAY, 3)];
    expect(quizStreak(q, addDaysToKey(DAY, 7))).toBe(2);
  });

  it('logs accuracy per topic', () => {
    const { q } = play(3, (_, i) => i === 0);
    const acc = topicAccuracy(q);
    expect(acc.reduce((n, t) => n + t.total, 0)).toBe(15);
    expect(acc.reduce((n, t) => n + t.right, 0)).toBe(10);
  });

  it('shuffles any number of options', () => {
    expect(optionOrder('x', 4).sort()).toEqual([0, 1, 2, 3]);
  });

  it('pays coins once, when the fifth answer is in', () => {
    let s = { ...createInitialState(), onboarded: true };
    const ids = pickDaily5(undefined, todayKey(), s.createdAt ?? '');
    const start = s.bonusShards ?? 0;
    ids.forEach((id, i) => {
      const l = quizLesson(id)!.learn!;
      s = reducer(s, { type: 'ANSWER_DAILY5', id, choice: i === 0 ? (l.answer + 1) % 3 : l.answer, sure: true });
      if (i < ids.length - 1) expect(s.bonusShards ?? 0).toBe(start);
    });
    expect((s.bonusShards ?? 0) - start).toBe(4 * COINS_PER_RIGHT + COINS_FINISH);
    expect(reducer(s, { type: 'ANSWER_DAILY5', id: ids[0], choice: 0 })).toBe(s);
  });
});
