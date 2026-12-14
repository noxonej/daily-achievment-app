import { describe, expect, it } from 'vitest';
import twistSource from '../lib/dailyTwist.ts?raw';
import { QUEST_LIBRARY } from './questLibrary';
import { ACHIEVEMENTS } from './achievements';
import { buildDefaultQuests } from './defaultQuests';
import { buildDefaultGoals } from './defaultGoals';
import { hasContentLt, contentText } from '../lib/contentText';
import { setLocale } from '../lib/locale';

/**
 * 2026-12-14 audit: Lithuanian users saw the starter quests, twists, library and achievements in
 * English. Every built-in English text needs a Lithuanian version, so a new quest can't slip in
 * untranslated again.
 */
describe('built-in content has Lithuanian text', () => {
  const missing = (list: Array<string | undefined>) => list.filter((s): s is string => !!s && !hasContentLt(s));
  it('starter quests and goals', () => {
    expect(missing(buildDefaultQuests().flatMap((q) => [q.title, q.description, q.details]))).toEqual([]);
    expect(missing(buildDefaultGoals().flatMap((g) => [g.title, g.description]))).toEqual([]);
  });
  it('daily twists', () => {
    const texts = [...twistSource.matchAll(/(?:title|description): (['"])((?:\\.|(?!\1).)*)\1/g)].map((m) => m[2].replace(/\\'/g, "'"));
    expect(texts.length).toBeGreaterThan(100);
    expect(missing(texts)).toEqual([]);
  });
  it('quest library', () => {
    expect(missing(QUEST_LIBRARY.flatMap((q) => [q.title, q.description, q.category]))).toEqual([]);
  });
  it('achievements and their groups', () => {
    expect(missing(ACHIEVEMENTS.flatMap((a) => [a.title, a.description, a.category]))).toEqual([]);
  });
  it('shows the Lithuanian text only in Lithuanian', () => {
    setLocale('lt');
    expect(contentText('Read 15 pages')).toBe('Perskaityk 15 puslapių');
    expect(contentText('My own quest')).toBe('My own quest');
    setLocale('en');
    expect(contentText('Read 15 pages')).toBe('Read 15 pages');
  });
});
