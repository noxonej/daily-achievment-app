import type { AppState, Difficulty, Quest } from './types';
import { CAT_META, CATS, DAILY_POOL, PERIOD_POOL, poolQuest, type PeriodQuest, type PoolAsk, type PoolQuest, type QCat, type T2, type Tier } from '../data/questPool';
import { DIFFICULTY_XP } from './xp';
import { hashString } from './hash';
import { addDaysToKey, daysBetween } from './date';
import { sameAsHabit } from './questSwap';
import type { ProofField } from './proof';
import { genPoolId, realDone } from './questTrack';
import { dictOf, textLang, pickForm } from './tr';

/**
 * The challenge generator (quest overhaul, 2026-12-06).
 *
 * Every morning you get DAILY_COUNT fresh challenges, and each week and month bigger ones:
 *
 * 1. History: every quest offered is remembered by day (gen.offers). A quest isn't offered again
 *    for OFFER_REST days, and once finished it rests for DONE_REST days.
 * 2. Families: two quests that ask for the same activity (push-ups at 15 or at 40, "track
 *    spending" and "write down what you spent") share a family. One family per day, and a family
 *    offered yesterday isn't offered today. Quests that do the same as one of your own habits are
 *    left out too ("Read 15 pages" habit → no extra reading-pages challenge).
 * 3. Weighted random: quests not seen for longer, and never finished, are more likely. A
 *    category that came up yesterday is less likely today, and no two challenges of a day share
 *    a category, so categories rotate.
 * 4. Favourite category: one challenge a day comes from it (a different quest each day, the
 *    same rules apply). If it has nothing left, the normal mix fills the slot.
 * 5. Difficulty grows with you: a tier from your level (beginners never get Hard or Advanced)
 *    and from how many quests of that category you finished in the last 30 days. One slot each
 *    day is always Easy or a recovery quest, and the tier sometimes steps down for variety.
 * 6. Never short: if the rules leave too few quests, they relax step by step (shorter rests,
 *    then any quest not already picked today), so a day always gets its full set.
 *
 * Picks are random but seeded by the day, so one day always gives the same set on one phone.
 */

export const DAILY_COUNT = 3;
export const WEEKLY_COUNT = 2;
export const MONTHLY_COUNT = 1;
/**
 * Days before an offered quest can come back (5 until 2026-12-17). Jonas got the same quest again
 * soon, so with the bigger pool (data/dailyMore.ts, ~28 quests in every category) a quest now
 * rests two weeks after it was offered and three weeks after you finished it.
 */
export const OFFER_REST = 14;
/** Days before a finished quest can come back (9 until 2026-12-17). */
export const DONE_REST = 21;
/** Days a quest family (push-ups at any number) stays away after it was offered. */
export const FAMILY_REST = 3;
/** A category can show up at most this many days in a row... */
export const CAT_RUN = 2;
/** ...and on at most this many of any 7 days. */
export const CAT_WEEK = 4;
/**
 * Per-category limits and weights (2026-12-16). Jonas: "one less money quest, a few more social
 * quests". Money has by far the biggest pool (98 quests), so it hit its 4-of-7 cap almost every
 * week. Now money may show on at most 3 of any 7 days, Social on up to 5 (and 3 days running),
 * and every category weighs the same in the draw however many quests it has, times its bias.
 */
export const CAT_LIMIT: Partial<Record<QCat, { run: number; week: number }>> = {
  finance: { run: 2, week: 3 },
  social: { run: 3, week: 5 },
};
export const CAT_BIAS: Partial<Record<QCat, number>> = { finance: 0.7, social: 2.4 };
export const catRun = (cat: QCat) => CAT_LIMIT[cat]?.run ?? CAT_RUN;
export const catWeek = (cat: QCat) => CAT_LIMIT[cat]?.week ?? CAT_WEEK;
/** Days of offers remembered. */
export const HISTORY_DAYS = 60;

const DIFF: Difficulty[] = ['easy', 'medium', 'hard', 'epic'];
export const WEEKLY_XP: Record<Tier, number> = { 0: 40, 1: 60, 2: 80, 3: 100 };
export const MONTHLY_XP: Record<Tier, number> = { 0: 100, 1: 140, 2: 170, 3: 200 };

export const ix = (lang: string | undefined) => ((lang ?? '').toLowerCase().startsWith('lt') ? 1 : 0);
const LT_PLURAL = new Intl.PluralRules('lt-LT');
/**
 * Plural slots in pool texts (audit 2026-12-14): "{thing|things}" in English (one|other) and
 * "{dieną|dienas|dienų}" in Lithuanian (one|few|many), picked by the quest's number. Without them
 * "Do 1 small kind things" and "Tempkis 5 minučių" read wrong.
 */
export function plural(text: string, lang: string | undefined, n: number | undefined): string {
  if (n === undefined || !text.includes('|')) return text;
  const code = textLang(lang);
  return text.replace(/\{([^{}|]*(?:\|[^{}|]*)+)\}/g, (_, body: string) => {
    const f = body.split('|');
    if (code !== 'en' && code !== 'lt') return pickForm(f, n, code);
    if (ix(lang)) {
      const k = LT_PLURAL.select(n);
      return (k === 'one' ? f[0] : k === 'few' ? f[1] : f[2]) ?? f[f.length - 1];
    }
    return Math.abs(n) === 1 ? f[0] : f[1] ?? f[0];
  });
}

export const tx = (t: T2, lang: string | undefined, n?: number) => {
  const code = textLang(lang);
  const other = code !== 'en' && code !== 'lt' ? dictOf(code)?.[t[0]] : undefined;
  if (other !== undefined) return plural(other.replace('{n}', n === undefined ? '' : n.toLocaleString(code)), code, n);
  const out = plural(t[ix(lang)].replace('{n}', n === undefined ? '' : n.toLocaleString(ix(lang) ? 'lt-LT' : 'en-US')), ix(lang) ? 'lt' : 'en', n);
  if (n !== 1) return out;
  // "on 1 days" reads wrong: use the singular when the number is one.
  return ix(lang)
    ? out.replace(/\b1 (dienas|dienų)/, '1 dieną').replace(/\b1 vakarus/, '1 vakarą')
    : out.replace(/\b1 (day|night|page|minute)s\b/, '1 $1');
};

/** The language a challenge's text is written in: Lithuanian, a loaded dictionary language, or English. */
function genLang(lang: string | undefined): string {
  const code = textLang(lang);
  return code === 'lt' || dictOf(code) ? code : 'en';
}

/** Small seeded random numbers (mulberry32). */
export function seeded(seed: string): () => number {
  let a = hashString(seed) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Highest tier for a level: beginners Easy/Medium, then Hard, Advanced from level 10. */
export function levelCap(level: number): Tier {
  return level < 4 ? 1 : level < 10 ? 2 : 3;
}

/** Tier from experience in a category (quests of it finished in the last 30 days). */
export function experienceTier(done: number): Tier {
  return done < 2 ? 0 : done < 6 ? 1 : done < 14 ? 2 : 3;
}

/** The closest allowed tier at or below `want` (or the quest's lowest one). */
export function fitTier(allowed: readonly Tier[], want: number): Tier {
  const below = allowed.filter((t) => t <= want);
  return below.length ? below[below.length - 1] : allowed[0];
}

export interface GenHistory {
  /** Pool ids offered per day. */
  offers: Record<string, string[]>;
  /** Pool ids finished per day. */
  done: Record<string, string[]>;
}

export interface DailyInput {
  day: string;
  level: number;
  fav?: QCat;
  history: GenHistory;
  /** Your own active quests' titles (to avoid doubling them). */
  habits: string[];
  /** Pool ids that must not be picked (e.g. today's others when rerolling). */
  exclude?: string[];
  /** Families that must not be picked (the other challenges of the day, when rerolling). */
  excludeFams?: string[];
  seed?: string;
  /** The last slot is an easy or recovery one (default true). */
  easyLast?: boolean;
  /** Highest tier a picked quest may need (a reroll is never harder than the quest it replaces). */
  maxTier?: Tier;
}

export interface GenPick {
  id: string;
  tier: Tier;
}

function lastDay(map: Record<string, string[]>, id: string, day: string): number {
  let best = Infinity;
  for (const [d, ids] of Object.entries(map)) {
    if (d >= day || !ids.includes(id)) continue;
    best = Math.min(best, daysBetween(d, day));
  }
  return best;
}

/** Finished quests per category in the 30 days before `day`. */
export function categoryExperience(history: GenHistory, day: string): Record<QCat, number> {
  const out = Object.fromEntries(CATS.map((c) => [c, 0])) as Record<QCat, number>;
  for (const [d, ids] of Object.entries(history.done)) {
    if (d >= day || daysBetween(d, day) > 30) continue;
    for (const id of ids) {
      const q = poolQuest(id);
      if (q) out[q.cat] += 1;
    }
  }
  return out;
}

function enTitle(q: PoolQuest, tier: Tier): string {
  return tx(q.title, 'en', q.n?.[tier]);
}

/**
 * Categories that can't come up today: shown on each of the last CAT_RUN days, or on CAT_WEEK of
 * the last 6 days (so 4 of any 7 at most). Without this, Favourite = Finance gave money 60 of 60 days.
 */
export function cappedCats(history: GenHistory, day: string): Set<QCat> {
  const daysWith = (cat: QCat, from: number, to: number) => {
    let n = 0;
    for (let i = from; i <= to; i++) if ((history.offers[addDaysToKey(day, -i)] ?? []).some((id) => poolQuest(id)?.cat === cat)) n++;
    return n;
  };
  return new Set(CATS.filter((c) => daysWith(c, 1, catRun(c)) >= catRun(c) || daysWith(c, 1, 6) >= catWeek(c)));
}

/** Today's daily challenges. Pure and deterministic for the same input. */
export function pickDaily(input: DailyInput, count = DAILY_COUNT): GenPick[] {
  const { day, level, fav, history } = input;
  const rand = seeded(`${input.seed ?? ''}:${day}:daily`);
  const cap = levelCap(level);
  const exp = categoryExperience(history, day);
  const yesterday = addDaysToKey(day, -1);
  const yIds = history.offers[yesterday] ?? [];
  // Families are remembered for FAMILY_REST days, not just yesterday.
  const yFams = new Set<string | undefined>();
  for (let i = 1; i <= FAMILY_REST; i++) for (const id of history.offers[addDaysToKey(day, -i)] ?? []) yFams.add(poolQuest(id)?.fam);
  const yCats = yIds.map((id) => poolQuest(id)?.cat);
  const capped = cappedCats(history, day);
  const exclude = new Set(input.exclude ?? []);

  const base = DAILY_POOL.filter((q) => (q.level ?? 1) <= level && q.tiers[0] <= Math.min(cap, input.maxTier ?? cap) && !exclude.has(q.id));
  // Doing the same as one of your own quests isn't a new challenge.
  const fresh = base.filter((q) => !input.habits.some((h) => sameAsHabit(h, enTitle(q, q.tiers[0]))));

  const offered = new Map(fresh.map((q) => [q.id, lastDay(history.offers, q.id, day)]));
  const finished = new Map(fresh.map((q) => [q.id, lastDay(history.done, q.id, day)]));
  const everDone = new Set(Object.values(history.done).flat());

  // Each category weighs the same in total (money's 98 quests no longer outvote 15 fitness ones).
  const catSize = new Map<QCat, number>();
  for (const q of fresh) catSize.set(q.cat, (catSize.get(q.cat) ?? 0) + 1);
  const avgSize = fresh.length / Math.max(1, catSize.size);
  const weight = (q: PoolQuest) => {
    const since = Math.min(offered.get(q.id) ?? Infinity, 45);
    let w = (1 + since / 10) * (avgSize / (catSize.get(q.cat) ?? avgSize)) * (CAT_BIAS[q.cat] ?? 1);
    if (!everDone.has(q.id)) w *= 1.4;
    const yc = yCats.filter((c) => c === q.cat).length;
    w /= 1 + yc;
    return w;
  };

  // Rules from strict to relaxed: the first level that has a quest wins for each slot.
  // Category caps (no more than 2 days in a row, 4 of 7) hold on every level but the last resort.
  const levels: Array<(q: PoolQuest) => boolean> = [
    (q) => !capped.has(q.cat) && (offered.get(q.id) ?? Infinity) > OFFER_REST && (finished.get(q.id) ?? Infinity) > DONE_REST && !yFams.has(q.fam),
    (q) => !capped.has(q.cat) && (offered.get(q.id) ?? Infinity) > 6 && (finished.get(q.id) ?? Infinity) > 9 && !yFams.has(q.fam),
    (q) => !capped.has(q.cat) && (offered.get(q.id) ?? Infinity) > 1,
    () => true,
  ];

  const picks: GenPick[] = [];
  const usedFams = new Set<string>(input.excludeFams ?? []);
  const usedCats = new Set<QCat>();

  const choose = (filter: (q: PoolQuest) => boolean, easy: boolean): boolean => {
    for (const ok of levels) {
      // Strict pass keeps categories apart; the last fallback may repeat a category, never a family.
      for (const spreadCats of [true, false]) {
        const cands = (levels.indexOf(ok) < 3 || fresh.length >= count ? fresh : base).filter(
          (q) => filter(q) && ok(q) && !usedFams.has(q.fam) && !picks.some((p) => p.id === q.id) && (!spreadCats || !usedCats.has(q.cat)),
        );
        if (!cands.length) continue;
        const pool = easy && cands.some((q) => q.recovery || q.tiers[0] === 0) ? cands.filter((q) => q.recovery || q.tiers[0] === 0) : cands;
        const total = pool.reduce((s, q) => s + weight(q), 0);
        let r = rand() * total;
        let q = pool[pool.length - 1];
        for (const c of pool) {
          r -= weight(c);
          if (r <= 0) {
            q = c;
            break;
          }
        }
        let want: number = Math.min(cap, experienceTier(exp[q.cat]));
        if (easy) want = 0;
        else if (want > 0 && rand() < 0.25) want -= 1;
        picks.push({ id: q.id, tier: fitTier(q.tiers.filter((t) => t <= cap), want) });
        usedFams.add(q.fam);
        usedCats.add(q.cat);
        return true;
      }
    }
    return false;
  };

  // Favourite is a boost, not a daily lock: it gets the first slot only on days its category isn't
  // capped, so it lands on about 4 days a week instead of all 7.
  if (fav && !capped.has(fav)) choose((q) => q.cat === fav && !capped.has(q.cat), false);
  while (picks.length < count) {
    const easySlot = input.easyLast !== false && count > 1 && picks.length === count - 1;
    if (!choose(() => true, easySlot)) break;
  }
  return picks;
}

export interface PeriodInput {
  /** "2026-W49" or "2026-12". */
  key: string;
  per: 'week' | 'month';
  level: number;
  fav?: QCat;
  /** Period challenge ids given in earlier periods, newest last. */
  recent: string[];
  /** Days in the last 30 with a quest done (sets the size of the goals). */
  activeDays30: number;
  seed?: string;
}

/** This week's or month's challenges. */
export function pickPeriod(input: PeriodInput, count = input.per === 'week' ? WEEKLY_COUNT : MONTHLY_COUNT): GenPick[] {
  const rand = seeded(`${input.seed ?? ''}:${input.key}:${input.per}`);
  const cap = levelCap(input.level);
  const a = input.activeDays30;
  const want = Math.min(cap, a < 6 ? 0 : a < 14 ? 1 : a < 22 ? 2 : 3);
  const pool = PERIOD_POOL.filter((q) => q.per === input.per && q.tiers[0] <= cap);
  const recent = new Set(input.recent.slice(-(count * 2)));
  const picks: GenPick[] = [];
  const fams = new Set<string>();
  const cats = new Set<QCat>();
  const take = (filter: (q: PeriodQuest) => boolean) => {
    for (const strict of [true, false]) {
      const c = pool.filter((q) => filter(q) && !fams.has(q.fam) && !cats.has(q.cat) && (!strict || !recent.has(q.id)));
      if (!c.length) continue;
      const q = c[Math.floor(rand() * c.length)];
      picks.push({ id: q.id, tier: fitTier(q.tiers.filter((t) => t <= cap), want) });
      fams.add(q.fam);
      cats.add(q.cat);
      return true;
    }
    return false;
  };
  // Favourite never fills both the weekly and the monthly slot: it only steers the weekly one, and
  // not two weeks running (with 2 money weekly quests it showed the same cards all month).
  const lastFav = input.recent.slice(-count).some((id) => PERIOD_POOL.find((q) => q.id === id)?.cat === input.fav);
  if (input.fav && input.per === 'week' && !lastFav) take((q) => q.cat === input.fav);
  while (picks.length < count && take(() => true));
  return picks;
}

/* ---------------------------------------------------------------- quests made from picks */

export const GEN_CATEGORY: Record<QCat, string> = {
  fitness: 'Fitness', discipline: 'Discipline', education: 'Education', finance: 'Finance', productivity: 'Productivity', health: 'Health', social: 'Social',
};

/** A daily challenge as a quest for today. */
export function genQuest(pick: GenPick, day: string, lang: string | undefined, createdAt = new Date().toISOString()): Quest | null {
  const q = poolQuest(pick.id);
  if (!q) return null;
  const n = q.n?.[pick.tier];
  const difficulty = DIFF[pick.tier];
  return {
    id: `gen-${day}-${q.id}`,
    title: tx(q.title, lang, n),
    description: tx(q.what, lang, n),
    frequency: 'daily',
    difficulty,
    xp: DIFFICULTY_XP[difficulty],
    icon: q.icon,
    category: GEN_CATEGORY[q.cat],
    custom: false,
    archived: false,
    createdAt,
    // Shares the wild card's "belongs to one day" marker, so it leaves at midnight and never counts
    // toward a perfect day (it's a bonus).
    wildcardDate: day,
    gen: { id: q.id, tier: pick.tier, key: day, lang: genLang(lang) },
    ...(q.proof.k === 'count' && n ? { measure: { unit: q.proof.unit, target: n } } : {}),
    ...(q.proof.k === 'photo' ? { verify: 'photo' as const } : {}),
    ...(q.stat ? { stats: [q.stat] } : {}),
  };
}

/** The same quest with its text in another language (when you switch language). */
export function relabel(q: Quest, lang: string | undefined): Quest {
  if (!q.gen || q.gen.lang === genLang(lang)) return q;
  const fresh = genQuest({ id: q.gen.id, tier: q.gen.tier }, q.gen.key, lang, q.createdAt);
  return fresh ? { ...q, title: fresh.title, description: fresh.description, gen: fresh.gen } : q;
}

/** XP of a weekly or monthly challenge. */
export function periodXp(per: 'week' | 'month', tier: Tier): number {
  return per === 'week' ? WEEKLY_XP[tier] : MONTHLY_XP[tier];
}

/** The questions of a challenge with "answer" proof, as form fields in a language. */
export function genAsks(q: Pick<Quest, 'gen'>, lang?: string): ProofField[] {
  const pq = poolQuest(q.gen?.id);
  if (!pq || pq.proof.k !== 'answer' || !q.gen) return [];
  const n = pq.n?.[q.gen.tier];
  return pq.proof.asks.map((a) => askField(a, lang ?? q.gen?.lang, n));
}

export function askField(a: PoolAsk, lang: string | undefined, n?: number): ProofField {
  return { q: tx(a.q, lang, n), placeholder: tx(a.ph, lang, n), min: a.min === 'n' ? n ?? 1 : a.min, ...(a.num ? { num: true } : {}), ...(a.max ? { max: a.max } : {}) };
}

/** Category info for a quest card. */
export function genMeta(q: Pick<Quest, 'gen'>): { cat: QCat; color: string; icon: string; label: T2 } | null {
  const pq = poolQuest(q.gen?.id);
  if (!pq) return null;
  const m = CAT_META[pq.cat];
  return { cat: pq.cat, color: m.color, icon: m.icon, label: m.label };
}

/** Offers and finished challenges per day, read from the saved history and the day logs. */
export function genHistory(state: Pick<AppState, 'gen' | 'dayLogs'>): GenHistory {
  const done: Record<string, string[]> = {};
  for (const day of Object.keys(state.gen?.offers ?? {})) {
    const ids = realDone(state.dayLogs[day]).map(genPoolId).filter((x): x is string => !!x);
    if (ids.length) done[day] = ids;
  }
  return { offers: state.gen?.offers ?? {}, done };
}

export { CATS, CAT_META };
