import { describe, expect, it } from 'vitest';
import { spendingWeek } from './spendingWeek';

function expense(id: string, date: string, amount: number) {
  return { id, date, createdAt: date, amount, categoryId: 'food' };
}

describe('spending week', () => {
  it('uses exactly seven dates either side of the boundary, excluding tomorrow and older entries', () => {
    const week = spendingWeek([
      expense('old', '2025-12-20', 9999),
      expense('first', '2025-12-21', 101),
      expense('other', '2025-12-27', 600),
      expense('start', '2025-12-28', 123),
      expense('end', '2026-01-03', 234),
      expense('future', '2026-01-04', 800),
    ], '2026-01-03');
    expect(week.days.map(day => day.amount)).toEqual([123, 0, 0, 0, 0, 0, 234]);
    expect(week).toMatchObject({ previous: 701, total: 357, earlier: true });
  });

  it('keeps new receipts first while preserving the original save and the exact sum', () => {
    const entries = [expense('a', '2026-03-29', 1), expense('b', '2026-03-29', 199)];
    const week = spendingWeek(entries, '2026-03-30');
    expect(week.days[5]).toMatchObject({ date: '2026-03-29', amount: 200, entries: [entries[1], entries[0]] });
    expect(entries[0].id).toBe('a');
    expect(week).toMatchObject({ previous: null, earlier: false });
  });

  it('does not imply a saving from an unlogged period and still allows browsing older activity', () => {
    expect(spendingWeek([], '2026-03-30')).toMatchObject({ total: 0, previous: null, earlier: false });
    expect(spendingWeek([expense('old', '2026-01-01', 600)], '2026-03-30')).toMatchObject({ total: 0, previous: null, earlier: true });
  });
});
