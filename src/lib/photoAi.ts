/**
 * Asks the server's image AI whether a proof photo shows what the quest asks for (stage 4, 2026-12-06).
 * Server side: functions/photoAi.js (`checkPhoto`).
 *
 * Fair by design: when the AI can't be asked (offline, not set up yet, daily limit, slow or busy
 * server) the answer is 'skip' and the phone checks alone decide, so an honest player is never stuck.
 * Only a clear "this photo doesn't show it" is a 'no'.
 */
import { callFunction } from './firebase';
import { listAccounts } from './accounts';
import type { Quest } from './types';

export type PhotoVerdict = { state: 'match'; reason: string } | { state: 'no'; reason: string; problem: string } | { state: 'skip' };

const TIMEOUT_MS = 25_000;

/** What the photo should show: the pool's own words, or the quest title for older photo quests. */
export function photoTarget(quest: Pick<Quest, 'title'>, see?: string): string {
  const t = (see || quest.title || '').trim();
  return (see ? t : `the result of: ${t}`).slice(0, 120);
}

/** Pure: turns the server's answer into a verdict. Anything unexpected is a skip, never a pass or a fail. */
export function verdictOf(r: unknown): PhotoVerdict {
  if (!r || typeof r !== 'object') return { state: 'skip' };
  const o = r as { ok?: unknown; match?: unknown; problem?: unknown; reason?: unknown };
  if (o.ok !== true || typeof o.match !== 'boolean') return { state: 'skip' };
  const reason = typeof o.reason === 'string' ? o.reason.slice(0, 220) : '';
  if (o.match) return { state: 'match', reason };
  return { state: 'no', reason, problem: typeof o.problem === 'string' ? o.problem : 'unrelated' };
}

export async function askPhotoAi(storageKey: string, args: { image: string; see: string; title: string; lang: 'en' | 'lt' }): Promise<PhotoVerdict> {
  const accountId = listAccounts().find((a) => a.storageKey === storageKey)?.id;
  if (!accountId || !args.image || (typeof navigator !== 'undefined' && navigator.onLine === false)) return { state: 'skip' };
  try {
    const timeout = new Promise<null>((res) => setTimeout(() => res(null), TIMEOUT_MS));
    const r = await Promise.race([callFunction<unknown>(accountId, 'checkPhoto', args), timeout]);
    return verdictOf(r);
  } catch {
    return { state: 'skip' };
  }
}
