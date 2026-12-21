import { discoverById } from '../data/discover';
import { poolQuest } from '../data/questPool';
import { nowDate } from './clock';
import { addDaysToKey, todayKey } from './date';
import { questStats, type StatId } from './irlStats';
import { tx } from './questGen';
import { realDone, genPoolId } from './questTrack';
import type { AppState, Quest } from './types';
import { effectiveQuest, eveningHour, minutesIn, timerElapsedMs, timerFinished, verifyRuleFor, type VerifyRule } from './verify';
import { checkedPlanIds, planItemsForDay, todayWeekday } from './weekPlan';

/** Estimate the work left, not how long it takes to tap the checkmark. Leave open-ended
 * tasks and physical quantities untimed. Water, reps and steps should never become a race. */
function estimate(quest: Quest, rule: VerifyRule, progress: number): number | undefined {
  const { measure, gen } = quest;
  if (measure) {
    const left = Math.max(0, measure.target - progress);
    if (measure.unit === 'minutes' || measure.unit === 'pages') return Math.ceil(left);
    return undefined;
  }
  const discovery = discoverById(quest.discoverId);
  if (discovery) return discovery.minutes;
  if (rule.kind === 'evening') return undefined;
  if (gen && rule.kind === 'session') return rule.minutes;

  // Generated challenges are saved in the selected language. Use the same source
  // duration for all languages, including those with a written-answer proof.
  const template = gen && poolQuest(gen.id);
  const title = gen && template ? tx(template.title, 'en', template.n?.[gen.tier]) : quest.title;
  // The duration of one break is not the time needed to finish an all-day goal.
  if (/\b(?:all day|every (?:\d+ )?hours?)\b/i.test(title)) return undefined;
  const written = minutesIn(title);
  if (written) return written;
  if (/\d\s*(?:m|km|metres?|meters?|miles?|reps?|steps?)\b/i.test(title)) return undefined;
  if (rule.minutes) return rule.minutes;
  if (quest.custom) return undefined;
  if (rule.kind === 'note' && quest.difficulty === 'easy') return 5;
  if (rule.kind === 'photo') return minutesIn(quest.description?.toLowerCase() ?? '') ?? undefined;
  return undefined;
}

/** Rank by recent activity without scanning the entire save. Yesterday's generated quests
 * have left the list already, but their pool IDs still identify the relevant stat. */
function recentActivity(state: AppState, day: string) {
  const byId = new Map(state.quests.map(q => [q.id, q]));
  const hits: Record<StatId, number> = { body: 0, mind: 0, wealth: 0, discipline: 0, social: 0 };
  let latest = Infinity;
  for (let ago = 0; ago < 7; ago++) {
    const key = addDaysToKey(day, -ago);
    for (const id of realDone(state.dayLogs[key])) {
      latest = Math.min(latest, ago);
      const quest = byId.get(id);
      if (quest) {
        hits[questStats(effectiveQuest(state, quest, key))[0]]++;
      } else {
        const pool = poolQuest(genPoolId(id));
        if (pool) hits[pool.stat ?? questStats({ title: pool.title[0], category: pool.cat })[0]]++;
      }
    }
  }
  return { hits, latest };
}

function nextPlan(state: AppState, date: Date) {
  const checked = checkedPlanIds(state);
  const now = date.getHours() * 60 + date.getMinutes() + date.getSeconds() / 60;
  for (const item of planItemsForDay(state, todayWeekday(date))) {
    if (!item.time || checked.has(item.id)) continue;
    const [hour, minute] = item.time.split(':').map(Number);
    const gap = hour * 60 + minute - now;
    if (gap > 0 && gap <= 30) return { gap: Math.max(1, Math.floor(gap)), time: item.time, text: item.text };
  }
}

export interface QuestPick {
  quest: Quest;
  stat: StatId;
  rule: VerifyRule;
  minutes?: number;
  started: boolean;
  progress: number;
}

/** A time choice is local to the sheet. No quest, XP, timer or swap changes on a suggestion. */
export function questPicks(state: AppState, budget?: number) {
  const date = nowDate();
  const day = todayKey(date);
  const log = state.dayLogs[day];
  const done = new Set([...(log?.completedQuestIds ?? []), ...(log?.skipped ?? [])]);
  const { hits, latest } = recentActivity(state, day);
  const plan = nextPlan(state, date);
  const picks: QuestPick[] = [];
  let opensAt: number | undefined;
  let running: QuestPick | undefined;

  for (const original of state.quests) {
    if (original.archived || original.frequency !== 'daily' || done.has(original.id)) continue;
    if (original.wildcardDate && original.wildcardDate !== day) continue;
    if (original.gen && original.gen.key !== day) continue;
    const quest = effectiveQuest(state, original, day);
    const rule = verifyRuleFor(quest);
    if (rule.kind === 'evening' && date.getHours() < eveningHour(rule)) {
      opensAt = Math.min(opensAt ?? Infinity, eveningHour(rule));
      continue;
    }
    const timer = rule.kind === 'session' && state.questTimer?.periodKey === day && state.questTimer.questId === quest.id
      ? state.questTimer : undefined;
    const progress = quest.measure ? log?.progress?.[quest.id] ?? 0 : 0;
    const started = !!timer || progress > 0 || !!(quest.promptForNote && log?.notes?.[quest.id]?.trim());
    const minutes = !timer ? estimate(quest, rule, progress)
      : timerFinished(timer, date.getTime()) ? 0
      : Math.min(timer.minutes, Math.ceil(timer.minutes - timerElapsedMs(timer, date.getTime()) / 60_000));
    const pick = { quest, stat: questStats(quest)[0], rule, minutes, started, progress };
    if (timer?.runningSince != null) running = pick;
    picks.push(pick);
  }

  // Show the actual free window before the next appointment. Resume a live timer
  // by default rather than offering another timer that would replace it.
  const slots = [5, 15, 30];
  if (plan) slots[slots.findIndex(slot => slot >= plan.gap)] = plan.gap;
  const liveMinutes = running?.minutes;
  const preferred = liveMinutes !== undefined
    ? slots.find(slot => slot >= liveMinutes) ?? Infinity
    : latest >= 3 ? 5 : 15;
  const suggested = Math.min(preferred, plan?.gap ?? Infinity);
  const canStart = (p: QuestPick) => p.minutes !== undefined && (p.rule.kind === 'session' || p.quest.measure?.unit === 'minutes');
  const hasTime = picks.some(p => (p.minutes ?? Infinity) <= suggested || canStart(p));
  const limit = budget ?? (hasTime ? suggested : plan?.gap ?? Infinity);
  const matches = picks.filter(p => (p.minutes ?? Infinity) <= limit);
  // When the full activity won't fit, offer an explicitly partial block only for
  // quests whose timer can pause or whose minutes can be logged incrementally.
  const partial = !matches.length && Number.isFinite(limit);
  const choices = partial ? picks.filter(canStart) : matches;
  choices.sort((a, b) =>
    Number(b === running) - Number(a === running) ||
    Number(b.started) - Number(a.started) ||
    hits[a.stat] - hits[b.stat] ||
    Number(!!a.quest.wildcardDate) - Number(!!b.quest.wildcardDate) ||
    (a.minutes ?? Infinity) - (b.minutes ?? Infinity)
  );
  return { choices, partial, slots, limit, plan, opensAt, hasQuests: picks.length > 0 };
}
