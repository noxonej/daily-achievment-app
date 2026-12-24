import { poolQuest } from '../data/questPool';
import { nowDate } from './clock';
import { addDaysToKey, todayKey } from './date';
import { questStats, type StatId } from './irlStats';
import { activityKey } from './questSwap';
import { genPoolId, realDone } from './questTrack';
import type { AppState } from './types';
import { effectiveQuest, eveningHour, verifyRuleFor } from './verify';

export interface Echo {
  target: number;
  done: number;
  won: boolean;
  sourceDay?: string;
  sourceScore: number;
  /** Today's known areas. Old saves can also have one point for activity with no surviving quest. */
  completed: StatId[];
  /** Distinct areas per day, oldest first, ending today. */
  recent: number[];
  /** Days in recent meeting today's target, not a second streak. */
  wins: number;
  active: number;
  comeback: boolean;
  stat?: StatId;
  nextId?: string;
}

/** Rebuild the race from real completions. Undo, restores and missed days need no extra ledger. */
export function echoFor(state: AppState, day = todayKey(), hour = nowDate().getHours()): Echo {
  const byId = new Map(state.quests.map(q => [q.id, q]));
  function areasOn(key: string) {
    const areas = new Set<StatId>();
    let unknown = false;
    for (const id of realDone(state.dayLogs[key])) {
      const q = byId.get(id);
      if (q) {
        if (q.frequency === 'daily') areas.add(questStats(effectiveQuest(state, q, key))[0]);
      } else {
        // Generated challenges rotate out of the quest list every morning.
        const pool = poolQuest(genPoolId(id));
        if (pool) areas.add(pool.stat ?? questStats({ title: pool.title[0], category: pool.cat })[0]);
        else unknown = true;
      }
    }
    // A deleted quest proves the day was active, but cannot prove an extra area.
    return { areas, score: areas.size || Number(unknown) };
  }

  const { areas, score: done } = areasOn(day);
  const visits: Record<StatId, number> = { body: 0, mind: 0, wealth: 0, discipline: 0, social: 0 };
  const recent = [done];
  let latest: string | undefined;
  let sourceDay: string | undefined;
  let baseline = 0;
  for (let ago = 1; ago <= 28; ago++) {
    if (ago > 7 && ago % 7) continue;
    const key = addDaysToKey(day, -ago);
    const past = areasOn(key);
    if (ago < 7) recent.unshift(past.score);
    if (ago <= 7) for (const stat of past.areas) visits[stat]++;
    if (!past.score) continue;
    latest ??= key;
    if (ago % 7 === 0) {
      sourceDay = key;
      baseline = past.score;
      break;
    }
  }
  if (!sourceDay) {
    // An infrequent player might have no activity in the past week.
    if (!latest) {
      for (const key of Object.keys(state.dayLogs)) {
        if (key < day && (!latest || key > latest) && areasOn(key).score) latest = key;
      }
    }
    sourceDay = latest;
    if (sourceDay) baseline = areasOn(sourceDay).score;
  }
  // Compare with the last active day before today, even after the first quest is done.
  const comeback = !!sourceDay && !recent[4] && !recent[5];

  const log = state.dayLogs[day];
  const taken = new Set([
    ...(log?.completedQuestIds ?? []), ...(log?.skipped ?? []),
    ...(log?.unproven ?? []), ...(log?.dupes ?? []),
  ]);
  const used = new Set(realDone(log).map(id => activityKey(byId.get(id)?.title ?? '')).filter(Boolean));
  const reachable = new Set(areas);
  const activities = new Set<string>();
  let next: { stat: StatId; id: string; rank: number } | undefined;
  for (const q of state.quests) {
    if (q.archived || q.frequency !== 'daily') continue;
    if ((q.wildcardDate && q.wildcardDate !== day) || (q.gen && q.gen.key !== day)) continue;
    const quest = effectiveQuest(state, q, day);
    const area = questStats(quest)[0];
    // Match the reducer's duplicate rule, including the original slot title on a swap.
    const activity = activityKey(q.title);
    // Count the whole day's options before filtering. A skip, missing proof or evening
    // check must neither shorten the race nor raise the target when the clock changes.
    reachable.add(area);
    activities.add(activity || q.id);
    if (taken.has(q.id) || areas.has(area) || used.has(activity)) continue;
    const rule = verifyRuleFor(quest);
    if (rule.kind === 'evening' && hour < eveningHour(rule)) continue;
    const started = (state.questTimer?.questId === q.id && state.questTimer.periodKey === day)
      || (log?.progress?.[q.id] ?? 0) > 0 || !!log?.notes?.[q.id]?.trim();
    const rank = started ? 0 : quest.custom ? 1 : quest.wildcardDate || quest.gen ? 3 : 2;
    if (!next || visits[area] < visits[next.stat] || (visits[area] === visits[next.stat] && rank < next.rank)) {
      next = { stat: area, id: q.id, rank };
    }
  }
  const capacity = Math.max(1, done, Math.min(reachable.size, activities.size));
  const target = comeback ? 1 : Math.min(3, baseline + 1, capacity);
  const won = done >= target;
  return {
    target, done, won, sourceDay, sourceScore: baseline, recent, comeback, completed: [...areas],
    stat: won ? undefined : next?.stat, nextId: won ? undefined : next?.id,
    wins: recent.filter(score => score >= target).length,
    active: recent.filter(score => score > 0).length,
  };
}
