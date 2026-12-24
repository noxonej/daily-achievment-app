import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { day, stateWith } from '../test/helpers';
import { genQuest } from './questGen';
import { questPicks } from './questPicker';
import type { Quest } from './types';
import { minutesIn, verifyRuleFor } from './verify';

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
  it('distinguishes metres from time and handles combined durations', () => {
    expect(minutesIn('Run 500 m')).toBeNull();
    expect(minutesIn('Swim 500m')).toBeNull();
    expect(minutesIn('Run 500 m in 5 minutes')).toBe(5);
    expect(minutesIn('Read 15m')).toBe(15);
    expect(minutesIn('Practise 1h30m')).toBe(90);
    expect(minutesIn('Focus 2 × 15 min')).toBe(30);
    const run = quest('run', { title: 'Run 500 m' });
    expect(verifyRuleFor(run).minutes).toBe(20);
    const state = stateWith([], { quests: [run, quest('plan', { title: 'Plan 15m' })] });
    expect(questPicks(state, 15).choices.map(p => p.quest.id)).toEqual(['plan']);
    expect(questPicks(state, 5).choices).toHaveLength(0);
    expect(questPicks(state, Infinity).choices.find(p => p.quest.id === 'run')?.minutes).toBeUndefined();
  });

  it('matches optional timers to the challenge units in any language', () => {
    const quests = [
      genQuest({ id: 'fit-wallsit', tier: 0 }, today, 'lt')!,
      genQuest({ id: 'fit-wallsit', tier: 3 }, today, 'en')!,
      genQuest({ id: 'pro-pomodoro', tier: 1 }, today, 'lt')!,
      genQuest({ id: 'fit-boxing', tier: 0 }, today, 'en')!,
      genQuest({ id: 'hea-neck', tier: 0 }, today, 'lt')!,
    ];
    for (const [i, minutes] of [0.5, 1.5, 60, 3, 5].entries()) {
      const { choices } = questPicks(stateWith([], { quests: [quests[i]] }), Infinity);
      expect(choices[0]).toMatchObject({ minutes, rule: { kind: 'session', minutes } });
    }
  });

  it('does not present a whole-day routine as a two-minute task', () => {
    const state = stateWith([], { quests: [
      genQuest({ id: 'dis-two-minute', tier: 1 }, today, 'lt')!,
      genQuest({ id: 'hea-move-hourly', tier: 1 }, today, 'en')!,
    ] });
    expect(questPicks(state, 5).choices).toHaveLength(0);
    expect(questPicks(state, Infinity).choices).toHaveLength(2);
  });

  it('keeps stale generated quests out and respects generated evening hours', () => {
    const state = stateWith([], { quests: [
      genQuest({ id: 'fit-walk', tier: 0 }, '2026-12-09', 'lt')!,
      genQuest({ id: 'dis-snacks', tier: 1 }, today, 'lt')!,
      genQuest({ id: 'dis-sugar', tier: 1 }, today, 'en')!,
    ] });
    expect(questPicks(state, Infinity)).toMatchObject({ hasQuests: false, opensAt: 18 });
    vi.setSystemTime(new Date(2026, 11, 10, 18));
    const result = questPicks(state, Infinity);
    expect(result.opensAt).toBe(21);
    expect(result.choices.map(p => p.quest.gen?.id)).toEqual(['dis-sugar']);
  });

  it('does not give a replacement the original description after a saved swap reloads', () => {
    const log = { ...day(today, 0), swaps: { swap: { title: 'Call a friend', icon: '📞' } } };
    const state = stateWith([log], { quests: [quest('swap', { description: 'Clean the desk' })] });
    const [pick] = questPicks(state, Infinity).choices;
    expect(pick.rule.kind).toBe('check');
    expect(pick.quest.description).toBeUndefined();
  });

  it('prefers the live timer, respects a chosen shorter slot and matches timer completion', () => {
    const state = stateWith([{ ...day(today, 0), progress: { pages: 9 } }], {
      quests: [quest('pages', { measure: { unit: 'pages', target: 10 } }), quest('timer', { title: 'Study 30 min' })],
      questTimer: { questId: 'timer', periodKey: today, minutes: 30, doneMs: 120_000, runningSince: Date.now() - 3 * 60_000 },
    });
    expect(questPicks(state).choices[0]).toMatchObject({ quest: { id: 'timer' }, minutes: 25 });
    expect(questPicks(state, 5).choices.map(p => p.quest.id)).toEqual(['pages']);
    vi.advanceTimersByTime(25 * 60_000 - 500);
    expect(questPicks(state).choices[0].minutes).toBe(0);
  });

  it('uses the full minutes before an appointment instead of dropping straight to five', () => {
    const state = stateWith([day('2026-12-09')], { quests: [quest('read', { title: 'Read 10 min' })] });
    state.weekPlan!.events = [{ id: 'm', date: today, time: '12:11', text: 'Meet a friend' }];
    vi.advanceTimersByTime(30_000);
    const picks = questPicks(state);
    expect(picks).toMatchObject({ limit: 10, slots: [5, 10, 30], partial: false });
    expect(picks.choices[0].minutes).toBe(10);
  });

  it('offers a short restart after a break when only long sessions remain', () => {
    const state = stateWith([day('2026-12-05')], { quests: [quest('read')] });
    expect(questPicks(state)).toMatchObject({ limit: 5, partial: true });
    expect(questPicks(state, Infinity)).toMatchObject({ limit: Infinity, partial: false });
  });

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
