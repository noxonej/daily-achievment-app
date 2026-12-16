import { describe, expect, it } from 'vitest';
import { catLabel, orderGroup, type GroupItem } from './StatGroups';
import { setLocale } from '../../lib/locale';
import { hasContentLt } from '../../lib/contentText';
import { GEN_CATEGORY } from '../../lib/questGen';

const item = (id: string, cat: string, done = false, bonus = false): GroupItem => ({ id, stat: 'mind', cat, done, bonus, node: null });

describe('order inside a Today group (2026-12-16)', () => {
  it('open quests first, then one bonus block, then everything done, with categories kept together', () => {
    const blocks = orderGroup([
      item('read', 'Mind'),
      item('custom', 'Study'),
      item('journal', 'Mind', true),
      item('meditate', 'Mind'),
      item('gen-edu', 'Education', false, true),
      item('wild', 'Wildcard', true, true),
      item('gen-soc', 'Social', false, true),
    ]);
    expect(blocks.map((b) => b.kind)).toEqual(['todo', 'bonus', 'done']);
    expect(blocks[0].runs.map((r) => [r.cat, r.items.map((i) => i.id)])).toEqual([
      ['Mind', ['read', 'meditate']],
      ['Study', ['custom']],
    ]);
    expect(blocks[1].runs.flatMap((r) => r.items.map((i) => i.id))).toEqual(['gen-edu', 'gen-soc']);
    // Done: your own quests before bonus ones.
    expect(blocks[2].runs.flatMap((r) => r.items.map((i) => i.id))).toEqual(['journal', 'wild']);
  });

  it('leaves out empty blocks', () => {
    expect(orderGroup([item('a', 'Mind')]).map((b) => b.kind)).toEqual(['todo']);
    expect(orderGroup([]).length).toBe(0);
  });

  it('built-in category labels have Lithuanian text', () => {
    for (const c of ['Mind', 'Body', 'Life', 'Social']) expect(hasContentLt(c), c).toBe(true);
    setLocale('lt');
    for (const c of Object.values(GEN_CATEGORY)) expect(catLabel(c), c).not.toBe(c === 'Social' ? 'x' : c);
    expect(catLabel('Wildcard')).toBe('Atradimai');
    expect(catLabel('My own')).toBe('My own');
    setLocale('en');
    expect(catLabel('Fitness')).toBe('Fitness');
  });
});
