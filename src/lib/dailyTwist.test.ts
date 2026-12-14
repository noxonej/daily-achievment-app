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

describe('Daily Money rotation', () => {
  const money = { id: 'm1', title: 'Spend nothing today', description: 'A no-spend day. Use what you already have.', frequency: 'daily', difficulty: 'hard', icon: '🐷', category: 'Finance', xp: 50 } as unknown as Quest;
  const days = Array.from({ length: 14 }, (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`);

  it('changes every day and never repeats two days in a row', () => {
    const titles = days.map((d) => applyDailyTwists([money], d)[0].title);
    for (let i = 1; i < titles.length; i++) expect(titles[i]).not.toBe(titles[i - 1]);
    expect(new Set(titles).size).toBe(6); // 5 versions + the usual title
    expect(titles).toContain('Spend nothing today');
  });

  it('keeps the same quest underneath (id, XP, usual title)', () => {
    for (const d of days) {
      const q = applyDailyTwists([money], d)[0];
      expect(q.id).toBe('m1');
      expect(q.xp).toBe(50);
      expect(untwisted(q).title).toBe('Spend nothing today');
      expect(untwisted(q).description).toBe(money.description);
    }
  });

  it('moves from yesterday to today without leftovers', () => {
    const y = applyDailyTwists([money], '2026-12-13')[0];
    const t = applyDailyTwists([y], '2026-12-14')[0];
    expect(t).toEqual(applyDailyTwists([money], '2026-12-14')[0]);
  });

  it('leaves custom quests alone', () => {
    const own = { ...money, custom: true } as Quest;
    expect(applyDailyTwists([own], '2026-12-14')[0]).toBe(own);
  });
});

describe('Weekly rotation', () => {
  const wk = { id: 'w1', title: 'Deep clean your space', description: 'A proper clean.', frequency: 'weekly', difficulty: 'medium', icon: '🧽', category: 'Life', xp: 30 } as unknown as Quest;

  it('stays the same all week', () => {
    const week = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20'];
    let q = wk;
    const titles = week.map((d) => (q = applyDailyTwists([q], d)[0]).title);
    expect(new Set(titles).size).toBe(1);
  });

  it('changes every week and comes back to the usual title', () => {
    const mondays = Array.from({ length: 8 }, (_, i) => { const d = new Date(Date.UTC(2026, 11, 14 + i * 7)); return d.toISOString().slice(0, 10); });
    const titles = mondays.map((d) => applyDailyTwists([wk], d)[0].title);
    for (let i = 1; i < titles.length; i++) expect(titles[i]).not.toBe(titles[i - 1]);
    expect(titles).toContain('Deep clean your space');
    for (const d of mondays) expect(untwisted(applyDailyTwists([wk], d)[0]).title).toBe('Deep clean your space');
  });

  it('leaves weekly quests without versions alone', () => {
    const other = { ...wk, title: 'Change your bedsheets' } as Quest;
    expect(applyDailyTwists([other], '2026-12-14')[0]).toBe(other);
  });
});
