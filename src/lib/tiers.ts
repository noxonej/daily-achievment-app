import { L } from './lang';

/**
 * Three visible rarity tiers (2026-12-08). The app has several rarity scales (avatar items,
 * perks, world items, quest estimates); players should only ever have to learn three: Everyday,
 * Rare and Mythic. Every scale maps onto these, so a box prize and a shop item that look "rare"
 * use the same colour and the same build-up.
 */
export type Tier = 'everyday' | 'rare' | 'mythic';

export const TIER: Record<Tier, { en: string; lt: string; hex: string; shakes: number; chargeMs: number }> = {
  everyday: { en: 'Everyday', lt: 'Kasdienis', hex: '#9fb3c8', shakes: 2, chargeMs: 600 },
  rare: { en: 'Rare', lt: 'Retas', hex: '#a78bfa', shakes: 3, chargeMs: 750 },
  mythic: { en: 'Mythic', lt: 'Mitinis', hex: '#fcd34d', shakes: 4, chargeMs: 900 },
};

export const tierLabel = (t: Tier) => L(TIER[t].en, TIER[t].lt);

/** Any of the app's rarity names, as one of the three tiers. */
export function tierOf(rarity: string | undefined): Tier {
  switch (rarity) {
    case 'mythic':
    case 'legendary':
      return 'mythic';
    case 'rare':
    case 'epic':
    case 'uncommon':
      return 'rare';
    default:
      return 'everyday';
  }
}
