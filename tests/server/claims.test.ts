import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);
type Claim = { questId: string; day: string; week: string; xp: number; kind: string; custom?: boolean };
const CATALOG = require('../../functions/questCatalog.json') as Record<string, number>;
const KEYS = Object.keys(CATALOG);
const { validateClaim, applyClaim, isoWeek, localDay, MAX_DAY_QUESTS, MAX_CUSTOM_DAY } = require('../../functions/claims.js') as {
  validateClaim: (input: unknown, now: number) => { ok: true; claim: Claim } | { ok: false; reason: string };
  applyClaim: (db: unknown, uid: string, claim: Claim, t: unknown) => Promise<{ ok: boolean; duplicate?: boolean; reason?: string; dayXp: number; week: string; weekXp: number }>;
  isoWeek: (day: string) => string;
  localDay: (ms: number, tz: number) => string;
  MAX_DAY_QUESTS: number;
  MAX_CUSTOM_DAY: number;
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
// A built-in quest ("Read 15 pages", 30 XP; a critical hit can make it 45).
const base: { questId: string; day: string; tz: number; xp: number; kind: string; lib?: string } = { questId: 'q1', day: '2026-12-02', tz: TZ, xp: 30, kind: 'checkin', lib: 'read-15-pages' };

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
    expect(validateClaim({ ...base, lib: 'Bad Key!' }, NOW)).toMatchObject({ ok: false, reason: 'bad-lib' });
    // A built-in quest is capped at its own XP × 1.5 (critical hit), never the 200 overall cap.
    const v = validateClaim({ ...base, xp: 99999 }, NOW);
    expect(v.ok && v.claim.xp).toBe(45);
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
    for (let i = 0; i < MAX_DAY_QUESTS; i++) await applyClaim(db, 'u1', claim({ questId: `q${i}`, xp: 10, lib: KEYS[i] }), 't');
    const over = await applyClaim(db, 'u1', claim({ questId: 'extra', xp: 10, lib: KEYS[MAX_DAY_QUESTS] }), 't');
    expect(over).toMatchObject({ ok: false, reason: 'daily-limit' });
    // Big built-in quests asking for 200 get their own cap (epic 135, hard 75...) until 3,000 would be passed.
    const big = [...KEYS].sort((a, b) => CATALOG[b] - CATALOG[a]);
    const db2 = fakeDb();
    let sum = 0;
    let i = 0;
    const capOf = (k: string) => Math.min(200, Math.round(CATALOG[k] * 1.5));
    for (; sum + capOf(big[i]) <= 3000; i++) {
      sum += capOf(big[i]);
      expect(await applyClaim(db2, 'u2', claim({ questId: `q${i}`, xp: 200, lib: big[i] }), 't')).toMatchObject({ ok: true, dayXp: sum });
    }
    expect(await applyClaim(db2, 'u2', claim({ questId: 'q99', xp: 200, lib: big[i] }), 't')).toMatchObject({ ok: false, reason: 'daily-limit', dayXp: sum });
  });

  it('a new week starts from zero; a late claim for last week leaves this week alone', async () => {
    const db = fakeDb();
    await applyClaim(db, 'u1', claim({ questId: 'a', day: '2026-12-01', xp: 40 }), 't');
    const monday = Date.UTC(2026, 11, 7, 10, 0);
    const v1 = validateClaim({ ...base, questId: 'b', day: '2026-12-07', xp: 20 }, monday);
    const v2 = validateClaim({ ...base, questId: 'c', day: '2026-12-06', xp: 30 }, monday);
    if (!v1.ok || !v2.ok) throw new Error('bad');
    expect(await applyClaim(db, 'u1', v1.claim, 't')).toMatchObject({ week: '2026-W50', weekXp: 20 });
    expect(await applyClaim(db, 'u1', v2.claim, 't')).toMatchObject({ week: '2026-W50', weekXp: 20 });
    expect(db.docs.get('ledger/u1')).toMatchObject({ totalXp: 90 });
  });

  it('keeps users apart', async () => {
    const db = fakeDb();
    await applyClaim(db, 'u1', claim(), 't');
    expect(await applyClaim(db, 'u2', claim(), 't')).toMatchObject({ duplicate: false });
  });
});

describe('custom quests on the server (master plan task 4)', () => {
  const custom = { questId: 'custom-1', day: '2026-12-02', tz: TZ, xp: 90, kind: 'check' };
  const ok = (input: unknown, at = NOW) => {
    const v = validateClaim(input, at);
    if (!v.ok) throw new Error(v.reason);
    return v.claim;
  };

  it('a claim without a library key is custom and worth exactly 5, whatever the phone says', () => {
    expect(ok(custom)).toMatchObject({ xp: 5, custom: true, questId: 'custom-1' });
    expect(ok({ ...custom, xp: 3 })).toMatchObject({ xp: 3 });
    // A made-up library key is custom too.
    expect(ok({ ...custom, lib: 'my-fake-epic-quest' })).toMatchObject({ xp: 5, custom: true });
  });

  it('two copies of the same library quest count once a day (delete and re-add does nothing)', async () => {
    const db = fakeDb();
    const a = await applyClaim(db, 'u1', ok({ ...base, questId: 'custom-111' }), 't');
    const b = await applyClaim(db, 'u1', ok({ ...base, questId: 'custom-222' }), 't');
    expect(a).toMatchObject({ duplicate: false, weekXp: 30 });
    expect(b).toMatchObject({ duplicate: true, weekXp: 30 });
  });

  it('at most MAX_CUSTOM_DAY custom quests count a day', async () => {
    const db = fakeDb();
    for (let i = 0; i < MAX_CUSTOM_DAY; i++) expect(await applyClaim(db, 'u1', ok({ ...custom, questId: `custom-${i}` }), 't')).toMatchObject({ ok: true, duplicate: false });
    expect(await applyClaim(db, 'u1', ok({ ...custom, questId: 'custom-x' }), 't')).toMatchObject({ ok: false, reason: 'custom-limit', weekXp: 5 * MAX_CUSTOM_DAY });
    // Built-in quests still count after that.
    expect(await applyClaim(db, 'u1', ok(base), 't')).toMatchObject({ ok: true, duplicate: false });
    // The next day the custom count starts again.
    const tomorrow = Date.UTC(2026, 11, 3, 10, 0);
    expect(await applyClaim(db, 'u1', ok({ ...custom, questId: 'custom-x', day: '2026-12-03' }, tomorrow), 't')).toMatchObject({ ok: true });
  });

  it('replays and tampered retries of one claim change nothing', async () => {
    const db = fakeDb();
    await applyClaim(db, 'u1', ok(custom), 't');
    for (const xp of [5, 90, 200]) expect(await applyClaim(db, 'u1', ok({ ...custom, xp }), 't')).toMatchObject({ duplicate: true, weekXp: 5 });
    // Same id with a library key added later: a different record, but capped at that quest's XP.
    const r = await applyClaim(db, 'u1', ok({ ...custom, lib: 'read-15-pages' }), 't');
    expect(r).toMatchObject({ duplicate: false, weekXp: 5 + 45 });
    expect(await applyClaim(db, 'u1', ok({ ...custom, lib: 'read-15-pages', questId: 'other' }), 't')).toMatchObject({ duplicate: true });
  });

  it('weekly library quests get their own weekly key', () => {
    expect(ok({ ...base, questId: 'w.2026-W49.q1' })).toMatchObject({ questId: 'w.2026-W49.lib.read-15-pages', period: '2026-W49' });
  });

  it('a weekly quest counts once a week, even when the phone sends it again on later days (2026-12-06)', async () => {
    const db = fakeDb();
    const wk = { ...base, questId: 'w.2026-W49.q1' };
    const tue = await applyClaim(db, 'u1', ok({ ...wk, day: '2026-12-01' }), 't');
    const wed = await applyClaim(db, 'u1', ok(wk), 't');
    const thu = await applyClaim(db, 'u1', ok({ ...wk, day: '2026-12-03' }, Date.UTC(2026, 11, 3, 10)), 't');
    expect(tue).toMatchObject({ duplicate: false, weekXp: 30 });
    expect(wed).toMatchObject({ duplicate: true, weekXp: 30 });
    expect(thu).toMatchObject({ duplicate: true, weekXp: 30 });
    // Custom weekly quests too.
    const c = { ...custom, questId: 'w.2026-W49.custom-1' };
    expect(await applyClaim(db, 'u1', ok(c), 't')).toMatchObject({ duplicate: false });
    expect(await applyClaim(db, 'u1', ok({ ...c, day: '2026-12-03' }, Date.UTC(2026, 11, 3, 10)), 't')).toMatchObject({ duplicate: true });
  });

  it('a weekly or monthly id must name the claim day’s own week or month', () => {
    expect(validateClaim({ ...base, questId: 'w.2026-W01.q1' }, NOW)).toMatchObject({ ok: false, reason: 'bad-period' });
    expect(validateClaim({ ...base, questId: 'm.2026-11.q1' }, NOW)).toMatchObject({ ok: false, reason: 'bad-period' });
    expect(ok({ ...base, questId: 'm.2026-12.q1' })).toMatchObject({ period: '2026-12', questId: 'm.2026-12.lib.read-15-pages' });
  });

  it('a monthly quest counts once a month', async () => {
    const db = fakeDb();
    const m = { ...base, questId: 'm.2026-12.q1' };
    expect(await applyClaim(db, 'u1', ok({ ...m, day: '2026-12-01' }), 't')).toMatchObject({ duplicate: false });
    expect(await applyClaim(db, 'u1', ok(m), 't')).toMatchObject({ duplicate: true });
  });
});
