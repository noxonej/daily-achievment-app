import type { AppState } from './types';
import { shortUnit } from './locale';

/**
 * Weekly friends competition (master plan task 7, 2026-12-03). The app side of functions/weekly.js.
 *
 * Score = valid completed quests this week, counted by the server (claims). The app only reads the
 * scores (weekly/{week}/players/{uid}) and your frozen results (results/{uid}/weeks/{week}); it can't
 * write either. Prizes are paid once per week, from the server's result.
 */
export interface WeeklyScore {
  n: number;
  at: number;
}
export interface WeeklyPrize {
  xp: number;
  boost?: 'xp';
}
export interface WeeklyResult {
  week: string;
  place: number;
  n: number;
  of: number;
  prize: WeeklyPrize | null;
  top: Array<{ uid: string; n: number }>;
}

/** Same table as functions/weekly.js (a test keeps them equal). */
export const WEEKLY_PRIZES: Record<number, WeeklyPrize> = { 1: { xp: 100, boost: 'xp' }, 2: { xp: 50 }, 3: { xp: 25 } };
export const LOCK_HOURS = 12;

/** Monday 00:00 UTC of an ISO week ("2026-W49"). */
export function weekStartMs(week: string): number {
  const m = /^(\d{4})-W(\d{2})$/.exec(week);
  if (!m) return NaN;
  const y = Number(m[1]);
  const jan4 = new Date(Date.UTC(y, 0, 4));
  const mon1 = Date.UTC(y, 0, 4) - ((jan4.getUTCDay() + 6) % 7) * 86400000;
  return mon1 + (Number(m[2]) - 1) * 7 * 86400000;
}

/** When the server freezes a week: the Monday after it, 12:00 UTC (Sunday is over everywhere by then). */
export const lockMs = (week: string) => weekStartMs(week) + 7 * 86400000 + LOCK_HOURS * 3600000;

/** Your local Monday 00:00 after `now`: when "this week" ends on your phone. */
export function localWeekEnd(now: Date): Date {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const toMonday = (8 - d.getDay()) % 7 || 7;
  d.setDate(d.getDate() + toMonday);
  return d;
}

/** "2d 4h", "5h 12m", "8m". */
export function countdown(ms: number): string {
  const m = Math.max(0, Math.floor(ms / 60000));
  const d = Math.floor(m / 1440);
  const h = Math.floor((m % 1440) / 60);
  if (d > 0) return `${shortUnit(d, 'day')} ${shortUnit(h, 'hour')}`;
  if (h > 0) return `${shortUnit(h, 'hour')} ${shortUnit(m % 60, 'minute')}`;
  return shortUnit(m, 'minute');
}

export interface BoardRow {
  uid: string;
  n: number;
  at: number;
}

/** Highest score first, then who got there first, then uid (same order as the server). */
export function rankRows<T extends BoardRow>(rows: T[]): T[] {
  return [...rows].sort((a, b) => b.n - a.n || (a.at || Infinity) - (b.at || Infinity) || (a.uid < b.uid ? -1 : 1));
}

/** How many places each player moved since `before` (positive = up). New players get 0. */
export function rankMoves(before: string[], now: string[]): Record<string, number> {
  const out: Record<string, number> = {};
  now.forEach((uid, i) => {
    const j = before.indexOf(uid);
    out[uid] = j < 0 ? 0 : j - i;
  });
  return out;
}

/** A result doc from the server, checked field by field, or null. */
export function asResult(week: string, raw: unknown): WeeklyResult | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const num = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max ? Math.floor(v) : null);
  const place = num(r.place, 10000);
  const n = num(r.n, 100000);
  const of = num(r.of, 10000);
  if (place === null || n === null || of === null || !/^\d{4}-W\d{2}$/.test(week)) return null;
  const p = r.prize as Record<string, unknown> | null | undefined;
  // The amount always comes from our own table for that place, never from the document.
  const prize = p && typeof p === 'object' && WEEKLY_PRIZES[place] ? WEEKLY_PRIZES[place] : null;
  const top = Array.isArray(r.top)
    ? r.top.slice(0, 3).flatMap((t) => (t && typeof t === 'object' && typeof (t as { uid?: unknown }).uid === 'string' ? [{ uid: String((t as { uid: string }).uid).slice(0, 128), n: num((t as { n?: unknown }).n, 100000) ?? 0 }] : []))
    : [];
  return { week, place, n, of, prize, top };
}

/** Weeks you already collected a prize for (week → place). */
export const prizesOf = (s: Pick<AppState, 'weeklyPrizes'>): Record<string, number> =>
  s.weeklyPrizes && typeof s.weeklyPrizes === 'object' ? s.weeklyPrizes : {};

/** Weekly wins (1st places) you collected. */
export const winsOf = (s: Pick<AppState, 'weeklyPrizes'>): number => Object.values(prizesOf(s)).filter((p) => p === 1).length;
