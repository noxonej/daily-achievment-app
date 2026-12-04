import { beforeEach, describe, expect, it } from 'vitest';
import { EGGS, findEgg, foundEggs, ghostTonight, isElevenEleven } from './eggs';

describe('home easter eggs', () => {
  beforeEach(() => localStorage.removeItem('squzo-eggs'));
  it('a new secret is counted once', () => {
    expect(findEgg('ghost')).toBe(`Secret found! 1/${EGGS.length}`);
    expect(findEgg('ghost')).toBeNull();
    expect(findEgg('disco')).toBe(`Secret found! 2/${EGGS.length}`);
    expect(foundEggs()).toEqual(['ghost', 'disco']);
  });
  it('the ghost only comes out at night', () => {
    expect(ghostTonight(14, () => 0)).toBe(false);
    expect(ghostTonight(23, () => 0.1)).toBe(true);
    expect(ghostTonight(2, () => 0.9)).toBe(false);
  });
  it('11:11 morning and evening', () => {
    expect(isElevenEleven(new Date(2026, 0, 1, 11, 11))).toBe(true);
    expect(isElevenEleven(new Date(2026, 0, 1, 23, 11))).toBe(true);
    expect(isElevenEleven(new Date(2026, 0, 1, 11, 12))).toBe(false);
  });
});
