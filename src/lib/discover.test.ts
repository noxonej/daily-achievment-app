import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { reducer } from '../store/reducer';
import { createInitialState } from '../store/state';
import { todayKey, addDaysToKey } from './date';
import { _resetClock } from './clock';
import { CAT_INFO, DISCOVER, type DiscoverCat } from '../data/discover';
import { ROTATION, catForDay, pickDiscover, rememberSeen } from './discover';
import { verifyRuleFor } from './verify';
import { activityKey } from './questSwap';
import type { AppState, Quest } from './types';

/** Discover quests, knowledge checks and "one activity, one reward" (2026-12-01). */

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 2, 12, 0, 0));
  _resetClock();
});
afterEach(() => vi.useRealTimers());

function fresh(): AppState {
  return reducer({ ...createInitialState(), onboarded: true, wildcardEnabled: true, quests: [] }, { type: 'SYNC_WILDCARD' });
}
const today = () => todayKey();
const discoverOf = (s: AppState) => s.quests.find((q) => q.wildcardDate === today())!;
const xpToday = (s: AppState) => s.dayLogs[today()]?.xpEarned ?? 0;

/** A state whose Discover quest today is a learning one (finds a day in the rotation that is). */
function withLearnQuest(): AppState {
  const s = fresh();
  const id = DISCOVER.find((d) => d.learn)!.id;
  const d = DISCOVER.find((x) => x.id === id)!;
  return { ...s, quests: s.quests.map((q) => (q.wildcardDate === today() ? { ...q, title: d.title, discoverId: d.id, verify: undefined } : q)) };
}

describe('discover content', () => {
  it('has unique ids, every category, and well-formed lessons', () => {
    const ids = new Set(DISCOVER.map((d) => d.id));
    expect(ids.size).toBe(DISCOVER.length);
    expect(DISCOVER.length).toBeGreaterThanOrEqual(240);
    for (const cat of Object.keys(CAT_INFO) as DiscoverCat[]) expect(DISCOVER.some((d) => d.cat === cat)).toBe(true);
    for (const d of DISCOVER) {
      expect(d.title.length).toBeLessThanOrEqual(48);
      expect(d.what.length).toBeGreaterThan(10);
      if (CAT_INFO[d.cat].learn) {
        expect(d.learn, d.id).toBeTruthy();
        expect(d.learn!.points).toHaveLength(3);
        expect(new Set(d.learn!.options).size).toBe(3);
        expect([0, 1, 2]).toContain(d.learn!.answer);
      } else expect(d.learn, d.id).toBeUndefined();
    }
  });

  it('mixes learning days with doing days, and has short and long quests', () => {
    const cats = Array.from({ length: ROTATION.length }, (_, i) => catForDay(addDaysToKey('2026-12-01', i)));
    expect(new Set(cats).size).toBe(ROTATION.length);
    const learnDays = cats.filter((c) => CAT_INFO[c].learn).length;
    expect(learnDays).toBeGreaterThan(4);
    expect(learnDays).toBeLessThan(9);
    expect(DISCOVER.some((d) => d.minutes <= 3)).toBe(true);
    expect(DISCOVER.some((d) => d.minutes >= 20)).toBe(true);
  });

  it('does not repeat a quest in its category until the rest were seen', () => {
    let seen: string[] = [];
    const day = '2026-12-01';
    const cat = catForDay(day);
    const size = DISCOVER.filter((d) => d.cat === cat).length;
    const got: string[] = [];
    for (let i = 0; i < size; i++) {
      const d = pickDiscover(day, seen);
      got.push(d.id);
      seen = rememberSeen(seen, d.id);
    }
    expect(new Set(got).size).toBe(size);
    // After the whole category: the one seen longest ago comes back first.
    expect(pickDiscover(day, seen).id).toBe(got[0]);
  });
});

describe('daily discover quest in the app', () => {
  it('is added once a day and remembered as seen', () => {
    const s = fresh();
    const q = discoverOf(s);
    expect(q.discoverId).toBeTruthy();
    expect(s.discover?.seen).toContain(q.discoverId);
    // Syncing again the same day changes nothing.
    expect(reducer(s, { type: 'SYNC_WILDCARD' })).toBe(s);
  });

  it('can be swapped once a day, only before it is done', () => {
    let s = fresh();
    const first = discoverOf(s).discoverId;
    s = reducer(s, { type: 'SWAP_DISCOVER' });
    const second = discoverOf(s).discoverId;
    expect(second).not.toBe(first);
    expect(reducer(s, { type: 'SWAP_DISCOVER' })).toBe(s);
  });

  it('learning quests need the knowledge check for XP', () => {
    const s = withLearnQuest();
    const q = discoverOf(s);
    expect(verifyRuleFor(q).kind).toBe('quiz');
    // Ticking without answering: counts for the day, 0 XP.
    const ticked = reducer(s, { type: 'TOGGLE_QUEST', questId: q.id });
    expect(ticked.dayLogs[today()].completedQuestIds).toContain(q.id);
    expect(xpToday(ticked)).toBe(0);
  });

  it('a right answer gives full XP once; asking again changes nothing', () => {
    const s = withLearnQuest();
    const q = discoverOf(s);
    const answer = DISCOVER.find((d) => d.id === q.discoverId)!.learn!.answer;
    const done = reducer(s, { type: 'ANSWER_DISCOVER', questId: q.id, choice: answer });
    const xp = xpToday(done);
    expect(xp).toBeGreaterThanOrEqual(q.xp);
    const again = reducer(done, { type: 'ANSWER_DISCOVER', questId: q.id, choice: answer });
    expect(again).toBe(done);
    // Unticking and ticking back can't add more either.
    const re = reducer(reducer(done, { type: 'TOGGLE_QUEST', questId: q.id }), { type: 'TOGGLE_QUEST', questId: q.id });
    expect(xpToday(re)).toBe(xp);
  });

  it('a wrong answer first means half XP for the retry', () => {
    const s = withLearnQuest();
    const q = discoverOf(s);
    const answer = DISCOVER.find((d) => d.id === q.discoverId)!.learn!.answer;
    const wrong = reducer(s, { type: 'ANSWER_DISCOVER', questId: q.id, choice: (answer + 1) % 3 });
    expect(wrong.dayLogs[today()].completedQuestIds).not.toContain(q.id);
    const right = reducer(wrong, { type: 'ANSWER_DISCOVER', questId: q.id, choice: answer });
    expect(right.dayLogs[today()].lockedXp?.[q.id]).toBe(Math.round(q.xp / 2));
  });

  it('rejects answers that are not one of the three options', () => {
    const s = withLearnQuest();
    const q = discoverOf(s);
    expect(reducer(s, { type: 'ANSWER_DISCOVER', questId: q.id, choice: 7 })).toBe(s);
    expect(reducer(s, { type: 'ANSWER_DISCOVER', questId: q.id, choice: 1.5 })).toBe(s);
  });
});

describe('one activity, one reward a day', () => {
  const make = (id: string, title: string): Quest => ({ id, title, frequency: 'daily', difficulty: 'medium', xp: 30, icon: '⭐', category: 'Mind', custom: true, archived: false, createdAt: '2026-01-01' });

  it('the same activity with another number counts once', () => {
    expect(activityKey('Meditate 10 minutes')).toBe(activityKey('Meditate 15 min'));
    expect(activityKey('Meditate 10 minutes')).not.toBe(activityKey('Read 15 pages'));
    let s: AppState = { ...createInitialState(), onboarded: true, quests: [make('a', 'Meditate 10 minutes'), make('b', 'Meditate 15 min'), make('c', 'Call a friend')] };
    s = reducer(s, { type: 'CHECK_IN_QUEST', questId: 'a', feel: 'good' });
    const one = xpToday(s);
    s = reducer(s, { type: 'CHECK_IN_QUEST', questId: 'b', feel: 'good' });
    expect(xpToday(s)).toBe(one);
    expect(s.dayLogs[today()].dupes).toEqual(['b']);
    // A different activity still earns.
    s = reducer(s, { type: 'TOGGLE_QUEST', questId: 'c' });
    expect(xpToday(s)).toBeGreaterThan(one);
  });
});

describe('rotation', () => {
  it('never has more than two learning days in a row', () => {
    let run = 0;
    for (let i = 0; i < ROTATION.length * 2; i++) {
      run = CAT_INFO[ROTATION[i % ROTATION.length]].learn ? run + 1 : 0;
      expect(run).toBeLessThanOrEqual(2);
    }
  });
});

describe('the Discover switch', () => {
  it('off and on again keeps today’s challenges (they used to vanish until tomorrow)', () => {
    const on = reducer({ ...createInitialState(), onboarded: true, wildcardEnabled: true, quests: [] }, { type: 'SYNC_WILDCARD' });
    const gens = (s: typeof on) => s.quests.filter((q) => q.gen).map((q) => q.id).sort();
    expect(gens(on).length).toBeGreaterThan(0);
    const off = reducer(reducer(on, { type: 'SET_WILDCARD_ENABLED', enabled: false }), { type: 'SYNC_WILDCARD' });
    expect(off.quests.some((q) => q.wildcardDate && !q.gen)).toBe(false);
    expect(gens(off)).toEqual(gens(on));
    const back = reducer(reducer(off, { type: 'SET_WILDCARD_ENABLED', enabled: true }), { type: 'SYNC_WILDCARD' });
    expect(gens(back)).toEqual(gens(on));
    expect(back.quests.some((q) => q.wildcardDate && !q.gen)).toBe(true);
  });
});
