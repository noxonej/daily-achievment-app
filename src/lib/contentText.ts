import { CONTENT_LT } from '../data/contentLt';
import { LIBRARY_LT } from '../data/libraryLt';
import { UI_LT } from '../data/uiLt';
import { Lp, isLt } from './lang';
import { dictActive, tr } from './tr';
import type { Quest } from './types';

/**
 * Built-in content in the app's language (2026-12-14 audit). Starter quests, their daily twists,
 * library quests, starter goals and achievements are stored in English (XP, proof rules and the
 * server's quest catalog are keyed by the English title), so they're translated when shown.
 * Your own quests and challenges already written in Lithuanian come back unchanged.
 */
export function contentText(en: string): string;
export function contentText(en: string | undefined): string | undefined;
export function contentText(en: string | undefined): string | undefined {
  if (!en) return en;
  if (dictActive()) return tr(en);
  if (!isLt()) return en;
  return CONTENT_LT[en] ?? LIBRARY_LT[en] ?? UI_LT[en] ?? en;
}

/** True when this English text has a Lithuanian version (tests and coverage checks). */
export function hasContentLt(en: string): boolean {
  return en in CONTENT_LT || en in LIBRARY_LT || en in UI_LT;
}

export const questTitle = (q: Pick<Quest, 'title'>): string => contentText(q.title);
export const questDesc = (q: Pick<Quest, 'description'>): string | undefined => contentText(q.description);
export const questDetails = (q: Pick<Quest, 'details'>): string | undefined => contentText(q.details);

/** Units of the starter goals and the goal form, with Lithuanian forms for 1 / 2–9 / 10+. */
export const UNIT_LT: Record<string, [string, string, string]> = {
  books: ['knyga', 'knygos', 'knygų'],
  book: ['knyga', 'knygos', 'knygų'],
  sessions: ['kartas', 'kartai', 'kartų'],
  times: ['kartas', 'kartai', 'kartų'],
  days: ['diena', 'dienos', 'dienų'],
  weeks: ['savaitė', 'savaitės', 'savaičių'],
  hours: ['valanda', 'valandos', 'valandų'],
  minutes: ['minutė', 'minutės', 'minučių'],
  pages: ['puslapis', 'puslapiai', 'puslapių'],
  workouts: ['treniruotė', 'treniruotės', 'treniruočių'],
  lessons: ['pamoka', 'pamokos', 'pamokų'],
  steps: ['žingsnis', 'žingsniai', 'žingsnių'],
  words: ['žodis', 'žodžiai', 'žodžių'],
  practices: ['repeticija', 'repeticijos', 'repeticijų'],
  meals: ['patiekalas', 'patiekalai', 'patiekalų'],
  friends: ['draugas', 'draugai', 'draugų'],
  places: ['vieta', 'vietos', 'vietų'],
  'x 10 saved': ['× 10 sutaupyta', '× 10 sutaupyta', '× 10 sutaupyta'],
};

/** A goal's unit in the app's language, in the right form for `n` ("12 books" / "12 knygų"). */
export function goalUnit(unit: string | undefined, n: number): string {
  if (!unit) return '';
  if (!isLt() && !dictActive()) return unit;
  const forms = UNIT_LT[unit.trim().toLowerCase()];
  return forms ? Lp(n, [unit, unit], forms) : contentText(unit);
}
