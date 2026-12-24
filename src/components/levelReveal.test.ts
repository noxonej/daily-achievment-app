import { describe, expect, it } from 'vitest';
import { levelReveal } from './levelReveal';

describe('level celebration', () => {
  it('counts levels crossed by one award even when it finishes between promotions', () => {
    const event = levelReveal(17, 12);
    expect(event).toMatchObject({ previous: 12, gained: 5, rankedUp: true, remaining: 2 });
    expect(event.rank.startLevel).toBe(16);
    expect(event.steps.filter(s => s.fresh).map(s => s.value)).toEqual([16, 17]);
  });

  it('only lights freshly earned steps, with one empty mark per level left', () => {
    for (let level = 2; level < 100; level++) {
      const event = levelReveal(level);
      expect(event.rankedUp).toBe(level === event.rank.startLevel);
      expect(event.gained).toBe(1);
      expect(event.steps.filter(s => s.fresh).map(s => s.value)).toEqual([level]);
      expect(event.steps.filter(s => !s.reached)).toHaveLength(event.remaining);
      expect(event.next?.startLevel).toBe(level + event.remaining);
    }
  });

  it('stops showing the track at Legend and only announces that promotion once', () => {
    expect(levelReveal(100)).toMatchObject({ rankedUp: true, next: null, steps: [] });
    expect(levelReveal(101)).toMatchObject({ rankedUp: false, next: null, steps: [] });
    expect(levelReveal(102, 99)).toMatchObject({ rankedUp: true, gained: 3, steps: [] });
  });
});
