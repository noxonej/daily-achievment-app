import { describe, expect, it } from 'vitest';
import { day, stateWith } from '../test/helpers';
import type { Quest } from './types';
import { weekReview } from './weekReview';

const habit: Quest = {
  id: 'q0', title: 'Walk the dog', frequency: 'daily', icon: '👟', difficulty: 'easy',
  xp: 5, category: 'fitness', custom: true, archived: false, createdAt: '2025-01-01',
};

describe('personal weekly review', () => {
  it('matches elapsed weekdays across years and ignores future entries and invalid minutes', () => {
    const state = stateWith([day('2025-12-25'), day('2025-12-26'), day('2026-01-01'), day('2026-01-02')], {
      focusMinutes: {
        '2025-12-22': 18, '2025-12-26': 30, '2025-12-29': 12, '2025-12-30': -9,
        '2025-12-31': NaN, '2026-01-01': 28, '2026-01-02': 60,
      },
    });
    const { current, previous } = weekReview(state, '2026-01-01');
    expect(current.days).toEqual(['2025-12-29', '2025-12-30', '2025-12-31', '2026-01-01']);
    expect(previous.days).toEqual(['2025-12-22', '2025-12-23', '2025-12-24', '2025-12-25']);
    expect(current).toMatchObject({ minutes: 40, questDays: 1 });
    expect(previous).toMatchObject({ minutes: 18, questDays: 1 });
  });

  it('requires real completions and records a habit and area only once per day', () => {
    const state = stateWith([
      { ...day('2026-12-14', 3), skipped: ['q0'], unproven: ['q1'], dupes: ['q2'] },
      { ...day('2026-12-15'), completedQuestIds: ['q0', 'q0', 'q1'] },
      day('2026-12-16'),
    ], { quests: [habit, { ...habit, id: 'q1', title: 'Walk to school' }] });
    const { current } = weekReview(state, '2026-12-16');
    expect(current.questDays).toBe(2);
    expect(current.mostRepeated).toEqual([habit, 2]);
    expect(current.areas.get('body')).toEqual(new Set(['2026-12-15', '2026-12-16']));
  });

  it('credits a swap as activity without attributing it to the old habit', () => {
    const state = stateWith([
      day('2026-12-14'),
      { ...day('2026-12-15'), swaps: { q0: { title: 'Stretch', icon: '🏃' } } },
    ], { quests: [habit] });
    const { current } = weekReview(state, '2026-12-15');
    expect(current.questDays).toBe(2);
    expect(current.mostRepeated).toBeUndefined();
  });

  it('recovers rotated daily quests without assigning invented areas to deleted IDs', () => {
    const state = stateWith([
      { ...day('2026-12-14'), completedQuestIds: ['deleted'] },
      { ...day('2026-12-15'), completedQuestIds: ['gen-2026-12-15-fit-pushups'] },
    ], { quests: [] });
    const { current } = weekReview(state, '2026-12-15');
    expect(current.questDays).toBe(2);
    expect(current.areas).toEqual(new Map([['body', new Set(['2026-12-15'])]]));
  });

  it('suggests today’s first unfinished priority and keeps a fresh week empty', () => {
    const priority = { id: '3', text: 'Write the opening paragraph', top: true, done: false };
    const state = stateWith([{ ...day('2026-12-14', 0), quickTasks: [
      { id: '0', text: 'Later', done: false },
      { id: '1', text: 'Already done', top: true, done: true },
      { id: '2', text: '  ', top: true, done: false },
      priority,
    ] }]);
    const { current, next } = weekReview(state, '2026-12-14');
    expect(current.days).toEqual(['2026-12-14']);
    expect(current.areas.size).toBe(0);
    expect(current.minutes).toBe(0);
    expect(next).toEqual(priority);
    expect(weekReview(state, '2026-12-15').next).toBeUndefined();
  });
});
