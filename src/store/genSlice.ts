/**
 * Reducer helpers for generated challenges (quest overhaul, 2026-12-06). Called from the quests
 * slice. Everything here re-checks its own rules, so a tap from an old screen or a replayed action
 * can't add XP twice:
 * - a day's set is made once (gen.offers[day] marks it), a week's or month's set once,
 * - one reroll a day, only for a challenge you haven't started,
 * - written answers are checked against the challenge's own questions, once,
 * - a weekly or monthly challenge is collected once, only when its real progress reached the goal.
 */
import type { AppState, GenState, Quest } from '../lib/types';
import { addDaysToKey, daysBetween, parseKey, weekKey } from '../lib/date';
import { now } from '../lib/clock';
import { levelFromTotalXp } from '../lib/xp';
import { totalXpOf } from '../lib/stats';
import { fieldOk, joinAnswers } from '../lib/proof';
import { verifyRuleFor } from '../lib/verify';
import { periodQuest, poolQuest, type QCat } from '../data/questPool';
import { HISTORY_DAYS, fitTier, genAsks, genHistory, genQuest, levelCap, pickDaily, pickPeriod, periodXp, relabel, askField } from '../lib/questGen';
import { periodDays, periodProgress, realDone } from '../lib/questTrack';
import { withQuestDone } from './state';

const emptyGen = (): GenState => ({ offers: {} });

export function monthKeyOf(day: string): string {
  return day.slice(0, 7);
}

/** Your own active daily quests' titles (what generated challenges shouldn't double). */
function habitTitles(state: AppState): string[] {
  return state.quests.filter((q) => q.frequency === 'daily' && !q.archived && !q.wildcardDate).map((q) => q.twist?.baseTitle ?? q.title);
}

function levelOf(state: AppState): number {
  return levelFromTotalXp(totalXpOf(state)).level;
}

/** Days in the last 30 with at least one quest really done. */
function activeDays30(state: AppState, today: string): number {
  let n = 0;
  for (let i = 1; i <= 30; i++) if (realDone(state.dayLogs[addDaysToKey(today, -i)]).length) n++;
  return n;
}

function trimOffers(offers: Record<string, string[]>, today: string): Record<string, string[]> {
  return Object.fromEntries(Object.entries(offers).filter(([d]) => d <= today && daysBetween(d, today) <= HISTORY_DAYS));
}

/** Makes sure today's, this week's and this month's challenges exist, in your language. */
export function syncGen(state: AppState, today: string): AppState {
  const lang = state.prefs?.language;
  let quests = state.quests;
  // Switched language: today's challenges follow.
  if (quests.some((q) => q.gen && relabel(q, lang) !== q)) quests = quests.map((q) => relabel(q, lang));
  let gen = state.gen ?? emptyGen();
  const seed = state.createdAt ?? '';
  const level = levelOf(state);

  if (!gen.offers[today]) {
    const picks = pickDaily({ day: today, level, fav: gen.fav, history: genHistory({ gen, dayLogs: state.dayLogs }), habits: habitTitles(state), seed });
    const made = picks.map((p) => genQuest(p, today, lang)).filter((q): q is Quest => !!q && !quests.some((x) => x.id === q.id));
    quests = [...quests, ...made];
    gen = { ...gen, offers: { ...trimOffers(gen.offers, today), [today]: picks.map((p) => p.id) } };
  }

  const wk = weekKey(parseKey(today));
  const mo = monthKeyOf(today);
  const periods = { ...(gen.periods ?? {}) };
  let periodsChanged = false;
  for (const [key, per] of [[wk, 'week'], [mo, 'month']] as const) {
    if (periods[key]) continue;
    const recent = Object.entries(periods)
      .filter(([k]) => (per === 'week' ? k.includes('W') : !k.includes('W')) && k < key)
      .sort(([a], [b]) => a.localeCompare(b))
      .flatMap(([, p]) => p.items.map((i) => i.id));
    periods[key] = { items: pickPeriod({ key, per, level, fav: gen.fav, recent, activeDays30: activeDays30(state, today), seed }) };
    periodsChanged = true;
  }
  if (periodsChanged) gen = { ...gen, periods };

  if (quests === state.quests && gen === state.gen) return state;
  return { ...state, quests, gen };
}

function started(state: AppState, q: Quest, day: string): boolean {
  const log = state.dayLogs[day];
  return !!(log?.completedQuestIds.includes(q.id) || log?.verified?.[q.id] || (log?.progress?.[q.id] ?? 0) > 0 || log?.proofs?.[q.id] || state.questTimer?.questId === q.id);
}

/** Swap one of today's challenges for another, once a day, before you start it. Never harder. */
export function rerollGen(state: AppState, questId: string, today: string): AppState {
  const q = state.quests.find((x) => x.id === questId);
  const gen = state.gen;
  if (!q?.gen || q.gen.key !== today || !gen || gen.reroll === today || started(state, q, today)) return state;
  const todays = state.quests.filter((x) => x.gen?.key === today);
  const others = todays.filter((x) => x.id !== q.id);
  const [pick] = pickDaily(
    {
      day: today,
      level: levelOf(state),
      history: genHistory({ gen, dayLogs: state.dayLogs }),
      habits: habitTitles(state),
      exclude: [...(gen.offers[today] ?? []), ...todays.map((x) => x.gen!.id)],
      excludeFams: others.map((x) => poolQuest(x.gen!.id)?.fam ?? ''),
      seed: `${state.createdAt ?? ''}:reroll`,
      easyLast: false,
      maxTier: q.gen.tier,
    },
    1,
  );
  const pq = poolQuest(pick?.id);
  if (!pick || !pq) return state;
  const made = genQuest({ id: pick.id, tier: fitTier(pq.tiers, Math.min(pick.tier, q.gen.tier)) }, today, state.prefs?.language, q.createdAt);
  if (!made) return state;
  return {
    ...state,
    quests: state.quests.map((x) => (x.id === q.id ? made : x)),
    gen: { ...gen, reroll: today, offers: { ...gen.offers, [today]: [...(gen.offers[today] ?? []), pick.id] } },
  };
}

/** Choose (or clear) your favourite category. Today's set follows at once if you haven't started it. */
export function setGenFav(state: AppState, fav: QCat | null, today: string): AppState {
  const gen = state.gen ?? emptyGen();
  if ((gen.fav ?? null) === fav) return state;
  const next: GenState = { ...gen, ...(fav ? { fav } : { fav: undefined }) };
  if (!fav) delete next.fav;
  const todays = state.quests.filter((q) => q.gen?.key === today);
  const untouched = gen.reroll !== today && todays.every((q) => !started(state, q, today));
  if (!untouched || !todays.length) return { ...state, gen: next };
  const offers = { ...next.offers };
  delete offers[today];
  return syncGen({ ...state, quests: state.quests.filter((q) => q.gen?.key !== today), gen: { ...next, offers } }, today);
}

/** A challenge proven with written answers: every answer must fit its question. Once. */
export function answerQuest(state: AppState, quest: Quest, answers: string[]): AppState {
  if (!quest.gen || quest.archived || !Array.isArray(answers)) return state;
  const key = quest.gen.key;
  const log = state.dayLogs[key];
  if (log?.verified?.[quest.id] || verifyRuleFor(quest).kind !== 'answer') return state;
  const fields = genAsks(quest, quest.gen.lang);
  if (!fields.length || answers.length !== fields.length || !fields.every((f, i) => typeof answers[i] === 'string' && fieldOk(f, answers[i]))) return state;
  const proofs = { ...(log?.proofs ?? {}), [quest.id]: joinAnswers(fields, answers) };
  const base: AppState = { ...state, dayLogs: { ...state.dayLogs, [key]: { ...(log ?? { date: key, completedQuestIds: [], xpEarned: 0, perfectDay: false, dailyQuestCount: 0 }), proofs } } };
  return withQuestDone(base, quest, true, { kind: 'answer', at: now() });
}

/** Full days of a week ("2026-W49") or month ("2026-12") key, up to today. */
export function daysOfPeriod(key: string, today: string): string[] {
  if (key.includes('W')) {
    // Walk back from today to find that week's days.
    for (let i = 0; i < 400; i += 7) {
      const d = addDaysToKey(today, -i);
      if (weekKey(parseKey(d)) === key) {
        const sunday = addDaysToKey(d, 6 - ((parseKey(d).getDay() + 6) % 7));
        return periodDays('week', sunday < today ? sunday : today);
      }
      if (weekKey(parseKey(d)) < key) break;
    }
    return [];
  }
  if (key > monthKeyOf(today)) return [];
  if (key === monthKeyOf(today)) return periodDays('month', today);
  const [y, m] = key.split('-').map(Number);
  const last = new Date(y, m, 0).getDate();
  return periodDays('month', `${key}-${String(last).padStart(2, '0')}`);
}

/** Collect a weekly or monthly challenge whose goal you reached (this period or the one just before). */
export function claimPeriod(state: AppState, key: string, id: string, today: string, answer?: string): AppState {
  const period = state.gen?.periods?.[key];
  const item = period?.items.find((i) => i.id === id);
  const pq = periodQuest(id);
  if (!period || !item || !pq || period.claimed?.[id] !== undefined) return state;
  // Only this week/month or the one just before (a goal reached on Sunday night can still be collected on Monday).
  const cur = pq.per === 'week' ? weekKey(parseKey(today)) : monthKeyOf(today);
  const prev = pq.per === 'week' ? weekKey(parseKey(addDaysToKey(today, -7))) : monthKeyOf(addDaysToKey(`${monthKeyOf(today)}-01`, -1));
  if (key !== cur && key !== prev) return state;
  const tier = fitTier(pq.tiers, item.tier);
  if (periodProgress(state, pq, daysOfPeriod(key, today)) < pq.n[tier]) return state;
  let note: string | undefined;
  if (pq.ask) {
    const f = askField(pq.ask, state.prefs?.language);
    if (typeof answer !== 'string' || !fieldOk(f, answer)) return state;
    note = joinAnswers([f], [answer]);
  }
  const xp = Math.min(periodXp(pq.per, tier), 200);
  const next = { ...period, claimed: { ...(period.claimed ?? {}), [id]: xp }, ...(note ? { notes: { ...(period.notes ?? {}), [id]: note } } : {}) };
  return { ...state, gen: { ...state.gen!, periods: { ...state.gen!.periods, [key]: next } } };
}

/** For tests and screens: the highest tier you can get now. */
export function genCap(state: AppState): number {
  return levelCap(levelOf(state));
}
