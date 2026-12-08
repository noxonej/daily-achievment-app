import { describe, expect, it } from 'vitest';
import { VEHICLES, PROPERTIES, DECOR } from './catalog';
import { SHAPES } from './px/cars';
import { TWO_WHEELERS } from './px/twowheel';
import { effortPrice, daysOfEffort } from '../lib/effortPrice';
import { buyXp, BUY_XP_CAP } from '../lib/xp';

/**
 * Every shop item has art (2026-12-08). A missing car shape silently fell back to a hatchback and a
 * missing two-wheeler drew nothing, so a new item could ship invisible. This catches it.
 */
describe('shop art coverage', () => {
  it('every vehicle has a body or two-wheeler drawing', () => {
    for (const v of VEHICLES) {
      if (v.art.type === 'car') expect(SHAPES[v.art.shape], `${v.id} → ${v.art.shape}`).toBeDefined();
      else expect(TWO_WHEELERS[v.art.model], `${v.id} → ${v.art.model}`).toBeDefined();
    }
  });

  it('ids are unique across the shop', () => {
    const ids = [...VEHICLES, ...PROPERTIES, ...DECOR].map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('effort pricing', () => {
  it('prices follow days of income', () => {
    expect(effortPrice('easy', 0)).toBe(150);
    expect(effortPrice('medium', 1)).toBe(1050);
    expect(effortPrice('legendary', 0)).toBe(9000);
    expect(daysOfEffort(1050)).toBe(7);
  });

  it('there is a car for beginners now (was 3,000 coins at level 16)', () => {
    const cars = VEHICLES.filter((v) => v.cls === 'car' && !v.unlock.chest && !v.unlock.legendary);
    const cheapest = cars.reduce((a, b) => (a.unlock.coins < b.unlock.coins ? a : b));
    expect(cheapest.unlock.coins).toBeLessThanOrEqual(1050);
    expect(cheapest.unlock.level).toBeLessThan(10);
  });

  it('no shop gate asks for an unbroken streak longer than 30 days', () => {
    for (const x of [...VEHICLES, ...PROPERTIES, ...DECOR]) {
      const m = x.unlock.milestone;
      if (m?.stat === 'longestStreak') expect(m.target, x.id).toBeLessThanOrEqual(30);
    }
  });

  it('a purchase gives back at most BUY_XP_CAP XP (a dream car gave 12,000)', () => {
    expect(buyXp(120000)).toBe(BUY_XP_CAP);
    expect(buyXp(1000)).toBe(100);
  });
});
