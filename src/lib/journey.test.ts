import { describe, expect, it } from 'vitest';
import { day, stateWith } from '../test/helpers';
import { journeyFrom, unlockedView } from './journey';

describe('journey', () => {
  it('moves once per genuine day, honours undo and ignores future logs', () => {
    const { dayLogs } = stateWith([
      day('2026-10-10', 3),
      { ...day('2026-10-14', 3), skipped: ['q0'], unproven: ['q1'], dupes: ['q2'] },
      day('2026-10-21', 2),
      day('2026-12-30'),
    ]);
    expect(journeyFrom(dayLogs, '2026-10-21')).toEqual({
      chapter: 0, steps: 2, days: ['2026-10-10', '2026-10-21'], moved: true,
    });
    dayLogs['2026-10-21'] = day('2026-10-21', 0);
    expect(journeyFrom(dayLogs, '2026-10-21')).toMatchObject({ steps: 1, moved: false });
  });

  it('only lets finished landscapes appear in the home window', () => {
    expect(unlockedView(0, 7)).toBe(0);
    expect(unlockedView(1, 13)).toBeUndefined();
    expect(unlockedView(1, 14)).toBe(1);
    expect(unlockedView(-1, 33)).toBeUndefined();
    expect(unlockedView(undefined, 20)).toBeUndefined();
  });

  it('gives returning players credit and shows the finish for the whole seventh day', () => {
    const { dayLogs } = stateWith(Array.from({ length: 14 }, (_, i) => day(`2026-11-${10 + i}`)));
    expect(journeyFrom(dayLogs, '2026-11-23')).toMatchObject({ chapter: 1, steps: 7 });
    expect(journeyFrom(dayLogs, '2026-12-01')).toMatchObject({ chapter: 2, steps: 0 });
    expect(journeyFrom({}, '2026-12-01')).toMatchObject({ chapter: 0, steps: 0 });
  });
});
