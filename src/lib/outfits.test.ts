import { describe, expect, it } from 'vitest';
import { reducer } from '../store/reducer';
import { createInitialState } from '../store/state';
import { AVATAR_ITEMS, normalizeLook } from '../data/avatar';
import type { AppState } from './types';
import { MAX_OUTFITS, isWearing, missingPieces, outfitsOf, wearOutfit } from './outfits';

const free = (slot: string) => AVATAR_ITEMS.filter((i) => i.slot === slot && i.unlock.kind === 'free');
const shopHat = AVATAR_ITEMS.find((i) => i.slot === 'headwear' && i.unlock.kind === 'shop')!;
const [hairA, hairB] = free('hair');

function start(): AppState {
  const s = createInitialState();
  return { ...s, bonusXp: 100000, unlockedCosmeticIds: [...s.unlockedCosmeticIds, shopHat.id] };
}
const run = (s: AppState, ...actions: Parameters<typeof reducer>[1][]) => actions.reduce(reducer, s);

describe('saved outfits', () => {
  it('older saves without outfits still work', () => {
    const s = start();
    delete (s as Partial<AppState>).outfits;
    expect(outfitsOf(s)).toEqual([]);
    const next = run(s, { type: 'OUTFIT_SAVE', id: 'a', name: 'Gym' });
    expect(outfitsOf(next)).toHaveLength(1);
    // junk from a bad backup is ignored, not crashed on
    expect(outfitsOf({ outfits: [null, { id: 3 }, 'x'] as never })).toEqual([]);
  });

  it('saves the current look by reference, with a cleaned name, once per id', () => {
    let s = run(start(), { type: 'EQUIP_COSMETIC', slot: 'hair', itemId: hairA.id }, { type: 'EQUIP_COSMETIC', slot: 'headwear', itemId: shopHat.id });
    s = run(s, { type: 'OUTFIT_SAVE', id: 'a', name: '   Party    night   ' }, { type: 'OUTFIT_SAVE', id: 'a', name: 'again' });
    const list = outfitsOf(s);
    expect(list).toHaveLength(1);
    expect(list[0].name).toBe('Party night');
    expect(list[0].look.hair).toBe(hairA.id);
    expect(list[0].look.headwear).toBe(shopHat.id);
    expect('skin' in list[0].look).toBe(false);
    expect(run(s, { type: 'OUTFIT_SAVE', id: 'b', name: '' }).outfits!.at(-1)!.name).toBe('Outfit 2');
  });

  it('switching outfits changes the look but never what you own', () => {
    let s = run(start(), { type: 'EQUIP_COSMETIC', slot: 'hair', itemId: hairA.id }, { type: 'OUTFIT_SAVE', id: 'a', name: 'A' });
    s = run(s, { type: 'EQUIP_COSMETIC', slot: 'hair', itemId: hairB.id }, { type: 'OUTFIT_SAVE', id: 'b', name: 'B' });
    const owned = [...s.unlockedCosmeticIds];
    const worn = run(s, { type: 'OUTFIT_WEAR', id: 'a' });
    expect(worn.character.hair).toBe(hairA.id);
    expect(worn.unlockedCosmeticIds).toEqual(owned);
    expect(isWearing(worn.character, worn.outfits![0])).toBe(true);
    expect(isWearing(worn.character, worn.outfits![1])).toBe(false);
    expect(run(worn, { type: 'OUTFIT_WEAR', id: 'b' }).character.hair).toBe(hairB.id);
    expect(run(worn, { type: 'OUTFIT_WEAR', id: 'nope' })).toBe(worn);
  });

  it('missing items: keeps what you wear in that slot and lists them', () => {
    let s = run(start(), { type: 'EQUIP_COSMETIC', slot: 'headwear', itemId: shopHat.id }, { type: 'EQUIP_COSMETIC', slot: 'hair', itemId: hairA.id });
    s = run(s, { type: 'OUTFIT_SAVE', id: 'a', name: 'A' });
    // the outfit also points at an item that no longer exists
    s = { ...s, outfits: [{ ...s.outfits![0], look: { ...s.outfits![0].look, face: 'retired-thing' } }] };
    // lose the hat (e.g. a restored older backup), wear something else
    s = { ...s, unlockedCosmeticIds: s.unlockedCosmeticIds.filter((x) => x !== shopHat.id), character: { ...s.character, headwear: 'hw-none', hair: hairB.id } };
    const ctx = { level: 1, longestStreak: 0, bought: s.unlockedCosmeticIds, won: s.wonCosmeticIds ?? [] };
    const miss = missingPieces(s.outfits![0], ctx as never).map((m) => m.slot).sort();
    expect(miss).toEqual(['face', 'headwear']);
    const worn = run(s, { type: 'OUTFIT_WEAR', id: 'a' });
    expect(worn.character.hair).toBe(hairA.id);
    expect(worn.character.headwear).toBe(normalizeLook(s.character).headwear);
    expect(worn.character.face).toBe(normalizeLook(s.character).face);
    expect(wearOutfit(s.character, s.outfits![0], ctx as never).hair).toBe(hairA.id);
  });

  it('rename, update, duplicate (a real copy) and delete', () => {
    let s = run(start(), { type: 'EQUIP_COSMETIC', slot: 'hair', itemId: hairA.id }, { type: 'OUTFIT_SAVE', id: 'a', name: 'A' });
    s = run(s, { type: 'OUTFIT_RENAME', id: 'a', name: 'School' });
    expect(s.outfits![0].name).toBe('School');
    expect(run(s, { type: 'OUTFIT_RENAME', id: 'a', name: '   ' }).outfits![0].name).toBe('School');
    s = run(s, { type: 'OUTFIT_DUPLICATE', id: 'a', newId: 'c', name: 'School 2' }, { type: 'OUTFIT_DUPLICATE', id: 'a', newId: 'c', name: 'again' });
    expect(s.outfits!.map((o) => o.name)).toEqual(['School', 'School 2']);
    s = run(s, { type: 'EQUIP_COSMETIC', slot: 'hair', itemId: hairB.id }, { type: 'OUTFIT_UPDATE', id: 'c' });
    expect(s.outfits![0].look.hair).toBe(hairA.id);
    expect(s.outfits![1].look.hair).toBe(hairB.id);
    const owned = [...s.unlockedCosmeticIds];
    s = run(s, { type: 'OUTFIT_DELETE', id: 'a' });
    expect(s.outfits!.map((o) => o.id)).toEqual(['c']);
    expect(s.unlockedCosmeticIds).toEqual(owned);
    expect(s.character.hair).toBe(hairB.id);
  });

  it('keeps at most 12', () => {
    let s = start();
    for (let i = 0; i < MAX_OUTFITS + 3; i++) s = run(s, { type: 'OUTFIT_SAVE', id: `o${i}`, name: `n${i}` });
    expect(outfitsOf(s)).toHaveLength(MAX_OUTFITS);
    expect(run(s, { type: 'OUTFIT_DUPLICATE', id: 'o0', newId: 'x', name: 'x' })).toBe(s);
  });
});
