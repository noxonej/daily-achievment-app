import { describe, expect, it } from 'vitest';
import { addDaysToKey } from '../../lib/date';
import { focusGrowth } from './growth';

const today = '2026-12-22';
const record = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [addDaysToKey(today, -i), 5]));
describe('the focus tree', () => {
  it('starts on an empty account and counts a day only once', () => {
    expect(focusGrowth(undefined, today)).toEqual({ days: 0, stage: 0, next: 1, watered: false });
    expect(focusGrowth({[today]: 90}, today)).toEqual({ days: 1, stage: 1, next: 3, watered: true });
  });
  it('retains growth after breaks and ignores short, future or invalid entries', () => {
    expect(focusGrowth({
      '2026-01-03': 6, '2026-02-29': 12, '2026-11-12': 22, '2026-11-14': NaN,
      '2026-12-23': 45, [today]: 4, '': 25,
    }, today)).toEqual({ days: 2, next: 3, stage: 1, watered: false });
  });
  it.each([[1, 1, 3], [3, 2, 7], [7, 3, 14], [14, 4, 30], [30, 5, null], [86, 5, null]])(
    'marks the right stage after %i focus days', (n, stage, next) => {
      expect(focusGrowth(record(n), today)).toEqual({ days: n, stage, next, watered: true });
    });
});
