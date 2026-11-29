import { describe, expect, it } from 'vitest';
import { applyDailyTwists, untwisted } from './dailyTwist';
import type { Quest } from './types';

const base = { id: 'g', title: 'Gratitude x3', frequency: 'daily', difficulty: 'easy', icon: '🙏', category: 'Mind', xp: 15, promptForNote: true } as unknown as Quest;

describe('Gratitude twist list size', () => {
  it('goes back to 3 after a x5 day, even when the old save had no list size', () => {
    const twisted = { ...base, title: 'Gratitude x5', noteList: 5, twist: { date: '2026-11-28', baseTitle: 'Gratitude x3' } } as Quest;
    expect(untwisted(twisted).noteList).toBe(3);
  });

  it('stores 0 for a missing list size so the save keeps it', () => {
    const today = applyDailyTwists([base], '2026-11-29')[0];
    if (today.twist && today.noteList === 5) {
      const saved = JSON.parse(JSON.stringify(today)) as Quest;
      expect(saved.twist?.baseNoteList).toBe(0);
      expect(untwisted(saved).noteList).toBeUndefined();
    }
  });

  it('repairs a quest stuck at "Gratitude x3" with 5 boxes', () => {
    const stuck = { ...base, noteList: 5 } as Quest;
    const days = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'];
    for (const d of days) {
      const q = applyDailyTwists([stuck], d)[0];
      if (q.title === 'Gratitude x3') expect(q.noteList).toBe(3);
      else expect(q.noteList).toBe(5);
    }
  });
});
