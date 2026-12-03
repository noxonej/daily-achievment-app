import { readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CUSTOM_QUEST_XP, builtInXpTable, libKey, questSlug, ruledXp } from '../../src/lib/questCatalog';
import { QUEST_LIBRARY } from '../../src/data/questLibrary';
import { buildDefaultQuests } from '../../src/data/defaultQuests';
import type { Quest } from '../../src/lib/types';

const FILE = new URL('../../functions/questCatalog.json', import.meta.url);

describe('built-in quest table', () => {
  it('functions/questCatalog.json is the same table the app uses (run with UPDATE_CATALOG=1 to refresh)', () => {
    const now = JSON.stringify(builtInXpTable(), null, 1) + '\n';
    if (process.env.UPDATE_CATALOG) writeFileSync(FILE, now);
    expect(readFileSync(FILE, 'utf8')).toBe(now);
  });

  it('covers every library and starter quest', () => {
    const t = builtInXpTable();
    for (const q of [...QUEST_LIBRARY, ...buildDefaultQuests()]) expect(t[questSlug(q.title)], q.title).toBeGreaterThan(0);
  });

  it('slugs are plain and stable', () => {
    expect(questSlug('Walk 10,000 steps')).toBe('walk-10-000-steps');
    expect(questSlug('  Écrire 3 lignes! ')).toBe('ecrire-3-lignes');
    expect(questSlug('Write down tomorrow’s top 3')).toBe('write-down-tomorrow-s-top-3');
  });
});

const quest = (p: Partial<Quest>): Quest => ({ id: 'q', title: 'Read 15 pages', frequency: 'daily', difficulty: 'medium', xp: 30, icon: '📖', category: 'Mind', custom: false, archived: false, createdAt: '', ...p });

describe('custom quest rule', () => {
  it('custom quests give 5, whatever difficulty they say', () => {
    expect(ruledXp(quest({ custom: true, difficulty: 'epic', title: 'My own thing' }))).toBe(CUSTOM_QUEST_XP);
    expect(ruledXp(quest({ custom: true, title: 'Read 15 pages' }))).toBe(5);
    expect(libKey(quest({ custom: true }))).toBeUndefined();
  });
  it('built-in quests keep their XP but can never go above it', () => {
    expect(ruledXp(quest({}))).toBe(30);
    expect(ruledXp(quest({ difficulty: 'epic' }))).toBe(30);
    expect(ruledXp(quest({ difficulty: 'easy' }))).toBe(15);
    expect(libKey(quest({}))).toBe('read-15-pages');
    // A twisted quest is still its built-in self.
    expect(libKey(quest({ title: 'Read 25 pages', twist: { date: 'x', baseTitle: 'Read 15 pages' } }))).toBe('read-15-pages');
    // Unknown title marked as built-in: treated as custom.
    expect(ruledXp(quest({ title: 'Totally made up' }))).toBe(5);
    expect(libKey(quest({ title: 'Totally made up' }))).toBeUndefined();
  });
});
