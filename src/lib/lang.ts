import { locale } from './locale';
import { dictActive, fill, pickForm, tr, trMaybe } from './tr';

/** True when the app is showing Lithuanian. */
export const isLt = (): boolean => locale().toLowerCase().startsWith('lt');

/**
 * Inline text in the app's language: L('Squads', 'Komandos'). English and Lithuanian are written
 * here; every other language looks the English text up in its dictionary (lib/tr.ts).
 */
export const L = (en: string, lt: string): string => (isLt() ? lt : dictActive() ? tr(en) : en);

/**
 * L() for text with values in it (2026-12-16). `key` is the English text with {0}, {1} where the
 * values go (and {0|one|other} for words that follow a number); `args` are those values. English
 * and Lithuanian still use the written-out text.
 */
export function Lf(en: string, lt: string, key: string, args: readonly unknown[]): string {
  if (isLt()) return lt;
  if (!dictActive()) return en;
  const t = trMaybe(key);
  return t === undefined ? en : fill(t, args);
}

const ltRules = typeof Intl !== 'undefined' ? new Intl.PluralRules('lt') : null;

/**
 * A word that changes with a number (2026-12-14 audit):
 * Lp(n, ['day', 'days'], ['diena', 'dienos', 'dienų']) → "day"/"days" or the right Lithuanian form
 * (1, 21 → diena; 2–9, 22 → dienos; 0, 10–20, 25 → dienų). Other languages: the dictionary has the
 * forms under lpKey(en, lt) as "form|form|form".
 */
export function Lp(n: number, en: [one: string, other: string], lt: [one: string, few: string, many: string]): string {
  if (isLt()) {
    const k = ltRules?.select(n) ?? 'many';
    return k === 'one' ? lt[0] : k === 'few' ? lt[1] : lt[2];
  }
  if (dictActive()) {
    const t = trMaybe(lpKey(en, lt));
    if (t !== undefined) return pickForm(t.split('|'), n);
  }
  return Math.abs(n) === 1 ? en[0] : en[1];
}

/** An [English, Lithuanian] pair in the app's language. */
export const L2 = (t: readonly [string, string] | readonly string[]): string => L(t[0], t[1] ?? t[0]);

/** Dictionary key of an Lp() word: the English and Lithuanian forms (the Lithuanian case tells which use it is). */
export const lpKey = (en: readonly string[], lt: readonly string[]) => `#plural ${en.join('|')} = ${lt.join('|')}`;
