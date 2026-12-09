import { describe, expect, it } from 'vitest';
import { DEFAULT_WORLD, ENV_SLOTS, GARAGE_ENVS, GARAGE_UPGRADES, VEHICLES, garageDecorOf, garageUpgradesOf, owns, tunedStats, unlockOf } from './catalog';
import { DECOR_IDS, FLOOR, GARAGE_PLACES, LAYOUT, drawGarage, stageLift } from './px/garage';
import { createInitialState } from '../store/state';
import { worldSlice } from '../store/slices/world';
import type { AppState, WorldState } from '../lib/types';

const withWorld = (world: WorldState): AppState => ({ ...createInitialState(), world, bonusShards: 1_000_000, bonusXp: 10_000_000 });

/** Pixels that differ between two drawings, as a list of [x, y]. */
function changed(a: { w: number; d: Uint8ClampedArray }, b: { d: Uint8ClampedArray }): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let i = 0; i < a.d.length; i += 4) if (a.d[i] !== b.d[i] || a.d[i + 1] !== b.d[i + 1] || a.d[i + 2] !== b.d[i + 2]) out.push([(i / 4) % a.w, Math.floor(i / 4 / a.w)]);
  return out;
}

const OLD_SIX = ['gu-lights', 'gu-toolwall', 'gu-floor', 'gu-lounge', 'gu-neon', 'gu-plinth'];
const stage = { x0: 62, x1: 182 };

describe('garage upgrades', () => {
  it('are bought, not free, and known to the shop', () => {
    for (const u of GARAGE_UPGRADES) {
      expect(unlockOf(u.id)).toBeDefined();
      expect(owns(DEFAULT_WORLD, u.id)).toBe(false);
    }
    const world = { ...DEFAULT_WORLD, paid: { 'gu-neon': 2200 } };
    expect([...garageUpgradesOf(world)]).toEqual(['gu-neon']);
  });

  it('every decoration has art, and every place is drawn', () => {
    for (const u of GARAGE_UPGRADES) expect(DECOR_IDS, u.id).toContain(u.id);
    for (const e of GARAGE_ENVS) {
      expect(GARAGE_PLACES, e.id).toContain(e.id);
      expect(ENV_SLOTS[e.id], e.id).toBeDefined();
    }
  });

  it('change the garage picture', () => {
    for (const u of GARAGE_UPGRADES) {
      const env = Object.keys(ENV_SLOTS).find((e) => ENV_SLOTS[e].includes(u.slot))!;
      const plain = drawGarage(env, new Set(), new Set(), stage);
      const built = drawGarage(env, new Set(), new Set([u.id]), stage);
      expect(changed(plain, built).length, u.id).toBeGreaterThan(0);
    }
  });
});

describe('decorations stay in their spot (2026-12-09)', () => {
  // The places where people look: the vehicle and the character must never be covered.
  const inRect = (x: number, y: number, r: { x: number; y: number; w: number; h: number }, pad = 2) => x >= r.x - pad && x < r.x + r.w + pad && y >= r.y - pad && y < r.y + r.h + pad;

  it('wall pieces stay inside their wall spot, above every roof', () => {
    for (const u of GARAGE_UPGRADES.filter((g) => g.slot === 'wallC' || g.slot === 'wallR')) {
      for (const env of ['gx-lockup', 'gx-workshop', 'gx-pro', 'gx-luxury']) {
        const plain = drawGarage(env, new Set(), new Set(), stage);
        const built = drawGarage(env, new Set(), new Set([u.id]), stage);
        const rect = u.slot === 'wallC' ? LAYOUT.wallC : LAYOUT.wallR;
        for (const [x, y] of changed(plain, built)) {
          // the place's own piece for that spot goes away, which is inside the same spot
          expect(inRect(x, y, rect), `${u.id} in ${env} at ${x},${y}`).toBe(true);
          expect(y, `${u.id} too low`).toBeLessThan(50);
        }
      }
    }
  });

  it('corner pieces stand on the floor left of the character', () => {
    for (const u of GARAGE_UPGRADES.filter((g) => g.slot === 'corner')) {
      const plain = drawGarage('gx-lockup', new Set(), new Set(), stage);
      const built = drawGarage('gx-lockup', new Set(), new Set([u.id]), stage);
      const px = changed(plain, built);
      for (const [x, y] of px) {
        expect(x, `${u.id} reaches the character`).toBeLessThan(30);
        expect(y, `${u.id} too high`).toBeGreaterThanOrEqual(LAYOUT.corner.top - 1);
      }
      // touches the floor line: nothing floats
      expect(px.some(([, y]) => y >= FLOOR - 2), `${u.id} floats`).toBe(true);
    }
  });

  it('stages follow the ride, whatever its size', () => {
    for (const id of ['gu-plinth', 'gu-lift', 'gu-turntable']) {
      for (const s of [{ x0: 62, x1: 182 }, { x0: 90, x1: 158 }]) {
        const plain = drawGarage('gx-lockup', new Set(), new Set(), s);
        const px = changed(plain, drawGarage('gx-lockup', new Set(), new Set([id]), s));
        const xs = px.map(([x]) => x);
        expect(Math.min(...xs), id).toBeGreaterThanOrEqual(s.x0 - 12);
        expect(Math.max(...xs), id).toBeLessThanOrEqual(s.x1 + 12);
      }
    }
    expect(stageLift(new Set(['gu-plinth']))).toBeGreaterThan(0);
    expect(stageLift(new Set(['gu-lift']))).toBe(0);
  });
});

describe('choosing decorations', () => {
  const withPaid = (ids: string[]) => ({ ...DEFAULT_WORLD, paid: Object.fromEntries(ids.map((id) => [id, 1])) });

  it('old saves keep every upgrade they bought on show', () => {
    const world = withPaid(OLD_SIX);
    expect([...garageDecorOf(world, 'gx-lockup')].sort()).toEqual([...OLD_SIX].sort());
  });

  it('places without a spot leave it out, and it comes back elsewhere', () => {
    const world = withPaid(OLD_SIX);
    const roof = garageDecorOf(world, 'gx-rooftop');
    expect(roof.has('gu-toolwall')).toBe(false);
    expect(roof.has('gu-lights')).toBe(false);
    expect(roof.has('gu-plinth')).toBe(true);
    expect(garageDecorOf(world, 'gx-workshop').has('gu-toolwall')).toBe(true);
  });

  it('one per slot: your pick, or none', () => {
    const world = { ...withPaid(['gu-toolwall', 'gu-posters']), garageDecor: { wallC: 'gu-toolwall' } };
    const on = garageDecorOf(world, 'gx-lockup');
    expect(on.has('gu-toolwall')).toBe(true);
    expect(on.has('gu-posters')).toBe(false);
    expect(garageDecorOf({ ...world, garageDecor: { wallC: 'none' } }, 'gx-lockup').size).toBe(0);
  });

  it('a preview replaces what is in that slot', () => {
    const world = withPaid(['gu-toolwall']);
    const on = garageDecorOf(world, 'gx-lockup', 'gu-screen');
    expect(on.has('gu-screen')).toBe(true);
    expect(on.has('gu-toolwall')).toBe(false);
  });

  it('the reducer only puts up what you own, in its own slot; buying puts it up', () => {
    const s0 = withWorld({ ...DEFAULT_WORLD, paid: { 'gu-toolwall': 700 } });
    expect(worldSlice(s0, { type: 'WORLD_GARAGE_DECOR', slot: 'wallC', id: 'gu-posters' })).toBe(s0);
    expect(worldSlice(s0, { type: 'WORLD_GARAGE_DECOR', slot: 'wallR', id: 'gu-toolwall' })).toBe(s0);
    expect(worldSlice(s0, { type: 'WORLD_GARAGE_DECOR', slot: 'nope', id: 'none' })).toBe(s0);
    expect(worldSlice(s0, { type: 'WORLD_GARAGE_DECOR', slot: 'wallC', id: 'none' })?.world?.garageDecor?.wallC).toBe('none');
    const bought = worldSlice(s0, { type: 'WORLD_BUY', id: 'gu-posters' });
    expect(bought?.world?.paid['gu-posters']).toBeDefined();
    expect(bought?.world?.garageDecor?.wallC).toBe('gu-posters');
    expect(garageDecorOf(bought!.world!, 'gx-lockup').has('gu-posters')).toBe(true);
    // the tool wall is still yours, ready to put back up
    expect(worldSlice(bought!, { type: 'WORLD_GARAGE_DECOR', slot: 'wallC', id: 'gu-toolwall' })?.world?.garageDecor?.wallC).toBe('gu-toolwall');
  });
});

describe('tuned stats', () => {
  const car = VEHICLES.find((v) => v.stats)!;
  it('factory parts keep the factory numbers', () => {
    expect(tunedStats(car, {})).toEqual(car.stats);
  });
  it('a wide body and a wing make it quicker', () => {
    const t = tunedStats(car, { kit: 'wide', spoiler: 'gt' })!;
    expect(t.hp).toBeGreaterThan(car.stats!.hp);
    expect(t.zeroTo100).toBeLessThan(car.stats!.zeroTo100);
  });
  it('lifting it lowers the top speed', () => {
    expect(tunedStats(car, { stance: 'lifted' })!.top).toBeLessThan(car.stats!.top);
  });
});
