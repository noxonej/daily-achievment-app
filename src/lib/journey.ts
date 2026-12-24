import type { DayLog } from './types';
import { realDone } from './questTrack';

export const STOPS = 7;

/** One step for each day with a genuine quest. Rebuild from the save so undo, restores,
 * old accounts and time away work without writing a second ledger of rewards. */
export function journeyFrom(logs: Record<string, DayLog>, today: string) {
  const days = Object.keys(logs).filter(key => key <= today && realDone(logs[key]).length > 0).sort();
  const moved = days.at(-1) === today;
  // Let the player enjoy the last stop until the next day.
  const chapter = Math.floor((days.length - Number(moved)) / STOPS);
  return { days, chapter, moved, steps: days.length - chapter * STOPS };
}

export function unlockedView(selection: number | undefined, activeDays: number) {
  if (selection === undefined || !Number.isInteger(selection) || selection < 0) return undefined;
  return (selection + 1) * STOPS <= activeDays ? selection : undefined;
}
