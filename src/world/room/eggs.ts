import { useCallback, useRef } from 'react';
import { remember } from './life';
import { Lf } from '../../lib/lang';

/**
 * Hidden easter eggs in your home (2026-12-04, Jonas: "add a few easter eggs in home").
 *
 * Nothing here is explained in the app on purpose: you find them by playing around.
 * Each one is remembered on this phone, and finding a new one says "Secret found! 3/7".
 *
 * - dance:   tap your character 7 times fast → dance break.
 * - disco:   flip a light 6 times fast → disco lights for a few seconds.
 * - drown:   water the same plant 5 times in a row → the plant has had enough.
 * - star:    tap the window 5 times at night → a shooting star, make a wish.
 * - ghost:   some nights a tiny ghost peeks out from behind the bed. Tap it before it hides.
 * - wish:    be in your room at 11:11 → make a wish.
 * - rare:    a very rare idle moment (about 1 in 25) when you leave your character alone.
 */

export type EggId = 'dance' | 'disco' | 'drown' | 'star' | 'ghost' | 'wish' | 'rare';
export const EGGS: EggId[] = ['dance', 'disco', 'drown', 'star', 'ghost', 'wish', 'rare'];
const KEY = 'squzo-eggs';

export function foundEggs(): EggId[] {
  try {
    const v = JSON.parse(remember('local', KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is EggId => EGGS.includes(x)) : [];
  } catch {
    return [];
  }
}

/** Mark one found. Returns the line to show, or null if it was found before. */
export function findEgg(id: EggId): string | null {
  const have = foundEggs();
  if (have.includes(id)) return null;
  const next = [...have, id];
  remember('local', KEY, JSON.stringify(next));
  return Lf(`Secret found! ${next.length}/${EGGS.length}`, `Paslaptis rasta! ${next.length}/${EGGS.length}`, 'Secret found! {0}/{1}', [next.length, EGGS.length]);
}

/**
 * Counts quick repeated taps: `hit(key)` returns how many taps of that key in a row happened,
 * each within `gap` ms of the last one. A different key starts over.
 */
export function useCombo(gap = 900) {
  const s = useRef<{ key: string; n: number; t: number }>({ key: '', n: 0, t: 0 });
  return useCallback(
    (key: string) => {
      const now = Date.now();
      const c = s.current;
      if (c.key === key && now - c.t < gap) c.n++;
      else Object.assign(c, { key, n: 1 });
      c.t = now;
      return c.n;
    },
    [gap],
  );
}

/** Some nights (about 1 in 4 room visits, after 9 PM or before 5 AM) a tiny ghost shows up. */
export function ghostTonight(hour: number, rand: () => number = Math.random): boolean {
  return (hour >= 21 || hour < 5) && rand() < 0.25;
}

/** It is 11:11 (morning or evening). */
export const isElevenEleven = (d = new Date()) => d.getHours() % 12 === 11 && d.getMinutes() === 11;

/** Lines for the very rare idle moment. */
export const RARE_LINES = [
  ['Did that sock just move?', 'Ar ta kojinė ką tik pajudėjo?'],
  ['I could be a millionaire. After a nap.', 'Galėčiau būti milijonierius. Po pogulio.'],
  ['Is anyone… watching me?', 'Ar kas nors… mane stebi?'],
  ['Note to self: buy a ghost-hunter wagon.', 'Priminimas: nusipirkti vaiduoklių gaudytojų furgoną.'],
] as const;
