import { describe, expect, it } from 'vitest';
import { PROPERTIES, VEHICLES, collectionCounts } from './catalog';
import type { WorldState } from '../lib/types';

const empty: WorldState = { property: 'room', decor: {}, paid: {} } as WorldState;

describe('collection counts (overhaul stage 5)', () => {
  it('counts free things as owned and lists totals', () => {
    const c = collectionCounts(empty, new Date(2026, 6, 1));
    const homes = c.find((x) => x.id === 'homes')!;
    expect(homes.total).toBe(PROPERTIES.length);
    expect(homes.owned).toBe(1);
    expect(c.find((x) => x.id === 'vehicles')!.total).toBe(VEHICLES.length);
    for (const x of c) expect(x.owned).toBeLessThanOrEqual(x.total);
    // No event in July and nothing limited owned: no event line.
    expect(c.some((x) => x.id === 'event')).toBe(false);
  });

  it('shows the event line during Christmas, and keeps it once you own a limited item', () => {
    const dec = collectionCounts(empty, new Date(2026, 11, 7));
    expect(dec.find((x) => x.id === 'event')).toMatchObject({ label: 'Christmas', owned: 0, total: 5 });
    const owned = { ...empty, paid: { 'plant-xmastree': 0 } };
    const july = collectionCounts(owned, new Date(2027, 6, 1)).find((x) => x.id === 'event');
    expect(july).toMatchObject({ owned: 1, total: 5 });
  });

  it('buying a home moves the count up', () => {
    const before = collectionCounts(empty).find((x) => x.id === 'homes')!.owned;
    const after = collectionCounts({ ...empty, paid: { attic: 250 } }).find((x) => x.id === 'homes')!.owned;
    expect(after).toBe(before + 1);
  });
});
