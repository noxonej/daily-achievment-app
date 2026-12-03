import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);
type Claim = { questId: string; day: string; week: string; xp: number; kind: string; custom?: boolean };
type Player = { uid: string; n: number; at: number };
const W = require('../../functions/weekly.js') as {
  weekStartMs: (w: string) => number;
  lockMs: (w: string) => number;
  rankCircle: (p: Player[]) => Player[];
  circleResult: (uid: string, p: Player[]) => { place: number; n: number; of: number; prize: { xp: number; boost?: string } | null; top: Array<{ uid: string; n: number }> };
  lastLockedWeek: (now: number, isoWeek: (d: string) => string) => string;
  freezeWeek: (db: unknown, week: string, t: unknown) => Promise<{ week: string; players: number; written: number }>;
};
const C = require('../../functions/claims.js') as {
  validateClaim: (input: unknown, now: number) => { ok: true; claim: Claim } | { ok: false; reason: string };
  applyClaim: (db: unknown, uid: string, claim: Claim, t: unknown, now?: number) => Promise<{ ok: boolean; duplicate?: boolean; weekQuests?: number }>;
  isoWeek: (day: string) => string;
};

/** In-memory Firestore: docs, transactions and collection listing (enough for claims.js + weekly.js). */
function fakeDb() {
  const docs = new Map<string, Record<string, unknown>>();
  const snap = (path: string) => ({ id: path.split('/').pop()!, exists: docs.has(path), data: () => docs.get(path), get: (k: string) => docs.get(path)?.[k] });
  return {
    docs,
    doc: (path: string) => ({ path, get: async () => snap(path), set: async (v: Record<string, unknown>) => void docs.set(path, v) }),
    collection: (path: string) => ({
      get: async () => {
        const kids = [...docs.keys()].filter((k) => k.startsWith(path + '/') && !k.slice(path.length + 1).includes('/'));
        return { forEach: (fn: (d: ReturnType<typeof snap>) => void) => kids.forEach((k) => fn(snap(k))) };
      },
    }),
    async runTransaction<T>(fn: (tx: unknown) => Promise<T>): Promise<T> {
      const writes: Array<[string, Record<string, unknown>, boolean]> = [];
      const tx = {
        get: async (r: { path: string }) => snap(r.path),
        set: (r: { path: string }, v: Record<string, unknown>, o?: { merge?: boolean }) => void writes.push([r.path, v, !!o?.merge]),
      };
      const out = await fn(tx);
      for (const [p, v, merge] of writes) docs.set(p, merge ? { ...(docs.get(p) ?? {}), ...v } : v);
      return out;
    },
  };
}

const TZ = -120; // Vilnius in winter
const NOW = Date.UTC(2026, 11, 2, 10, 0); // Wed 2 Dec 2026, week 2026-W49
const claim = (questId: string, lib?: string, day = '2026-12-02', now = NOW) => {
  const v = C.validateClaim({ questId, day, tz: TZ, xp: 30, kind: 'check', lib }, now);
  if (!v.ok) throw new Error(v.reason);
  return v.claim;
};

describe('weekly competition: time', () => {
  it('weeks start Monday 00:00 UTC and lock the next Monday 12:00 UTC', () => {
    expect(new Date(W.weekStartMs('2026-W49')).toISOString()).toBe('2026-11-30T00:00:00.000Z');
    expect(new Date(W.lockMs('2026-W49')).toISOString()).toBe('2026-12-07T12:00:00.000Z');
    expect(new Date(W.weekStartMs('2026-W53')).toISOString()).toBe('2026-12-28T00:00:00.000Z');
    expect(new Date(W.weekStartMs('2027-W01')).toISOString()).toBe('2027-01-04T00:00:00.000Z');
    expect(Number.isNaN(W.weekStartMs('junk'))).toBe(true);
  });

  it('the Monday job freezes the week that just ended', () => {
    expect(W.lastLockedWeek(Date.UTC(2026, 11, 7, 12, 10), C.isoWeek)).toBe('2026-W49');
    expect(W.lastLockedWeek(Date.UTC(2027, 0, 4, 12, 10), C.isoWeek)).toBe('2026-W53');
  });

  it('Sunday 23:59 in the last time zone (UTC-12) is still before the lock', () => {
    const lastSunday = Date.UTC(2026, 11, 6, 23, 59) + 12 * 3600000;
    expect(lastSunday).toBeLessThan(W.lockMs('2026-W49'));
  });
});

describe('weekly competition: scores', () => {
  it('one valid quest = one point; duplicates, refused claims and late claims add nothing', async () => {
    const db = fakeDb();
    const path = 'weekly/2026-W49/players/u1';
    expect((await C.applyClaim(db, 'u1', claim('q1', 'read-15-pages'), 't', NOW)).weekQuests).toBe(1);
    await C.applyClaim(db, 'u1', claim('q1', 'read-15-pages'), 't', NOW); // same quest again
    expect(db.docs.get(path)).toMatchObject({ n: 1 });
    await C.applyClaim(db, 'u1', claim('c1'), 't', NOW + 1000); // a custom quest counts too
    expect(db.docs.get(path)).toMatchObject({ n: 2, at: NOW + 1000 });
    // Sunday's quest sent on Monday morning (before the lock) still counts for that week.
    const monday = Date.UTC(2026, 11, 7, 7, 0);
    await C.applyClaim(db, 'u1', claim('c2', undefined, '2026-12-06', monday), 't', monday);
    expect(db.docs.get(path)).toMatchObject({ n: 3 });
    // After the lock: XP may still count, the finished week doesn't move.
    const late = W.lockMs('2026-W49') + 1;
    const r = await C.applyClaim(db, 'u1', { ...claim('c3', undefined, '2026-12-06', monday) }, 't', late);
    expect(r.ok).toBe(true);
    expect(r.weekQuests).toBeUndefined();
    expect(db.docs.get(path)).toMatchObject({ n: 3 });
  });
});

describe('weekly competition: ranking and prizes', () => {
  const p = (uid: string, n: number, at = 0): Player => ({ uid, n, at });

  it('ranks by quests, then who got there first; 0 quests are not ranked', () => {
    expect(W.rankCircle([p('a', 5, 20), p('b', 9), p('c', 5, 10), p('d', 0)]).map((x) => x.uid)).toEqual(['b', 'c', 'a']);
  });

  it('prizes: 1st 100 XP + XP boost, 2nd 50, 3rd 25', () => {
    const circle = [p('a', 12), p('b', 9), p('c', 7), p('d', 6)];
    expect(W.circleResult('a', circle)).toMatchObject({ place: 1, n: 12, of: 4, prize: { xp: 100, boost: 'xp' } });
    expect(W.circleResult('b', circle).prize).toEqual({ xp: 50 });
    expect(W.circleResult('c', circle).prize).toEqual({ xp: 25 });
    expect(W.circleResult('d', circle)).toMatchObject({ place: 4, prize: null });
    expect(W.circleResult('a', circle).top.map((x) => x.uid)).toEqual(['a', 'b', 'c']);
  });

  it('no prize against fake or empty friends, or with too few quests yourself', () => {
    // only 2 real players
    expect(W.circleResult('a', [p('a', 20), p('b', 5), p('c', 1)]).prize).toBeNull();
    // winner with only 4 quests
    expect(W.circleResult('a', [p('a', 4), p('b', 3), p('c', 3)]).prize).toBeNull();
    // didn't play at all
    expect(W.circleResult('z', [p('a', 9), p('b', 9), p('c', 9)])).toMatchObject({ place: 0, prize: null });
  });

  it('freezes each circle once; removing a friend later changes nothing', async () => {
    const db = fakeDb();
    const wk = '2026-W49';
    for (const [uid, n, at] of [['a', 10, 1], ['b', 12, 2], ['c', 6, 3], ['x', 50, 4]] as const) db.docs.set(`weekly/${wk}/players/${uid}`, { n, at });
    for (const [u, f] of [['a', 'b'], ['b', 'a'], ['a', 'c'], ['c', 'a'], ['b', 'c'], ['c', 'b']]) db.docs.set(`friends/${u}/list/${f}`, { at: 1 });
    const out = await W.freezeWeek(db, wk, 't');
    expect(out).toMatchObject({ players: 4, written: 4 });
    expect(db.docs.get(`results/b/weeks/${wk}`)).toMatchObject({ place: 1, prize: { xp: 100 } });
    expect(db.docs.get(`results/a/weeks/${wk}`)).toMatchObject({ place: 2, prize: { xp: 50 } });
    // x has no friends: ranked alone, no prize
    expect(db.docs.get(`results/x/weeks/${wk}`)).toMatchObject({ place: 1, of: 1, prize: null });
    db.docs.delete('friends/a/list/b');
    expect((await W.freezeWeek(db, wk, 't')).written).toBe(0);
    expect(db.docs.get(`results/a/weeks/${wk}`)).toMatchObject({ place: 2 });
  });
});
