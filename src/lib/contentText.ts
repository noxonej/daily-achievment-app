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

/**
 * Goal units in the app's language, in the right form for the number. Written as literal Lp() calls
 * so scripts/i18n-extract.cjs lists them and every dictionary language translates them too.
 */
const UNITS: Record<string, (n: number) => string> = {
  books: (n) => Lp(n, ['book', 'books'], ['knyga', 'knygos', 'knygų']),
  book: (n) => Lp(n, ['book', 'books'], ['knyga', 'knygos', 'knygų']),
  sessions: (n) => Lp(n, ['session', 'sessions'], ['kartas', 'kartai', 'kartų']),
  times: (n) => Lp(n, ['time', 'times'], ['kartas', 'kartai', 'kartų']),
  days: (n) => Lp(n, ['day', 'days'], ['diena', 'dienos', 'dienų']),
  weeks: (n) => Lp(n, ['week', 'weeks'], ['savaitė', 'savaitės', 'savaičių']),
  hours: (n) => Lp(n, ['hour', 'hours'], ['valanda', 'valandos', 'valandų']),
  minutes: (n) => Lp(n, ['minute', 'minutes'], ['minutė', 'minutės', 'minučių']),
  pages: (n) => Lp(n, ['page', 'pages'], ['puslapis', 'puslapiai', 'puslapių']),
  workouts: (n) => Lp(n, ['workout', 'workouts'], ['treniruotė', 'treniruotės', 'treniruočių']),
  lessons: (n) => Lp(n, ['lesson', 'lessons'], ['pamoka', 'pamokos', 'pamokų']),
  steps: (n) => Lp(n, ['step', 'steps'], ['žingsnis', 'žingsniai', 'žingsnių']),
  words: (n) => Lp(n, ['word', 'words'], ['žodis', 'žodžiai', 'žodžių']),
  practices: (n) => Lp(n, ['practice', 'practices'], ['repeticija', 'repeticijos', 'repeticijų']),
  meals: (n) => Lp(n, ['meal', 'meals'], ['patiekalas', 'patiekalai', 'patiekalų']),
  friends: (n) => Lp(n, ['friend', 'friends'], ['draugas', 'draugai', 'draugų']),
  places: (n) => Lp(n, ['place', 'places'], ['vieta', 'vietos', 'vietų']),
  'x 10 saved': (n) => Lp(n, ['x 10 saved', 'x 10 saved'], ['× 10 sutaupyta', '× 10 sutaupyta', '× 10 sutaupyta']),
};

/** A goal's unit in the app's language, in the right form for `n` ("12 books" / "12 knygų"). */
export function goalUnit(unit: string | undefined, n: number): string {
  if (!unit) return '';
  if (!isLt() && !dictActive()) return unit;
  const word = UNITS[unit.trim().toLowerCase()];
  return word ? word(n) : contentText(unit);
}
