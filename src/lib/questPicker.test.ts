import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { day, stateWith } from '../test/helpers';
import { questPicks } from './questPicker';
import type { Quest } from './types';

const today = '2026-12-10';
function quest(id: string, patch: Partial<Quest> = {}): Quest {
  return {
    id, title: 'Read 15 min', frequency: 'daily', icon: '📖', category: 'learning',
    difficulty: 'easy', xp: 5, custom: true, archived: false, createdAt: today, ...patch,
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 10, 12));
});
afterEach(() => vi.useRealTimers());

describe('quest picker', () => {
  it('only considers available cards, keeps swaps, and respects evening checks', () => {
    const log = { ...day(today), skipped: ['skip'], swaps: { swap: { title: 'Walk 5 min', icon: '👟' } } };
    const state = stateWith([log], { quests: [
      quest('q0'), quest('skip'), quest('swap', { measure: { unit: 'pages', target: 22 } }),
      quest('late', { title: 'No junk food' }), quest('old', { wildcardDate: '2026-11-30' }),
      quest('archived', { archived: true }), quest('weekly', { frequency: 'weekly' }),
    ] });
    const result = questPicks(state, 5);
    expect(result.choices.map(p => p.quest.title)).toEqual(['Walk 5 min']);
    expect(result.choices[0].quest.measure).toBeUndefined();
    expect(result.opensAt).toBe(18);
    vi.setSystemTime(new Date(2026, 11, 10, 19));
    expect(questPicks(state, Infinity).choices).toHaveLength(2);
  });

  it('counts down paused sessions and partial progress before recommending new work', () => {
    const state = stateWith([{ ...day(today, 0), progress: { pages: 8 } }], {
      quests: [quest('new', { title: 'Walk 1 min' }), quest('timer'), quest('pages', { measure: { unit: 'pages', target: 10 } })],
      questTimer: { questId: 'timer', periodKey: today, minutes: 15, doneMs: 12 * 60_000, runningSince: null },
    });
    const copy = structuredClone(state);
    expect(questPicks(state, 5).choices.map(p => p.minutes)).toEqual([2, 3, 1]);
    expect(state).toEqual(copy);
  });

  it('leaves room before the next plan item and offers a partial block for a longer session', () => {
    const state = stateWith([], { quests: [quest('read', { verify: 'timer' })] });
    state.weekPlan!.events = [{ id: 'm', date: today, time: '12:03', text: 'Meet a friend' }];
    const result = questPicks(state);
    expect(result).toMatchObject({ limit: 3, partial: true, plan: { gap: 3 } });
    expect(result.choices[0].quest.id).toBe('read');
  });

  it('avoids rushing untimed activities and puts a less visited area first', () => {
    const state = stateWith([day('2026-12-09')], { quests: [
      quest('q0'), quest('social', { title: 'Call a friend for 15 min', category: 'social' }),
      quest('walk', { title: 'Reach 5000 steps', measure: { unit: 'steps', target: 5000 } }),
    ] });
    expect(questPicks(state, 15).choices.map(p => p.quest.id)).toEqual(['social', 'q0']);
    expect(questPicks(state, Infinity).choices).toHaveLength(3);
  });
});
