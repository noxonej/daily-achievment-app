import { describe, expect, it } from 'vitest';
import { BLUR_LIMIT, dHash, detail, sharpness } from './photoCheck';
import { photoTarget, pickSign, verdictOf, SIGNS } from './photoAi';

function grid(w: number, h: number, f: (x: number, y: number) => number) {
  const g = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) g[y * w + x] = f(x, y);
  return g;
}

describe('phone photo checks', () => {
  it('a flat picture has no detail, a real-looking one does', () => {
    expect(detail(grid(48, 48, () => 120))).toBeLessThan(1);
    expect(detail(grid(48, 48, (x, y) => ((x * 7 + y * 13) % 255)))).toBeGreaterThan(30);
  });
  it('sharp edges pass the blur check, a smooth smear does not', () => {
    const sharp = grid(128, 96, (x, y) => ((Math.floor(x / 4) + Math.floor(y / 4)) % 2 ? 230 : 20));
    const smear = grid(128, 96, (x) => 60 + x * 0.8);
    expect(sharpness(sharp, 128, 96)).toBeGreaterThan(BLUR_LIMIT * 10);
    expect(sharpness(smear, 128, 96)).toBeLessThan(BLUR_LIMIT);
  });
  it('the fingerprint is 16 hex chars and stable', () => {
    const g = grid(9, 8, (x, y) => (x * 31 + y * 17) % 200);
    expect(dHash(g)).toMatch(/^[0-9a-f]{16}$/);
    expect(dHash(g)).toBe(dHash(g));
  });
});

describe('photo AI answers on the phone', () => {
  it('picks a new hand sign each try, never the same twice in a row', () => {
    for (let i = 0; i < 50; i++) {
      const a = pickSign();
      expect(Object.keys(SIGNS)).toContain(a);
      expect(pickSign(a)).not.toBe(a);
    }
    expect(pickSign('thumb', () => 0.999)).not.toBe('thumb');
  });
  it('only a clear yes passes; a no or no answer never does', () => {
    expect(verdictOf({ ok: true, match: true, problem: 'none', reason: 'Nice' })).toEqual({ state: 'match', reason: 'Nice' });
    expect(verdictOf({ ok: true, match: false, problem: 'screen', reason: 'That is a screen' })).toEqual({ state: 'no', reason: 'That is a screen', problem: 'screen' });
    expect(verdictOf({ ok: false, reason: 'not-set-up' })).toEqual({ state: 'skip', why: 'not-set-up' });
    expect(verdictOf({ ok: false, reason: 'limit' })).toEqual({ state: 'skip', why: 'limit' });
    expect(verdictOf({ ok: false, reason: 'bad-sign' })).toEqual({ state: 'skip', why: 'update' });
    expect(verdictOf(null)).toEqual({ state: 'skip', why: 'busy' });
    expect(verdictOf({ ok: true })).toEqual({ state: 'skip', why: 'busy' });
  });
  it('uses the quest’s own words, or the title for older photo quests', () => {
    expect(photoTarget({ title: 'Make your bed' }, 'a made bed')).toBe('a made bed');
    expect(photoTarget({ title: 'Tidy your desk' })).toBe('the result of: Tidy your desk');
  });
});
