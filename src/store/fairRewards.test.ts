import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { reducer } from './reducer';
import { createInitialState } from './state';
import { todayKey, weekKey } from '../lib/date';
import { computeDerivedStats } from '../lib/stats';
import { needsProof, verifyRuleFor, hammingHex, minutesIn } from '../lib/verify';
import { goalDailyCap, plausibleSteps } from '../lib/fairRewards';
import { dHash, detail } from '../lib/photoCheck';
import { _resetClock, now, offsetFrom } from '../lib/clock';
import type { AppState, LongTermGoal, Quest } from '../lib/types';

/** Overhaul stage 1 (2026-11-30): task verification and reward integrity. */

function q(p: Partial<Quest>): Quest {
  return { id: p.id ?? 'q', title: 'Quest', frequency: 'daily', difficulty: 'medium', xp: 30, icon: '⭐', category: 'Mind', custom: true, archived: false, createdAt: '2026-01-01', ...p } as Quest;
}

function stateWith(quests: Quest[], goals: LongTermGoal[] = []): AppState {
  return { ...createInitialState(), onboarded: true, quests, goals };
}

const xpToday = (s: AppState) => s.dayLogs[todayKey()]?.xpEarned ?? 0;
const doneToday = (s: AppState) => s.dayLogs[todayKey()]?.completedQuestIds ?? [];

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 10, 30, 12, 0, 0));
  _resetClock();
});
afterEach(() => vi.useRealTimers());

describe('proof rules', () => {
  it('picks a fitting rule from the quest', () => {
    expect(verifyRuleFor(q({ title: 'Meditate 10 minutes' }))).toMatchObject({ kind: 'session', minutes: 10 });
    expect(verifyRuleFor(q({ title: 'Read 15 pages' }))).toMatchObject({ kind: 'session', minutes: 15 });
    expect(verifyRuleFor(q({ title: 'Move your body', description: 'Workout, walk, stretch — 20 minutes of movement.' }))).toMatchObject({ kind: 'session', minutes: 20 });
    expect(verifyRuleFor(q({ title: 'Tidy your space' })).kind).toBe('photo');
    expect(verifyRuleFor(q({ title: 'Clean your desk' })).kind).toBe('photo');
    expect(verifyRuleFor(q({ title: 'No junk food' })).kind).toBe('evening');
    // Morning / "until" quests end early in the day, so they never wait for the evening.
    expect(verifyRuleFor(q({ title: 'No phone until after breakfast' })).kind).toBe('check');
    expect(verifyRuleFor(q({ title: 'No games or videos until the work is done' })).kind).toBe('check');
    expect(verifyRuleFor(q({ title: 'Take a 10-minute walk, no phone' }))).toMatchObject({ kind: 'session', minutes: 10 });
    expect(verifyRuleFor(q({ title: 'No phone in bed' })).kind).toBe('evening');
    expect(verifyRuleFor(q({ title: 'No impulse buys: close the shopping app' })).kind).toBe('evening');
    expect(verifyRuleFor(q({ title: 'Walk 8,000 steps', measure: { unit: 'steps', target: 8000 } })).kind).toBe('steps');
    expect(verifyRuleFor(q({ title: 'Journal', promptForNote: true })).kind).toBe('note');
    expect(verifyRuleFor(q({ title: 'Call a friend' })).kind).toBe('check');
    // A quest's own setting wins.
    expect(verifyRuleFor(q({ title: 'Call a friend', verify: 'photo' })).kind).toBe('photo');
    // ...but a quest that needs proof (a photo) can't be made a plain tick.
    expect(verifyRuleFor(q({ title: 'Tidy your desk', verify: 'check' })).kind).toBe('photo');
    // Training can't be proven by an app: it's a session with a check-in, never XP-locked.
    expect(needsProof(q({ title: 'Workout 20 minutes' }))).toBe(false);
  });

  it('reads minutes and hours from titles', () => {
    expect(minutesIn('meditate 15 min')).toBe(15);
    expect(minutesIn('study 1.5h')).toBe(90);
    expect(minutesIn('read a book')).toBeNull();
  });
});

describe('ticking without proof', () => {
  it('a photo quest ticked by tap is done for the day but earns no XP', () => {
    const m = q({ id: 'med', title: 'Tidy your desk' });
    let s = reducer(stateWith([m]), { type: 'TOGGLE_QUEST', questId: 'med' });
    expect(doneToday(s)).toContain('med');
    expect(xpToday(s)).toBe(0);
    // Tapping again and again never adds anything.
    for (let i = 0; i < 20; i++) s = reducer(s, { type: 'TOGGLE_QUEST', questId: 'med' });
    expect(xpToday(s)).toBe(0);
  });

  it('a check-in quest still gives XP once', () => {
    const c = q({ id: 'call', title: 'Call a friend' });
    let s = reducer(stateWith([c]), { type: 'TOGGLE_QUEST', questId: 'call' });
    const xp = xpToday(s);
    expect(xp).toBeGreaterThan(0);
    s = reducer(s, { type: 'TOGGLE_QUEST', questId: 'call' });
    s = reducer(s, { type: 'TOGGLE_QUEST', questId: 'call' });
    expect(xpToday(s)).toBe(xp);
  });

  it('evening quests can only be ticked from 18:00', () => {
    const n = q({ id: 'nj', title: 'No junk food' });
    let s = reducer(stateWith([n]), { type: 'TOGGLE_QUEST', questId: 'nj' });
    expect(doneToday(s)).not.toContain('nj');
    vi.setSystemTime(new Date(2026, 10, 30, 19, 0, 0));
    s = reducer(s, { type: 'TOGGLE_QUEST', questId: 'nj' });
    expect(doneToday(s)).toContain('nj');
  });

  it('changing difficulty after ticking does not raise today’s XP', () => {
    const c = q({ id: 'call', title: 'Call a friend', xp: 15, difficulty: 'easy' });
    let s = reducer(stateWith([c]), { type: 'TOGGLE_QUEST', questId: 'call' });
    const xp = xpToday(s);
    s = reducer(s, { type: 'UPDATE_QUEST', questId: 'call', updates: { difficulty: 'epic' } });
    s = reducer(s, { type: 'TOGGLE_QUEST', questId: 'call' });
    s = reducer(s, { type: 'TOGGLE_QUEST', questId: 'call' });
    expect(xpToday(s)).toBe(xp);
  });
});

describe('quest timer', () => {
  it('only completes after the minutes really passed, once', () => {
    const m = q({ id: 'med', title: 'Meditate 10 minutes' });
    let s = reducer(stateWith([m]), { type: 'QUEST_TIMER', op: 'start', questId: 'med' });
    expect(s.questTimer?.minutes).toBe(10);
    // Too early: nothing.
    vi.setSystemTime(new Date(2026, 10, 30, 12, 5, 0));
    s = reducer(s, { type: 'VERIFY_QUEST', questId: 'med', proof: { kind: 'timer' } });
    expect(doneToday(s)).not.toContain('med');
    // Paused time doesn't count.
    s = reducer(s, { type: 'QUEST_TIMER', op: 'pause' });
    vi.setSystemTime(new Date(2026, 10, 30, 13, 0, 0));
    s = reducer(s, { type: 'VERIFY_QUEST', questId: 'med', proof: { kind: 'timer' } });
    expect(doneToday(s)).not.toContain('med');
    s = reducer(s, { type: 'QUEST_TIMER', op: 'resume' });
    vi.setSystemTime(new Date(2026, 10, 30, 13, 5, 0));
    s = reducer(s, { type: 'VERIFY_QUEST', questId: 'med', proof: { kind: 'timer' } });
    expect(doneToday(s)).toContain('med');
    expect(s.dayLogs[todayKey()].verified?.med?.kind).toBe('timer');
    const xp = xpToday(s);
    expect(xp).toBeGreaterThan(0);
    expect(s.questTimer).toBeUndefined();
    // A second proof the same day changes nothing, and a new timer can't start.
    s = reducer(s, { type: 'VERIFY_QUEST', questId: 'med', proof: { kind: 'timer' } });
    s = reducer(s, { type: 'QUEST_TIMER', op: 'start', questId: 'med' });
    expect(s.questTimer).toBeUndefined();
    expect(xpToday(s)).toBe(xp);
  });

  it('a proven meditation counts once a day toward "Meditate 100 days"', () => {
    const m = q({ id: 'med', title: 'Meditate 10 minutes' });
    const goal: LongTermGoal = { id: 'g', title: 'Meditate 100 days', timeframe: 'yearly', target: 100, unit: 'days', progress: 0, icon: '🧘', createdAt: '', kind: 'meditation' };
    let s = reducer(stateWith([m], [goal]), { type: 'QUEST_TIMER', op: 'start', questId: 'med' });
    vi.setSystemTime(new Date(2026, 10, 30, 12, 11, 0));
    s = reducer(s, { type: 'VERIFY_QUEST', questId: 'med', proof: { kind: 'timer' } });
    expect(s.goals[0].progress).toBe(1);
    // Tapping + after that does nothing today.
    s = reducer(s, { type: 'ADJUST_GOAL_PROGRESS', goalId: 'g', delta: 1 });
    expect(s.goals[0].progress).toBe(1);
  });
});

describe('photo proof', () => {
  it('needs a fresh photo that was not used before', () => {
    const t = q({ id: 'tidy', title: 'Tidy your space' });
    const t2 = q({ id: 'desk', title: 'Clean your desk' });
    let s = stateWith([t, t2]);
    const at = now();
    // Old photo: refused.
    s = reducer(s, { type: 'VERIFY_QUEST', questId: 'tidy', proof: { kind: 'photo', hash: '0123456789abcdef', takenAt: at - 5 * 3600_000 } });
    expect(doneToday(s)).not.toContain('tidy');
    s = reducer(s, { type: 'VERIFY_QUEST', questId: 'tidy', proof: { kind: 'photo', hash: '0123456789abcdef', takenAt: at } });
    expect(doneToday(s)).toContain('tidy');
    expect(xpToday(s)).toBeGreaterThan(0);
    // Same picture (1 bit different) for another quest: refused.
    s = reducer(s, { type: 'VERIFY_QUEST', questId: 'desk', proof: { kind: 'photo', hash: '0123456789abcdee', takenAt: at } });
    expect(doneToday(s)).not.toContain('desk');
  });

  it('fingerprints: same image same hash, blank image has no detail', () => {
    const img = Array.from({ length: 72 }, (_, i) => (i * 37) % 255);
    expect(dHash(img)).toHaveLength(16);
    expect(dHash(img)).toBe(dHash([...img]));
    expect(hammingHex('ffff000000000000', 'fffe000000000000')).toBe(1);
    expect(detail(new Array(100).fill(128))).toBe(0);
    expect(detail(img)).toBeGreaterThan(12);
  });
});

describe('steps', () => {
  const steps = q({ id: 'st', title: 'Walk 8,000 steps', category: 'Body', measure: { unit: 'steps', target: 8000 } });

  it('can not be typed in, only lowered', () => {
    let s = reducer(stateWith([steps]), { type: 'SET_PROGRESS', questId: 'st', value: 9000 });
    expect(s.dayLogs[todayKey()]?.progress?.st ?? 0).toBe(0);
    s = reducer(s, { type: 'ADD_STEPS', steps: 500 });
    expect(s.dayLogs[todayKey()].progress?.st).toBe(500);
    s = reducer(s, { type: 'SET_PROGRESS', questId: 'st', value: 0 });
    expect(s.dayLogs[todayKey()].progress?.st).toBe(0);
  });

  it('a synced total can not be more than a person can walk by now', () => {
    vi.setSystemTime(new Date(2026, 10, 30, 7, 0, 0));
    const s = reducer(stateWith([steps]), { type: 'SYNC_STEPS_TOTAL', steps: 99999 });
    expect(s.dayLogs[todayKey()].progress?.st).toBe(plausibleSteps(new Date()));
    expect(plausibleSteps(new Date())).toBeLessThan(99999);
  });
});

describe('goals', () => {
  const med: LongTermGoal = { id: 'g', title: 'Meditate 100 days', timeframe: 'yearly', target: 100, unit: 'days', progress: 0, icon: '🧘', createdAt: '' };
  const monthly: LongTermGoal = { id: 'm', title: 'Meditate 20 times this month', timeframe: 'monthly', target: 20, unit: 'sessions', progress: 0, icon: '🧘', createdAt: '', kind: 'meditation' };

  it('a "days" goal takes one a day, however many taps', () => {
    let s = stateWith([], [med]);
    for (let i = 0; i < 50; i++) s = reducer(s, { type: 'ADJUST_GOAL_PROGRESS', goalId: 'g', delta: 1 });
    expect(s.goals[0].progress).toBe(1);
    vi.setSystemTime(new Date(2026, 11, 1, 9, 0, 0));
    s = reducer(s, { type: 'ADJUST_GOAL_PROGRESS', goalId: 'g', delta: 1 });
    expect(s.goals[0].progress).toBe(2);
    expect(Object.keys(s.goals[0].credits ?? {})).toHaveLength(2);
  });

  it('a monthly meditation target builds up over separate days', () => {
    let s = stateWith([], [monthly]);
    for (let i = 0; i < 30; i++) s = reducer(s, { type: 'ADJUST_GOAL_PROGRESS', goalId: 'm', delta: 1 });
    expect(s.goals[0].progress).toBe(1);
    expect(goalDailyCap(monthly)).toBe(1);
  });

  it('the journal follows the same daily limit', () => {
    let s = stateWith([], [med]);
    s = reducer(s, { type: 'ADD_GOAL_LOG', goalId: 'g', entry: { id: 'e1', date: todayKey(), amount: 1 } });
    s = reducer(s, { type: 'ADD_GOAL_LOG', goalId: 'g', entry: { id: 'e2', date: todayKey(), amount: 1 } });
    expect(s.goals[0].progress).toBe(1);
    expect(s.goals[0].log).toHaveLength(1);
  });

  it('editing can lower progress but never raise it', () => {
    let s = stateWith([], [{ ...med, progress: 5 }]);
    s = reducer(s, { type: 'UPDATE_GOAL', goalId: 'g', updates: { progress: 100 } });
    expect(s.goals[0].progress).toBe(5);
    expect(s.goals[0].completedAt).toBeUndefined();
    s = reducer(s, { type: 'UPDATE_GOAL', goalId: 'g', updates: { progress: 3 } });
    expect(s.goals[0].progress).toBe(3);
  });

  it('other units get a fair share per day', () => {
    expect(goalDailyCap({ unit: 'km', target: 500, timeframe: 'yearly' })).toBe(50);
    expect(goalDailyCap({ unit: 'books', target: 12, timeframe: 'yearly', kind: 'books' })).toBe(1);
  });
});

describe('daily box and coins', () => {
  it('an unproven tick does not unlock the daily box', () => {
    const m = q({ id: 'med', title: 'Tidy your desk' });
    let s = reducer(stateWith([m]), { type: 'TOGGLE_QUEST', questId: 'med' });
    s = reducer(s, { type: 'OPEN_DAILY_BOX', reward: { kind: 'shards', amount: 100 } as never });
    expect(s.dailyBox.lastOpened).toBeNull();
  });

  it('the proof coin bonus is only for a quest done today', () => {
    const c = q({ id: 'call', title: 'Call a friend' });
    let s = reducer(stateWith([c, q({ id: 'x', title: 'Other' })]), { type: 'TOGGLE_QUEST', questId: 'x' });
    s = reducer(s, { type: 'PROOF_QUEST', questId: 'call', text: 'I called my grandma today' });
    expect(s.bonusShards).toBe(0);
  });
});

describe('old saves', () => {
  it('days completed before the update keep all their XP', () => {
    const m = q({ id: 'med', title: 'Meditate 10 minutes' });
    const s = stateWith([m]);
    s.dayLogs['2026-11-01'] = { date: '2026-11-01', completedQuestIds: ['med'], xpEarned: 30, perfectDay: true, dailyQuestCount: 1 };
    expect(computeDerivedStats(s).totalXp).toBe(30);
    const after = reducer(s, { type: 'TOGGLE_QUEST', questId: 'med' });
    expect(after.dayLogs['2026-11-01'].xpEarned).toBe(30);
  });

  it('weekly quests follow the same rules', () => {
    const w = q({ id: 'deep', title: 'Deep clean your space', frequency: 'weekly' });
    const s = reducer(stateWith([w]), { type: 'TOGGLE_QUEST', questId: 'deep' });
    expect(s.weekLogs[weekKey()].completedQuestIds).toContain('deep');
    expect(s.weekLogs[weekKey()].xpEarned).toBe(0);
  });
});

describe('clock guard', () => {
  it('works out the server offset from a Date header', () => {
    const off = offsetFrom(new Date(Date.UTC(2026, 10, 30, 12, 0, 0)).toUTCString(), Date.UTC(2026, 10, 29, 12, 0, 0), Date.UTC(2026, 10, 29, 12, 0, 0));
    expect(Math.round((off ?? 0) / 3600_000)).toBe(24);
    expect(offsetFrom(null, 0, 0)).toBeNull();
  });

  it('corrects a wrong phone clock and never goes back in time', () => {
    _resetClock({ active: true, offset: -24 * 3600_000, max: 0 });
    const real = Date.now() - 24 * 3600_000;
    expect(Math.abs(now() - real)).toBeLessThan(1000);
    // Small differences are left alone.
    _resetClock({ active: true, offset: 60_000, max: 0 });
    expect(Math.abs(now() - Date.now())).toBeLessThan(1000);
    // Winding the clock back: time stays at the latest seen.
    _resetClock({ active: true, offset: 0, max: Date.now() + 3 * 3600_000 });
    expect(now()).toBeGreaterThan(Date.now() + 2 * 3600_000);
    _resetClock();
  });
});

describe('session check-in (2026-12-01)', () => {
  it('training ends with "how did it go?" and gives full XP once', () => {
    const w = q({ id: 'gym', title: 'Workout 20 minutes' });
    let s = reducer(stateWith([w]), { type: 'CHECK_IN_QUEST', questId: 'gym', feel: 'tough' });
    expect(doneToday(s)).toContain('gym');
    const xp = xpToday(s);
    expect(xp).toBeGreaterThan(0);
    expect(s.dayLogs[todayKey()].verified?.gym).toMatchObject({ kind: 'checkin', feel: 'tough' });
    // Checking in again the same day changes nothing.
    s = reducer(s, { type: 'CHECK_IN_QUEST', questId: 'gym', feel: 'easy' });
    expect(xpToday(s)).toBe(xp);
    expect(s.dayLogs[todayKey()].verified?.gym?.feel).toBe('tough');
  });

  it('a check-in counts once a day toward the matching year goal', () => {
    const w = q({ id: 'gym', title: 'Workout 20 minutes' });
    const g = { id: 'g1', title: 'Sport 150 times', kind: 'sport', target: 150, progress: 0, unit: 'sessions', timeframe: 'yearly', createdAt: '2026-01-01' } as unknown as LongTermGoal;
    const s = reducer(stateWith([w], [g]), { type: 'CHECK_IN_QUEST', questId: 'gym', feel: 'good' });
    expect(s.goals[0].progress).toBe(1);
  });

  it('only session quests take a check-in, and only with a real answer', () => {
    const t = q({ id: 'desk', title: 'Tidy your desk' });
    const w = q({ id: 'gym', title: 'Workout 20 minutes' });
    const base = stateWith([t, w]);
    expect(reducer(base, { type: 'CHECK_IN_QUEST', questId: 'desk', feel: 'good' })).toBe(base);
    expect(reducer(base, { type: 'CHECK_IN_QUEST', questId: 'gym', feel: 'great' as never })).toBe(base);
  });
});
