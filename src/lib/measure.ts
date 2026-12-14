import type { MeasureUnit } from './types';
import { L, Lp } from './lang';

export const UNIT_META: Record<MeasureUnit, { label: string; one: string; quick: number[]; decimals?: boolean }> = {
  steps: { label: 'steps', one: 'step', quick: [1000, 2500] },
  km: { label: 'km', one: 'km', quick: [1, 2.5], decimals: true },
  glasses: { label: 'glasses', one: 'glass', quick: [1] },
  reps: { label: 'reps', one: 'rep', quick: [10, 25] },
  minutes: { label: 'min', one: 'min', quick: [5, 15] },
  pages: { label: 'pages', one: 'page', quick: [5, 10] },
};

/** The unit's name in the app's language, in the right form for `n` ("8 glasses" / "8 stiklinės"). */
export function unitName(unit: MeasureUnit, n = 2): string {
  switch (unit) {
    case 'steps': return Lp(n, ['step', 'steps'], ['žingsnis', 'žingsniai', 'žingsnių']);
    case 'km': return 'km';
    case 'glasses': return Lp(n, ['glass', 'glasses'], ['stiklinė', 'stiklinės', 'stiklinių']);
    case 'reps': return Lp(n, ['rep', 'reps'], ['kartas', 'kartai', 'kartų']);
    case 'minutes': return L('min', 'min.');
    case 'pages': return Lp(n, ['page', 'pages'], ['puslapis', 'puslapiai', 'puslapių']);
  }
}
