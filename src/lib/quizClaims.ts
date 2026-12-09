import type { QuizState } from './daily5';
import { isFinished } from './daily5';
import { addDaysToKey, todayKey } from './date';
import { callFunction, loadSession } from './firebase';

/**
 * Sends finished Daily 5 days to the server count (functions/quiz.js), 2026-12-09.
 *
 * Only when signed in. Today's and yesterday's finished quiz go out once each (the server accepts
 * those two days and counts a day once anyway). The answer is the server's streak and best streak,
 * which the rare streak rewards need. Only a day, a time zone and the number right are sent.
 */

export interface QuizDayClaim {
  day: string;
  tz: number;
  right: number;
}

export interface QuizServerCount {
  streak: number;
  best: number;
}

const SENT = (acc: string) => `squzo-quiz-sent:${acc}`;

function readSent(acc: string): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(SENT(acc)) ?? '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

/** Finished quiz days the server hasn't been told about yet (today and yesterday only). */
export function quizClaimsFor(quiz: QuizState | undefined, sent: string[], at = new Date()): QuizDayClaim[] {
  const today = todayKey(at);
  const out: QuizDayClaim[] = [];
  for (const day of [addDaysToKey(today, -1), today]) {
    const rec = quiz?.days[day];
    if (!isFinished(rec) || sent.includes(day)) continue;
    out.push({ day, tz: at.getTimezoneOffset(), right: Math.min(5, rec!.answers.filter((a) => a.right).length) });
  }
  return out;
}

let busy = false;

/**
 * Sends what's due and returns the server's latest count (null when signed out, offline or the
 * function isn't deployed yet). With `refresh`, today's day is sent again even if it was sent before,
 * just to read the count back (the server doesn't count it twice).
 */
export async function syncQuiz(accountId: string, quiz: QuizState | undefined, refresh = false): Promise<QuizServerCount | null> {
  if (busy || !loadSession(accountId) || (typeof navigator !== 'undefined' && navigator.onLine === false)) return null;
  busy = true;
  try {
    const sent = readSent(accountId);
    let claims = quizClaimsFor(quiz, refresh ? [] : sent);
    if (refresh && claims.length > 1) claims = claims.slice(-1);
    let last: QuizServerCount | null = null;
    for (const c of claims) {
      try {
        const r = await callFunction<{ ok: boolean; streak?: number; best?: number }>(accountId, 'claimQuizDay', c);
        if (r?.ok && Number.isFinite(r.streak) && Number.isFinite(r.best)) last = { streak: r.streak!, best: r.best! };
      } catch (e) {
        // Offline or not deployed: try again later. Refused (too old): don't send it again.
        if (e instanceof Error && e.message === 'offline') break;
      }
      try {
        localStorage.setItem(SENT(accountId), JSON.stringify([...readSent(accountId).filter((d) => d !== c.day), c.day].slice(-10)));
      } catch {
        // storage full: it's sent again next time, which the server ignores
      }
    }
    return last;
  } finally {
    busy = false;
  }
}
