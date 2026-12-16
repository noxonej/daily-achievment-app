import { describe, expect, it } from 'vitest';
import { KEYS, SHOWN_LANGUAGES, coverage, shownLanguage, tn, translate, translationCounts } from './i18n';
import { MORE, MORE_EN } from './i18n-more';
import { setLocale } from './locale';
import { loadDict } from './tr';

describe('translations', () => {
  it('Lithuanian has every string', () => {
    expect(translationCounts().lt).toBe(KEYS.length);
    const missing = Object.keys(MORE_EN).filter((k) => !MORE.lt[k]);
    expect(missing).toEqual([]);
    expect(coverage('lt')).toBe(1);
  });

  it('shows English, Lithuanian and the full dictionary languages (2026-12-16)', async () => {
    expect(SHOWN_LANGUAGES.map((l) => l.code).sort()).toEqual(['de', 'en', 'es', 'fr', 'lt', 'pt', 'ru']);
    for (const l of SHOWN_LANGUAGES) {
      await loadDict(l.code);
      expect(coverage(l.code)).toBe(1);
    }
  });

  it('a hidden language falls back to English but keeps the saved choice', () => {
    expect(shownLanguage('it')).toBe('en');
    expect(shownLanguage('de-AT')).toBe('de');
    expect(shownLanguage('pt-BR')).toBe('pt');
    expect(shownLanguage('lt-LT')).toBe('lt');
    expect(shownLanguage(undefined)).toBe('en');
  });

  it('fills in values and uses Lithuanian plurals', () => {
    expect(translate('lt', 'hero.questsToday', { done: 1, total: 4 })).toBe('Šiandien 1 iš 4 užduočių');
    setLocale('lt');
    expect(tn('goals.daysLeft', 1)).toBe('liko 1 diena');
    expect(tn('goals.daysLeft', 3)).toBe('liko 3 dienos');
    expect(tn('goals.daysLeft', 12)).toBe('liko 12 dienų');
    setLocale('en');
    expect(tn('goals.daysLeft', 1)).toBe('1 day left');
    expect(tn('goals.daysLeft', 5)).toBe('5 days left');
  });

  it('uses Russian three-form plurals and German two-form plurals from the dictionaries', async () => {
    await loadDict('ru');
    await loadDict('de');
    setLocale('ru');
    expect(tn('goals.daysLeft', 1)).toBe('остался 1 день');
    expect(tn('goals.daysLeft', 3)).toBe('осталось 3 дня');
    expect(tn('goals.daysLeft', 11)).toBe('осталось 11 дней');
    expect(tn('goals.daysLeft', 21)).toBe('остался 21 день');
    setLocale('de');
    expect(tn('goals.daysLeft', 1)).toBe('noch 1 Tag');
    expect(tn('goals.daysLeft', 4)).toBe('noch 4 Tage');
    setLocale('en');
  });
});
