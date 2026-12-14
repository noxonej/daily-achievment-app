/**
 * Asks the server's image AI whether a proof photo shows what the quest asks for (stage 4, 2026-12-06).
 * Server side: functions/photoAi.js (`checkPhoto`).
 *
 * Strict since 2026-12-14: only a clear "yes" from the AI counts. When the AI can't be asked (offline,
 * not signed in, not set up, daily limit, busy) the answer is 'skip' with a reason, and the photo gives
 * no XP. The player can try again later or tick the quest without proof (keeps the streak, no XP).
 *
 * Every attempt also gets a random hand sign (pickSign) that must be in the same photo, so an old
 * photo, a gallery picture or something from the internet can't pass.
 */
import { callFunction } from './firebase';
import { listAccounts } from './accounts';
import { L } from './lang';
import type { Quest } from './types';

export type SkipWhy = 'offline' | 'signin' | 'not-set-up' | 'limit' | 'busy' | 'update';
export type PhotoVerdict = { state: 'match'; reason: string } | { state: 'no'; reason: string; problem: string } | { state: 'skip'; why: SkipWhy };

const TIMEOUT_MS = 25_000;

/** The hand signs the server knows (ids must match SIGNS in functions/photoAi.js). */
export const SIGNS = {
  thumb: { emoji: '👍', en: 'a thumbs up', lt: 'nykštį aukštyn' },
  peace: { emoji: '✌️', en: 'two fingers (peace sign)', lt: 'du pirštus (V ženklą)' },
  open: { emoji: '🖐️', en: 'an open hand, five fingers', lt: 'atvirą delną, penkis pirštus' },
  one: { emoji: '☝️', en: 'one finger pointing up', lt: 'vieną pirštą aukštyn' },
  three: { emoji: '🤟', en: 'three fingers up', lt: 'tris pirštus aukštyn' },
  fist: { emoji: '✊', en: 'a closed fist', lt: 'sugniaužtą kumštį' },
  ok: { emoji: '👌', en: 'the OK sign', lt: 'OK ženklą' },
} as const;
export type SignId = keyof typeof SIGNS;
const SIGN_IDS = Object.keys(SIGNS) as SignId[];

/** A random sign, never the same as the last one, so a retry needs a brand-new photo. */
export function pickSign(last?: SignId, rnd: () => number = Math.random): SignId {
  const pool = SIGN_IDS.filter((s) => s !== last);
  return pool[Math.floor(rnd() * pool.length) % pool.length];
}

export function signText(id: SignId): string {
  const s = SIGNS[id];
  return L(s.en, s.lt);
}

/** What the photo should show: the pool's own words, or the quest title for older photo quests. */
export function photoTarget(quest: Pick<Quest, 'title'>, see?: string): string {
  const t = (see || quest.title || '').trim();
  return (see ? t : `the result of: ${t}`).slice(0, 120);
}

const SKIP_WHY: Record<string, SkipWhy> = { 'not-set-up': 'not-set-up', limit: 'limit', busy: 'busy', 'bad-sign': 'update' };

/** Pure: turns the server's answer into a verdict. Anything unexpected is a skip (no XP), never a pass. */
export function verdictOf(r: unknown): PhotoVerdict {
  if (!r || typeof r !== 'object') return { state: 'skip', why: 'busy' };
  const o = r as { ok?: unknown; match?: unknown; problem?: unknown; reason?: unknown };
  if (o.ok !== true) return { state: 'skip', why: SKIP_WHY[String(o.reason)] ?? 'busy' };
  if (typeof o.match !== 'boolean') return { state: 'skip', why: 'busy' };
  const reason = typeof o.reason === 'string' ? o.reason.slice(0, 220) : '';
  if (o.match) return { state: 'match', reason };
  return { state: 'no', reason, problem: typeof o.problem === 'string' ? o.problem : 'unrelated' };
}

/** What to tell the player when the AI couldn't look. */
export function skipText(why: SkipWhy): string {
  switch (why) {
    case 'offline':
      return L('You’re offline. Photo proof needs the internet. Try again when you’re back online.', 'Tu neprisijungęs. Nuotraukos įrodymui reikia interneto. Bandyk, kai vėl prisijungsi.');
    case 'signin':
      return L('Sign in with Google to use photo proof.', 'Prisijunk su Google, kad galėtum naudoti nuotraukos įrodymą.');
    case 'not-set-up':
      return L('Photo checking isn’t switched on yet, so photos can’t give XP right now.', 'Nuotraukų tikrinimas dar neįjungtas, todėl nuotraukos kol kas XP neduoda.');
    case 'limit':
      return L('That’s all the photo checks for today. Try again tomorrow.', 'Šiandienos nuotraukų patikrinimai baigėsi. Bandyk rytoj.');
    case 'update':
      return L('Please reload the app to get the newest version, then try again.', 'Perkrauk programėlę, kad gautum naujausią versiją, ir bandyk dar kartą.');
    default:
      return L('Couldn’t check the photo right now. Try again in a minute.', 'Dabar nepavyko patikrinti nuotraukos. Bandyk po minutės.');
  }
}

export async function askPhotoAi(storageKey: string, args: { image: string; see: string; title: string; sign: SignId; lang: 'en' | 'lt' }): Promise<PhotoVerdict> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return { state: 'skip', why: 'offline' };
  const accountId = listAccounts().find((a) => a.storageKey === storageKey)?.id;
  if (!accountId) return { state: 'skip', why: 'signin' };
  if (!args.image) return { state: 'skip', why: 'busy' };
  try {
    const timeout = new Promise<null>((res) => setTimeout(() => res(null), TIMEOUT_MS));
    const r = await Promise.race([callFunction<unknown>(accountId, 'checkPhoto', args), timeout]);
    return verdictOf(r);
  } catch {
    return { state: 'skip', why: 'busy' };
  }
}
