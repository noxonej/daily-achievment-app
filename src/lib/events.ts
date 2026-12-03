/**
 * Seasonal events (overhaul stage 4, 2026-11-30). One reusable system; Christmas is the first.
 *
 * An event is only data: when it runs (month/day, it may cross New Year), what it changes in the
 * World (ambience: snow outside, lights, warm windows), its limited items (decor that can only be
 * bought or won while it runs, kept forever once owned) and an optional daily calendar of rewards.
 *
 * Starting and ending is automatic from the date (trusted clock). Nothing is written into your
 * saved World when an event starts or ends: the ambience is drawn on top of the room, so when it's
 * over the room is exactly as you left it. Rewards you claimed stay yours.
 *
 * To add an event (Halloween, summer...): add an entry to EVENTS, draw its ambience in
 * src/world/room/EventLayer.tsx and add its items to the World catalog with `event: '<id>'`.
 */
import { nowDate } from './clock';
import { todayKey } from './date';

export interface CalendarReward {
  coins?: number;
  chest?: boolean;
  /** A boost for your inventory (master plan task 5): XP ×2, coins ×2, or one of each. */
  boost?: 'xp' | 'coin' | 'both';
  /** A limited World item (decor id). */
  item?: string;
}

export interface SeasonalEvent {
  id: string;
  name: string;
  /** First and last day, [month 1-12, day]. `to` before `from` = it crosses New Year. */
  from: [number, number];
  to: [number, number];
  /** What the World looks like while it runs. */
  ambience: { snow?: boolean; lights?: boolean; warmWindows?: boolean };
  /** Daily calendar: reward per day of the event (day 1 = first day). Claimed once a day, after a real quest. */
  calendar?: CalendarReward[];
  /** Colours for the event's cards. */
  colors: { a: string; b: string; glow: string };
}

/** Christmas: 1 Dec – 6 Jan. 24 calendar doors (Advent) for 1–24 Dec. */
export const CHRISTMAS: SeasonalEvent = {
  id: 'xmas',
  name: 'Christmas',
  from: [12, 1],
  to: [1, 6],
  ambience: { snow: true, lights: true, warmWindows: true },
  colors: { a: '#b91c1c', b: '#166534', glow: '#fbbf24' },
  calendar: [
    { item: 'plant-xmastree' }, // 1: your Christmas tree
    { coins: 30 },
    { boost: 'xp' }, // 3: XP boost ×2 (was coins until 2026-12-03)
    { coins: 30 },
    { chest: true },
    { item: 'col-snowglobe' }, // 6: St Nicholas
    { coins: 40 },
    { coins: 50 },
    { boost: 'coin' }, // 9: coin boost ×2 (was coins until 2026-12-03)
    { chest: true },
    { coins: 40 },
    { item: 'art-wreath' }, // 12
    { coins: 50 },
    { coins: 40 },
    { chest: true },
    { boost: 'xp' }, // 16: XP boost ×2 (was coins until 2026-12-03)
    { coins: 40 },
    { item: 'lamp-xmascandles' }, // 18
    { coins: 60 },
    { chest: true },
    { coins: 60 },
    { boost: 'coin' }, // 22: coin boost ×2 (was coins until 2026-12-03)
    { coins: 80 },
    { item: 'rug-xmas', coins: 150, chest: true, boost: 'both' }, // 24: Christmas Eve, both boosts too
  ],
};

export const EVENTS: SeasonalEvent[] = [CHRISTMAS];

const md = (d: Date) => (d.getMonth() + 1) * 100 + d.getDate();

function runsOn(ev: SeasonalEvent, d: Date): boolean {
  const v = md(d);
  const a = ev.from[0] * 100 + ev.from[1];
  const b = ev.to[0] * 100 + ev.to[1];
  return a <= b ? v >= a && v <= b : v >= a || v <= b;
}

/** The event running on this date (trusted clock by default), or null. */
export function activeEvent(d: Date = nowDate()): SeasonalEvent | null {
  return EVENTS.find((ev) => runsOn(ev, d)) ?? null;
}

/** "xmas-2026" for the Christmas that starts in December 2026 (also for its January days). */
export function eventKey(ev: SeasonalEvent, d: Date = nowDate()): string {
  const startYear = ev.from[0] * 100 + ev.from[1] > ev.to[0] * 100 + ev.to[1] && md(d) <= ev.to[0] * 100 + ev.to[1] ? d.getFullYear() - 1 : d.getFullYear();
  return `${ev.id}-${startYear}`;
}

/** Which calendar door is today (1-based), or 0 when there's no door today. */
export function calendarDay(ev: SeasonalEvent, d: Date = nowDate()): number {
  if (!ev.calendar || !runsOn(ev, d)) return 0;
  const start = new Date(d.getFullYear() - (eventKey(ev, d).endsWith(String(d.getFullYear())) ? 0 : 1), ev.from[0] - 1, ev.from[1]);
  const day = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - start.getTime()) / 86_400_000) + 1;
  return day >= 1 && day <= ev.calendar.length ? day : 0;
}

/** Limited items of an event (decor ids that appear in its calendar). */
export function eventItems(ev: SeasonalEvent): string[] {
  return (ev.calendar ?? []).flatMap((r) => (r.item ? [r.item] : []));
}

/** Today's key for a claim (for tests and the reducer). */
export function claimDate(): string {
  return todayKey();
}
