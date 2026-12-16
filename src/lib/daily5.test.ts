import { describe, expect, it } from 'vitest';
import { COINS_FINISH, COINS_PER_RIGHT, DAILY5_COUNT, INTERVALS, LEARN, answerDaily5, nextCard, optionOrder, pickDaily5, quizLesson, quizQuestion, quizStreak, topicAccuracy, type QuizState } from './daily5';
import { addDaysToKey } from './date';
import { reducer } from '../store/reducer';
import { HARD } from '../data/quizHard';
import { newToday, startDaily5 } from './daily5';
import { createInitialState } from '../store/state';
import { todayKey } from './date';
import { QUIZ_TOPICS, cleanFocus, factOfDay, lessonUse, toggleFocus, topicProgress } from './daily5';
import { LESSON_USE } from '../data/lessonUse';
import { USEFUL_FACTS } from '../data/usefulFacts';
import { DISCOVER_USEFUL } from '../data/discoverUseful';
import { CAT_INFO } from '../data/discover';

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
      const l = quizQuestion(id)!;
      q = answerDaily5(q, day, id, wrong(id, i) ? (l.answer + 1) % l.options.length : l.answer, undefined, 's');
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
    const l = quizQuestion(ids[0])!;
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
      const l = quizQuestion(id)!;
      s = reducer(s, { type: 'ANSWER_DAILY5', id, choice: i === 0 ? (l.answer + 1) % l.options.length : l.answer, sure: true });
      if (i < ids.length - 1) expect(s.bonusShards ?? 0).toBe(start);
    });
    expect((s.bonusShards ?? 0) - start).toBe(4 * COINS_PER_RIGHT + COINS_FINISH);
    expect(reducer(s, { type: 'ANSWER_DAILY5', id: ids[0], choice: 0 })).toBe(s);
  });

  it('every lesson has a harder 4-option question with a valid answer and no repeated options', () => {
    for (const d of LEARN) {
      const h = HARD[d.id];
      expect(h, d.id).toBeTruthy();
      expect(h.options).toHaveLength(4);
      expect(new Set(h.options).size, d.id).toBe(4);
      expect(h.answer).toBeGreaterThanOrEqual(0);
      expect(h.answer).toBeLessThan(4);
      expect(h.why.length).toBeGreaterThan(10);
    }
    expect(Object.keys(HARD).every((id) => !!quizLesson(id))).toBe(true);
  });

  it('asks the harder question and marks the answer as v2; an older easy answer still shows the easy question', () => {
    const ids = pickDaily5(undefined, DAY);
    const hard = quizQuestion(ids[0])!;
    expect(hard.options).toHaveLength(4);
    const a = answerDaily5(undefined, DAY, ids[0], hard.answer)!;
    expect(a.days[DAY].answers[0]).toMatchObject({ right: true, v: 2 });
    expect(quizQuestion(ids[0], a.days[DAY].answers[0])!.options).toHaveLength(4);
    expect(quizQuestion(ids[0], { choice: 0 } as { v?: 2 })!.options).toHaveLength(3);
  });

  it('lessons first: start marks the day read once, and only unseen questions get a lesson', () => {
    expect(newToday(undefined, pickDaily5(undefined, DAY))).toHaveLength(DAILY5_COUNT);
    const s = startDaily5(undefined, DAY)!;
    expect(s.days[DAY].read).toBe(true);
    expect(s.days[DAY].ids).toEqual(pickDaily5(undefined, DAY));
    expect(startDaily5(s, DAY)).toBe(s);
    const { q } = play(1);
    const tomorrow = addDaysToKey(DAY, 1);
    const ids = pickDaily5(q, tomorrow, 's');
    const reviews = ids.filter((id) => q.cards[id]);
    expect(newToday(q, ids)).toEqual(ids.filter((id) => !reviews.includes(id)));
  });

  it('START_DAILY5 in the reducer starts today once', () => {
    let s = createInitialState();
    s = reducer(s, { type: 'START_DAILY5' });
    expect(s.quiz?.days[todayKey()]?.read).toBe(true);
    expect(reducer(s, { type: 'START_DAILY5' })).toBe(s);
  });
});

describe('Daily 5 extras (2026-12-16)', () => {
  it('every lesson has a "use it today" line, and none is left over', () => {
    for (const d of LEARN) expect(lessonUse(d.id)?.length ?? 0, d.id).toBeGreaterThan(20);
    expect(Object.keys(LESSON_USE).filter((id) => !quizLesson(id))).toEqual([]);
  });

  it('has the 24 new practical lessons, three per topic, each with a hard question', () => {
    expect(DISCOVER_USEFUL).toHaveLength(24);
    for (const cat of QUIZ_TOPICS) expect(DISCOVER_USEFUL.filter((d) => d.cat === cat).length, cat).toBe(3);
    for (const d of DISCOVER_USEFUL) {
      expect(quizLesson(d.id), d.id).toBeTruthy();
      expect(quizQuestion(d.id)?.v, d.id).toBe(2);
    }
    expect(LEARN.length).toBeGreaterThanOrEqual(196);
  });

  it('useful facts: unique, short, in English and Lithuanian', () => {
    expect(USEFUL_FACTS.length).toBeGreaterThanOrEqual(80);
    expect(new Set(USEFUL_FACTS.map((f) => f.id)).size).toBe(USEFUL_FACTS.length);
    expect(new Set(USEFUL_FACTS.map((f) => f.text[0])).size).toBe(USEFUL_FACTS.length);
    for (const f of USEFUL_FACTS) {
      expect(f.text[0].length, f.id).toBeLessThanOrEqual(170);
      expect(f.text[1].length, f.id).toBeGreaterThan(20);
      expect(f.text[1], f.id).not.toBe(f.text[0]);
      expect(CAT_INFO[f.cat], f.id).toBeTruthy();
    }
  });

  it('shows every fact once before any comes back, the same all day', () => {
    const n = USEFUL_FACTS.length;
    const start = '2026-01-01';
    for (const round of [0, 1]) {
      const seen = new Set<string>();
      for (let i = 0; i < n; i++) seen.add(factOfDay(addDaysToKey(start, round * n + i)).id);
      expect(seen.size).toBe(n);
    }
    expect(factOfDay('2026-12-16')).toEqual(factOfDay('2026-12-16'));
    expect(factOfDay('2025-06-01')).toBeTruthy();
  });

  it('favourite topics: at most three, unknown ones ignored, and new lessons come from them first', () => {
    let q = toggleFocus(undefined, 'tech');
    q = toggleFocus(q, 'history');
    q = toggleFocus(q, 'world');
    q = toggleFocus(q, 'finance');
    expect(q.focus).toEqual(['history', 'world', 'finance']);
    expect(toggleFocus(q, 'world').focus).toEqual(['history', 'finance']);
    expect(toggleFocus(q, 'body').focus).toEqual(['history', 'world', 'finance']);
    expect(cleanFocus(['x', 'tech', 'tech', 5])).toEqual(['tech']);
    for (let i = 0; i < 20; i++) {
      const day = addDaysToKey(DAY, i);
      const ids = pickDaily5({ cards: {}, days: {}, focus: ['history', 'tech'] }, day, 'seed');
      const cats = ids.map((id) => quizLesson(id)!.cat);
      expect(['history', 'tech'], day).toContain(cats[0]);
      expect(['history', 'tech'], day).toContain(cats[1]);
      expect(cats[0]).not.toBe(cats[1]);
    }
    // No favourites: the picks stay exactly as before.
    expect(pickDaily5({ cards: {}, days: {} }, DAY, 's')).toEqual(pickDaily5({ cards: {}, days: {}, focus: [] }, DAY, 's'));
  });

  it('topic progress counts lessons met and known per topic', () => {
    const [a, b] = LEARN.filter((d) => d.cat === 'science');
    const quiz: QuizState = { cards: { [a.id]: { box: 2, due: DAY, right: 2, wrong: 0 }, [b.id]: { box: 0, due: DAY, right: 0, wrong: 1 } }, days: {} };
    const sci = topicProgress(quiz).find((t) => t.cat === 'science')!;
    expect(sci).toMatchObject({ seen: 2, known: 1 });
    expect(sci.total).toBe(LEARN.filter((d) => d.cat === 'science').length);
    expect(topicProgress(undefined).map((t) => t.cat)).toEqual(QUIZ_TOPICS);
  });

  it('the topic toggle goes through the reducer', () => {
    const s = reducer(createInitialState(), { type: 'TOGGLE_DAILY5_TOPIC', topic: 'skills' });
    expect(s.quiz?.focus).toEqual(['skills']);
  });
});
