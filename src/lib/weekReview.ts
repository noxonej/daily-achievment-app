import { poolQuest } from '../data/questPool';
import { addDaysToKey, todayKey } from './date';
import { questStats, type StatId } from './irlStats';
import { genPoolId, periodDays, realDone } from './questTrack';
import type { AppState, Quest } from './types';
import { effectiveQuest } from './verify';

/** Compare Monday through today with the same weekdays last week, even across a year boundary. */
export function weekReview(state: AppState, today = todayKey()) {
  const dates = periodDays('week', today);
  const quests = new Map(state.quests.map(q => [q.id, q]));

  function summarize(days: string[]) {
    const areas = new Map<StatId, Set<string>>();
    const repeats = new Map<Quest, number>();
    let minutes = 0;
    let questDays = 0;
    for (const date of days) {
      const logged = state.focusMinutes?.[date] ?? 0;
      if (Number.isFinite(logged) && logged > 0) minutes += logged;
      const done = new Set(realDone(state.dayLogs[date]));
      if (done.size) questDays++;
      for (const id of done) {
        const q = quests.get(id);
        let area: StatId | undefined;
        if (q) {
          const actual = effectiveQuest(state, q, date);
          area = questStats(actual)[0];
          // Swaps replace the original activity that day. Never credit the old habit for them.
          if (actual === q && q.frequency === 'daily' && !q.gen && !q.wildcardDate) {
            repeats.set(q, (repeats.get(q) ?? 0) + 1);
          }
        } else {
          // Generated quests rotate out of the save. Their stable pool ID still tells us the area.
          const entry = poolQuest(genPoolId(id));
          if (entry) area = entry.stat ?? questStats({ title: entry.title[0], category: entry.cat })[0];
        }
        if (!area) continue;
        if (!areas.has(area)) areas.set(area, new Set());
        areas.get(area)!.add(date);
      }
    }
    const mostRepeated = [...repeats].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1])[0];
    const mostActive = [...areas].sort((a, b) => b[1].size - a[1].size)[0];
    return { days, minutes, questDays, areas, mostRepeated, mostActive };
  }

  const open = state.dayLogs[today]?.quickTasks?.filter(task => !task.done && task.text.trim()) ?? [];
  return {
    current: summarize(dates),
    previous: summarize(dates.map(date => addDaysToKey(date, -7))),
    next: open.find(task => task.top) ?? open[0],
  };
}
