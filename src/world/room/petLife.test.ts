import { describe, expect, it } from 'vitest';
import { petPosePixels, type PetPose } from '../../components/PixelAvatar';
import { AVATAR_ITEMS } from '../../data/avatar';
import { GREET_RANGE, STRIDE, newMind, petTapped, poseOf, think, type PetSurroundings } from './petLife';

/** A repeatable dice roll, so the tests always see the same pet behaviour. */
function seeded(seed = 7) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

const calm: PetSurroundings = { char: null, charAsleep: false, night: false, reduced: false };

function run(m: ReturnType<typeof newMind>, ms: number, s: PetSurroundings, r = seeded(), t0 = 0) {
  const modes = new Set<string>();
  for (let t = t0; t < t0 + ms; t += 16) {
    think(m, t, 0.016, s, r);
    modes.add(m.mode);
  }
  return modes;
}

describe('pet life', () => {
  it('wanders, idles and stays on the floor strip', () => {
    const m = newMind(500, 520, 0, seeded());
    const modes = run(m, 120_000, calm);
    expect(modes.has('walk')).toBe(true);
    expect(modes.has('idle')).toBe(true);
    expect(m.x).toBeGreaterThanOrEqual(110);
    expect(m.x).toBeLessThanOrEqual(1090);
  });

  it('feet step with the distance walked (no sliding)', () => {
    const m = newMind(500, 520, 0);
    m.mode = 'walk';
    m.v = 60;
    m.dist = 0;
    expect(poseOf(m, 0, true, false).pose).toBe('step1');
    m.dist = STRIDE + 1;
    expect(poseOf(m, 0, true, false).pose).toBe('step2');
  });

  it('greets you when you come close, facing you', () => {
    const m = newMind(500, 520, 0, seeded());
    m.greetReady = 0;
    m.until = 99_999;
    think(m, 100, 0.016, { ...calm, char: { x: 500 - GREET_RANGE / 2, y: 520 } });
    expect(m.mode).toBe('greet');
    expect(m.face).toBe(-1);
  });

  it('naps more at night, and a tap wakes it with a happy hop', () => {
    const m = newMind(500, 520, 0, seeded(3));
    const modes = run(m, 300_000, { ...calm, night: true }, seeded(3));
    expect(modes.has('sleep')).toBe(true);
    petTapped(m, 400_000);
    expect(m.mode).toBe('happy');
    const p = poseOf(m, 400_000 + 190, true, false);
    expect(p.pose).toBe('happy');
    expect(p.lift).toBeGreaterThan(2);
  });

  it('with reduced motion it never walks or hops', () => {
    const m = newMind(500, 520, 0, seeded());
    const modes = run(m, 120_000, { ...calm, reduced: true });
    expect(modes.has('walk')).toBe(false);
    petTapped(m, 200_000);
    expect(poseOf(m, 200_100, true, true).lift).toBe(0);
  });
});

describe('pet pose pixels', () => {
  const pets = AVATAR_ITEMS.filter((i) => i.slot === 'pet' && i.id !== 'pet-none');
  const poses: PetPose[] = ['stand', 'step1', 'step2', 'tall', 'blink', 'sleep', 'sleepTall', 'happy'];

  it('every pet draws every pose 10×11 with its feet on the same row', () => {
    const bottomOf = (px: (string | null)[][]) => Math.max(...px.map((r, y) => (r.some(Boolean) ? y : -1)));
    for (const p of pets) {
      const stand = bottomOf(petPosePixels(p.id, 'stand')!);
      expect(stand).toBeGreaterThanOrEqual(9);
      for (const pose of poses) {
        const px = petPosePixels(p.id, pose)!;
        expect(px, `${p.id} ${pose}`).toBeTruthy();
        expect(px.length).toBe(11);
        expect(px.every((r) => r.length === 10)).toBe(true);
        // Lowest painted row (the outline under the feet) never moves, so pets don't jitter.
        expect(bottomOf(px), `${p.id} ${pose}`).toBe(stand);
      }
    }
  });

  it('blinking changes the picture for pets with eyes', () => {
    const cat = JSON.stringify(petPosePixels('pet-cat', 'stand'));
    expect(JSON.stringify(petPosePixels('pet-cat', 'blink'))).not.toBe(cat);
    expect(JSON.stringify(petPosePixels('pet-cat', 'tall'))).not.toBe(cat);
  });
});
