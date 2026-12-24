import { describe, expect, it } from 'vitest';
import type { WorldState } from '../../lib/types';
import { DECOR } from '../catalog';
import { approach, BAND_BOTTOM, BAND_TOP, FRONT_LANE, walkTarget, hit, moveWithCollision, nearestFree, solidsOf, steer, type Bounds } from './collision';

const b: Bounds = { loX: 90, hiX: 1110, loY: BAND_TOP, hiY: BAND_BOTTOM };
const plant = DECOR.find((d) => d.slot === 'plant' && d.model !== 'none')!;
const base: WorldState = { property: 'room', decor: {}, paid: {} };

/** Walk with a held direction for `frames` frames (60 fps, walking speed). */
function walk(p: { x: number; y: number }, dx: number, dy: number, world: WorldState, frames = 240) {
  const solids = solidsOf(world);
  let q = p;
  for (let i = 0; i < frames; i++) {
    const r = moveWithCollision(q, dx * 250 / 60, dy * 80 / 60, solids, b);
    q = { x: r.x, y: r.y };
    expect(hit(q.x, q.y, solids)).toBeNull();
  }
  return q;
}

describe('furniture collision', () => {
  it('projects taps onto free floor, even beyond an edge or over a table', () => {
    const solids = solidsOf(base);
    expect(walkTarget(-20, 800, solids)).toEqual({ x: b.loX, y: b.hiY });
    const target = walkTarget(600, 505, solids);
    expect(hit(target.x, target.y, solids)).toBeNull();
  });

  it('lands on a nearby target at low frame rates and can steer out around a solid', () => {
    const p = { x: 200, y: 534 };
    const to = { x: 207, y: 529 };
    expect(approach(p, to, 18, -6)).toEqual({ dx: 7, dy: -5 });
    expect(approach(p, to, 18, 5)).toEqual({ dx: 7, dy: 5 });
  });

  it('the coffee table is solid: walking at it from behind stops at its side', () => {
    const end = walk({ x: 300, y: 505 }, 1, 0, base, 120);
    expect(end.x).toBeLessThan(530);
  });

  it('walking in front of the table passes it', () => {
    const end = walk({ x: 300, y: 545 }, 1, 0, base, 120);
    expect(end.x).toBeGreaterThan(700);
  });

  it('slides round the corner when only just in the way (no getting stuck)', () => {
    const solids = solidsOf(base);
    const table = solids.find((s) => s.id === 'slot:table')!;
    // Feet just overlapping the table's front edge.
    const end = walk({ x: 300, y: table.y1 + 1 }, 1, 0, base, 120);
    expect(end.x).toBeGreaterThan(700);
  });

  it('a room without a table has nothing in the way', () => {
    const end = walk({ x: 300, y: 505 }, 1, 0, { ...base, decor: { table: 'table-none' } }, 300);
    // ...until the desk chair, which is solid too.
    expect(end.x).toBeGreaterThan(900);
    expect(end.x).toBeLessThan(1000);
  });

  it('moving a plant moves its footprint', () => {
    const at = (x: number): WorldState => ({ ...base, decor: { table: 'table-none' }, paid: { [plant.id]: 0 }, layout: [{ uid: 'p', id: plant.id, x, y: 520 - 220 }] });
    const near = solidsOf(at(300)).find((s) => s.id === 'p')!;
    const far = solidsOf(at(800)).find((s) => s.id === 'p')!;
    expect(far.x0 - near.x0).toBeCloseTo(500, 5);
  });

  it('nothing ever reaches the front lane, so you can always walk round', () => {
    const crowded: WorldState = {
      ...base,
      paid: { [plant.id]: 0 },
      layout: Array.from({ length: 12 }, (_, i) => ({ uid: `p${i}`, id: plant.id, x: 60 + i * 90, y: 552 - 220 })),
    };
    for (const s of solidsOf(crowded)) expect(s.y1).toBeLessThanOrEqual(FRONT_LANE);
    const end = walk({ x: 100, y: 551 }, 1, 0, crowded, 400);
    expect(end.x).toBeGreaterThan(1050);
  });

  it('steps out if something is put where you stand', () => {
    const solids = solidsOf(base);
    const out = nearestFree({ x: 570, y: 500 }, solids, b);
    expect(hit(out.x, out.y, solids)).toBeNull();
  });

  it('walking by yourself to a spot behind the table goes round in front', () => {
    const solids = solidsOf(base);
    let p = { x: 300, y: 505 };
    const to = { x: 800, y: 505 };
    for (let i = 0; i < 600 && (Math.abs(p.x - to.x) > 3 || Math.abs(p.y - to.y) > 3); i++) {
      const s = steer(p, to, solids);
      const r = moveWithCollision(p, s.dx * 4, s.dy * 1.4, solids, b);
      p = { x: r.x, y: r.y };
    }
    expect(Math.abs(p.x - to.x)).toBeLessThanOrEqual(3);
    expect(Math.abs(p.y - to.y)).toBeLessThanOrEqual(3);
  });
});
