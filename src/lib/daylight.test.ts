import { describe, expect, it } from 'vitest';
import { daylightAt, daylightFor } from './daylight';

const at = (h: number, m = 0) => daylightAt(new Date(2026, 10, 30, h, m));

describe('day and night', () => {
  it('follows the clock through the day', () => {
    expect(at(3).phase).toBe('night');
    expect(at(6, 30).phase).toBe('dawn');
    expect(at(12).phase).toBe('day');
    expect(at(17).phase).toBe('golden');
    expect(at(19).phase).toBe('dusk');
    expect(at(23).phase).toBe('night');
    expect(at(12).art).toBe('day');
    expect(at(23).art).toBe('night');
    expect(at(12).tintAlpha).toBe(0);
  });

  it('changes a little each minute, never in a jump', () => {
    for (let m = 0; m < 24 * 60 - 1; m++) {
      const a = at(Math.floor(m / 60), m % 60);
      const b = at(Math.floor((m + 1) / 60), (m + 1) % 60);
      expect(Math.abs(a.tintAlpha - b.tintAlpha)).toBeLessThan(0.01);
      expect(Math.abs(a.dark - b.dark)).toBeLessThan(0.02);
    }
  });

  it('fixed looks for the preview switch', () => {
    expect(daylightFor('night').art).toBe('night');
    expect(daylightFor('dusk').art).toBe('dusk');
    expect(daylightFor('day').art).toBe('day');
  });
});
