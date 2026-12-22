import { describe, expect, it } from 'vitest';
import { AVATAR_ITEMS } from '../data/avatar';
import { FRAMES, type Frame } from '../world/char/anim';
import { canBlink, riggedPixels, RIG_PAD, type Pose } from './PixelAvatar';

const seated: Pose = { pose: 'sit' };
const profile: Pose = { ...seated, side: true };
const behind: Pose = { ...seated, back: true };

describe('pixel character in motion', () => {
  it('moves both pupils in the direction of a glance', () => {
    for (const rig of [FRAMES.lookL, FRAMES.lookR, FRAMES.glance]) {
      const eyes = riggedPixels(undefined, 4, seated, rig)[RIG_PAD + 10];
      const pair = rig.headX < 0 ? ['#2b1d16', '#f8fafc'] : ['#f8fafc', '#2b1d16'];
      for (const x of [13, 17]) expect(eyes.slice(x + rig.headX, x + rig.headX + 2)).toEqual(pair);
    }
    expect(canBlink(undefined, 4)).toBe(true);
    expect(canBlink({ face: 'face-visor' }, 4)).toBe(false);
  });

  it('keeps the shirt print on the front and hides expressions on the back of the head', () => {
    const print = '#1b1512';
    const back = riggedPixels(undefined, 4, behind, FRAMES.swBack);
    expect(riggedPixels(undefined, 4, seated, FRAMES.swFront)[RIG_PAD + 18]).toContain(print);
    expect(back[RIG_PAD + 18]).not.toContain(print);
    expect(riggedPixels({ face: 'face-shades' }, 4, { ...behind, face: 'sad' }, FRAMES.swBack)).toEqual(back);
  });

  it('carries custom highlights, wrist gear and shoe patterns through the chair turn', () => {
    const look = { hairColor: 'hc-streak', hands: 'hands-goalie', shoes: 'shoes-hightop-blue' };
    const front = riggedPixels(look, 4, seated, FRAMES.swFront);
    const side = riggedPixels(look, 4, profile, FRAMES.swSide);
    const back = riggedPixels(look, 4, behind, FRAMES.swBack);
    for (const px of [front, side, back]) {
      expect(px.slice(0, RIG_PAD + 8).flat()).toContain('#38bdf8');
      expect(px.slice(RIG_PAD + 16, RIG_PAD + 24).flat()).toContain('#a3e635');
    }
    // The visible side shoe keeps its cuff, stripe and sole from the right foot.
    for (let y = RIG_PAD + 26; y <= RIG_PAD + 28; y++) {
      expect(side[y].slice(19, 23)).toEqual(front[y].slice(17, 21));
    }
  });

  it('keeps every wrist item visible in profile', () => {
    const base = riggedPixels(undefined, 4, profile, FRAMES.swSide);
    for (const item of AVATAR_ITEMS.filter(i => i.slot === 'hands' && i.style !== 'none')) {
      const px = riggedPixels({ hands: item.id }, 4, profile, FRAMES.swSide);
      expect(px.slice(RIG_PAD + 19, RIG_PAD + 23), item.id).not.toEqual(base.slice(RIG_PAD + 19, RIG_PAD + 23));
    }
  });

  it('brings both hands together for a clap and separates them for the next beat', () => {
    const hands = (rig: Frame) => riggedPixels({ hands: 'hands-goalie' }, 4, seated, rig)[RIG_PAD + 18];
    const open = hands(FRAMES.clap1);
    const contact = hands(FRAMES.clap2);
    expect(open[14]).toBe('#a3e635');
    expect(open[15]).not.toBe(open[14]);
    expect(contact.slice(15, 17)).toEqual([open[14], open[17]]);
  });

  it('keeps limbs and gloves connected in every pose, without relying on the outline to fill gaps', () => {
    const poses: Record<string, Frame> = FRAMES;
    for (const hands of ['hands-none', 'hands-boxing']) {
      for (const [name, rig] of Object.entries(poses)) {
        const pose: Pose = { pose: rig.seat ? 'sit' : 'stand', side: rig.view === 'side', back: rig.view === 'back' };
        const grid = riggedPixels({ hands }, 4, pose, rig);
        const cells = new Set<number>();
        grid.forEach((row, y) => row.forEach((colour, x) => {
          if (colour && colour !== '#14100e') cells.add(y * 32 + x);
        }));
        const pending = [(RIG_PAD + 17) * 32 + 15];
        while (pending.length) {
          const i = pending.pop()!;
          if (cells.delete(i)) pending.push(i - 32, i + 32, i - 1, i + 1);
        }
        expect([...cells], hands + ' ' + name).toEqual([]);
      }
    }
  });
});
