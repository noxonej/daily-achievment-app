import { describe, expect, it } from 'vitest';
import { AVATAR_ITEMS, DEFAULT_LOOK } from '../data/avatar';
import { avatarPixels, riggedPixels } from './PixelAvatar';
import { normalizeLook } from '../data/avatar';
import { FRAMES } from '../world/char/anim';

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

describe('shoes (2026-12-03)', () => {
  const shoes = AVATAR_ITEMS.filter((i) => i.slot === 'shoes');
  const plain = { ...DEFAULT_LOOK, outfit: 'out-tee', pet: 'pet-none' };

  it('an old save without shoes keeps the outfit boots, exactly as before', () => {
    const { shoes: _none, ...old } = DEFAULT_LOOK;
    expect(normalizeLook(old).shoes).toBe('shoes-none');
    expect(key(avatarPixels(old))).toBe(key(avatarPixels(DEFAULT_LOOK)));
  });

  it('every pair changes only the legs and feet, never the shirt, head or hat', () => {
    const base = avatarPixels(plain);
    for (const item of shoes.filter((i) => i.style !== 'none')) {
      const px = avatarPixels({ ...plain, shoes: item.id });
      expect(key(px), item.id).not.toBe(key(base));
      // Rows 0–23 (head, body, hands) are untouched; tall boots stop at the knee.
      for (let y = 0; y < 24; y++) expect(px[y].join(','), `${item.id} row ${y}`).toBe(base[y].join(','));
    }
  });

  it('shoes are drawn in every animation frame, sitting too, and follow the feet', () => {
    for (const item of shoes.filter((i) => i.style !== 'none')) {
      for (const [f, rig] of Object.entries(FRAMES)) {
        for (const pose of ['stand', 'sit'] as const) {
          const a = riggedPixels({ ...plain, shoes: item.id }, 3, { pose }, rig);
          const b = riggedPixels(plain, 3, { pose }, rig);
          expect(key(a), `${item.id} ${f} ${pose}`).not.toBe(key(b));
        }
      }
    }
  });

  it('prices go up with rarity, with a couple of legendary pairs to save up for', () => {
    const cost = (i: (typeof shoes)[number]) => (i.unlock.kind === 'shop' ? i.unlock.cost : 0);
    const buy = shoes.filter((i) => i.unlock.kind === 'shop');
    const max = (r: string) => Math.max(...buy.filter((i) => i.rarity === r).map(cost));
    const min = (r: string) => Math.min(...buy.filter((i) => i.rarity === r).map(cost));
    expect(max('common')).toBeLessThan(min('rare'));
    expect(max('rare')).toBeLessThan(min('epic'));
    expect(max('epic')).toBeLessThan(min('legendary'));
    expect(buy.filter((i) => i.rarity === 'legendary').length).toBeGreaterThanOrEqual(2);
  });
});
