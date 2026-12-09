import { describe, expect, it } from 'vitest';
import { AVATAR_ITEMS, AVATAR_SLOTS, DEFAULT_LOOK } from '../data/avatar';
import { DECOR, DECOR_SLOTS, PROPERTIES, VEHICLES, canUnlock } from './catalog';
import { SHAPES } from './px/cars';
import { ART_BOUNDS } from './room/artBounds';
import { avatarPixels } from '../components/PixelAvatar';
import { decorTier, vehiclePerk } from '../lib/perks';

/** Quality update 2026-12-07: new items in every category. */
const NEW_STYLE = ['skin-lavender', 'exp-lockedin', 'hair-wolfcut', 'hc-streak', 'out-trench', 'hw-aviator', 'hw-laurel', 'hands-wraps', 'shoes-cleats', 'shoes-hover', 'face-vr', 'bg-library', 'pet-owl', 'pet-turtle'];
const NEW_DECOR = ['wall-subway', 'floor-checker', 'win-shutters', 'light-mirrorball', 'poster-sunrise', 'art-moss', 'shelf-cubby', 'bed-daybed', 'lamp-lava', 'seat-futon', 'table-chess', 'desk-workbench', 'tech-tablet', 'chair-mesh', 'plant-paradise', 'col-rocket', 'rug-sunburst'];
// 2026-12-09: the Monolith and the Neon Arc 88 light cycle joined the dream list.
const DREAM = ['car-aurelia', 'car-zenith', 'car-monolith', 'mc-arc'];

describe('new items in every category', () => {
  it('every style slot got at least one new item, and each draws something new', () => {
    const items = NEW_STYLE.map((id) => AVATAR_ITEMS.find((i) => i.id === id)!);
    expect(items.every(Boolean)).toBe(true);
    for (const s of AVATAR_SLOTS) expect(items.some((i) => i.slot === s.id), s.id).toBe(true);
    const plain = { ...DEFAULT_LOOK, outfit: 'out-tee', headwear: 'hw-none', face: 'face-none', pet: 'pet-none', hands: 'hands-none', shoes: 'shoes-none' };
    const key = (px: (string | null)[][]) => px.map((r) => r.join(',')).join('|');
    for (const i of items.filter((x) => x.slot !== 'backdrop')) expect(key(avatarPixels({ ...plain, [i.slot]: i.id })), i.id).not.toBe(key(avatarPixels(plain)));
  });

  it('every room spot got a new item with its own model and placement bounds', () => {
    for (const s of DECOR_SLOTS) {
      const item = NEW_DECOR.map((id) => DECOR.find((d) => d.id === id)!).find((d) => d.slot === s.id);
      expect(item, s.id).toBeDefined();
      // A genuinely new model, not a recolour of an older one.
      expect(DECOR.filter((d) => d.slot === s.id && d.model === item!.model)).toHaveLength(1);
      if (!['wall', 'floor', 'window', 'light'].includes(s.id)) expect(ART_BOUNDS[`${s.id}:${item!.model}`], s.id).toBeDefined();
      expect(decorTier(item!)).not.toBe('common');
    }
  });

  it('a new home with its own walls and floor', () => {
    const home = PROPERTIES.find((p) => p.id === 'lighthouse')!;
    expect(home.wall).toBe('wall-subway');
    expect(home.floor).toBe('floor-checker');
  });

  it('dream cars: the most expensive things, bought with coins, never chest-only', () => {
    const top = Math.max(...VEHICLES.filter((v) => !DREAM.includes(v.id)).map((v) => v.unlock.coins));
    for (const id of DREAM) {
      const v = VEHICLES.find((x) => x.id === id)!;
      if (v.art.type === 'car') expect(SHAPES[v.art.shape]).toBeDefined();
      expect(v.unlock.chest).toBeFalsy();
      expect(v.unlock.legendary).toBeFalsy();
      expect(v.unlock.milestone).toBeUndefined();
      expect(v.unlock.coins).toBeGreaterThan(top * 2);
      expect(vehiclePerk(v).tier).toBe('legendary');
      // Buyable with enough coins and level.
      expect(canUnlock(v.unlock, { level: 99, availableShards: v.unlock.coins } as never).ok).toBe(true);
      expect(canUnlock(v.unlock, { level: 99, availableShards: v.unlock.coins - 1 } as never).ok).toBe(false);
    }
  });
});
