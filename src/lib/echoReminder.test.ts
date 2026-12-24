import { describe, expect, it } from 'vitest';
import { lineToShow, planMotivation } from './motivation';

const settings = { on: true, perDay: 3, from: 540, to: 1200 };
const day = '2026-12-21';
const options = { days: 7, streak: 3, salt: 'QA', now: 0 };

describe('Echo reminders', () => {
  it('only replaces the first message and keeps every time, tag, and quiet hour intact', () => {
    const normal = planMotivation(settings, day, options);
    const race = planMotivation(settings, day, { ...options, echo: 'bold' });
    expect(race).toHaveLength(21);
    expect(race.map(({ at, tag }) => [at, tag])).toEqual(normal.map(({ at, tag }) => [at, tag]));
    expect(race.filter(x => x.slot)).toEqual(normal.filter(x => x.slot));
    const first = race.filter(x => !x.slot);
    expect(first.every(x => x.title === 'Race your Echo')).toBe(true);
    expect(new Set(first.map(x => x.body)).size).toBe(4);
  });

  it('respects disabled reminders and keeps a single chosen message even with a streak', () => {
    const opts = { ...options, echo: 'friendly' as const, days: 1 };
    expect(planMotivation({ ...settings, on: false }, day, opts)).toEqual([]);
    const plan = planMotivation({ ...settings, perDay: 1 }, day, opts);
    expect(plan).toHaveLength(1);
    expect(lineToShow(plan[0], '2026-12-20').title).toBe('Race your Echo');
    expect(plan[0].body).not.toEqual(planMotivation(settings, day, { ...opts, echo: 'bold' })[0].body);
  });
});
