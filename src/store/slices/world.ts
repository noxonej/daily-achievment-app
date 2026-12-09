/** Reducer slice: Wardrobe and World: cosmetics, chests, home, decor, garage and cars. Returns undefined for actions it doesn't handle. */
import type { AppState } from '../../lib/types';
import { DECOR, GARAGE_ENVS, GARAGE_SLOTS, GARAGE_UPGRADES, LEGENDARY_PICKS, PAINTS, PARTS, PROPERTIES, VEHICLES, canFit, worldChestPool, canUnlock, fitsPart, MAX_EXTRAS, garageSpots, garageUsed, legendaryPool, owns, ownsDecor, unlockOf, worldOf } from '../../world/catalog';
import { MAX_PLACED, boxOf, clampSpot, freeSpot, isMovable, itemOf, layoutOf, tidyLayout } from '../../world/room/layout';
import { buyXp as xpForBuy } from '../../lib/xp';
import { applyGiveAway, applySale, soldBefore } from '../../world/sell';
import { nowDate } from '../../lib/clock';
import { grantBoost } from '../../lib/boosts';
import { MAX_OUTFITS, cleanName, lookToOutfit, outfitsOf, wearOutfit } from '../../lib/outfits';
import { CHEST_DUPLICATE_SHARDS, chestPool, findItem, isOwned, normalizeLook } from '../../data/avatar';
import {  computeDerivedStats } from '../../lib/stats';
import type { Action } from '../actions';
import {  ownership } from '../state';

export function worldSlice(state: AppState, action: Action): AppState | undefined {
  switch (action.type) {
    case 'UNLOCK_COSMETIC': {
      const item = findItem(action.itemId);
      if (!item || item.unlock.kind !== 'shop') return state;
      const stats = computeDerivedStats(state);
      if (isOwned(item, ownership(state, stats)) || stats.availableShards < item.unlock.cost) return state;
      return {
        ...state,
        unlockedCosmeticIds: [...state.unlockedCosmeticIds, action.itemId],
        purchases: { ...(state.purchases ?? {}), [action.itemId]: item.unlock.cost },
        bonusXp: (state.bonusXp ?? 0) + xpForBuy(item.unlock.cost),
      };
    }


    case 'WORLD_BUY': {
      const world = worldOf(state);
      const unlock = unlockOf(action.id);
      if (!unlock || owns(world, action.id)) return state;
      const vehicle = VEHICLES.find((v) => v.id === action.id);
      if (vehicle && garageUsed(world) >= garageSpots(world)) return state;
      if (!canUnlock(unlock, computeDerivedStats(state)).ok) return state;
      // An exclusive part can only be bought by someone who owns the vehicle it was made for.
      const exclusive = PARTS.find((p) => p.id === action.id)?.only;
      if (exclusive && !exclusive.some((id) => owns(world, id))) return state;
      const next = { ...world, paid: { ...world.paid, [action.id]: unlock.coins } };
      if (PROPERTIES.some((p) => p.id === action.id)) {
        // A new home shows its own walls and floor (you can still repaint them).
        next.property = action.id;
        next.decor = { ...next.decor, wall: undefined, floor: undefined };
        next.tints = undefined;
      }
      const decor = DECOR.find((d) => d.id === action.id);
      if (decor) next.decor = { ...world.decor, [decor.slot]: decor.id };
      // Decorations go into the room where you previewed them, or the nearest free spot.
      if (decor && isMovable(decor.slot) && decor.model !== 'none') {
        const layout = layoutOf(world);
        if (layout.length < MAX_PLACED) {
          const [, , w, h] = boxOf({ id: decor.id, x: 0, y: 0 });
          const at = action.at ? clampSpot(decor.slot, action.at.x, action.at.y, w, h) : freeSpot(world, layout, decor.id);
          next.layout = [...layout, { uid: action.uid ?? `b${Object.keys(world.paid).length}-${decor.id}`, id: decor.id, ...at }];
        }
      }
      if (vehicle) next.vehicle = vehicle.id;
      // A new home has a different window and walls: move anything that no longer fits (2026-12-02).
      const tidied = PROPERTIES.some((p) => p.id === action.id) ? tidyLayout(next) : next;
      if (tidied !== next) next.layout = tidied.layout;
      if (GARAGE_ENVS.some((g) => g.id === action.id)) next.garage = action.id;
      // A new garage decoration goes up straight away, in its own slot.
      const upgrade = GARAGE_UPGRADES.find((g) => g.id === action.id);
      if (upgrade) next.garageDecor = { ...(world.garageDecor ?? {}), [upgrade.slot]: upgrade.id };
      if (PAINTS.some((p) => p.id === action.id) && action.vehicleId && owns(world, action.vehicleId)) {
        next.paints = { ...(world.paints ?? {}), [action.vehicleId]: action.id };
      }
      const bought = PARTS.find((p) => p.id === action.id);
      const forVehicle = action.vehicleId ? VEHICLES.find((v) => v.id === action.vehicleId) : undefined;
      if (bought && forVehicle && owns(world, forVehicle.id) && fitsPart(forVehicle, bought)) {
        next.mods = { ...(world.mods ?? {}), [forVehicle.id]: { ...(world.mods?.[forVehicle.id] ?? {}), [bought.kind]: bought.value } };
      }
      // Buying something back that you sold gives no purchase XP (no sell-and-rebuy XP farming).
      // Capped (2026-12-08): a 120,000-coin dream car gave 12,000 XP, several levels in one tap.
      const buyXp = soldBefore(world, action.id) ? 0 : xpForBuy(unlock.coins);
      return { ...state, world: next, bonusXp: (state.bonusXp ?? 0) + buyXp };
    }


    case 'WORLD_SELL': {
      const world = worldOf(state);
      const next = applySale(world, action.vehicleId, action.tx, nowDate().toISOString());
      return next === world ? state : { ...state, world: next };
    }

    case 'WORLD_GIVE_AWAY': {
      const world = worldOf(state);
      const next = applyGiveAway(world, action.vehicleId, action.tx, nowDate().toISOString());
      return next === world ? state : { ...state, world: next };
    }


    case 'WORLD_MOVE': {
      const world = worldOf(state);
      if (!PROPERTIES.some((p) => p.id === action.property) || !owns(world, action.property)) return state;
      // Things that would hang over the new window or sit on its beams move to a free spot (2026-12-02).
      return { ...state, world: tidyLayout({ ...world, property: action.property, decor: { ...world.decor, wall: undefined, floor: undefined }, tints: undefined }) };
    }


    case 'WORLD_PLACE': {
      const world = worldOf(state);
      const item = DECOR.find((d) => d.id === action.itemId && d.slot === action.slot);
      if (!item || !ownsDecor(world, item)) return state;
      const decor = { ...world.decor, [action.slot]: item.id };
      // Decorations live in the layout now: "Put it in my home" (chest prizes) adds it at a free spot.
      // Before 2026-12-02 this only changed `decor`, so in a decorated room nothing appeared.
      if (isMovable(item.slot) && item.model !== 'none') {
        const layout = layoutOf(world);
        if (layout.some((p) => p.id === item.id) || layout.length >= MAX_PLACED) return { ...state, world: { ...world, decor } };
        const uid = `p${Date.now().toString(36)}`;
        return { ...state, world: { ...world, decor, layout: [...layout, { uid, id: item.id, ...freeSpot(world, layout, item.id) }] } };
      }
      return { ...state, world: { ...world, decor } };
    }


    case 'WORLD_EXTRA_ADD': {
      const world = worldOf(state);
      const item = DECOR.find((d) => d.id === action.itemId);
      if (!item || (item.slot !== 'shelf' && item.slot !== 'collectible') || item.model === 'none' || !ownsDecor(world, item)) return state;
      const extras = (world.extras ?? []).filter((e) => e.id !== item.id);
      if (extras.length >= MAX_EXTRAS) return state;
      return { ...state, world: { ...world, extras: [...extras, { id: item.id, x: Math.round(action.x), y: Math.round(action.y) }] } };
    }

    case 'WORLD_LAYOUT_ADD': {
      const world = worldOf(state);
      const item = itemOf({ id: action.itemId });
      const layout = layoutOf(world);
      if (!item || !isMovable(item.slot) || item.model === 'none' || !ownsDecor(world, item) || layout.length >= MAX_PLACED || layout.some((p) => p.uid === action.uid)) return state;
      const s = item.slot === 'poster' || item.slot === 'art' ? action.s : undefined;
      const [, , w, h] = boxOf({ id: item.id, x: 0, y: 0, s });
      const at = clampSpot(item.slot, action.x, action.y, w, h);
      return { ...state, world: { ...world, layout: [...layout, { uid: action.uid, id: item.id, ...at, ...(s && s !== 'm' ? { s } : {}) }], decor: { ...world.decor, [item.slot]: item.id } } };
    }

    case 'WORLD_LAYOUT_MOVE': {
      const world = worldOf(state);
      const layout = layoutOf(world);
      const p = layout.find((x) => x.uid === action.uid);
      const item = p && itemOf(p);
      if (!p || !item) return state;
      const s = item.slot === 'poster' || item.slot === 'art' ? action.s ?? p.s : undefined;
      const [, , w, h] = boxOf({ ...p, s });
      const at = clampSpot(item.slot, action.x, action.y, w, h);
      const moved: typeof p = { uid: p.uid, id: p.id, ...at, ...(s && s !== 'm' ? { s } : {}) };
      return { ...state, world: { ...world, layout: layout.map((x) => (x.uid === p.uid ? moved : x)) } };
    }

    case 'WORLD_LAYOUT_REMOVE': {
      const world = worldOf(state);
      return { ...state, world: { ...world, layout: layoutOf(world).filter((x) => x.uid !== action.uid) } };
    }

    case 'WORLD_EXTRA_REMOVE': {
      const world = worldOf(state);
      return { ...state, world: { ...world, extras: (world.extras ?? []).filter((_, i) => i !== action.index) } };
    }


    case 'WORLD_FEATURE': {
      const world = worldOf(state);
      if (!owns(world, action.vehicleId)) return state;
      return { ...state, world: { ...world, vehicle: action.vehicleId } };
    }


    case 'WORLD_PAINT': {
      const world = worldOf(state);
      if (!owns(world, action.vehicleId) || !owns(world, action.paint)) return state;
      return { ...state, world: { ...world, paints: { ...(world.paints ?? {}), [action.vehicleId]: action.paint } } };
    }


    case 'WORLD_MOD': {
      const world = worldOf(state);
      const vehicle = VEHICLES.find((v) => v.id === action.vehicleId);
      const p = PARTS.find((x) => x.id === action.partId);
      if (!vehicle || !p || !owns(world, vehicle.id) || !canFit(world, vehicle, p)) return state;
      const mods = { ...(world.mods ?? {}), [vehicle.id]: { ...(world.mods?.[vehicle.id] ?? {}), [p.kind]: p.value } };
      return { ...state, world: { ...world, mods } };
    }


    case 'WORLD_TINT': {
      const world = worldOf(state);
      if (action.color !== null && !/^#[0-9a-f]{6}$/i.test(action.color)) return state;
      const tints = { ...world.tints, [action.part]: action.color ?? undefined };
      return { ...state, world: { ...world, tints } };
    }

    case 'WORLD_SIZE': {
      const world = worldOf(state);
      return { ...state, world: { ...world, sizes: { ...world.sizes, [action.slot]: action.size } } };
    }

    case 'WORLD_GARAGE_DECOR': {
      const world = worldOf(state);
      if (!GARAGE_SLOTS.some((g) => g.id === action.slot)) return state;
      if (action.id !== 'none') {
        const u = GARAGE_UPGRADES.find((g) => g.id === action.id);
        // Only something you own, and only in its own slot.
        if (!u || u.slot !== action.slot || !owns(world, u.id)) return state;
      }
      return { ...state, world: { ...world, garageDecor: { ...(world.garageDecor ?? {}), [action.slot]: action.id } } };
    }

    case 'WORLD_GARAGE': {
      const world = worldOf(state);
      if (!GARAGE_ENVS.some((g) => g.id === action.id) || !owns(world, action.id)) return state;
      return { ...state, world: { ...world, garage: action.id } };
    }


    case 'LEGENDARY_PICK': {
      const world = worldOf(state);
      const pick = LEGENDARY_PICKS.find((p) => p.id === action.pickId);
      const stats = computeDerivedStats(state);
      if (!pick || (world.picks ?? []).includes(pick.id) || stats[pick.stat] < pick.target) return state;
      if (!legendaryPool(world).some((v) => v.id === action.vehicleId)) return state;
      // Legendaries never need a free garage spot: they get their own plinth.
      return { ...state, world: { ...world, picks: [...(world.picks ?? []), pick.id], paid: { ...world.paid, [action.vehicleId]: 0 }, vehicle: action.vehicleId } };
    }


    case 'EQUIP_COSMETIC': {
      const item = findItem(action.itemId);
      if (!item || item.slot !== action.slot) return state;
      if (!isOwned(item, ownership(state, computeDerivedStats(state)))) return state;
      return { ...state, character: { ...normalizeLook(state.character), [action.slot]: action.itemId } };
    }


    case 'OUTFIT_SAVE': {
      const list = outfitsOf(state);
      if (!action.id || list.some((o) => o.id === action.id) || list.length >= MAX_OUTFITS) return state;
      const at = nowDate().toISOString();
      const outfit = { id: action.id.slice(0, 40), name: cleanName(action.name, `Outfit ${list.length + 1}`), look: lookToOutfit(state.character), createdAt: at, updatedAt: at };
      return { ...state, outfits: [...list, outfit] };
    }

    case 'OUTFIT_RENAME': {
      const list = outfitsOf(state);
      const o = list.find((x) => x.id === action.id);
      if (!o) return state;
      const name = cleanName(action.name, o.name);
      if (name === o.name) return state;
      return { ...state, outfits: list.map((x) => (x.id === o.id ? { ...x, name, updatedAt: nowDate().toISOString() } : x)) };
    }

    case 'OUTFIT_UPDATE': {
      const list = outfitsOf(state);
      if (!list.some((x) => x.id === action.id)) return state;
      return { ...state, outfits: list.map((x) => (x.id === action.id ? { ...x, look: lookToOutfit(state.character), updatedAt: nowDate().toISOString() } : x)) };
    }

    case 'OUTFIT_DUPLICATE': {
      const list = outfitsOf(state);
      const o = list.find((x) => x.id === action.id);
      if (!o || !action.newId || list.some((x) => x.id === action.newId) || list.length >= MAX_OUTFITS) return state;
      const at = nowDate().toISOString();
      return { ...state, outfits: [...list, { ...o, look: { ...o.look }, id: action.newId.slice(0, 40), name: cleanName(action.name, o.name), createdAt: at, updatedAt: at }] };
    }

    case 'OUTFIT_DELETE': {
      const list = outfitsOf(state);
      if (!list.some((x) => x.id === action.id)) return state;
      return { ...state, outfits: list.filter((x) => x.id !== action.id) };
    }

    case 'OUTFIT_WEAR': {
      const o = outfitsOf(state).find((x) => x.id === action.id);
      if (!o) return state;
      const character = wearOutfit(state.character, o, ownership(state, computeDerivedStats(state)));
      return { ...state, character };
    }

    case 'OPEN_CHEST': {
      const stats = computeDerivedStats(state);
      if (stats.chestsAvailable <= 0) return state;
      const chestsOpened = (state.chestsOpened ?? 0) + 1;
      if (action.skip) return { ...state, chestsOpened, skipPasses: (state.skipPasses ?? 0) + 1 };
      // A boost from the chest goes to your inventory; you switch it on yourself (master plan task 5).
      if (action.boost === 'xp' || action.boost === 'coin') return grantBoost({ ...state, chestsOpened }, action.boost);
      if (action.worldId) {
        const world = worldOf(state);
        if (!worldChestPool(world).some((d) => d.id === action.worldId) && !legendaryPool(world).some((v) => v.id === action.worldId)) return state;
        // Chest drops cost nothing: they're stored as paid with 0 coins.
        return { ...state, chestsOpened, world: { ...world, paid: { ...world.paid, [action.worldId]: 0 } } };
      }
      if (action.itemId === null) {
        return { ...state, chestsOpened, bonusShards: (state.bonusShards ?? 0) + CHEST_DUPLICATE_SHARDS };
      }
      const valid = chestPool(ownership(state, stats)).some((i) => i.id === action.itemId);
      if (!valid) return state;
      return { ...state, chestsOpened, wonCosmeticIds: [...(state.wonCosmeticIds ?? []), action.itemId] };
    }

    default:
      return undefined;
  }
}
