import { describe, expect, it } from 'vitest';
import { reducer } from '../store/reducer';
import { createInitialState } from '../store/state';
import { weekKey } from './date';
import { boostsOf } from './boosts';
import { WEEKLY_PRIZES, asResult, countdown, localWeekEnd, lockMs, rankMoves, rankRows, weekStartMs, winsOf } from './weekly';

describe('weekly competition (app side)', () => {
  it('uses the same week lock as the server (Monday 12:00 UTC)', () => {
    expect(new Date(weekStartMs('2026-W49')).toISOString()).toBe('2026-11-30T00:00:00.000Z');
    expect(new Date(lockMs('2026-W49')).toISOString()).toBe('2026-12-07T12:00:00.000Z');
    expect(WEEKLY_PRIZES).toEqual({ 1: { xp: 100, boost: 'xp' }, 2: { xp: 50 }, 3: { xp: 25 } });
  });

  it('ranks by score, then who got there first', () => {
    const rows = rankRows([
      { uid: 'a', n: 4, at: 50 },
      { uid: 'b', n: 6, at: 90 },
      { uid: 'c', n: 4, at: 10 },
      { uid: 'd', n: 0, at: 0 },
    ]);
    expect(rows.map((r) => r.uid)).toEqual(['b', 'c', 'a', 'd']);
  });

  it('rank moves: up is positive, newcomers 0', () => {
    expect(rankMoves(['a', 'b', 'c'], ['c', 'a', 'b', 'd'])).toEqual({ c: 2, a: -1, b: -1, d: 0 });
  });

  it('countdown and local week end', () => {
    expect(countdown(2 * 86400000 + 4 * 3600000 + 59000)).toBe('2d 4h');
    expect(countdown(5 * 3600000 + 12 * 60000)).toBe('5h 12m');
    expect(countdown(-5)).toBe('0m');
    const end = localWeekEnd(new Date(2026, 11, 3, 15, 0)); // Thursday
    expect([end.getDay(), end.getDate(), end.getHours()]).toEqual([1, 7, 0]);
    expect(localWeekEnd(new Date(2026, 11, 7, 0, 30)).getDate()).toBe(14); // Monday rolls to next Monday
  });

  it('reads results safely; the prize always comes from our own table', () => {
    expect(asResult('2026-W48', { place: 1, n: 9, of: 4, prize: { xp: 99999 }, top: [{ uid: 'a', n: 9 }, 'junk'] })).toEqual({
      week: '2026-W48',
      place: 1,
      n: 9,
      of: 4,
      prize: WEEKLY_PRIZES[1],
      top: [{ uid: 'a', n: 9 }],
    });
    expect(asResult('2026-W48', { place: 2, n: 3, of: 3, prize: null, top: [] })?.prize).toBeNull();
    expect(asResult('bad', { place: 1, n: 1, of: 1 })).toBeNull();
    expect(asResult('2026-W48', { place: -1, n: 1, of: 1 })).toBeNull();
  });
});

describe('collecting a weekly prize', () => {
  it('pays once per finished week, 1st gets an XP boost', () => {
    const s = createInitialState();
    const a = reducer(s, { type: 'CLAIM_WEEKLY_PRIZE', week: '2026-W40', place: 1 });
    expect((a.bonusXp ?? 0) - (s.bonusXp ?? 0)).toBe(100);
    expect(boostsOf(a).xp - boostsOf(s).xp).toBe(1);
    expect(winsOf(a)).toBe(1);
    expect(reducer(a, { type: 'CLAIM_WEEKLY_PRIZE', week: '2026-W40', place: 1 })).toBe(a);
    const b = reducer(a, { type: 'CLAIM_WEEKLY_PRIZE', week: '2026-W41', place: 3 });
    expect((b.bonusXp ?? 0) - (a.bonusXp ?? 0)).toBe(25);
    expect(boostsOf(b).xp).toBe(boostsOf(a).xp);
  });

  it('refuses this week, future weeks, junk weeks and places without a prize', () => {
    const s = createInitialState();
    expect(reducer(s, { type: 'CLAIM_WEEKLY_PRIZE', week: weekKey(), place: 1 })).toBe(s);
    expect(reducer(s, { type: 'CLAIM_WEEKLY_PRIZE', week: '2099-W01', place: 1 })).toBe(s);
    expect(reducer(s, { type: 'CLAIM_WEEKLY_PRIZE', week: 'x', place: 1 })).toBe(s);
    expect(reducer(s, { type: 'CLAIM_WEEKLY_PRIZE', week: '2026-W40', place: 4 })).toBe(s);
  });
});
