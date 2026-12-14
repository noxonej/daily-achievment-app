import { describe, expect, it } from 'vitest';
import { DAILY_POOL, PERIOD_POOL, poolQuest, periodQuest } from '../data/questPool';
import { plural, tx } from './questGen';

/** Audit 2026-12-14: number words in generated quests agree with the number, in English and Lithuanian. */
describe('plural slots in quest texts', () => {
  it('picks one/other in English and one/few/many in Lithuanian', () => {
    expect(plural('{n} {thing|things}', 'en', 1)).toBe('{n} thing');
    expect(plural('{n} {thing|things}', 'en', 3)).toBe('{n} things');
    const lt = '{dieną|dienas|dienų}';
    expect([1, 2, 9, 10, 15, 21, 24].map((n) => plural(lt, 'lt', n))).toEqual(['dieną', 'dienas', 'dienas', 'dienų', 'dienų', 'dieną', 'dienas']);
  });

  it('fixes the sentences the walkthrough caught', () => {
    const kind = poolQuest('soc-hold-door')!;
    expect(tx(kind.title, 'en', 1)).toBe('Do 1 small kind thing for strangers');
    expect(tx(kind.title, 'lt', 1)).toBe('Padaryk 1 mažą gerą darbą nepažįstamiems');
    expect(tx(kind.title, 'lt', 5)).toBe('Padaryk 5 mažus gerus darbus nepažįstamiems');
    expect(tx(poolQuest('fit-stretch')!.title, 'lt', 5)).toBe('Tempkis 5 minutes');
    expect(tx(poolQuest('fit-stretch')!.title, 'lt', 10)).toBe('Tempkis 10 minučių');
    expect(tx(poolQuest('fit-lunges')!.title, 'lt', 24)).toBe('Padaryk 24 įtūpstus');
    expect(tx(periodQuest('mo-train')!.title, 'lt', 6)).toBe('Šį mėnesį sportuok 6 dienas');
    expect(tx(periodQuest('mo-train')!.title, 'lt', 12)).toBe('Šį mėnesį sportuok 12 dienų');
  });

  it('no slot or {n} is left in any quest text, at any tier, in either language', () => {
    for (const q of [...DAILY_POOL, ...PERIOD_POOL]) {
      for (const n of q.n ?? [undefined]) {
        for (const lang of ['en', 'lt']) {
          for (const t of [q.title, q.what]) {
            const out = tx(t, lang, n);
            expect(out, `${q.id} ${lang} ${n}`).not.toMatch(/[{}|]/);
          }
        }
      }
    }
  });
});
