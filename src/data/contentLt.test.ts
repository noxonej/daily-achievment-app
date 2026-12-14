import { describe, expect, it } from 'vitest';
import twistSource from '../lib/dailyTwist.ts?raw';
import { QUEST_LIBRARY } from './questLibrary';
import { ACHIEVEMENTS } from './achievements';
import { buildDefaultQuests } from './defaultQuests';
import { buildDefaultGoals } from './defaultGoals';
import { hasContentLt, contentText } from '../lib/contentText';
import { setLocale } from '../lib/locale';
import { MONEY_MODES, SAVING_METHODS, SCAM_FLAGS } from '../lib/moneyModes';
import { CRYPTO_LESSONS, MONEY_LESSONS } from '../lib/moneyTips';
import { AGE_BANDS, SLEEP_TIPS } from '../lib/sleep';
import { SOUNDS } from '../lib/sleepSounds';
import { FOCUS_AREAS } from '../lib/routine';
import { STARTER_ROUTINES, localDays, planText } from '../lib/weekPlan';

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
  it('money modes, saving methods, scam flags and lessons', () => {
    expect(missing(MONEY_MODES.flatMap((m) => [m.label, m.tagline, ...m.focus]))).toEqual([]);
    expect(missing(SAVING_METHODS.flatMap((m) => [m.title, m.text, m.actionLabel]))).toEqual([]);
    expect(missing(SCAM_FLAGS)).toEqual([]);
    expect(missing([...MONEY_LESSONS, ...CRYPTO_LESSONS].flatMap((l) => [l.title, l.text]))).toEqual([]);
  });
  it('sleep, onboarding focus areas', () => {
    expect(missing(SLEEP_TIPS.flatMap((t) => [t.title, t.text]))).toEqual([]);
    expect(missing([...AGE_BANDS.map((b) => b.label), ...SOUNDS.flatMap((x) => [x.label, x.hint])])).toEqual([]);
    expect(missing(FOCUS_AREAS.flatMap((a) => [a.label, a.hint]))).toEqual([]);
  });
  it('starter routines are copied into the plan in Lithuanian', () => {
    setLocale('lt');
    const untranslated = STARTER_ROUTINES.flatMap((r) => Object.values(localDays(r.days)).flat()).filter((i) => i.text === STARTER_ROUTINES.flatMap((x) => Object.values(x.days).flat()).find((o) => o.text === i.text)?.text && planText(i.text) === i.text);
    expect(untranslated.map((i) => i.text)).toEqual([]);
    setLocale('en');
  });
  it('shows the Lithuanian text only in Lithuanian', () => {
    setLocale('lt');
    expect(contentText('Read 15 pages')).toBe('Perskaityk 15 puslapių');
    expect(contentText('My own quest')).toBe('My own quest');
    setLocale('en');
    expect(contentText('Read 15 pages')).toBe('Read 15 pages');
  });
});
