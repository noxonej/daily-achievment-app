import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { day, stateWith } from '../test/helpers';
import { echoFor } from './echo';
import type { DayLog, Quest } from './types';

const today = '2026-12-10';
function quest(id: string, category: string, patch: Partial<Quest> = {}): Quest {
  return {
    id, category, title: category, frequency: 'daily', icon: '✨', difficulty: 'easy',
    xp: 5, custom: true, archived: false, createdAt: '2026-01-01', ...patch,
  };
}
const quests = [
  quest('q0', 'learning'), quest('q1', 'fitness'), quest('q2', 'money'),
  quest('q3', 'discipline'), quest('q4', 'social'),
];
function completed(date: string, ...ids: string[]): DayLog {
  return { ...day(date), completedQuestIds: ids };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 10, 12));
});
afterEach(() => vi.useRealTimers());

describe('Echo', () => {
  it('starts at one, never invents history, and gives no win for an empty list', () => {
    const state = stateWith([day('2026-12-11', 3)], { quests: [] });
    expect(echoFor(state)).toEqual({
      target: 1, done: 0, won: false, recent: [0, 0, 0, 0, 0, 0, 0], wins: 0, active: 0,
      sourceDay: undefined, sourceScore: 0, completed: [], comeback: false, stat: undefined, nextId: undefined,
    });
  });

  it('prefers the latest active matching weekday, counts areas once and rebuilds on undo', () => {
    const state = stateWith([
      day('2026-11-19', 3), day('2026-11-26', 1),
      { ...day('2026-12-03'), skipped: ['q0'] },
      day('2026-12-04', 1), day('2026-12-09', 3),
      completed(today, 'q0', 'book'),
    ], { quests: [...quests, quest('book', 'study', { stats: ['mind', 'social'] })] });
    const copy = structuredClone(state);
    expect(echoFor(state)).toMatchObject({
      sourceDay: '2026-11-26', sourceScore: 1, target: 2, done: 1, won: false,
      stat: 'discipline', nextId: 'q3', completed: ['mind'],
      recent: [1, 0, 0, 0, 0, 3, 1], wins: 1, active: 3, comeback: false,
    });
    expect(state).toEqual(copy);
    state.dayLogs[today] = day(today, 2);
    expect(echoFor(state)).toMatchObject({ target: 2, done: 2, won: true, stat: undefined, wins: 2 });
    state.dayLogs[today] = day(today, 0);
    expect(echoFor(state)).toMatchObject({ done: 0, won: false, wins: 1, active: 2 });
  });

  it('uses the last real day outside the weekday window and reconstructs expired pool quests', () => {
    const state = stateWith([
      day('2026-11-05', 1),
      completed('2026-12-09', 'q0', 'gen-2026-12-09-fit-pushups', 'gen-2026-12-09-fit-squats', 'deleted'),
      { ...day(today, 5), skipped: ['q0'], unproven: ['q1'], dupes: ['q2'] },
    ], { quests });
    expect(echoFor(state)).toMatchObject({
      sourceDay: '2026-12-09', sourceScore: 2, recent: [0, 0, 0, 0, 0, 2, 2],
      target: 3, done: 2, completed: ['discipline', 'social'], won: false, stat: undefined, nextId: undefined,
    });
    state.dayLogs[today] = day(today, 0);
    expect(echoFor(state)).toMatchObject({ target: 3, stat: 'wealth' });
  });

  it('caps the goal at three and includes the fourth matching weekday', () => {
    const state = stateWith([day('2026-11-12', 5), day('2026-12-09'), day(today, 4)], { quests });
    expect(echoFor(state)).toMatchObject({ sourceDay: '2026-11-12', target: 3, done: 4, won: true });
  });

  it('does not turn a skip, duplicate or unproven submission into a win', () => {
    const state = stateWith([day('2026-12-09'), day(today)], { quests: quests.slice(0, 2) });
    expect(echoFor(state)).toMatchObject({ target: 2, done: 1, won: false, nextId: 'q1' });
    for (const reason of ['skipped', 'unproven', 'dupes']) {
      state.dayLogs[today] = { ...day(today, 2), [reason]: ['q1'] };
      expect(echoFor(state)).toMatchObject({ target: 2, done: 1, won: false, nextId: undefined });
    }
    state.dayLogs[today] = day(today, 2);
    expect(echoFor(state)).toMatchObject({ target: 2, done: 2, won: true, nextId: undefined });
  });

  it('offers the player’s quest first or resumes a started challenge in the same area', () => {
    const state = stateWith([], { quests: [
      quest('bonus', 'education', { title: 'Read 10 pages', custom: false, wildcardDate: today, measure: { unit: 'pages', target: 10 } }),
      quests[0],
    ] });
    expect(echoFor(state)).toMatchObject({ stat: 'mind', nextId: 'q0' });
    state.dayLogs[today] = { ...day(today, 0), progress: { bonus: 3 } };
    expect(echoFor(state)).toMatchObject({ stat: 'mind', nextId: 'bonus' });
  });

  it('keeps a comeback achievable, including for old saves with missing IDs', () => {
    const state = stateWith([completed('2026-12-07', 'gone', 'gone2'), day(today, 1)], { quests });
    expect(echoFor(state)).toMatchObject({
      sourceDay: '2026-12-07', comeback: true, target: 1, done: 1, won: true,
      recent: [0, 0, 0, 1, 0, 0, 1], wins: 2,
    });
    const old = stateWith([day('2024-01-01', 2)], { quests });
    expect(echoFor(old)).toMatchObject({ sourceDay: '2024-01-01', comeback: true, target: 1, active: 0 });
  });

  it('respects swaps and evening checks without moving the finish line at sunset', () => {
    const state = stateWith([day('2026-12-09', 2), {
      ...day(today, 1), swaps: { late: { title: 'No junk food', icon: '🍎' } },
    }], { quests: [
      quests[0], quest('late', 'discipline'), quest('archived', 'fitness', { archived: true }),
      quest('weekly', 'money', { frequency: 'weekly' }), quest('old', 'social', { wildcardDate: '2026-12-09' }),
      quest('stale', 'fitness', { gen: { id: 'fit-pushups', key: '2026-12-09', tier: 0 } }),
      quest('dupe', 'social', { title: 'learning' }),
    ] });
    expect(echoFor(state)).toMatchObject({ target: 2, done: 1, won: false, stat: undefined });
    vi.setSystemTime(new Date(2026, 11, 10, 19));
    expect(echoFor(state)).toMatchObject({ target: 2, done: 1, won: false, stat: 'discipline', nextId: 'late' });
  });
});
