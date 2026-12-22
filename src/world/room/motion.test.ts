import { describe, expect, it } from 'vitest';
import { follow, keyMovement, panTravel, runGait } from './motion';

describe('room motion', () => {
  it('follows at equal speed at 30, 60 and 120 Hz', () => {
    const pan = (hz: number) => {
      let x = 0;
      for (let i = 0; i < hz / 2; i++) x += (200 - x) * follow(1 / hz);
      return x;
    };
    expect(pan(30)).toBeCloseTo(pan(120), 6);
    expect(pan(60)).toBeCloseTo(pan(120), 6);
    expect(follow(-1)).toBe(0);
  });

  it('limits fast flicks, decelerates and stops on a held release', () => {
    expect(panTravel(1, 0)).toBe(0);
    expect(panTravel(1, 150)).toBeGreaterThan(panTravel(1, 300) / 2);
    expect(panTravel(10, Infinity)).toBeLessThan(300);
    expect(panTravel(1, 500, 300)).toBe(0);
    expect(panTravel(-1, Infinity)).toBeCloseTo(-170);
  });

  it('avoids a walk/run flicker and keeps moving when one key is released', () => {
    expect(runGait(.84, false)).toBe(false);
    expect(runGait(.84, true)).toBe(true);
    const keys = new Set(['ArrowLeft','ArrowUp']);
    const { dx, dy } = keyMovement(keys);
    expect(Math.hypot(dx, dy)).toBeCloseTo(1);
    keys.delete('ArrowUp');
    expect(keyMovement(keys)).toEqual({ dx: -1, dy: 0 });
    keys.add('ArrowRight');
    expect(keyMovement(keys)).toEqual({ dx: 0, dy: 0 });
  });
});
