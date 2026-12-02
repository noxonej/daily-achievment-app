import { describe, expect, it } from 'vitest';
import { AVATAR_ITEMS, DEFAULT_LOOK } from '../data/avatar';
import { avatarPixels } from './PixelAvatar';

const key = (px: (string | null)[][]) => px.map((r) => r.join(',')).join('|');

describe('style items (2026-12-02 drop)', () => {
  it('every item draws, and every outfit, hat and eyewear changes the picture', () => {
    const base = key(avatarPixels({ ...DEFAULT_LOOK, outfit: 'out-tee', headwear: 'hw-none', face: 'face-none' }));
    for (const item of AVATAR_ITEMS) {
      const px = avatarPixels({ ...DEFAULT_LOOK, outfit: 'out-tee', headwear: 'hw-none', face: 'face-none', [item.slot]: item.id });
      expect(px.length).toBeGreaterThan(0);
      if (['outfit', 'headwear', 'face'].includes(item.slot) && !item.id.endsWith('-none') && item.id !== 'out-tee') {
        expect(key(px), item.id).not.toBe(base);
      }
    }
  });

  it('a cap presses spiky hair down instead of letting it poke through', () => {
    const hairColor = '#2a211c';
    const px = avatarPixels({ ...DEFAULT_LOOK, hair: 'hair-spiky', hairColor: 'hc-black', headwear: 'hw-cap' });
    // Above the cap's top row (row 2) nothing of the hair is left.
    for (let y = 0; y < 2; y++) expect(px[y].some((c) => c === hairColor)).toBe(false);
  });

  it('there are a few legendary items you can buy with coins, and they cost the most', () => {
    const shopLegendary = AVATAR_ITEMS.filter((i) => i.rarity === 'legendary' && i.unlock.kind === 'shop');
    expect(shopLegendary.length).toBeGreaterThanOrEqual(3);
    expect(shopLegendary.length).toBeLessThanOrEqual(8);
    const maxEpic = Math.max(...AVATAR_ITEMS.filter((i) => i.rarity === 'epic' && i.unlock.kind === 'shop').map((i) => (i.unlock.kind === 'shop' ? i.unlock.cost : 0)));
    for (const i of shopLegendary) expect(i.unlock.kind === 'shop' && i.unlock.cost).toBeGreaterThan(maxEpic);
  });
});
