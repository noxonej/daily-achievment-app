import { describe, expect, it } from 'vitest';
import { listSnapshots, moveOldCopies, readSnapshot, snapshotDaily, writeSave } from './safeStorage';

describe('safety copies in IndexedDB', () => {
  it('moves old localStorage snapshots over, keeps 3 days', async () => {
    localStorage.setItem('dayforge-snapshot|acc|2026-11-15', '{"quests":[],"d":15}');
    await moveOldCopies();
    expect(localStorage.getItem('dayforge-snapshot|acc|2026-11-15')).toBeNull();
    for (const d of ['2026-11-16', '2026-11-17', '2026-11-18']) {
      await snapshotDaily('acc', `{"quests":[],"d":"${d}"}`, d);
    }
    const list = await listSnapshots('acc');
    expect(list.map((s) => s.date)).toEqual(['2026-11-18', '2026-11-17', '2026-11-16']);
    expect(await readSnapshot(list[0].key)).toEqual({ quests: [], d: '2026-11-18' });
  });

  it('preserves the first daily copy when two loads race and trims within each account', async () => {
    await Promise.all([
      snapshotDaily('first', '{"revision":1}', '2026-12-01'),
      snapshotDaily('first', '{"revision":2}', '2026-12-01'),
      snapshotDaily('second', '{"revision":3}', '2026-12-01'),
    ]);
    const first = await listSnapshots('first');
    expect(first).toHaveLength(1);
    expect(await readSnapshot(first[0].key)).toEqual({ revision: 1 });
    await Promise.all(['02', '04', '03', '05'].map(d => snapshotDaily('first', '{}', '2026-12-' + d)));
    expect((await listSnapshots('first')).map(s => s.date)).toEqual(['2026-12-05', '2026-12-04', '2026-12-03']);
    expect((await listSnapshots('second')).map(s => s.date)).toEqual(['2026-12-01']);
  });

  it('writes the main save and reports failure instead of failing silently', () => {
    expect(writeSave('main', '{}')).toBe(true);
    const orig = localStorage.setItem;
    localStorage.setItem = () => {
      throw new Error('QuotaExceededError');
    };
    try {
      expect(writeSave('main', '{"x":1}')).toBe(false);
    } finally {
      localStorage.setItem = orig;
    }
  });
});
