import type { AppState } from './types';
import { addDaysToKey, todayKey, weekKey } from './date';
import { questReward } from './rewards';
import { verifyRuleFor } from './verify';
import { libKey } from './questCatalog';
import { callFunction, loadSession, publicGet } from './firebase';

/**
 * Sends finished quests to the server check (functions/claims.js), 2026-12-01.
 *
 * - Only for people signed in with Google (the server needs to know who you are).
 * - Each quest is sent once per day; the server keeps one record per quest per day anyway, so a
 *   refresh, a reconnect or sending twice can never count twice.
 * - Offline? Claims wait in a small queue on the phone and go out when you're back.
 * - The verified weekly XP comes back, and the public leaderboard uses it (see verifiedWeekXp).
 *
 * Only an id, a day and a number are sent: no titles, notes or photos.
 */

interface Claim {
  questId: string;
  day: string;
  tz: number;
  xp: number;
  kind: string;
  /** Built-in quest key (questCatalog.ts); missing = custom quest, which the server caps at 5 XP. */
  lib?: string;
}

interface Ledger {
  week: string;
  weekXp: number;
}

const SENT = (acc: string) => `squzo-claims-sent:${acc}`;
const QUEUE = (acc: string) => `squzo-claims:${acc}`;
const LEDGER = (acc: string) => `squzo-ledger:${acc}`;

function read<T>(key: string, fallback: T): T {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? 'null');
    return v ?? fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, v: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    // storage full or blocked: claims are re-made from the day logs next time
  }
}

/** Claims for today's and yesterday's finished quests (the server accepts those two days). */
export function claimsFor(state: AppState, at = new Date()): Claim[] {
  const out: Claim[] = [];
  const tz = at.getTimezoneOffset();
  const today = todayKey(at);
  for (const day of [addDaysToKey(today, -1), today]) {
    const log = state.dayLogs[day];
    if (!log) continue;
    const no = new Set([...(log.skipped ?? []), ...(log.unproven ?? []), ...(log.dupes ?? [])]);
    for (const id of log.completedQuestIds) {
      if (no.has(id)) continue;
      const q = state.quests.find((x) => x.id === id);
      const xp = questReward(day, id, log.lockedXp?.[id] ?? q?.xp ?? 0).xp;
      const kind = serverKind(log.verified?.[id]?.kind ?? (q ? verifyRuleFor(q).kind : 'check'));
      const lib = q ? libKey(q) : undefined;
      out.push({ questId: id.slice(0, 80).replace(/[^A-Za-z0-9_.:-]/g, '_'), day, tz, xp, kind, ...(lib ? { lib } : {}) });
    }
  }
  // Weekly quests: one claim on the day they were finished (by id + week).
  const wk = state.weekLogs[weekKey(at)];
  for (const id of wk?.completedQuestIds ?? []) {
    if (wk?.unproven?.includes(id)) continue;
    const q = state.quests.find((x) => x.id === id);
    const xp = questReward(weekKey(at), id, wk?.lockedXp?.[id] ?? q?.xp ?? 0).xp;
    const lib = q ? libKey(q) : undefined;
    out.push({ questId: `w.${weekKey(at)}.${id}`.slice(0, 80).replace(/[^A-Za-z0-9_.:-]/g, '_'), day: today, tz, xp, kind: serverKind(wk?.verified?.[id]?.kind ?? 'check'), ...(lib ? { lib } : {}) });
  }
  // Weekly and monthly challenges you collected (2026-12-06): one claim per period.
  const mo = today.slice(0, 7);
  for (const [key, period] of Object.entries(state.gen?.periods ?? {})) {
    if (key !== weekKey(at) && key !== mo) continue;
    const per = key.includes('W') ? 'w' : 'm';
    for (const [id, xp] of Object.entries(period.claimed ?? {})) {
      const tier = period.items.find((i) => i.id === id)?.tier ?? 0;
      out.push({ questId: `${per}.${key}.g-${id}`.slice(0, 80), day: today, tz, xp, kind: 'count', lib: `g${per}-${id}-${tier}` });
    }
  }
  return out;
}

/** Weekly ("w.…") and monthly ("m.…") claims are one per period, whatever day they're sent on. */
const keyOf = (c: Pick<Claim, 'day' | 'questId'>) => (/^[wm]\./.test(c.questId) ? c.questId : `${c.day}|${c.questId}`);

/** Proof kinds the server knows; newer ones are sent as the closest older kind. */
const SERVER_KINDS = new Set(['check', 'checkin', 'session', 'evening', 'photo', 'steps', 'quiz', 'note', 'count', 'timer']);
export function serverKind(kind: string): string {
  if (SERVER_KINDS.has(kind)) return kind;
  return kind === 'answer' ? 'note' : kind === 'track' ? 'count' : 'check';
}

/** Adds new claims to the queue (each quest once). */
export function queueClaims(accountId: string, state: AppState) {
  const sent = new Set(read<string[]>(SENT(accountId), []));
  const queue = read<Claim[]>(QUEUE(accountId), []);
  const queued = new Set(queue.map(keyOf));
  const fresh = claimsFor(state).filter((c) => !sent.has(keyOf(c)) && !queued.has(keyOf(c)));
  if (fresh.length) write(QUEUE(accountId), [...queue, ...fresh].slice(-100));
}

let flushing = false;

/** Sends what's queued. Safe to call often: one run at a time, stops at the first network problem. */
export async function flushClaims(accountId: string): Promise<void> {
  if (flushing || !loadSession(accountId) || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;
  flushing = true;
  try {
    for (;;) {
      const queue = read<Claim[]>(QUEUE(accountId), []);
      const next = queue[0];
      if (!next) break;
      let done = true;
      try {
        const r = await callFunction<{ ok: boolean; week?: string; weekXp?: number }>(accountId, 'claimQuest', next);
        if (r && typeof r.week === 'string' && Number.isFinite(r.weekXp)) write(LEDGER(accountId), { week: r.week, weekXp: r.weekXp });
      } catch (e) {
        // Offline or not deployed yet: keep it for later. Refused (bad/old claim): drop it.
        if (e instanceof Error && e.message === 'offline') done = false;
      }
      if (!done) break;
      const sent = read<string[]>(SENT(accountId), []);
      write(SENT(accountId), [...sent, keyOf(next)].slice(-300));
      write(QUEUE(accountId), read<Claim[]>(QUEUE(accountId), []).filter((c) => keyOf(c) !== keyOf(next)));
    }
  } finally {
    flushing = false;
  }
}

/** The server's verified XP for this week (null if we don't know it yet). */
export function verifiedWeekXp(accountId: string, week = weekKey()): number | null {
  const l = read<Ledger | null>(LEDGER(accountId), null);
  if (!l) return null;
  return l.week === week ? l.weekXp : l.week < week ? 0 : null;
}

let enforce: Promise<boolean> | null = null;
/** Whether the leaderboard only accepts verified XP (config/claims.enforce, set by the admin). */
export function claimsEnforced(): Promise<boolean> {
  enforce ??= publicGet<{ enforce?: boolean }>('config/claims')
    .then((c) => c?.enforce === true)
    .catch(() => false);
  return enforce;
}

/** Weekly XP to put on the public board: your own, but never more than the server verified. */
export async function boardWeekXp(accountId: string, local: number): Promise<number> {
  if (!(await claimsEnforced())) return local;
  return Math.min(local, verifiedWeekXp(accountId) ?? 0);
}
