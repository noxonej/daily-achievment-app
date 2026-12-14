import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createInitialState } from '../store/state';
import { _resetClock } from './clock';
import { addDaysToKey, todayKey } from './date';
import { computeDerivedStats } from './stats';

/**
 * Audit 2026-12-14: "active this week" counted Monday..today using the phone's raw weekday while the
 * days themselves came from the trusted clock. With the phone clock a day off, the count spilled into
 * last week. Both now come from the same trusted day.
 */
beforeEach(() => {
  vi.useFakeTimers();
  // Phone says Monday 14 Dec 2026, but the server says it is really Sunday 13 Dec (one day behind).
  vi.setSystemTime(new Date(2026, 11, 14, 12, 0, 0));
  _resetClock({ active: true, offset: -24 * 3600_000, at: Date.now(), max: 0 });
});
afterEach(() => {
  _resetClock();
  vi.useRealTimers();
});

describe('activeThisWeek uses the trusted day', () => {
  it('counts the whole Monday..Sunday week when the trusted day is Sunday', () => {
    const today = todayKey();
    expect(today).toBe('2026-12-13');
    const s = { ...createInitialState(), onboarded: true };
    for (let i = 0; i < 7; i++) {
      const k = addDaysToKey(today, -i);
      s.dayLogs[k] = { date: k, completedQuestIds: ['q'], dailyQuestCount: 1, perfectDay: true } as never;
    }
    expect(computeDerivedStats(s).activeThisWeek).toBe(7);
  });
});
