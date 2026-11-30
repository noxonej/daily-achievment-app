import { describe, expect, it } from 'vitest';
import { activeEvent, calendarDay, eventKey, CHRISTMAS } from './events';

const d = (y: number, m: number, day: number) => new Date(y, m - 1, day, 12);

describe('seasonal events', () => {
  it('Christmas runs 1 Dec – 6 Jan, across New Year', () => {
    expect(activeEvent(d(2026, 11, 30))).toBeNull();
    expect(activeEvent(d(2026, 12, 1))?.id).toBe('xmas');
    expect(activeEvent(d(2026, 12, 31))?.id).toBe('xmas');
    expect(activeEvent(d(2027, 1, 6))?.id).toBe('xmas');
    expect(activeEvent(d(2027, 1, 7))).toBeNull();
    expect(activeEvent(d(2027, 7, 1))).toBeNull();
  });

  it('January days belong to the Christmas that started in December', () => {
    expect(eventKey(CHRISTMAS, d(2026, 12, 20))).toBe('xmas-2026');
    expect(eventKey(CHRISTMAS, d(2027, 1, 3))).toBe('xmas-2026');
  });

  it('calendar doors are 1–24 December', () => {
    expect(calendarDay(CHRISTMAS, d(2026, 12, 1))).toBe(1);
    expect(calendarDay(CHRISTMAS, d(2026, 12, 24))).toBe(24);
    expect(calendarDay(CHRISTMAS, d(2026, 12, 25))).toBe(0);
    expect(calendarDay(CHRISTMAS, d(2027, 1, 2))).toBe(0);
  });
});

import { vi, beforeEach, afterEach } from 'vitest';
import { reducer } from '../store/reducer';
import { createInitialState } from '../store/state';
import { _resetClock } from './clock';
import { canUnlock, owns, worldOf, unlockOf } from '../world/catalog';
import { computeDerivedStats } from './stats';
import type { AppState } from './types';

describe('Christmas calendar', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    _resetClock();
  });
  afterEach(() => vi.useRealTimers());

  const base = (): AppState => {
    const s = createInitialState();
    const call = { id: 'call', title: 'Call a friend', frequency: 'daily', difficulty: 'easy', xp: 15, icon: '☎️', category: 'Social', custom: true, archived: false, createdAt: '' } as AppState['quests'][number];
    return { ...s, onboarded: true, quests: [call] };
  };

  it('opens one door a day, after a real quest, and gives the item for good', () => {
    vi.setSystemTime(new Date(2026, 11, 1, 18));
    let s = reducer(base(), { type: 'CLAIM_EVENT_DAY' });
    expect(s.events).toBeUndefined();
    s = reducer(s, { type: 'TOGGLE_QUEST', questId: 'call' });
    s = reducer(s, { type: 'CLAIM_EVENT_DAY' });
    expect(s.events?.['xmas-2026']).toEqual([1]);
    expect(owns(worldOf(s), 'plant-xmastree')).toBe(true);
    expect(worldOf(s).layout?.some((p) => p.id === 'plant-xmastree')).toBe(true);
    const coins = s.bonusShards;
    s = reducer(s, { type: 'CLAIM_EVENT_DAY' });
    expect(s.bonusShards).toBe(coins);
    // Past doors can't be opened later, and the tree stays after Christmas.
    vi.setSystemTime(new Date(2027, 1, 1, 12));
    s = reducer(s, { type: 'CLAIM_EVENT_DAY' });
    expect(s.events?.['xmas-2026']).toEqual([1]);
    expect(owns(worldOf(s), 'plant-xmastree')).toBe(true);
  });

  it('Christmas items can only be bought while Christmas runs', () => {
    const s = { ...base(), bonusXp: 100000 };
    vi.setSystemTime(new Date(2027, 2, 1, 12));
    expect(canUnlock(unlockOf('art-wreath')!, computeDerivedStats(s)).ok).toBe(false);
    vi.setSystemTime(new Date(2026, 11, 10, 12));
    expect(canUnlock(unlockOf('art-wreath')!, computeDerivedStats(s)).ok).toBe(true);
  });
});
