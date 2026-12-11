import { describe, expect, it } from 'vitest';
import { buildDefaultQuests } from '../data/defaultQuests';
import { DAILY_POOL } from '../data/questPool';
import { GEN_CATEGORY } from '../lib/questGen';
import { questCategory } from './QuestMeta';
import { STAT_IDS } from '../lib/irlStats';

const ids = new Set(Object.values(Object.fromEntries(STAT_IDS.map((s) => [s, s]))));

describe('every quest has one clear category (2026-12-07)', () => {
  it('starter quests', () => {
    for (const q of buildDefaultQuests()) expect(ids.has(questCategory(q).id), q.title).toBe(true);
  });

  it('generated challenges map their category to the stat it grows', () => {
    const want = { fitness: 'body', health: 'body', education: 'mind', finance: 'wealth', productivity: 'discipline', discipline: 'discipline', social: 'social' } as const;
    for (const q of DAILY_POOL) expect(questCategory({ category: GEN_CATEGORY[q.cat], title: q.title[0] }).id, q.id).toBe(want[q.cat]);
  });

  it('custom quests: your own pick first, then words in the title, never empty', () => {
    expect(questCategory({ category: 'Custom', title: 'Call grandma', stats: ['social'] }).id).toBe('social');
    expect(questCategory({ category: 'Custom', title: 'Run 5 km' }).id).toBe('body');
    expect(questCategory({ category: '', title: 'Something new' }).id).toBe('discipline');
  });
});
