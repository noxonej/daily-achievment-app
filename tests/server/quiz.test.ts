import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);
type Claim = { day: string; perfect: boolean };
type Rec = { duplicate: boolean; fin: string[]; streak: number; best: number; perfect: number; total: number };
const { validateQuizDay, addQuizDay, applyQuizDay, streakAt } = require('../../functions/quiz.js') as {
  validateQuizDay: (input: unknown, now: number) => { ok: true; claim: Claim } | { ok: false; reason: string };
  addQuizDay: (rec: unknown, claim: Claim) => Rec;
  applyQuizDay: (db: unknown, uid: string, claim: Claim, t: unknown) => Promise<{ ok: boolean; duplicate: boolean; streak: number; best: number }>;
  streakAt: (fin: string[], end: string) => number;
};

function fakeDb() {
  const docs = new Map<string, Record<string, unknown>>();
  return {
    docs,
    doc: (path: string) => ({ path }),
    async runTransaction<T>(fn: (tx: unknown) => Promise<T>): Promise<T> {
      const writes: Array<[string, Record<string, unknown>]> = [];
      const tx = {
        get: async (r: { path: string }) => ({ exists: docs.has(r.path), data: () => docs.get(r.path) }),
        set: (r: { path: string }, v: Record<string, unknown>) => void writes.push([r.path, v]),
      };
      const out = await fn(tx);
      for (const [p, v] of writes) docs.set(p, v);
      return out;
    },
  };
}

// Wed 9 Dec 2026, 20:00 in Vilnius (UTC+2).
const NOW = Date.UTC(2026, 11, 9, 18, 0);
const TZ = -120;

describe('Daily 5 server count (functions/quiz.js)', () => {
  it('accepts today and yesterday only, and checks every field', () => {
    expect(validateQuizDay({ day: '2026-12-09', tz: TZ, right: 5 }, NOW)).toEqual({ ok: true, claim: { day: '2026-12-09', perfect: true } });
    expect(validateQuizDay({ day: '2026-12-08', tz: TZ, right: 3 }, NOW)).toMatchObject({ ok: true });
    expect(validateQuizDay({ day: '2026-12-07', tz: TZ, right: 3 }, NOW)).toEqual({ ok: false, reason: 'too-old' });
    expect(validateQuizDay({ day: '2026-12-10', tz: TZ, right: 3 }, NOW)).toEqual({ ok: false, reason: 'future' });
    expect(validateQuizDay({ day: '2026-12-09', tz: TZ, right: 6 }, NOW)).toEqual({ ok: false, reason: 'bad-right' });
    expect(validateQuizDay({ day: '9 Dec', tz: TZ, right: 1 }, NOW)).toEqual({ ok: false, reason: 'bad-day' });
    expect(validateQuizDay({ day: '2026-12-09', tz: 9999, right: 1 }, NOW)).toEqual({ ok: false, reason: 'bad-tz' });
    expect(validateQuizDay(null, NOW)).toMatchObject({ ok: false });
  });

  it('counts days in a row; a missed weekend keeps it, a missed weekday breaks it', () => {
    // Thu 3, Fri 4, (weekend off), Mon 7, Tue 8 → 4 in a row.
    expect(streakAt(['2026-12-03', '2026-12-04', '2026-12-07', '2026-12-08'], '2026-12-08')).toBe(4);
    // Missed Monday 7 → only Tuesday counts.
    expect(streakAt(['2026-12-03', '2026-12-04', '2026-12-08'], '2026-12-08')).toBe(1);
  });

  it('a day counts once, the best streak never drops, and perfect days add up', () => {
    let rec: Rec | null = null;
    rec = addQuizDay(rec, { day: '2026-12-08', perfect: true });
    rec = addQuizDay(rec, { day: '2026-12-09', perfect: false });
    expect(rec).toMatchObject({ duplicate: false, streak: 2, best: 2, perfect: 1, total: 2 });
    const again = addQuizDay(rec, { day: '2026-12-09', perfect: true });
    expect(again).toMatchObject({ duplicate: true, streak: 2, best: 2, perfect: 1, total: 2 });
    // A gap on a weekday resets the streak but not the best.
    const later = addQuizDay(rec, { day: '2026-12-15', perfect: false });
    expect(later).toMatchObject({ streak: 1, best: 2 });
  });

  it('60 days in a row on the server unlocks the 60 count, and a sent-twice day changes nothing', async () => {
    const db = fakeDb();
    let last = { best: 0, streak: 0 };
    for (let i = 0; i < 60; i++) {
      const d = new Date(Date.UTC(2026, 9, 1 + i)).toISOString().slice(0, 10);
      last = await applyQuizDay(db, 'u1', { day: d, perfect: false }, 't');
    }
    expect(last).toMatchObject({ streak: 60, best: 60 });
    const dup = await applyQuizDay(db, 'u1', { day: '2026-11-29', perfect: true }, 't');
    expect(dup).toMatchObject({ duplicate: true, best: 60 });
    expect((db.docs.get('quiz/u1') as { total: number }).total).toBe(60);
  });
});
