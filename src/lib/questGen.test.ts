import { describe, expect, it, vi, afterEach } from 'vitest';
import { CATS, DAILY_POOL, PERIOD_POOL, poolQuest, type QCat } from '../data/questPool';
import { CAT_WEEK, DAILY_COUNT, catRun, catWeek, DONE_REST, OFFER_REST, fitTier, tx, genAsks, genQuest, levelCap, pickDaily, pickPeriod, relabel, type GenHistory } from './questGen';
import { addDaysToKey, todayKey, weekKey } from './date';
import { reducer } from '../store/reducer';
import { createInitialState } from '../store/state';
import type { AppState, Quest } from './types';
import { builtInXpTable, libKey } from './questCatalog';
import { claimsFor } from './claims';
import { verifyRuleFor } from './verify';
import { sameAsHabit } from './questSwap';
import { buildDefaultQuests } from '../data/defaultQuests';
import { computeDerivedStats } from './stats';
import { dayTags, periodProgress } from './questTrack';
import { daysOfPeriod } from '../store/genSlice';

const DAY = '2026-12-07';

describe('the challenge pool', () => {
  it('has unique ids, both languages, and sensible amounts', () => {
    const ids = new Set<string>();
    for (const q of [...DAILY_POOL, ...PERIOD_POOL]) {
      expect(ids.has(q.id), q.id).toBe(false);
      ids.add(q.id);
      for (const t of [q.title, q.what]) {
        expect(t[0].trim().length, q.id).toBeGreaterThan(3);
        expect(t[1].trim().length, q.id).toBeGreaterThan(3);
      }
      expect(q.tiers.length).toBeGreaterThan(0);
      const n = 'n' in q ? q.n : undefined;
      if (n) for (let i = 1; i < 4; i++) expect(n[i], q.id).toBeGreaterThanOrEqual(n[i - 1]);
      // A quest with amounts says the amount in its title (or text), and one without doesn't.
      const says = `${q.title[0]} ${q.what[0]}`.includes('{n}');
      if (q.tiers.length > 1) expect(says, q.id).toBe(true);
      if (!n) expect(says, q.id).toBe(false);
    }
  });

  it('has plenty of genuinely different quests in every category', () => {
    for (const c of CATS) {
      const qs = DAILY_POOL.filter((q) => q.cat === c);
      expect(qs.length, c).toBeGreaterThanOrEqual(14);
      expect(new Set(qs.map((q) => q.fam)).size, c).toBeGreaterThanOrEqual(12);
      expect(PERIOD_POOL.filter((q) => q.cat === c && q.per === 'week').length, c).toBeGreaterThanOrEqual(1);
    }
    expect(DAILY_POOL.length).toBeGreaterThanOrEqual(90);
  });

  it('keeps amounts safe', () => {
    const max = (id: string) => poolQuest(id)!.n![3];
    expect(max('fit-pushups')).toBeLessThanOrEqual(60);
    expect(max('fit-plank')).toBeLessThanOrEqual(120);
    expect(max('hea-water')).toBeLessThanOrEqual(12);
    expect(max('fit-workout')).toBeLessThanOrEqual(60);
  });

  it('every generated quest has a key the server knows, per tier', () => {
    const t = builtInXpTable();
    for (const q of DAILY_POOL) for (const tier of q.tiers) expect(t[`g-${q.id}-${tier}`], q.id).toBeGreaterThan(0);
    for (const q of PERIOD_POOL) for (const tier of q.tiers) expect(t[`g${q.per === 'week' ? 'w' : 'm'}-${q.id}-${tier}`], q.id).toBeGreaterThan(0);
  });
});

/** Runs the generator for `days` days, finishing everything offered when `finish` is true. */
function simulate(days: number, opts: { level?: number; fav?: QCat; finish?: boolean; habits?: string[] } = {}) {
  const history: GenHistory = { offers: {}, done: {} };
  const out: Array<{ day: string; picks: ReturnType<typeof pickDaily> }> = [];
  for (let i = 0; i < days; i++) {
    const day = addDaysToKey(DAY, i);
    const picks = pickDaily({ day, level: opts.level ?? 12, fav: opts.fav, history, habits: opts.habits ?? [], seed: 'user-a' });
    history.offers[day] = picks.map((p) => p.id);
    if (opts.finish) history.done[day] = picks.map((p) => p.id);
    out.push({ day, picks });
  }
  return out;
}

describe('daily generation', () => {
  it('gives a full set every day, all from different categories and activities', () => {
    for (const { picks } of simulate(120, { finish: true })) {
      expect(picks.length).toBe(DAILY_COUNT);
      expect(new Set(picks.map((p) => poolQuest(p.id)!.cat)).size).toBe(DAILY_COUNT);
      expect(new Set(picks.map((p) => poolQuest(p.id)!.fam)).size).toBe(DAILY_COUNT);
    }
  });

  it('is the same for the same day and history (so a reload never changes it)', () => {
    const a = pickDaily({ day: DAY, level: 5, history: { offers: {}, done: {} }, habits: [], seed: 's' });
    const b = pickDaily({ day: DAY, level: 5, history: { offers: {}, done: {} }, habits: [], seed: 's' });
    expect(a).toEqual(b);
  });

  it('never repeats a quest within its rest days, and never the same activity two days running', () => {
    const days = simulate(90, { finish: true });
    const last = new Map<string, number>();
    days.forEach(({ picks }, i) => {
      for (const p of picks) {
        const prev = last.get(p.id);
        if (prev !== undefined) expect(i - prev, p.id).toBeGreaterThan(Math.max(OFFER_REST, DONE_REST));
        last.set(p.id, i);
      }
      if (i > 0) {
        const yFams = new Set(days[i - 1].picks.map((p) => poolQuest(p.id)!.fam));
        for (const p of picks) expect(yFams.has(poolQuest(p.id)!.fam), `${days[i].day} ${p.id}`).toBe(false);
      }
    });
  });

  it('a favourite is a boost, not a daily lock: often, but never 3 days running or more than its weekly cap', () => {
    const days = simulate(60, { fav: 'finance', finish: true });
    const has = days.map(({ picks }) => picks.some((p) => poolQuest(p.id)!.cat === 'finance'));
    // Before (2026-12-08) Favourite = Finance gave money 60 of 60 days. Money's cap is 3 of 7 since 2026-12-16.
    expect(has.filter(Boolean).length).toBeGreaterThanOrEqual(22);
    expect(has.filter(Boolean).length).toBeLessThanOrEqual(27);
    for (let i = 2; i < has.length; i++) expect(has[i] && has[i - 1] && has[i - 2], days[i].day).toBe(false);
    for (let i = 6; i < has.length; i++) expect(has.slice(i - 6, i + 1).filter(Boolean).length).toBeLessThanOrEqual(catWeek('finance'));
    // Each finance quest is a different activity from the last one.
    const ids = days.map(({ picks }) => picks.find((p) => poolQuest(p.id)!.cat === 'finance')?.id).filter(Boolean);
    expect(new Set(ids).size).toBeGreaterThanOrEqual(12);
  });

  it('money comes up less and social more than the other categories (2026-12-16)', () => {
    for (const seed of ['user-a', 'user-b', 'user-c']) {
      const history: GenHistory = { offers: {}, done: {} };
      const days: Record<string, number> = {};
      for (let i = 0; i < 60; i++) {
        const day = addDaysToKey(DAY, i);
        const picks = pickDaily({ day, level: 12, history, habits: [], seed });
        history.offers[day] = picks.map((p) => p.id);
        history.done[day] = picks.map((p) => p.id);
        for (const p of picks) days[poolQuest(p.id)!.cat] = (days[poolQuest(p.id)!.cat] ?? 0) + 1;
      }
      const others = CATS.filter((c) => c !== 'finance' && c !== 'social').map((c) => days[c] ?? 0);
      expect(days.finance, seed).toBeLessThanOrEqual(26);
      expect(days.social, seed).toBeGreaterThan(Math.max(...others));
    }
  });

  it('the money pool is big and varied enough for a 14-day no-repeat (50+ quests, many kinds)', () => {
    const money = DAILY_POOL.filter((q) => q.cat === 'finance');
    expect(money.length).toBeGreaterThanOrEqual(50);
    expect(new Set(money.map((q) => q.proof.k)).size).toBeGreaterThanOrEqual(4);
    const days = simulate(56, { fav: 'finance', finish: true });
    const ids = days.flatMap(({ picks }, i) => picks.filter((p) => poolQuest(p.id)!.cat === 'finance').map((p) => ({ i, id: p.id })));
    for (const a of ids) for (const b of ids) if (a !== b && a.id === b.id) expect(Math.abs(a.i - b.i), a.id).toBeGreaterThanOrEqual(14);
  });

  it('every category obeys its caps (default: at most 2 days in a row and 4 of any 7)', () => {
    expect(catRun('fitness')).toBe(2);
    expect(catWeek('fitness')).toBe(CAT_WEEK);
    for (const fav of [undefined, ...CATS]) {
      const days = simulate(60, { fav, finish: true });
      for (const cat of CATS) {
        const has = days.map(({ picks }) => picks.some((p) => poolQuest(p.id)!.cat === cat));
        const run = catRun(cat);
        for (let i = run; i < has.length; i++) expect(has.slice(i - run, i + 1).every(Boolean), `${fav} ${cat} ${days[i].day}`).toBe(false);
        for (let i = 6; i < has.length; i++) expect(has.slice(i - 6, i + 1).filter(Boolean).length, `${fav} ${cat}`).toBeLessThanOrEqual(catWeek(cat));
      }
    }
  });

  it('the starter quests hide only the challenges that are the same activity (cold shower stays)', () => {
    const starters = buildDefaultQuests().filter((q) => q.frequency === 'daily').map((q) => q.title);
    const hidden = DAILY_POOL.filter((q) => starters.some((h) => sameAsHabit(h, tx(q.title, 'en', q.n?.[q.tiers[0]])))).map((q) => q.id);
    // Before (2026-12-08) 16 of 93 were hidden, e.g. "Drink 2L of water" hid the cold shower.
    expect(hidden.length).toBeLessThanOrEqual(5);
    for (const id of ['dis-cold', 'dis-sugar', 'dis-bed', 'fin-track', 'fin-earn', 'pro-wins', 'edu-video', 'hea-breathe', 'hea-breakfast', 'fin-compound']) expect(hidden, id).not.toContain(id);
    for (const id of ['hea-water', 'edu-pages']) expect(hidden, id).toContain(id);
    // And over two months every non-hidden challenge can come up.
    const seen = new Set(simulate(120, { habits: starters, finish: true }).flatMap(({ picks }) => picks.map((p) => p.id)));
    expect(seen.has('dis-cold')).toBe(true);
  });

  it('categories rotate: every category shows up within a week', () => {
    const days = simulate(7, { finish: true });
    const seen = new Set(days.flatMap(({ picks }) => picks.map((p) => poolQuest(p.id)!.cat)));
    expect(seen.size).toBe(CATS.length);
  });

  it('beginners never get Hard or Advanced, even after lots of quests', () => {
    for (const { picks } of simulate(60, { level: 1, finish: true })) for (const p of picks) expect(p.tier).toBeLessThanOrEqual(1);
    expect(levelCap(1)).toBe(1);
    expect(levelCap(10)).toBe(3);
  });

  it('difficulty grows with experience, and one slot a day stays easy', () => {
    const days = simulate(60, { level: 30, finish: true });
    // Quests that have harder tiers (most social quests are one easy step and can't grow).
    const late = days.slice(40).flatMap(({ picks }) => picks.slice(0, -1).filter((p) => poolQuest(p.id)!.tiers.length > 1).map((p) => p.tier));
    expect(late.filter((t) => t >= 2).length).toBeGreaterThan(late.length / 3);
    // The last slot is Easy or a recovery quest (a recovery quest may only come at Medium, e.g. hea-break).
    for (const { picks } of days) {
      const last = picks[picks.length - 1];
      expect(last.tier === 0 || !!poolQuest(last.id)?.recovery, last.id).toBe(true);
    }
    // A new player's first day is easy to medium.
    expect(simulate(1, { level: 30 })[0].picks.every((p) => p.tier <= 1)).toBe(true);
  });

  it("doesn't double your own habits", () => {
    for (const { picks } of simulate(40, { habits: ['Read 15 pages', 'Do 50 push-ups', 'Drink 2L of water'], finish: true })) {
      expect(picks.map((p) => p.id)).not.toContain('fit-pushups');
      expect(picks.map((p) => p.id)).not.toContain('edu-pages');
    }
  });

  it('always fills the day, even when almost everything is excluded', () => {
    const keep = ['fit-walk', 'edu-curious', 'hea-teeth'];
    const picks = pickDaily({ day: DAY, level: 3, history: { offers: {}, done: {} }, habits: [], exclude: DAILY_POOL.map((q) => q.id).filter((id) => !keep.includes(id)) });
    expect(picks.map((p) => p.id).sort()).toEqual([...keep].sort());
  });

  it('a tier is always one the quest has', () => {
    expect(fitTier([1], 3)).toBe(1);
    expect(fitTier([1, 2], 0)).toBe(1);
    expect(fitTier([0, 1, 2, 3], 2)).toBe(2);
  });
});

describe('weekly and monthly generation', () => {
  it('two weekly challenges from different categories, one monthly; the favourite comes first', () => {
    const w = pickPeriod({ key: '2026-W50', per: 'week', level: 8, fav: 'education', recent: [], activeDays30: 10 });
    expect(w.length).toBe(2);
    expect(poolQuest(w[0].id)).toBeUndefined();
    const cats = w.map((p) => PERIOD_POOL.find((q) => q.id === p.id)!.cat);
    expect(cats[0]).toBe('education');
    expect(new Set(cats).size).toBe(2);
    const m = pickPeriod({ key: '2026-12', per: 'month', level: 8, recent: [], activeDays30: 10 });
    expect(m.length).toBe(1);
    expect(PERIOD_POOL.find((q) => q.id === m[0].id)!.per).toBe('month');
  });

  it("last period's challenges are not repeated straight away", () => {
    const first = pickPeriod({ key: '2026-W50', per: 'week', level: 8, recent: [], activeDays30: 10, seed: 'x' });
    const next = pickPeriod({ key: '2026-W51', per: 'week', level: 8, recent: first.map((p) => p.id), activeDays30: 10, seed: 'x' });
    for (const p of next) expect(first.map((x) => x.id)).not.toContain(p.id);
  });

  it('goals grow with how active you were, but beginners stay small', () => {
    expect(pickPeriod({ key: '2026-W50', per: 'week', level: 30, recent: [], activeDays30: 2 })[0].tier).toBe(0);
    expect(pickPeriod({ key: '2026-W50', per: 'week', level: 30, recent: [], activeDays30: 28 })[0].tier).toBe(3);
    expect(pickPeriod({ key: '2026-W50', per: 'week', level: 1, recent: [], activeDays30: 28 })[0].tier).toBeLessThanOrEqual(1);
  });
});

/* ------------------------------------------------------------ the whole flow in the reducer */

function fresh(over: Partial<AppState> = {}): AppState {
  const s = createInitialState();
  return { ...s, onboarded: true, createdAt: '2026-01-01T00:00:00Z', ...over };
}
const sync = (s: AppState) => reducer(s, { type: 'SYNC_WILDCARD' });
const gens = (s: AppState) => s.quests.filter((q) => q.gen && q.gen.key === todayKey());

describe('challenges in the app', () => {
  afterEach(() => vi.useRealTimers());

  it("today's set is made once, with this week's and month's, and leaves at midnight", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 7, 9, 0));
    let s = sync(fresh());
    expect(gens(s).length).toBe(DAILY_COUNT);
    expect(s.gen!.offers[todayKey()]).toHaveLength(DAILY_COUNT);
    expect(Object.keys(s.gen!.periods!).sort()).toEqual(['2026-12', weekKey()].sort());
    // Syncing again changes nothing.
    expect(sync(s)).toBe(s);
    // Discover is still there, apart from the challenges.
    expect(s.quests.filter((q) => q.wildcardDate === todayKey() && !q.gen)).toHaveLength(1);
    vi.setSystemTime(new Date(2026, 11, 8, 9, 0));
    const before = gens(s).map((q) => q.id);
    s = sync(s);
    for (const id of before) expect(s.quests.some((q) => q.id === id)).toBe(false);
    expect(gens(s).length).toBe(DAILY_COUNT);
  });

  it('challenges never count toward a perfect day and can’t be edited, swapped, skipped or have their goal lowered', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 7, 9, 0));
    let s = sync(fresh({ questSwaps: 2, skipPasses: 2 }));
    const q = gens(s)[0];
    expect(reducer(s, { type: 'UPDATE_QUEST', questId: q.id, updates: { title: 'Easy thing', difficulty: 'epic' } }).quests.find((x) => x.id === q.id)).toEqual(q);
    expect(reducer(s, { type: 'USE_SKIP_PASS', questId: q.id })).toBe(s);
    expect(reducer(s, { type: 'USE_QUEST_SWAP', questId: q.id, replacement: { title: 'Nap', icon: '😴' } })).toBe(s);
    const counted = s.quests.find((x) => x.gen && x.measure);
    if (counted) expect(reducer(s, { type: 'SET_MEASURE', questId: counted.id, measure: { ...counted.measure!, target: 1 } })).toBe(s);
    // Finish all of your own daily quests: perfect day, whatever the challenges say.
    for (const h of s.quests.filter((x) => x.frequency === 'daily' && !x.archived && !x.wildcardDate)) {
      s = { ...s, dayLogs: { ...s.dayLogs } };
      s = reducer(s, { type: 'TOGGLE_QUEST', questId: h.id });
    }
    expect(s.dayLogs[todayKey()].dailyQuestCount).toBe(s.quests.filter((x) => x.frequency === 'daily' && !x.archived && !x.wildcardDate).length);
  });

  it('one reroll a day, only before you start, never harder, and the new one is different', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 7, 9, 0));
    const s = sync(fresh());
    const [a, b] = gens(s);
    const r = reducer(s, { type: 'REROLL_GEN', questId: a.id });
    const now = gens(r);
    expect(now.length).toBe(DAILY_COUNT);
    expect(now.map((q) => q.id)).not.toContain(a.id);
    const added = now.find((q) => !gens(s).some((x) => x.id === q.id))!;
    expect(added.gen!.tier).toBeLessThanOrEqual(a.gen!.tier);
    expect(new Set(now.map((q) => poolQuest(q.gen!.id)!.fam)).size).toBe(DAILY_COUNT);
    // Once a day.
    expect(reducer(r, { type: 'REROLL_GEN', questId: b.id })).toBe(r);
    // Not after starting.
    const started = reducer(s, { type: 'TOGGLE_QUEST', questId: b.id });
    expect(reducer(started, { type: 'REROLL_GEN', questId: b.id }).quests.some((q) => q.id === b.id)).toBe(true);
  });

  it('choosing a favourite changes an untouched day at once; afterwards it waits for tomorrow', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 7, 9, 0));
    const s = sync(fresh());
    const f = reducer(s, { type: 'SET_GEN_FAV', fav: 'finance' });
    expect(f.gen!.fav).toBe('finance');
    expect(gens(f).some((q) => poolQuest(q.gen!.id)!.cat === 'finance')).toBe(true);
    expect(gens(f)).toHaveLength(DAILY_COUNT);
    // Start whichever challenge can be ticked straight away (some need a check-in or the evening).
    const started = gens(s).map((q) => reducer(s, { type: 'TOGGLE_QUEST', questId: q.id })).find((x) => x !== s && gens(x).some((q) => x.dayLogs[q.gen!.key]?.completedQuestIds.includes(q.id)))!;
    expect(started).toBeTruthy();
    const later = reducer(started, { type: 'SET_GEN_FAV', fav: 'health' });
    expect(gens(later).map((q) => q.id)).toEqual(gens(started).map((q) => q.id));
    expect(later.gen!.fav).toBe('health');
  });

  it('switching language rewrites today’s challenges, keeping progress', () => {
    const q = genQuest({ id: 'fit-pushups', tier: 1 }, DAY, 'en')!;
    expect(q.title).toBe('Do 30 push-ups');
    const lt = relabel(q, 'lt');
    expect(lt.title).toBe('Padaryk 30 atsispaudimų');
    expect(lt.id).toBe(q.id);
    expect(libKey(lt)).toBe('g-fit-pushups-1');
    expect(lt.measure).toEqual({ unit: 'reps', target: 30 });
  });
});

describe('proof for challenges', () => {
  afterEach(() => vi.useRealTimers());
  const at = (id: string, tier: 0 | 1 | 2 | 3 = 1) => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 7, 21, 30));
    const q = genQuest({ id, tier }, todayKey(), 'en')!;
    const s = fresh();
    return { s: { ...s, quests: [...s.quests, q] }, q };
  };

  it('each proof kind comes from the quest itself', () => {
    expect(verifyRuleFor(genQuest({ id: 'fit-pushups', tier: 0 }, DAY, 'en')!).kind).toBe('count');
    expect(verifyRuleFor(genQuest({ id: 'fit-walk', tier: 0 }, DAY, 'en')!)).toMatchObject({ kind: 'session', minutes: 15 });
    expect(verifyRuleFor(genQuest({ id: 'pro-desk', tier: 1 }, DAY, 'en')!)).toMatchObject({ kind: 'photo', see: 'a tidy desk or workspace' });
    expect(verifyRuleFor(genQuest({ id: 'edu-study', tier: 1 }, DAY, 'en')!).kind).toBe('answer');
    expect(verifyRuleFor(genQuest({ id: 'dis-snacks', tier: 1 }, DAY, 'en')!)).toMatchObject({ kind: 'evening', hour: 21 });
    expect(verifyRuleFor(genQuest({ id: 'hea-teeth', tier: 0 }, DAY, 'en')!).kind).toBe('check');
    expect(verifyRuleFor(genQuest({ id: 'hea-steps', tier: 0 }, DAY, 'en')!).kind).toBe('steps');
  });

  it('questions match the quest: reading asks nothing odd, a workout asks which muscles', () => {
    expect(genAsks(genQuest({ id: 'fit-muscle', tier: 1 }, DAY, 'en')!).map((f) => f.q)).toEqual(['Which muscle group did you train?', 'Which exercises did you do?']);
    expect(genAsks(genQuest({ id: 'fin-invest', tier: 1 }, DAY, 'en')!).map((f) => f.q)).toEqual(['Which concept did you learn?', 'Explain it in one sentence']);
    expect(genAsks(genQuest({ id: 'edu-words', tier: 2 }, DAY, 'lt')!)[0]).toMatchObject({ q: 'Užrašyk žodžius su reikšmėmis', min: 15 });
  });

  it('answers must fit; a wrong compound-interest number is refused; done once, with XP', () => {
    const { s, q } = at('fin-compound', 2);
    expect(reducer(s, { type: 'ANSWER_QUEST', questId: q.id, answers: ['123', 'It grows a lot over time'] })).toBe(s);
    expect(reducer(s, { type: 'ANSWER_QUEST', questId: q.id, answers: ['8654'] })).toBe(s);
    const ok = reducer(s, { type: 'ANSWER_QUEST', questId: q.id, answers: ['8654', 'It grows a lot over time'] });
    const log = ok.dayLogs[todayKey()];
    expect(log.completedQuestIds).toContain(q.id);
    expect(log.verified![q.id].kind).toBe('answer');
    expect(log.proofs![q.id]).toContain('8654');
    expect(log.xpEarned).toBeGreaterThanOrEqual(50);
    expect(reducer(ok, { type: 'ANSWER_QUEST', questId: q.id, answers: ['8654', 'Again and again for more'] })).toBe(ok);
  });

  it('ticking an answer quest without answering keeps the streak but gives no XP', () => {
    const { s, q } = at('edu-study');
    const t = reducer(s, { type: 'TOGGLE_QUEST', questId: q.id });
    expect(t.dayLogs[todayKey()].unproven).toContain(q.id);
    expect(t.dayLogs[todayKey()].xpEarned).toBe(0);
  });

  it('evening checks open at their own hour', () => {
    const { s, q } = at('dis-snacks');
    vi.setSystemTime(new Date(2026, 11, 7, 20, 30));
    expect(reducer(s, { type: 'TOGGLE_QUEST', questId: q.id })).toBe(s);
    vi.setSystemTime(new Date(2026, 11, 7, 21, 5));
    expect(reducer(s, { type: 'TOGGLE_QUEST', questId: q.id }).dayLogs[todayKey()].completedQuestIds).toContain(q.id);
  });

  it('claims send the challenge key, never a library title', () => {
    const { s, q } = at('edu-study');
    const done = reducer(s, { type: 'ANSWER_QUEST', questId: q.id, answers: ['History', 'The Baltic Way was a human chain in 1989'] });
    const c = claimsFor(done, new Date(2026, 11, 7, 21, 30)).find((x) => x.questId === q.id)!;
    expect(c).toMatchObject({ lib: 'g-edu-study-1', kind: 'note', xp: expect.any(Number) });
  });
});

describe('weekly and monthly progress from real work', () => {
  afterEach(() => vi.useRealTimers());

  it('counts days with a real workout, not ticks without proof, and is collected once', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 9, 9, 0)); // Wednesday
    const base = fresh();
    const today = todayKey();
    const wk = weekKey();
    const workout = (day: string, unproven = false) => ({
      date: day, completedQuestIds: [`gen-${day}-fit-workout`], xpEarned: 30, perfectDay: false, dailyQuestCount: 0, ...(unproven ? { unproven: [`gen-${day}-fit-workout`] } : {}),
    });
    let s: AppState = {
      ...base,
      dayLogs: { [addDaysToKey(today, -2)]: workout(addDaysToKey(today, -2)), [addDaysToKey(today, -1)]: workout(addDaysToKey(today, -1), true), [today]: workout(today) },
      gen: { offers: { [today]: [] }, periods: { [wk]: { items: [{ id: 'wk-train', tier: 1 }] }, '2026-12': { items: [{ id: 'mo-train', tier: 0 }] } } },
    };
    const pq = PERIOD_POOL.find((q) => q.id === 'wk-train')!;
    expect(periodProgress(s, pq, daysOfPeriod(wk, today))).toBe(2);
    expect(dayTags(s, today).has('workout')).toBe(true);
    // Target for tier 1 is 3: not yet.
    expect(reducer(s, { type: 'CLAIM_PERIOD', key: wk, id: 'wk-train' })).toBe(s);
    s = { ...s, dayLogs: { ...s.dayLogs, [addDaysToKey(today, -1)]: workout(addDaysToKey(today, -1)) } };
    const before = computeDerivedStats(s).totalXp;
    const c = reducer(s, { type: 'CLAIM_PERIOD', key: wk, id: 'wk-train' });
    expect(c.gen!.periods![wk].claimed).toEqual({ 'wk-train': 60 });
    expect(computeDerivedStats(c).totalXp).toBe(before + 60);
    expect(reducer(c, { type: 'CLAIM_PERIOD', key: wk, id: 'wk-train' })).toBe(c);
    // Something that isn't in this week's set can't be collected.
    expect(reducer(c, { type: 'CLAIM_PERIOD', key: wk, id: 'wk-read' })).toBe(c);
    // Sent to the server once per week.
    const claims = claimsFor(c, new Date(2026, 11, 9, 9, 0)).filter((x) => x.questId.includes('g-wk-train'));
    expect(claims).toEqual([expect.objectContaining({ questId: `w.${wk}.g-wk-train`, lib: 'gw-wk-train-1', xp: 60 })]);
  });

  it('a book month needs reading days and the book’s name', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 20, 9, 0));
    const today = todayKey();
    const dayLogs: AppState['dayLogs'] = {};
    for (let i = 0; i < 10; i++) {
      const d = addDaysToKey(today, -i);
      dayLogs[d] = { date: d, completedQuestIds: [`gen-${d}-edu-pages`], xpEarned: 15, perfectDay: false, dailyQuestCount: 0 };
    }
    const s: AppState = { ...fresh(), dayLogs, gen: { offers: {}, periods: { '2026-12': { items: [{ id: 'mo-book', tier: 2 }] } } } };
    expect(reducer(s, { type: 'CLAIM_PERIOD', key: '2026-12', id: 'mo-book' })).toBe(s);
    expect(reducer(s, { type: 'CLAIM_PERIOD', key: '2026-12', id: 'mo-book', answer: 'x' })).toBe(s);
    const c = reducer(s, { type: 'CLAIM_PERIOD', key: '2026-12', id: 'mo-book', answer: 'The Hobbit' });
    expect(c.gen!.periods!['2026-12'].claimed!['mo-book']).toBe(170);
    expect(c.gen!.periods!['2026-12'].notes!['mo-book']).toContain('The Hobbit');
  });
});

export type { Quest };
