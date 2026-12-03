import { describe, expect, it } from 'vitest';
import { quoteAfterSkips, quoteOfDay, readQuoteDay, writeQuoteDay, type Quote } from './quotes';

const pool: Quote[] = Array.from({ length: 50 }, (_, i) => ({ text: `Line ${i}`, by: `Author ${i}`, kind: 'quote' }));

describe('daily quote line (master plan task 2)', () => {
  it('no skips = the quote of the day; each skip gives a different, repeatable line', () => {
    expect(quoteAfterSkips(pool, '2026-12-03', 0)).toBe(quoteOfDay(pool, '2026-12-03'));
    const a = quoteAfterSkips(pool, '2026-12-03', 1);
    expect(a).not.toBe(quoteOfDay(pool, '2026-12-03'));
    expect(quoteAfterSkips(pool, '2026-12-03', 1)).toBe(a); // same after a restart
    expect(quoteAfterSkips([], '2026-12-03', 2)).toBeNull();
    expect(quoteAfterSkips([pool[0]], '2026-12-03', 3)).toBe(pool[0]);
  });

  it('skips and hide are remembered for the day only', () => {
    localStorage.clear();
    expect(readQuoteDay('2026-12-03')).toEqual({ day: '2026-12-03', skips: 0 });
    writeQuoteDay({ day: '2026-12-03', skips: 2, hidden: true });
    expect(readQuoteDay('2026-12-03')).toEqual({ day: '2026-12-03', skips: 2, hidden: true });
    // Next day: back to normal.
    expect(readQuoteDay('2026-12-04')).toEqual({ day: '2026-12-04', skips: 0 });
    // Broken values don't break anything.
    localStorage.setItem('squzo-quote-day', '{"day":"2026-12-03","skips":-4}');
    expect(readQuoteDay('2026-12-03')).toEqual({ day: '2026-12-03', skips: 0 });
    localStorage.setItem('squzo-quote-day', 'not json');
    expect(readQuoteDay('2026-12-03')).toEqual({ day: '2026-12-03', skips: 0 });
  });
});
