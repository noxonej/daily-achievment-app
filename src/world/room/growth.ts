import { parseKey, todayKey } from '../../lib/date';

const stages = [1, 3, 7, 14, 30] as const;
const dailyMinutes = 5;

/** A tree tells the story of days practised, not the length of a streak.
 * No extra storage or rewards. Existing focus history grows the same tree. */
export function focusGrowth(minutes: Record<string, number> | undefined, today: string) {
  let days = 0;
  let watered = false;
  for (const [date, count] of Object.entries(minutes ?? {})) {
    if (!Number.isFinite(count) || count < dailyMinutes || date > today) continue;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || todayKey(parseKey(date)) !== date) continue;
    days++;
    if (date === today) watered = true;
  }
  const stage = stages.filter(n => n <= days).length;
  return { days, stage, watered, next: stages[stage] ?? null };
}

export type Growth = ReturnType<typeof focusGrowth>;
