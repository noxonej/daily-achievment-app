/**
 * Item rarity bonuses (quality update, 2026-12-07).
 *
 * Every item has a tier: Common, Uncommon, Rare, Epic, Legendary (and Mythic for the daily-box
 * style items). Better tiers give a bigger XP bonus, but only to the kind of quest the item fits:
 *
 * - Style (what your character wears) helps the stat it fits: shoes and gloves help Body, glasses
 *   and hats help Mind, the rest of your look (outfit, hair, face, backdrop, pet) helps Social.
 * - Home (furniture) helps your life at home: bed, plant and rug help Body (sleep, air, moving),
 *   desk, chair and computer help Discipline (focus), sofa and table help Social (having people
 *   over), and the rest of the room (art, shelves, lamps, window, light, walls, floor) helps Mind.
 * - Your main ride (the one shown in the garage) helps Wealth.
 *
 * Fair by design:
 * - Only what you use right now counts: what you wear, what stands in your room (the best item per
 *   spot, so ten copies of a poster count once) and your main ride. Owning more doesn't stack.
 * - At most +STAT_PERK_CAP% per stat. Custom quests never get a bonus (they stay at 5 XP).
 * - Only today's XP uses it. Past days never change, and nothing you own is taken away or changed.
 * - The legendary collection bonus (+1% per legendary car, world/catalog.ts) stays as it was.
 */
import { AVATAR_ITEMS, type AvatarItem } from '../data/avatar';
import { DECOR, decorFor, ownsDecor, owns, VEHICLES, worldOf, DECOR_SLOTS, type DecorItem, type Vehicle } from '../world/catalog';
import { layoutOf } from '../world/room/layout';
import type { AppState, AvatarSlot, DecorSlot } from './types';
import { STATS, STAT_IDS, type StatId } from './irlStats';
import { L, Lf } from './lang';

export type Tier = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythic';
export const TIERS: Tier[] = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'];

/** XP bonus in percent for each tier. Common gives nothing. */
export const TIER_PCT: Record<Tier, number> = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 5, mythic: 6 };
/** Most a single stat can get from items. */
export const STAT_PERK_CAP = 10;

export const TIER_META: Record<Tier, { en: string; lt: string; hex: string }> = {
  common: { en: 'Common', lt: 'Įprastas', hex: '#94a3b8' },
  uncommon: { en: 'Uncommon', lt: 'Neįprastas', hex: '#4ade80' },
  rare: { en: 'Rare', lt: 'Retas', hex: '#38bdf8' },
  epic: { en: 'Epic', lt: 'Epinis', hex: '#a78bfa' },
  legendary: { en: 'Legendary', lt: 'Legendinis', hex: '#fbbf24' },
  mythic: { en: 'Mythic', lt: 'Mitinis', hex: '#e879f9' },
};

export const tierLabel = (t: Tier) => L(TIER_META[t].en, TIER_META[t].lt);

export interface Perk {
  tier: Tier;
  stat: StatId;
  pct: number;
}

const perk = (tier: Tier, stat: StatId): Perk => ({ tier, stat, pct: TIER_PCT[tier] });

/* ---------------------------------------------------------------- tiers */

export const AVATAR_STAT: Record<AvatarSlot, StatId> = {
  shoes: 'body',
  hands: 'body',
  face: 'mind',
  headwear: 'mind',
  outfit: 'social',
  skin: 'social',
  hair: 'social',
  hairColor: 'social',
  expression: 'social',
  backdrop: 'social',
  pet: 'social',
};

/** Style items keep their rarity; a common one you pay for is Uncommon. */
export function avatarTier(item: AvatarItem): Tier {
  if (item.rarity === 'common') return item.unlock.kind === 'free' ? 'common' : 'uncommon';
  return item.rarity;
}

export function avatarPerk(item: AvatarItem): Perk {
  return perk(avatarTier(item), AVATAR_STAT[item.slot]);
}

export const DECOR_STAT: Record<DecorSlot, StatId> = {
  bed: 'body',
  plant: 'body',
  rug: 'body',
  desk: 'discipline',
  chair: 'discipline',
  tech: 'discipline',
  seat: 'social',
  table: 'social',
  poster: 'mind',
  art: 'mind',
  shelf: 'mind',
  collectible: 'mind',
  lamp: 'mind',
  window: 'mind',
  light: 'mind',
  wall: 'mind',
  floor: 'mind',
};

const ORDER = (t: Tier) => TIERS.indexOf(t);
const atLeast = (t: Tier, min: Tier): Tier => (ORDER(t) >= ORDER(min) ? t : min);

/** Furniture has no rarity of its own: it comes from how hard the item is to get. */
export function decorTier(item: DecorItem): Tier {
  const u = item.unlock;
  if (u.legendary) return 'legendary';
  // Chest-only finishes are rare drops.
  if (u.chest) return 'epic';
  // Seasonal items: a small treat, never a must-have.
  if (u.event) return 'uncommon';
  const c = u.coins;
  const byPrice: Tier = c <= 0 ? 'common' : c < 500 ? 'uncommon' : c < 1500 ? 'rare' : c < 3500 ? 'epic' : 'legendary';
  // Milestone items (you have to earn them, not only pay) are at least Rare.
  return u.milestone ? atLeast(byPrice, 'rare') : byPrice;
}

export function decorPerk(item: DecorItem): Perk {
  // Nothing placed ("No poster") is never a bonus.
  if (item.model === 'none') return perk('common', DECOR_STAT[item.slot]);
  return perk(decorTier(item), DECOR_STAT[item.slot]);
}

/** Vehicles keep their rarity; a common one you pay for is Uncommon. */
export function vehicleTier(v: Vehicle): Tier {
  if (v.rarity === 'common') return v.unlock.coins > 0 ? 'uncommon' : 'common';
  return v.rarity;
}

export function vehiclePerk(v: Vehicle): Perk {
  return perk(vehicleTier(v), 'wealth');
}

/* ---------------------------------------------------------------- what counts now */

export interface PerkSource {
  id: string;
  name: string;
  kind: 'style' | 'home' | 'ride';
  perk: Perk;
}

export interface ActivePerks {
  /** Items giving a bonus right now (common items left out). */
  sources: PerkSource[];
  /** Percent per stat, capped at STAT_PERK_CAP. */
  byStat: Record<StatId, number>;
}

const EMPTY: Record<StatId, number> = { body: 0, mind: 0, wealth: 0, discipline: 0, social: 0 };

export function activePerks(state: Pick<AppState, 'character' | 'world'>): ActivePerks {
  const sources: PerkSource[] = [];
  // Style: what you wear (one item per slot).
  for (const [slot, id] of Object.entries(state.character ?? {}) as Array<[AvatarSlot, string]>) {
    const item = AVATAR_ITEMS.find((i) => i.id === id && i.slot === slot);
    if (item) sources.push({ id: item.id, name: item.name, kind: 'style', perk: avatarPerk(item) });
  }
  // Home: the best item per spot that's really in your room.
  const world = worldOf(state as AppState);
  const best = new Map<DecorSlot, DecorItem>();
  const consider = (item: DecorItem | undefined) => {
    if (!item || !ownsDecor(world, item)) return;
    const cur = best.get(item.slot);
    if (!cur || decorPerk(item).pct > decorPerk(cur).pct) best.set(item.slot, item);
  };
  const movable = new Set(layoutOf(world).map((p) => p.id));
  for (const s of DECOR_SLOTS) {
    if (['poster', 'art', 'shelf', 'plant', 'collectible', 'lamp', 'rug'].includes(s.id)) continue;
    consider(decorFor(world, s.id));
  }
  for (const id of movable) consider(DECOR.find((d) => d.id === id));
  for (const item of best.values()) sources.push({ id: item.id, name: item.name, kind: 'home', perk: decorPerk(item) });
  // Ride: the one shown in your garage.
  const v = world.vehicle ? VEHICLES.find((x) => x.id === world.vehicle) : undefined;
  if (v && owns(world, v.id)) sources.push({ id: v.id, name: v.name, kind: 'ride', perk: vehiclePerk(v) });

  const byStat = { ...EMPTY };
  const counted = sources.filter((s) => s.perk.pct > 0);
  for (const s of counted) byStat[s.perk.stat] += s.perk.pct;
  for (const k of STAT_IDS) byStat[k] = Math.min(STAT_PERK_CAP, byStat[k]);
  return { sources: counted, byStat };
}

/** "+2% Body XP" / "+2% Kūno XP". */
export function perkText(p: Pick<Perk, 'pct' | 'stat'>): string {
  const s = STATS[p.stat];
  return Lf(`+${p.pct}% ${s.label} XP`, `+${p.pct}% ${s.lt} XP`, '+{0}% {1} XP', [p.pct, s.label]);
}

/** One line on what the bonus does, for a buy sheet. */
export function perkWhy(kind: PerkSource['kind'], p: Perk): string {
  if (p.pct <= 0) return L('Common: looks only, no bonus.', 'Įprastas: tik išvaizdai, be premijos.');
  const s = STATS[p.stat];
  const on = Lf(`on ${s.label} quests`, `už ${s.lt.toLowerCase()} užduotis`, 'on {0} quests', [s.label]);
  if (kind === 'style') return Lf(`+${p.pct}% XP ${on} while you wear it.`, `+${p.pct}% XP ${on}, kol jį dėvi.`, '+{0}% XP {1} while you wear it.', [p.pct, on]);
  if (kind === 'ride') return Lf(`+${p.pct}% XP ${on} while it's your main ride.`, `+${p.pct}% XP ${on}, kol tai tavo pagrindinė transporto priemonė.`, '+{0}% XP {1} while it\'s your main ride.', [p.pct, on]);
  return Lf(`+${p.pct}% XP ${on} while it's in your room.`, `+${p.pct}% XP ${on}, kol jis tavo kambaryje.`, '+{0}% XP {1} while it\'s in your room.', [p.pct, on]);
}

/** Avatar item by id → perk (for UI that only has ids). */
export function perkOfId(id: string): { kind: PerkSource['kind']; perk: Perk } | undefined {
  const a = AVATAR_ITEMS.find((i) => i.id === id);
  if (a) return { kind: 'style', perk: avatarPerk(a) };
  const d = DECOR.find((i) => i.id === id);
  if (d) return { kind: 'home', perk: decorPerk(d) };
  const v = VEHICLES.find((i) => i.id === id);
  if (v) return { kind: 'ride', perk: vehiclePerk(v) };
  return undefined;
}
