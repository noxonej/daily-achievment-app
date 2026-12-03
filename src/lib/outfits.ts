import type { AppState, AvatarSlot, Character, SavedOutfit } from './types';
import { findItem, isOwned, normalizeLook, type OwnershipContext } from '../data/avatar';

/**
 * Saved outfits (master plan task 8, 2026-12-03).
 *
 * An outfit is a name plus the item id worn in each slot. It only *points at* items: saving,
 * copying or deleting an outfit never adds or removes anything from what you own, and switching
 * outfits never takes anything out of your wardrobe. Skin isn't part of an outfit (it's you).
 *
 * If an outfit holds something you no longer have (or an item that was retired), switching to it
 * keeps what you're wearing in that slot and the app tells you which pieces were missing.
 * Outfits are part of the save, so they come back after a restart and travel with the cloud backup.
 */
export const OUTFIT_SLOTS = ['outfit', 'expression', 'hair', 'hairColor', 'headwear', 'face', 'hands', 'shoes', 'pet', 'backdrop'] as const satisfies readonly AvatarSlot[];
export type OutfitSlot = (typeof OUTFIT_SLOTS)[number];
export const MAX_OUTFITS = 12;
export const MAX_NAME = 24;

export function outfitsOf(state: Pick<AppState, 'outfits'>): SavedOutfit[] {
  return Array.isArray(state.outfits) ? state.outfits.filter((o) => o && typeof o.id === 'string' && o.look && typeof o.look === 'object') : [];
}

export function cleanName(name: string | undefined, fallback: string): string {
  const n = (name ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME);
  return n || fallback;
}

/** The outfit part of a look (item ids only, valid ones only). */
export function lookToOutfit(look: Partial<Character>): SavedOutfit['look'] {
  const full = normalizeLook(look);
  const out: SavedOutfit['look'] = {};
  for (const s of OUTFIT_SLOTS) out[s] = full[s];
  return out;
}

/** Pieces of an outfit you can't wear right now: not owned any more, or no longer in Squzo. */
export function missingPieces(o: SavedOutfit, ctx: OwnershipContext): Array<{ slot: OutfitSlot; id: string; name?: string }> {
  const out: Array<{ slot: OutfitSlot; id: string; name?: string }> = [];
  for (const s of OUTFIT_SLOTS) {
    const id = o.look[s];
    if (!id) continue;
    const item = findItem(id);
    if (!item || item.slot !== s || !isOwned(item, ctx)) out.push({ slot: s, id, name: item?.name });
  }
  return out;
}

/** Your look after switching to an outfit: its pieces you own, your current ones where it has a gap. */
export function wearOutfit(current: Character, o: SavedOutfit, ctx: OwnershipContext): Character {
  const next = { ...normalizeLook(current) };
  const missing = new Set(missingPieces(o, ctx).map((m) => m.slot));
  for (const s of OUTFIT_SLOTS) {
    const id = o.look[s];
    if (id && !missing.has(s)) next[s] = id;
  }
  return next;
}

/** Whether you're wearing exactly this outfit right now. */
export function isWearing(current: Character, o: SavedOutfit): boolean {
  const look = normalizeLook(current);
  return OUTFIT_SLOTS.every((s) => !o.look[s] || o.look[s] === look[s]);
}

export function newOutfitId(): string {
  return `of-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
