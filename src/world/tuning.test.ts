import { describe, expect, it } from 'vitest';
import { DEFAULT_WORLD, PARTS, VEHICLES, canFit, factoryParts, fitsPart, partKinds, partsOf } from './catalog';
import { vehiclePixels, vehicleWheelPixels } from './px/sprite';
import type { AppState } from '../lib/types';
import { worldSlice as worldReducer } from '../store/slices/world';

const same = (a: { d: Uint8ClampedArray }, b: { d: Uint8ClampedArray }) => a.d.length === b.d.length && a.d.every((v, i) => v === b.d[i]);

describe('tuning for every vehicle', () => {
  it('rim and rim finish cards show the exact wheel the car wears (2026-12-13)', () => {
    let checked = 0;
    const bad: string[] = [];
    for (const v of VEHICLES.filter((x) => x.art.type === 'car')) {
      const base = partsOf(DEFAULT_WORLD, v);
      for (const p of PARTS.filter((x) => (x.kind === 'rim' || x.kind === 'rimColor') && fitsPart(v, x))) {
        const parts = { ...base, [p.kind]: p.value };
        const car = vehiclePixels(v, '#3b1d8f', parts);
        const { px, wheel, at } = vehicleWheelPixels(v, '#3b1d8f', parts);
        expect(wheel, `${v.id} ${p.id}`).toBeTruthy();
        const dx = Math.floor(wheel!.cx) - Math.floor(at[0]);
        const dy = Math.floor(wheel!.cy) - Math.floor(at[1]);
        for (let y = 0; y < px.h; y++)
          for (let x = 0; x < px.w; x++) {
            if (Math.hypot(x + 0.5 - at[0], y + 0.5 - at[1]) > wheel!.r - 0.5) continue;
            const i = (y * px.w + x) * 4;
            const j = ((y + dy) * car.w + (x + dx)) * 4;
            for (let c = 0; c < 4; c++) if (px.d[i + c] !== car.d[j + c]) bad.push(`${v.id} ${p.id} @${x},${y}`);
          }
        checked++;
      }
    }
    expect([...new Set(bad)].slice(0, 10)).toEqual([]);
    expect(checked).toBeGreaterThan(100);
  }, 30000);

  it('every vehicle has wheels, rim finish and underglow to tune', () => {
    for (const v of VEHICLES) {
      const kinds = partKinds(v);
      // The light cycle's hubless wheels are part of its shell: it tunes its glow instead.
      const hubless = v.art.type === 'two' && v.art.model === 'arc';
      for (const k of hubless ? (['glow'] as const) : (['rim', 'rimColor', 'glow'] as const)) expect(kinds, v.id).toContain(k);
      // Each tab has at least two choices.
      for (const k of kinds) expect(PARTS.filter((p) => p.kind === k && fitsPart(v, p)).length, `${v.id} ${k}`).toBeGreaterThan(1);
    }
  });

  it('factory parts are free and fit', () => {
    for (const v of VEHICLES) {
      const f = factoryParts(v);
      for (const p of PARTS.filter((x) => fitsPart(v, x) && f[x.kind] === x.value)) expect(canFit(DEFAULT_WORLD, v, p)).toBe(true);
    }
  });

  it('every part that fits changes the picture', () => {
    for (const v of VEHICLES) {
      const base = partsOf(DEFAULT_WORLD, v);
      const hex = '#d7263d';
      const plain = vehiclePixels(v, hex, base);
      for (const p of PARTS.filter((x) => fitsPart(v, x) && base[x.kind] !== x.value)) {
        if (p.kind === 'rimColor' && p.value === 'factory') continue;
        const tuned = vehiclePixels(v, hex, { ...base, [p.kind]: p.value });
        expect(same(plain, tuned), `${v.id} ${p.id}`).toBe(false);
      }
    }
    // draws every vehicle with every part: several seconds on a CI runner
  }, 30000);

  it('cars get window tint, motorcycles get lowering, bicycles do not', () => {
    const car = VEHICLES.find((v) => v.art.type === 'car')!;
    const moto = VEHICLES.find((v) => v.cls === 'motorcycle')!;
    const bike = VEHICLES.find((v) => v.cls === 'bicycle')!;
    expect(partKinds(car)).toContain('tint');
    expect(partKinds(moto)).toContain('stance');
    expect(partKinds(moto)).not.toContain('tint');
    expect(partKinds(bike)).not.toContain('stance');
    expect(fitsPart(moto, PARTS.find((p) => p.id === 'part-stance-lifted')!)).toBe(false);
  });

  it('a bought rim can be fitted to a motorcycle', () => {
    const moto = VEHICLES.find((v) => v.cls === 'motorcycle')!;
    const rim = PARTS.find((p) => p.kind === 'rim' && fitsPart(moto, p) && p.value !== factoryParts(moto).rim)!;
    const state = { world: { ...DEFAULT_WORLD, paid: { ...DEFAULT_WORLD.paid, [moto.id]: 1, [rim.id]: 1 } } } as unknown as AppState;
    const next = worldReducer(state, { type: 'WORLD_MOD', vehicleId: moto.id, partId: rim.id });
    expect(next?.world?.mods?.[moto.id]?.rim).toBe(rim.value);
  });
});
