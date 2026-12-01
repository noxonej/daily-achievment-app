import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);
type Claim = { questId: string; day: string; week: string; xp: number; kind: string };
const { validateClaim, applyClaim, isoWeek, localDay, MAX_DAY_QUESTS } = require('../../functions/claims.js') as {
  validateClaim: (input: unknown, now: number) => { ok: true; claim: Claim } | { ok: false; reason: string };
  applyClaim: (db: unknown, uid: string, claim: Claim, t: unknown) => Promise<{ ok: boolean; duplicate?: boolean; reason?: string; dayXp: number; week: string; weekXp: number }>;
  isoWeek: (day: string) => string;
  localDay: (ms: number, tz: number) => string;
  MAX_DAY_QUESTS: number;
};

/** In-memory Firestore with transactions (enough for claims.js). */
function fakeDb() {
  const docs = new Map<string, Record<string, unknown>>();
  const ref = (path: string) => ({ path });
  return {
    docs,
    doc: ref,
    async runTransaction<T>(fn: (tx: unknown) => Promise<T>): Promise<T> {
      const writes: Array<[string, Record<string, unknown>, boolean]> = [];
      const tx = {
        get: async (r: { path: string }) => ({ exists: docs.has(r.path), data: () => docs.get(r.path) }),
        set: (r: { path: string }, v: Record<string, unknown>, o?: { merge?: boolean }) => void writes.push([r.path, v, !!o?.merge]),
      };
      const out = await fn(tx);
      for (const [p, v, merge] of writes) docs.set(p, merge ? { ...(docs.get(p) ?? {}), ...v } : v);
      return out;
    },
  };
}

// 2 Dec 2026, 12:00 in Vilnius (UTC+2 → getTimezoneOffset() = -120).
const NOW = Date.UTC(2026, 11, 2, 10, 0);
const TZ = -120;
const base = { questId: 'q1', day: '2026-12-02', tz: TZ, xp: 30, kind: 'checkin' };

describe('claim checks', () => {
  it('uses the same day and week keys as the app', () => {
    expect(localDay(NOW, TZ)).toBe('2026-12-02');
    // 23:30 UTC on 1 Dec is already 2 Dec in Vilnius.
    expect(localDay(Date.UTC(2026, 11, 1, 23, 30), TZ)).toBe('2026-12-02');
    expect(isoWeek('2026-12-02')).toBe('2026-W49');
    expect(isoWeek('2027-01-01')).toBe('2026-W53');
  });

  it('accepts today and yesterday, refuses the future and older days', () => {
    expect(validateClaim(base, NOW).ok).toBe(true);
    expect(validateClaim({ ...base, day: '2026-12-01' }, NOW).ok).toBe(true);
    expect(validateClaim({ ...base, day: '2026-12-03' }, NOW)).toMatchObject({ ok: false, reason: 'future' });
    expect(validateClaim({ ...base, day: '2026-11-30' }, NOW)).toMatchObject({ ok: false, reason: 'too-old' });
  });

  it('refuses junk and caps one quest’s XP', () => {
    expect(validateClaim({ ...base, questId: '../x' }, NOW).ok).toBe(false);
    expect(validateClaim({ ...base, tz: 5000 }, NOW).ok).toBe(false);
    expect(validateClaim({ ...base, kind: 'hack' }, NOW).ok).toBe(false);
    expect(validateClaim({ ...base, xp: -5 }, NOW).ok).toBe(false);
    expect(validateClaim(null, NOW).ok).toBe(false);
    const v = validateClaim({ ...base, xp: 99999 }, NOW);
    expect(v.ok && v.claim.xp).toBe(200);
  });
});

describe('applying claims', () => {
  const claim = (over: Partial<typeof base> = {}) => {
    const v = validateClaim({ ...base, ...over }, NOW);
    if (!v.ok) throw new Error(v.reason);
    return v.claim;
  };

  it('counts a quest once a day, however often it is sent', async () => {
    const db = fakeDb();
    const a = await applyClaim(db, 'u1', claim(), 't');
    const b = await applyClaim(db, 'u1', claim(), 't');
    const c = await applyClaim(db, 'u1', claim({ xp: 90 }), 't');
    expect(a).toMatchObject({ ok: true, duplicate: false, weekXp: 30 });
    expect(b).toMatchObject({ ok: true, duplicate: true, weekXp: 30 });
    expect(c).toMatchObject({ duplicate: true, weekXp: 30 });
    expect(db.docs.get('ledger/u1')).toMatchObject({ week: '2026-W49', weekXp: 30, totalXp: 30 });
  });

  it('the same quest can be claimed again the next day', async () => {
    const db = fakeDb();
    await applyClaim(db, 'u1', claim({ day: '2026-12-01' }), 't');
    const r = await applyClaim(db, 'u1', claim(), 't');
    expect(r).toMatchObject({ ok: true, duplicate: false, weekXp: 60 });
  });

  it('stops at the daily limits', async () => {
    const db = fakeDb();
    for (let i = 0; i < MAX_DAY_QUESTS; i++) await applyClaim(db, 'u1', claim({ questId: `q${i}`, xp: 10 }), 't');
    const over = await applyClaim(db, 'u1', claim({ questId: 'extra', xp: 10 }), 't');
    expect(over).toMatchObject({ ok: false, reason: 'daily-limit' });
    const db2 = fakeDb();
    for (let i = 0; i < 15; i++) await applyClaim(db2, 'u2', claim({ questId: `q${i}`, xp: 200 }), 't');
    expect(await applyClaim(db2, 'u2', claim({ questId: 'q99', xp: 200 }), 't')).toMatchObject({ ok: false, reason: 'daily-limit', dayXp: 3000 });
  });

  it('a new week starts from zero; a late claim for last week leaves this week alone', async () => {
    const db = fakeDb();
    await applyClaim(db, 'u1', claim({ questId: 'a', day: '2026-12-01', xp: 50 }), 't');
    const monday = Date.UTC(2026, 11, 7, 10, 0);
    const v1 = validateClaim({ ...base, questId: 'b', day: '2026-12-07', xp: 20 }, monday);
    const v2 = validateClaim({ ...base, questId: 'c', day: '2026-12-06', xp: 40 }, monday);
    if (!v1.ok || !v2.ok) throw new Error('bad');
    expect(await applyClaim(db, 'u1', v1.claim, 't')).toMatchObject({ week: '2026-W50', weekXp: 20 });
    expect(await applyClaim(db, 'u1', v2.claim, 't')).toMatchObject({ week: '2026-W50', weekXp: 20 });
    expect(db.docs.get('ledger/u1')).toMatchObject({ totalXp: 110 });
  });

  it('keeps users apart', async () => {
    const db = fakeDb();
    await applyClaim(db, 'u1', claim(), 't');
    expect(await applyClaim(db, 'u2', claim(), 't')).toMatchObject({ duplicate: false });
  });
});
