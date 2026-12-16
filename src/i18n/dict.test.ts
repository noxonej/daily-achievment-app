import { describe, expect, it } from 'vitest';
import en from './source/en.json';
import ru from './ru.json';
import de from './de.json';
import es from './es.json';
import fr from './fr.json';
import pt from './pt.json';

/**
 * Dictionary languages (2026-12-16): every English text the app shows must have a translation, and
 * every translation must keep the same slots as the English text, or numbers and names would go
 * missing on screen. Run `node scripts/i18n-extract.cjs` after adding text, then translate the new keys.
 */
type Row = [key: string, lt: string, file: string, english?: string];
const SOURCE = en as Row[];
const DICTS: Record<string, Record<string, string>> = { ru, de, es, fr, pt };
const FORMS: Record<string, number> = { ru: 3, de: 2, es: 2, fr: 2, pt: 2 };

/** The English text a key stands for: "@key" rows carry it as the 4th item. */
const englishOf = (r: Row) => (r[0].startsWith('@') ? (r[3] ?? '') : r[0]);
/** {0}, {1}, {n}, {level}… (not {a|b} word forms). */
const slots = (s: string) => [...new Set([...s.matchAll(/\{(\d+)[|}]|\{([a-z]\w*)\}/g)].map((m) => m[1] ?? m[2]))].sort();

describe.each(Object.keys(DICTS))('%s dictionary', (lang) => {
  const dict = DICTS[lang];

  it('has every text in the English source list', () => {
    const missing = SOURCE.filter((r) => !(r[0] in dict)).map((r) => r[0]);
    expect(missing).toEqual([]);
  });

  it('has no empty translations', () => {
    expect(Object.entries(dict).filter(([, v]) => !v.trim()).map(([k]) => k)).toEqual([]);
  });

  it('keeps every {slot} of the English text', () => {
    const wrong: string[] = [];
    for (const r of SOURCE) {
      const t = dict[r[0]];
      if (t === undefined || r[0].startsWith('#plural ')) continue;
      const e = englishOf(r);
      // plural keys ("one: {n} day / other: {n} days") may use {n} only to pick the word form
      const want = slots(e.startsWith('one:') ? e.split(' / ')[0] : e).filter((s) => !(e.startsWith('one:') && s === 'n'));
      const have = slots(t).filter((s) => !(e.startsWith('one:') && s === 'n'));
      if (want.join() !== have.join()) wrong.push(`${r[0]} → ${t}`);
    }
    expect(wrong).toEqual([]);
  });

  it(`gives every word that changes with a number ${FORMS[lang]} forms`, () => {
    const wrong: string[] = [];
    for (const [k, t] of Object.entries(dict)) {
      if (k.startsWith('#plural ')) {
        if (t.split('|').length !== FORMS[lang] && t.split('|').length !== 1) wrong.push(`${k} → ${t}`);
        continue;
      }
      for (const m of t.matchAll(/\{([^{}]*\|[^{}]*)\}/g)) {
        const forms = m[1].replace(/^(\d+|n)\|/, '').split('|');
        if (forms.length !== FORMS[lang]) wrong.push(`${k} → ${t}`);
      }
    }
    expect(wrong).toEqual([]);
  });

  it('keeps leading and trailing spaces of text that is joined to other text', () => {
    const wrong = SOURCE.filter((r) => {
      const t = dict[r[0]];
      const e = englishOf(r);
      return t !== undefined && ((e.startsWith(' ') && !t.startsWith(' ')) || (e.endsWith(' ') && !t.endsWith(' ')));
    }).map((r) => r[0]);
    expect(wrong).toEqual([]);
  });
});
