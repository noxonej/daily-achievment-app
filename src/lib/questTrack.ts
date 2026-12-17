import type { AppState, DayLog, Quest } from './types';
import { CATS, PERIOD_POOL, poolQuest, type PeriodQuest, type QCat, type Tier } from '../data/questPool';
import { discoverById } from '../data/discover';
import { MONEY_FAM_TAGS } from '../data/moneyPool';
import { addDaysToKey, parseKey, todayKey } from './date';

/**
 * What a day's finished quests were about (quest overhaul, 2026-12-06), so weekly and monthly
 * challenges fill up from real work: "Train on 3 days this week" counts days with a finished
 * workout, whatever quest it was (a generated one, your own habit, a Discover quest).
 *
 * A quest counts only when it really earned its place: skipped (Skip Pass), unproven (ticked
 * without needed proof) and duplicate activities don't.
 */

/** Extra tags per activity family of the challenge pool. */
const FAM_TAGS: Record<string, string[]> = {
  push: ['workout'], legs: ['workout'], jumps: ['workout'], core: ['workout'], workout: ['workout'], cardio: ['workout'], record: ['workout'], bike: ['workout', 'outdoor'], stairs: ['workout'],
  walk: ['outdoor'], outdoors: ['outdoor'], daylight: ['outdoor'], steps: ['outdoor'],
  read: ['read'], article: ['read'],
  project: ['project'], business: ['project'], code: ['project'],
  focus: ['focus'], 'first-task': ['focus'],
  bedtime: ['bedtime'],
  // data/dailyMore.ts (2026-12-17)
  'wall-sit': ['workout'], glutes: ['workout'], calves: ['workout'], dance: ['workout'], skip: ['workout'], back: ['workout'], boxing: ['workout'], circuit: ['workout'], 'sport-skill': ['workout'],
  distance: ['outdoor'], pomodoro: ['focus'], 'sleep-length': ['bedtime'],
  'spend-track': ['spend'],
  ...MONEY_FAM_TAGS,
};

/** Your own quests: what they're about, from their title (English and Lithuanian words). */
const TITLE_TAGS: Array<[RegExp, string[]]> = [
  [/\b(work ?out|gym|train|training|exercise|push-?ups?|pull-?ups?|squats?|plank|hiit|cardio|sport|swim|\brun\b|running|jog|treniruot|sportuo|atsispaud|pritūp|bėgi)/, ['fitness', 'workout']],
  [/\b(walk|steps|hike|stretch|yoga|mobility|move your body|vaikšč|žingsn|tempim|joga)/, ['fitness']],
  [/\b(walk|steps|hike|outside|outdoors|daylight|lauke|žingsn)/, ['outdoor']],
  [/\b(read|pages?|book|chapter|skaity|knyg|puslap)/, ['education', 'read']],
  [/\b(study|course|lesson|learn|language|words|homework|mokyk|pamok|kalb)/, ['education']],
  [/\b(money|spend|save|saving|budget|invest|finance|expense|pinig|taup|išlaid|biudžet)/, ['finance']],
  [/\b(focus|deep work|single-task|pomodoro|susikaup)/, ['productivity', 'focus']],
  [/\b(side project|own project|business|code|coding|projekt|versl|programuo)/, ['productivity', 'project']],
  [/\b(plan|tidy|clean|declutter|organi[sz]e|planuo|tvark)/, ['productivity']],
  [/\b(meditat|breath|water|vegetable|fruit|healthy|sleep|floss|vanden|daržov|vaisi|meditu|miega)/, ['health']],
  [/\b(bed before|bedtime|sleep by|in bed by|miegoti)/, ['bedtime']],
  [/\b(call (mom|dad|grand|a friend)|friends?|family|compliment|volunteer|neighbou?r|kindness|draug|šeim|paskambink|savanor|kaimyn)/, ['social']],
  [/\b(no phone|without (your |the )?phone|social media|snooz|junk|no sugar|cold shower|be telefono|socialin)/, ['discipline']],
];

/** Discover categories → challenge categories. */
const DISCOVER_CAT: Record<string, QCat> = {
  finance: 'finance', business: 'finance', body: 'fitness', focus: 'productivity', home: 'productivity',
  social: 'social', psychology: 'education', science: 'education', history: 'education', world: 'education', tech: 'education', skills: 'education',
};

/** Pool id of a generated daily quest's id ("gen-2026-12-06-fit-pushups" → "fit-pushups"). */
export function genPoolId(questId: string): string | undefined {
  const m = /^gen-\d{4}-\d{2}-\d{2}-(.+)$/.exec(questId);
  return m?.[1];
}

export function tagsOfQuest(q: Pick<Quest, 'title' | 'category' | 'gen' | 'discoverId'> | undefined, questId: string): string[] {
  const pq = poolQuest(q?.gen?.id ?? genPoolId(questId));
  if (pq) return [pq.cat, pq.fam, ...(pq.stat && pq.stat !== pq.cat ? [pq.stat] : []), ...(FAM_TAGS[pq.fam] ?? [])];
  if (!q) return [];
  const out = new Set<string>();
  const d = discoverById(q.discoverId);
  if (d) {
    const c = DISCOVER_CAT[d.cat];
    if (c) out.add(c);
    if (d.learn) out.add('education');
  }
  const t = q.title.toLowerCase();
  for (const [re, tags] of TITLE_TAGS) if (re.test(t)) tags.forEach((x) => out.add(x));
  return [...out];
}

/** Quest ids finished for real on a day (no skips, no unproven ticks, no duplicate activities). */
export function realDone(log: DayLog | undefined): string[] {
  if (!log) return [];
  const no = new Set([...(log.skipped ?? []), ...(log.unproven ?? []), ...(log.dupes ?? [])]);
  return log.completedQuestIds.filter((id) => !no.has(id));
}

/** Everything a day was about. */
export function dayTags(state: Pick<AppState, 'dayLogs' | 'quests' | 'focusMinutes' | 'money'>, day: string): Set<string> {
  const out = new Set<string>();
  const log = state.dayLogs[day];
  const byId = new Map(state.quests.map((q) => [q.id, q]));
  for (const id of realDone(log)) for (const t of tagsOfQuest(byId.get(id), id)) out.add(t);
  // Focus timer sessions of 15+ minutes count as focused work.
  if ((state.focusMinutes?.[day] ?? 0) >= 15) out.add('focus');
  // 5,000+ real steps count as time outside.
  for (const [id, v] of Object.entries(log?.progress ?? {})) {
    const q = byId.get(id);
    if (q?.measure?.unit === 'steps' && v >= 5000) out.add('outdoor');
  }
  // Spending written down in the Money tab.
  if ((state.money?.expenses ?? []).some((e) => e.date === day)) out.add('spend');
  return out;
}

/** Pages logged on a day (reading number quests, yours and generated ones). */
export function dayPages(state: Pick<AppState, 'dayLogs' | 'quests'>, day: string): number {
  const log = state.dayLogs[day];
  let n = 0;
  for (const [id, v] of Object.entries(log?.progress ?? {})) {
    const q = state.quests.find((x) => x.id === id);
    const unit = q?.measure?.unit ?? (poolQuest(genPoolId(id))?.proof.k === 'count' ? (poolQuest(genPoolId(id))!.proof as { unit: string }).unit : undefined);
    if (unit === 'pages' && Number.isFinite(v)) n += Math.max(0, Math.min(v, 1000));
  }
  return n;
}

/** Days of a period up to today: a week key's Monday…today, or a month's 1st…today. */
export function periodDays(per: 'week' | 'month', today = todayKey()): string[] {
  const d = parseKey(today);
  const start = per === 'week' ? addDaysToKey(today, -((d.getDay() + 6) % 7)) : `${today.slice(0, 7)}-01`;
  const out: string[] = [];
  for (let k = start; k <= today && out.length < 31; k = addDaysToKey(k, 1)) out.push(k);
  return out;
}

/** Progress on a weekly or monthly challenge, from the days so far. */
export function periodProgress(state: Pick<AppState, 'dayLogs' | 'quests' | 'focusMinutes' | 'money'>, pq: PeriodQuest, days: string[]): number {
  if (pq.track === 'sum:pages') return days.reduce((s, d) => s + dayPages(state, d), 0);
  if (pq.track === 'cats') {
    const seen = new Set<string>();
    for (const d of days) for (const t of dayTags(state, d)) if ((CATS as string[]).includes(t)) seen.add(t);
    return seen.size;
  }
  const tag = pq.track === 'spend' ? 'spend' : pq.track.slice(5);
  return days.filter((d) => dayTags(state, d).has(tag)).length;
}

export function periodTarget(pq: PeriodQuest, tier: Tier): number {
  return pq.n[tier];
}

export { PERIOD_POOL };
