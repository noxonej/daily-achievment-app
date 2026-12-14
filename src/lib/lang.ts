import { locale } from './locale';

/** True when the app is showing Lithuanian. */
export const isLt = (): boolean => locale().toLowerCase().startsWith('lt');

/** Inline two-language text for new round-2 screens: L('Squads', 'Komandos'). */
export const L = (en: string, lt: string): string => (isLt() ? lt : en);

const ltRules = typeof Intl !== 'undefined' ? new Intl.PluralRules('lt') : null;

/**
 * A word that changes with a number, in both languages (2026-12-14 audit):
 * Lp(n, ['day', 'days'], ['diena', 'dienos', 'dienų']) → "day"/"days" or the right Lithuanian form
 * (1, 21 → diena; 2–9, 22 → dienos; 0, 10–20, 25 → dienų).
 */
export function Lp(n: number, en: [one: string, other: string], lt: [one: string, few: string, many: string]): string {
  if (!isLt()) return Math.abs(n) === 1 ? en[0] : en[1];
  const k = ltRules?.select(n) ?? 'many';
  return k === 'one' ? lt[0] : k === 'few' ? lt[1] : lt[2];
}
