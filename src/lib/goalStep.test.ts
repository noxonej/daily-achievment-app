import { describe, expect, it } from 'vitest';
import type { LongTermGoal } from './types';
import { goalChoices, nextMilestone, suggestedStep } from './goalStep';
import { locale, setLocale } from './locale';

const today = '2026-03-08';
const goal = (id: string, patch: Partial<LongTermGoal> = {}): LongTermGoal => ({
  id, createdAt: '2026-01-03T14:00:00Z', title: 'Read 12 books', unit: 'books',
  target: 12, progress: 5, timeframe: 'yearly', icon: '📚', ...patch,
});

describe('Choosing a real next step', () => {
  it('keeps actionable goals before capped ones and skips goals already finished', () => {
    const goals = [
      goal('capped', { credits: { [today]: 1 } }),
      goal('full', { progress: 12 }),
      goal('partly-done', { kind: 'skill', unit: 'sessions', credits: { [today]: 1 } }),
      goal('untouched'),
      goal('archived', { completedAt: today }),
    ];
    const before = JSON.stringify(goals);
    expect(goalChoices(goals, today).map((g) => g.id)).toEqual(['untouched', 'partly-done', 'capped']);
    expect(JSON.stringify(goals)).toBe(before);
  });

  it('finds the longest gap, ignoring reversals and future entries', () => {
    const fresh = goal('new', { createdAt: '2026-03-08T10:00:00Z' });
    const recent = goal('recent', { credits: { '2026-03-05': 1 } });
    const older = goal('older', { credits: { '2026-02-26': 1, '2026-03-06': -1, '2026-03-10': 1 } });
    expect(goalChoices([fresh, recent, older], today)).toEqual([older, recent, fresh]);
  });

  it('uses the existing timeframe priority to break ties', () => {
    expect(goalChoices([goal('weekly', { timeframe: 'weekly' }), goal('year')], today)[0].id).toBe('year');
  });

  it('moves past a checkpoint and never asks for part of a book', () => {
    expect(nextMilestone(goal('start', { progress: 0 }))).toBe(3);
    expect(nextMilestone(goal('quarter', { progress: 3 }))).toBe(6);
    expect(nextMilestone({ progress: 2, target: 3 })).toBe(3);
    expect(nextMilestone({ progress: 0, target: 1 })).toBe(1);
    expect(nextMilestone({ progress: 0.6, target: 0.7 })).toBe(0.7);
    expect(nextMilestone({ progress: 2.5, target: 2.5 })).toBe(2.5);
  });

  it('suggests editable actions in the selected language', () => {
    const previous = locale();
    try {
      setLocale('en');
      expect(suggestedStep(goal('book'))).toBe('Read one chapter');
      expect(suggestedStep(goal('run', { unit: 'km', title: 'Run 100 km' }))).toBe('Pick a route');
      setLocale('lt');
      expect(suggestedStep(goal('book', { title: 'Perskaityti 12 knygų', unit: 'knygos' }))).toBe('Perskaityk vieną skyrių');
    } finally {
      setLocale(previous);
    }
  });
});
