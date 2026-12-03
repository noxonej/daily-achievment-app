import { describe, expect, it } from 'vitest';
import { reducer } from './reducer';
import { createInitialState, migrateContent, migrateCustomQuest } from './state';
import { computeDerivedStats } from '../lib/stats';
import { todayKey } from '../lib/date';
import type { AppState, Quest } from '../lib/types';

const q = (p: Partial<Quest>): Quest => ({ id: 'c1', title: 'My own thing', frequency: 'daily', difficulty: 'epic', xp: 90, icon: '🎯', category: 'Custom', custom: true, archived: false, createdAt: '', ...p });
const input = { title: 'Practice guitar', frequency: 'daily' as const, difficulty: 'epic' as const, icon: '🎸', category: 'Custom' };

describe('custom quests give 5 XP (master plan task 4)', () => {
  it('a typed quest is custom and worth 5, even when "epic" is sent', () => {
    const s = reducer(createInitialState(), { type: 'ADD_QUEST', quest: input });
    const added = s.quests.at(-1)!;
    expect(added).toMatchObject({ custom: true, xp: 5 });
  });

  it('a library pick keeps its XP; asking for a higher difficulty does not raise it', () => {
    const s = reducer(createInitialState(), { type: 'ADD_QUEST', quest: { ...input, title: 'Stretch 10 minutes', difficulty: 'epic', lib: true } });
    expect(s.quests.at(-1)).toMatchObject({ custom: false, xp: 15 });
    // `lib` with a title that isn't in the library: custom.
    const s2 = reducer(createInitialState(), { type: 'ADD_QUEST', quest: { ...input, lib: true } });
    expect(s2.quests.at(-1)).toMatchObject({ custom: true, xp: 5 });
  });

  it('editing a library quest title makes it custom; difficulty edits never add XP', () => {
    let s = reducer(createInitialState(), { type: 'ADD_QUEST', quest: { ...input, title: 'Stretch 10 minutes', difficulty: 'easy', lib: true } });
    const id = s.quests.at(-1)!.id;
    s = reducer(s, { type: 'UPDATE_QUEST', questId: id, updates: { difficulty: 'epic' } });
    expect(s.quests.find((x) => x.id === id)).toMatchObject({ custom: false, xp: 15 });
    s = reducer(s, { type: 'UPDATE_QUEST', questId: id, updates: { title: 'Stretch 10 minutes' } });
    expect(s.quests.find((x) => x.id === id)).toMatchObject({ custom: false, xp: 15 });
    s = reducer(s, { type: 'UPDATE_QUEST', questId: id, updates: { title: 'Stretch 30 minutes, hard mode' } });
    expect(s.quests.find((x) => x.id === id)).toMatchObject({ custom: true, xp: 5 });
    // And it can't be turned back by retyping the old title.
    s = reducer(s, { type: 'UPDATE_QUEST', questId: id, updates: { title: 'Stretch 10 minutes', difficulty: 'epic' } });
    expect(s.quests.find((x) => x.id === id)).toMatchObject({ custom: true, xp: 5 });
  });

  it('a custom quest earns exactly 5 when ticked, no critical hit', () => {
    // Try many ids: a crit would show up as 8 on some of them.
    for (let i = 0; i < 40; i++) {
      const base: AppState = { ...createInitialState(), quests: [q({ id: `custom-${i}`, xp: 5 })] };
      const s = reducer(base, { type: 'TOGGLE_QUEST', questId: `custom-${i}` });
      expect(s.dayLogs[todayKey()].xpEarned).toBe(5);
    }
  });

  it('migration: library titles saved as custom become built-in again, the rest go to 5', () => {
    expect(migrateCustomQuest(q({ title: 'Stretch 10 minutes', xp: 90 }))).toMatchObject({ custom: false, xp: 15 });
    expect(migrateCustomQuest(q({ title: 'Read 15 pages', xp: 30 }))).toMatchObject({ custom: false, xp: 30 });
    expect(migrateCustomQuest(q({ xp: 90 }))).toMatchObject({ custom: true, xp: 5 });
    const builtIn = q({ custom: false, title: 'Some old built-in', xp: 50 });
    expect(migrateCustomQuest(builtIn)).toBe(builtIn);
    // Running it twice changes nothing more (idempotent).
    const once = migrateCustomQuest(q({ xp: 90 }));
    expect(migrateCustomQuest(once)).toBe(once);
  });

  it('migration never lowers past XP or the level, and today keeps what was already ticked', () => {
    const today = todayKey();
    const old: AppState = {
      ...createInitialState(),
      contentVersion: 7,
      quests: [q({ id: 'c1', xp: 90 }), q({ id: 'c2', title: 'Call grandma', xp: 90 })],
      dayLogs: {
        '2026-11-01': { date: '2026-11-01', completedQuestIds: ['c1'], xpEarned: 900, perfectDay: false, dailyQuestCount: 2 },
        [today]: { date: today, completedQuestIds: ['c1'], xpEarned: 90, lockedXp: { c1: 90 }, perfectDay: false, dailyQuestCount: 2 },
      },
    };
    const before = computeDerivedStats(old);
    const m = migrateContent(old);
    const after = computeDerivedStats(m);
    expect(after.totalXp).toBe(before.totalXp);
    expect(after.level).toBe(before.level);
    expect(m.quests.map((x) => x.xp)).toEqual([5, 5]);
    // Ticking the second one today adds 5; the first keeps its locked 90.
    const s = reducer(m, { type: 'TOGGLE_QUEST', questId: 'c2' });
    expect(s.dayLogs[today].xpEarned).toBe(95);
    expect(migrateContent(m)).toBe(m);
  });
});
