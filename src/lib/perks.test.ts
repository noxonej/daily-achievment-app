import { describe, expect, it } from 'vitest';
import { reducer } from '../store/reducer';
import { createInitialState } from '../store/state';
import { todayKey } from './date';
import { isCriticalHit } from './rewards';
import { AVATAR_ITEMS } from '../data/avatar';
import { DECOR, VEHICLES, worldOf } from '../world/catalog';
import { STAT_PERK_CAP, TIERS, TIER_PCT, activePerks, avatarPerk, decorPerk, decorTier, vehiclePerk } from './perks';
import type { AppState, Quest } from './types';

const item = (id: string) => AVATAR_ITEMS.find((i) => i.id === id)!;
const decor = (id: string) => DECOR.find((i) => i.id === id)!;
const car = (id: string) => VEHICLES.find((i) => i.id === id)!;

const lib = (id: string, title: string, category: string): Quest => ({ id, title, frequency: 'daily', difficulty: 'medium', xp: 30, icon: '📖', category, custom: false, archived: false, createdAt: '' });
const calm = (n: number) => Array.from({ length: 200 }, (_, i) => `q${i}`).filter((id) => !isCriticalHit(todayKey(), id)).slice(0, n);
const [A, B, C] = calm(3);
function base(): AppState {
  const s = createInitialState();
  return { ...s, quests: [lib(A, 'Read 15 pages', 'Mind'), lib(B, 'Journal', 'Mind'), lib(C, 'Push-ups', 'Body'), { ...lib('c', 'My thing', 'Mind'), custom: true, xp: 5 }] };
}
const xpToday = (s: AppState) => s.dayLogs[todayKey()]?.xpEarned ?? 0;
const tick = (s: AppState, id: string) => reducer(s, { type: 'TOGGLE_QUEST', questId: id });
const wear = (s: AppState, slot: string, id: string): AppState => ({ ...s, character: { ...s.character, [slot]: id } });

describe('item tiers', () => {
  it('bonus grows with each tier, common gives nothing', () => {
    const pcts = TIERS.map((t) => TIER_PCT[t]);
    expect(pcts[0]).toBe(0);
    for (let i = 1; i < pcts.length; i++) expect(pcts[i]).toBeGreaterThan(pcts[i - 1]);
  });

  it('style: free is common, paid common is uncommon, rarity kept above that', () => {
    expect(avatarPerk(item('shoes-none')).tier).toBe('common');
    expect(avatarPerk(item('shoes-white'))).toEqual({ tier: 'uncommon', stat: 'body', pct: 1 });
    expect(avatarPerk(item('face-goggles'))).toEqual({ tier: 'rare', stat: 'mind', pct: 2 });
    expect(avatarPerk(item('face-diamond'))).toEqual({ tier: 'legendary', stat: 'mind', pct: 5 });
    expect(avatarPerk(item('out-holo')).tier).toBe('mythic');
  });

  it('furniture tier comes from how hard it is to get', () => {
    expect(decorTier(decor('chair-stool'))).toBe('common');
    expect(decorTier(decor('chair-office'))).toBe('uncommon');
    expect(decorTier(decor('chair-racer'))).toBe('rare');
    expect(decorTier(decor('chair-egg'))).toBe('epic');
    expect(decorTier(decor('chair-throne-white'))).toBe('epic'); // chest-only
    expect(decorTier(decor('bed-royal'))).toBe('legendary');
    expect(decorTier(decor('poster-periodic'))).toBe('rare'); // free, but earned by a milestone
    expect(decorTier(decor('rug-xmas'))).toBe('uncommon'); // seasonal
    expect(decorPerk(decor('poster-none')).pct).toBe(0);
    expect(decorPerk(decor('desk-exec')).stat).toBe('discipline');
    expect(decorPerk(decor('bed-canopy')).stat).toBe('body');
  });

  it('rides help Wealth, legendaries most', () => {
    expect(vehiclePerk(car('v-bike')).pct).toBe(0);
    expect(vehiclePerk(car('v-scooter'))).toEqual({ tier: 'uncommon', stat: 'wealth', pct: 1 });
    expect(vehiclePerk(car('lg-phantom')).pct).toBe(5);
  });

  it('every item in the game has a tier', () => {
    for (const i of AVATAR_ITEMS) expect(TIERS).toContain(avatarPerk(i).tier);
    for (const i of DECOR) expect(TIERS).toContain(decorPerk(i).tier);
    for (const i of VEHICLES) expect(TIERS).toContain(vehiclePerk(i).tier);
  });
});

describe('what counts', () => {
  it('only what you wear, with a cap per stat', () => {
    let s = base();
    expect(activePerks(s).byStat.mind).toBe(0);
    s = wear(s, 'face', 'face-diamond');
    expect(activePerks(s).byStat.mind).toBe(5);
    s = wear(s, 'headwear', 'hw-suncrown');
    expect(activePerks(s).byStat.mind).toBe(STAT_PERK_CAP);
  });

  it('furniture counts only when you own it and it is in your room, best per spot', () => {
    const s = base();
    const notOwned: AppState = { ...s, world: { ...worldOf(s), decor: { ...worldOf(s).decor, bed: 'bed-royal' } } };
    expect(activePerks(notOwned).byStat.body).toBe(0);
    const owned: AppState = { ...notOwned, world: { ...notOwned.world!, paid: { ...notOwned.world!.paid, 'bed-royal': 4800 } } };
    expect(activePerks(owned).byStat.body).toBe(5);
    const two: AppState = {
      ...s,
      world: { ...worldOf(s), paid: { 'poster-trio': 1200, 'poster-city': 380 }, layout: [{ uid: 'a', id: 'poster-city', x: 100, y: 100 }, { uid: 'b', id: 'poster-trio', x: 300, y: 100 }, { uid: 'c', id: 'poster-trio', x: 500, y: 100 }] },
    };
    expect(activePerks(two).byStat.mind).toBe(2);
  });

  it('your main ride counts, not the whole garage', () => {
    const s = base();
    const w: AppState = { ...s, world: { ...worldOf(s), paid: { 'car-gt': 14000, 'v-hatch': 3500 }, vehicle: 'v-hatch' } };
    expect(activePerks(w).byStat.wealth).toBe(2);
    expect(activePerks({ ...w, world: { ...w.world!, vehicle: 'car-gt' } }).byStat.wealth).toBe(3);
  });
});

describe('XP with item bonuses', () => {
  it('adds the bonus to matching quests only, never custom ones', () => {
    const plain = tick(tick(tick(tick(base(), A), B), C), 'c');
    const s = tick(tick(tick(tick(wear(base(), 'face', 'face-diamond'), A), B), C), 'c');
    // Two Mind quests of 30 XP at +5% = +3 XP. Body and custom stay the same.
    expect(xpToday(s) - xpToday(plain)).toBe(3);
    expect(s.dayLogs[todayKey()].perkXp).toBe(3);
  });

  it('taking the item off later keeps what was earned; unticking drops it', () => {
    let s = tick(tick(wear(base(), 'face', 'face-diamond'), A), B);
    const earned = xpToday(s);
    s = wear(s, 'face', 'face-none');
    s = tick(s, C);
    expect(xpToday(s)).toBeGreaterThan(earned);
    expect(s.dayLogs[todayKey()].perkXp).toBe(3);
    s = tick(s, A);
    expect(s.dayLogs[todayKey()].perkPct?.[A]).toBeUndefined();
  });
});
