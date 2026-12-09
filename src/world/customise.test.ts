import { describe, expect, it } from 'vitest';
import { DEFAULT_WORLD, PAINTS, PARTS, VEHICLES, canFit, fitsPart, partKinds, partsOf } from './catalog';
import type { AppState, WorldState } from '../lib/types';
import { worldSlice } from '../store/slices/world';
import { createInitialState } from '../store/state';
import { vehiclePixels } from './px/sprite';

const v = (id: string) => VEHICLES.find((x) => x.id === id)!;
const p = (id: string) => PARTS.find((x) => x.id === id)!;
const withWorld = (world: WorldState): AppState => ({ ...createInitialState(), world, bonusShards: 1_000_000, bonusXp: 10_000_000 });

describe('garage expansion: customisation (2026-12-09)', () => {
  it('every part fits at least one vehicle, and part ids are unique', () => {
    const ids = PARTS.map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const part of PARTS) expect(VEHICLES.some((veh) => fitsPart(veh, part)), part.id).toBe(true);
  });

  it('exclusive wraps fit only the vehicle they were made for', () => {
    for (const part of PARTS.filter((x) => x.only)) {
      for (const veh of VEHICLES) expect(fitsPart(veh, part), `${part.id} on ${veh.id}`).toBe(part.only!.includes(veh.id));
    }
  });

  it("an exclusive can't be bought without its vehicle, or fitted to another one", () => {
    const aurora = p('part-livery-aurora');
    const zenith = v('car-zenith');
    const coupe = v('v-coupe');
    const none = worldSlice(withWorld({ ...DEFAULT_WORLD, paid: {} }), { type: 'WORLD_BUY', id: aurora.id });
    expect(none?.world?.paid[aurora.id]).toBeUndefined();
    // owns the coupe and the wrap (e.g. an old save): still can't put it on the coupe
    const w = { ...DEFAULT_WORLD, paid: { [coupe.id]: 1, [aurora.id]: 1, [zenith.id]: 1 } };
    expect(worldSlice(withWorld(w), { type: 'WORLD_MOD', vehicleId: coupe.id, partId: aurora.id })?.world?.mods?.[coupe.id]?.livery).toBeUndefined();
    expect(worldSlice(withWorld(w), { type: 'WORLD_MOD', vehicleId: zenith.id, partId: aurora.id })?.world?.mods?.[zenith.id]?.livery).toBe('aurora');
  });

  it("locked parts can't be fitted for free", () => {
    const coupe = v('v-coupe');
    const w = { ...DEFAULT_WORLD, paid: { [coupe.id]: 1 } };
    for (const part of PARTS.filter((x) => fitsPart(coupe, x) && !canFit(w, coupe, x))) {
      const next = worldSlice(withWorld(w), { type: 'WORLD_MOD', vehicleId: coupe.id, partId: part.id });
      expect(next?.world?.mods?.[coupe.id]?.[part.kind], part.id).toBeUndefined();
    }
  });

  it('old saves without the new fields still load as stock, and new parts survive a save and reload', () => {
    const cafe = v('mc-cafe');
    const old = { ...DEFAULT_WORLD, paid: { [cafe.id]: 1 }, mods: { [cafe.id]: { rim: 'five' } } } as WorldState;
    const parts = partsOf(old, cafe);
    expect(parts.rim).toBe('five');
    expect(parts.exhaust).toBe('stock');
    expect(parts.finish).toBe('gloss');
    const bought = { ...old, paid: { ...old.paid, 'part-exhaust-titanium': 1800, 'part-finish-pearl': 1300 } };
    let s = withWorld(bought);
    s = worldSlice(s, { type: 'WORLD_MOD', vehicleId: cafe.id, partId: 'part-exhaust-titanium' })!;
    s = worldSlice(s, { type: 'WORLD_MOD', vehicleId: cafe.id, partId: 'part-finish-pearl' })!;
    const reloaded = JSON.parse(JSON.stringify(s.world)) as WorldState;
    expect(partsOf(reloaded, cafe)).toMatchObject({ rim: 'five', exhaust: 'titanium', finish: 'pearl' });
  });

  it('motorcycles and bicycles get parts that make sense for them', () => {
    const bike = v('v-racebike');
    const moto = v('v-moto');
    const sport = v('mc-sport');
    expect(partKinds(bike)).toEqual(expect.arrayContaining(['tyre', 'seat', 'bars', 'decal']));
    expect(partKinds(bike)).not.toContain('exhaust');
    expect(partKinds(moto)).toEqual(expect.arrayContaining(['exhaust', 'bars', 'seat', 'fairing', 'screen', 'mirrors', 'decal']));
    expect(partKinds(moto)).not.toContain('tyre');
    // a fully faired superbike doesn't get a second fairing or a windscreen
    expect(partKinds(sport)).not.toContain('fairing');
    expect(partKinds(sport)).not.toContain('screen');
    expect(fitsPart(bike, p('part-bars-ape'))).toBe(false);
    expect(fitsPart(moto, p('part-bars-drop'))).toBe(false);
    expect(fitsPart(v('v-coupe'), p('part-rim-disc'))).toBe(false);
    expect(fitsPart(bike, p('part-rim-disc'))).toBe(true);
  });

  it('special paints bring their finish, and a chosen finish wins', () => {
    const coupe = v('v-coupe');
    const matte = PAINTS.find((x) => x.id === 'p-matte')!;
    const w = { ...DEFAULT_WORLD, paid: { [coupe.id]: 1, [matte.id]: 1 }, paints: { [coupe.id]: matte.id } } as WorldState;
    expect(partsOf(w, coupe).finish).toBe('matte');
    expect(canFit(w, coupe, p('part-finish-matte'))).toBe(true);
    const chosen = { ...w, mods: { [coupe.id]: { finish: 'gloss' } } };
    expect(partsOf(chosen, coupe).finish).toBe('gloss');
  });

  it('paint finishes look different from each other', () => {
    const coupe = v('v-coupe');
    const base = partsOf(DEFAULT_WORLD, coupe);
    const seen = new Set<string>();
    for (const f of PARTS.filter((x) => x.kind === 'finish')) {
      const px = vehiclePixels(coupe, '#2f62d6', { ...base, finish: f.value });
      seen.add(Array.from(px.d).join(','));
    }
    expect(seen.size).toBe(PARTS.filter((x) => x.kind === 'finish').length);
  });
});
