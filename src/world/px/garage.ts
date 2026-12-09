import { Px, mixHex, ramp } from './raster';

/**
 * Pixel-art garage places (2026-11-16). Same pixel size as the vehicles and the character, so the
 * whole scene reads as one picture. 192×108 art pixels; the floor line is at y = FLOOR.
 */
export const SCENE_W = 192;
export const SCENE_H = 108;
export const FLOOR = 94;

function vgrad(px: Px, y0: number, y1: number, top: string, bottom: string, x0 = 0, x1 = SCENE_W) {
  for (let y = y0; y < y1; y++) {
    const k = (y - y0) / Math.max(1, y1 - y0 - 1);
    // 4-step bands instead of a smooth gradient: pixel-art style.
    const c = mixHex(top, bottom, Math.round(k * 4) / 4);
    for (let x = x0; x < x1; x++) px.set(x, y, c);
  }
}

function dither(px: Px, x0: number, y0: number, w: number, h: number, c: string, a = 0.5) {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if ((x + y) % 2 === 0) px.set(x, y, c, a);
}

/** A soft cone of light from (x, y0) down to the floor. */
function cone(px: Px, x: number, y0: number, spread: number, c: string, a = 0.16) {
  for (let y = y0; y < SCENE_H; y++) {
    const w = ((y - y0) / (SCENE_H - y0)) * spread;
    for (let i = -Math.round(w); i <= Math.round(w); i++) {
      const edge = Math.abs(i) > w - 2;
      if (edge && (i + y) % 2) continue;
      px.set(x + i, y, c, a * (edge ? 0.5 : 1));
    }
  }
}

/** A short wash of light from (x, y0) down to y1: for lamps that light the wall, not the car. */
function wash(px: Px, x: number, y0: number, y1: number, spread: number, c: string, a = 0.1) {
  for (let y = y0; y < y1; y++) {
    const w = ((y - y0) / Math.max(1, y1 - y0)) * spread;
    for (let i = -Math.round(w); i <= Math.round(w); i++) if ((i + y) % 2 === 0 || Math.abs(i) < w - 1) px.set(x + i, y, c, a * (1 - (y - y0) / (y1 - y0)));
  }
}

function floorTiles(px: Px, base: string, line: string) {
  const r = ramp(base);
  for (let y = FLOOR; y < SCENE_H; y++) for (let x = 0; x < SCENE_W; x++) px.set(x, y, y === FLOOR ? r[5] : y < FLOOR + 3 ? r[4] : r[3]);
  // perspective seams
  for (let k = -6; k <= 6; k++) {
    const xb = SCENE_W / 2 + k * 34;
    for (let y = FLOOR + 1; y < SCENE_H; y++) {
      const x = Math.round(SCENE_W / 2 + (xb - SCENE_W / 2) * (0.55 + ((y - FLOOR) / (SCENE_H - FLOOR)) * 0.45));
      px.set(x, y, line, 0.6);
    }
  }
  for (const y of [FLOOR + 5, FLOOR + 11]) for (let x = 0; x < SCENE_W; x++) px.set(x, y, line, 0.45);
}

/* ------------------------------------------------------------------ props */

function tyreStack(px: Px, x: number, n = 3) {
  for (let i = 0; i < n; i++) {
    const y = FLOOR - 5 - i * 5;
    px.rect(x, y, 14, 5, '#1b1c21');
    px.rect(x, y, 14, 1, '#34363e');
    px.rect(x + 2, y + 2, 10, 1, '#2a2c33');
  }
}

function flag(px: Px, x: number, y: number) {
  px.rect(x, y, 1, 20, '#8d939d');
  for (let j = 0; j < 8; j++) for (let i = 0; i < 12; i++) px.set(x + 1 + i, y + j + Math.round(Math.sin(i * 0.5) * 0.6), ((i >> 1) + (j >> 1)) % 2 ? '#f4f1ea' : '#16171c');
}

function banner(px: Px, x: number, y: number) {
  const r = ramp('#1f4fa8');
  px.rect(x, y, 22, 12, r[3]);
  px.rect(x, y, 22, 1, r[5]);
  px.poly([[x, y + 12], [x + 11, y + 17], [x + 22, y + 12]], r[2]);
  // a pixel star
  const c = '#f0c24a';
  [[11, 4], [10, 5], [11, 5], [12, 5], [9, 6], [10, 6], [11, 6], [12, 6], [13, 6], [10, 7], [12, 7], [11, 8]].forEach(([i, j]) => px.set(x + i, y + j, c));
}

function lightSign(px: Px, x: number, y: number) {
  px.rect(x - 2, y - 2, 18, 15, '#101116');
  // a pixel "S" sign in Squzo blue, softly glowing
  const s = ['.XXXXXXXX.', 'XX......XX', 'XX........', '.XXXXXXX..', '........XX', 'XX......XX', '.XXXXXXXX.'];
  s.forEach((row, j) => [...row].forEach((ch, i) => ch === 'X' && px.set(x + 2 + i, y + 2 + j, '#7cc4ff')));
  for (let j = -4; j < 17; j++) for (let i = -4; i < 20; i++) if (!px.has(x + i - 2, y + j - 2) || j < -2 || j > 14 || i < -2 || i > 16) px.set(x + i - 2, y + j - 2, '#5aa9e6', 0.05);
}

function cup(px: Px, x: number, y: number) {
  const r = ramp('#d4a63a');
  px.rect(x + 2, y, 7, 5, r[4]);
  px.rect(x + 2, y, 7, 1, r[6]);
  px.rect(x, y + 1, 2, 2, r[3]);
  px.rect(x + 9, y + 1, 2, 2, r[3]);
  px.rect(x + 4, y + 5, 3, 2, r[2]);
  px.rect(x + 3, y + 7, 5, 2, '#3a2a1e');
}

function plaque(px: Px, x: number, y: number) {
  px.rect(x, y, 16, 10, '#3a2a1e');
  px.rect(x + 1, y + 1, 14, 8, '#d4a63a');
  px.rect(x + 1, y + 1, 14, 1, '#f3d27a');
  px.rect(x + 4, y + 4, 8, 1, '#7a5a1e');
  px.rect(x + 5, y + 6, 6, 1, '#7a5a1e');
}

function shelf(px: Px, x: number, y: number, w: number) {
  px.rect(x, y, w, 2, '#5a4030');
  px.rect(x, y, w, 1, '#7a5a42');
  px.rect(x + 2, y + 2, 1, 3, '#3a2a1e');
  px.rect(x + w - 3, y + 2, 1, 3, '#3a2a1e');
}

/* ------------------------------------------------------------------ layout */

/**
 * Garage layout (2026-12-09). Every decoration has its own spot, chosen so nothing overlaps the
 * vehicle (x 58–186 from y ≈ 52 down), the character (x 30–62), the name card (top left, to
 * x 75 / y 38) or the spots badge (top right). Things hang on the wall or stand on the floor
 * line: nothing floats. Garages draw their own props only in slots that are still empty.
 */
export const LAYOUT = {
  /** Trophy rail across the top of the back wall. */
  band: { x0: 78, x1: 150, y: 6 },
  wallC: { x: 80, y: 22, w: 54, h: 24 },
  wallR: { x: 140, y: 23, w: 48, h: 23 },
  /** Floor corner left of the character. Items stand on FLOOR and stay below y = FLOOR - 30. */
  corner: { x: 1, w: 27, top: FLOOR - 30 },
  /** Wall left of the character, under the name card. */
  left: { x: 3, y: 40 },
} as const;

type Slot = 'ceiling' | 'wall' | 'wallC' | 'wallR' | 'corner' | 'floor' | 'stage' | 'neon';

/** The spotlight ride's stage, from x0 to x1 (scene pixels). */
export interface Stage {
  x0: number;
  x1: number;
}

/** How far a display stage lifts the vehicle (scene pixels). */
export const STAGE_LIFT = 3;
/** Lift for whichever stage is showing. */
export function stageLift(on: Set<string>): number {
  return on.has('gu-plinth') ? STAGE_LIFT : on.has('gu-turntable') ? 2 : 0;
}

/* ------------------------------------------------------------------ trophies */

/** Earned trophies: a rail across the top of the wall, and the flag and a tyre on the left wall. */
function trophies(px: Px, t: Set<string>) {
  const { band, left } = LAYOUT;
  if (t.has('t-cup') || t.has('t-plaque')) {
    shelf(px, band.x0, band.y + 11, 28);
    if (t.has('t-cup')) cup(px, band.x0 + 2, band.y + 2);
    if (t.has('t-plaque')) plaque(px, band.x0 + 12, band.y + 1);
  }
  if (t.has('t-sign')) lightSign(px, band.x0 + 34, band.y + 1);
  if (t.has('t-banner')) banner(px, band.x1 - 22, band.y - 3);
  if (t.has('t-flag')) flag(px, left.x, left.y);
  if (t.has('t-tyres')) {
    // one tyre on a wall hook
    px.rect(left.x + 19, left.y - 1, 1, 2, '#8d939d');
    px.disc(left.x + 19, left.y + 6, 5, '#1b1c21');
    px.disc(left.x + 19, left.y + 6, 3, '#34363e');
    px.disc(left.x + 19, left.y + 6, 2, '#8d939d');
    px.set(left.x + 17, left.y + 3, '#4a4d57');
  }
}

/* ------------------------------------------------------------------ wall finishes */

function wallFinish(px: Px, id: string, y1 = FLOOR) {
  switch (id) {
    case 'gu-brick':
      for (let y = 0; y < y1; y++)
        for (let x = 0; x < SCENE_W; x++) {
          const row = Math.floor(y / 4);
          const off = row % 2 ? 4 : 0;
          const mortar = y % 4 === 3 || (x + off) % 9 === 8;
          const tone = ((Math.floor((x + off) / 9) * 7 + row * 3) % 5) / 30;
          px.set(x, y, mortar ? '#4a3a33' : mixHex('#8c4a36', '#6e3427', tone + (y / y1) * 0.35));
        }
      break;
    case 'gu-wood':
      for (let y = 0; y < y1; y++)
        for (let x = 0; x < SCENE_W; x++) {
          const slat = Math.floor(x / 6);
          const edge = x % 6 === 5;
          px.set(x, y, edge ? '#6e4f33' : mixHex(slat % 3 === 0 ? '#c79a66' : slat % 3 === 1 ? '#b98c5a' : '#c4945f', '#6e4f33', (y / y1) * 0.35));
        }
      break;
    case 'gu-concrete':
      for (let y = 0; y < y1; y++)
        for (let x = 0; x < SCENE_W; x++) {
          const seam = x % 48 === 0 || y % 30 === 0;
          const hole = (x % 48 === 6 || x % 48 === 42) && (y % 30 === 6 || y % 30 === 24);
          px.set(x, y, seam ? '#7d828a' : hole ? '#6b7078' : mixHex('#a7abb2', '#868b93', (y / y1) * 0.6 + (((x * 13 + y * 7) % 17) / 17) * 0.08));
        }
      break;
    case 'gu-carbonwall':
      for (let y = 0; y < y1; y++)
        for (let x = 0; x < SCENE_W; x++) px.set(x, y, ((x >> 1) + (y >> 1)) % 2 ? '#24262d' : '#17181d');
      for (let x = 0; x < SCENE_W; x++) {
        px.set(x, 54, '#d7263d');
        px.set(x, 55, '#8f1626');
      }
      break;
  }
}

/* ------------------------------------------------------------------ props */

function toolWall(px: Px) {
  const { x, y, w, h } = LAYOUT.wallC;
  px.rect(x, y, w, h, '#6b5236');
  px.rect(x, y, w, 1, '#8a6a46');
  px.rect(x, y + h - 1, w, 1, '#4e3b26');
  for (let j = y + 2; j < y + h - 1; j += 3) for (let i = x + 2; i < x + w - 1; i += 3) px.set(i, j, '#4e3b26');
  for (let k = 0; k < 5; k++) {
    px.rect(x + 4 + k * 3, y + 4, 1, 8 + k, '#c9ced6');
    px.rect(x + 3 + k * 3, y + 3, 3, 2, '#c9ced6');
  }
  px.rect(x + 22, y + 5, 9, 4, '#e5b80b');
  px.rect(x + 31, y + 6, 3, 1, '#c9ced6');
  px.rect(x + 23, y + 9, 3, 7, '#2a2c33');
  px.disc(x + 44, y + 8, 4, '#f4f1ea');
  px.set(x + 44, y + 7, '#16171c');
  px.set(x + 44, y + 6, '#16171c');
  px.set(x + 45, y + 8, '#16171c');
  px.rect(x + 38, y + 16, 1, 8, '#8a6a46');
  px.rect(x + 36, y + 15, 5, 2, '#8d939d');
  px.rect(x + 46, y + 16, 2, 8, '#c0392b');
  px.rect(x + 46, y + 22, 2, 2, '#c9ced6');
}

function posters(px: Px) {
  const { x, y } = LAYOUT.wallC;
  const frame = (fx: number, fy: number, draw: (ix: number, iy: number) => void) => {
    px.rect(fx, fy, 24, 24, '#16171c');
    px.rect(fx + 1, fy + 1, 22, 22, '#f4f1ea');
    draw(fx + 2, fy + 2);
  };
  // a race car poster: sunset, a road and a red wedge
  frame(x + 2, y, (ix, iy) => {
    vgrad(px, iy, iy + 14, '#ff8a3d', '#ffd27a', ix, ix + 20);
    px.disc(ix + 10, iy + 12, 4, '#fff1c2');
    px.rect(ix, iy + 14, 20, 6, '#2a2c33');
    px.poly([[ix + 3, iy + 14], [ix + 16, iy + 12], [ix + 17, iy + 14]], '#d7263d');
    px.rect(ix + 4, iy + 14, 3, 2, '#16171c');
    px.rect(ix + 13, iy + 14, 3, 2, '#16171c');
    for (let i = 0; i < 20; i += 4) px.rect(ix + i, iy + 18, 2, 1, '#f4f1ea');
  });
  // a motorbike poster: blue with a big number
  frame(x + 28, y, (ix, iy) => {
    px.rect(ix, iy, 20, 20, '#1f4fa8');
    px.rect(ix, iy, 20, 1, '#5aa9e6');
    px.disc(ix + 10, iy + 9, 6, '#f0c24a');
    px.disc(ix + 10, iy + 9, 4, '#1f4fa8');
    px.rect(ix + 9, iy + 6, 2, 7, '#f0c24a');
    px.rect(ix + 2, iy + 17, 16, 2, '#f4f1ea');
  });
}

function neonSign(px: Px) {
  const { x, y, w, h } = LAYOUT.wallC;
  px.rect(x + 6, y + 1, w - 12, h - 2, '#101116');
  const bolt: Array<[number, number]> = [[26, 3], [18, 13], [25, 13], [20, 23], [34, 10], [27, 10], [32, 3]];
  const pts = bolt.map(([i, j]) => [x + i, y + j] as [number, number]);
  for (let k = 0; k < pts.length; k++) {
    const [ax, ay] = pts[k];
    const [bx, by] = pts[(k + 1) % pts.length];
    const n = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
    for (let i = 0; i <= n; i++) {
      const lx = Math.round(ax + ((bx - ax) * i) / n);
      const ly = Math.round(ay + ((by - ay) * i) / n);
      px.set(lx, ly, '#ffd1f4');
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) px.set(lx + dx, ly + dy, '#ff4fd8', 0.35);
    }
  }
  // a blue underline
  for (let i = x + 12; i < x + w - 12; i++) {
    px.set(i, y + h - 5, '#cfefff');
    px.set(i, y + h - 4, '#5aa9e6', 0.5);
  }
  for (let j = y - 2; j < y + h + 2; j++) for (let i = x + 4; i < x + w - 4; i++) if ((i + j) % 3 === 0) px.set(i, j, '#ff4fd8', 0.04);
}

function screen(px: Px) {
  const { x, y, w, h } = LAYOUT.wallC;
  px.rect(x + 2, y + 1, w - 4, h - 4, '#16171c');
  px.rect(x + 3, y + 2, w - 6, h - 6, '#0b1a2a');
  // track map
  const cx = x + 14;
  const cy = y + 11;
  for (let k = 0; k < 40; k++) {
    const a = (k / 40) * Math.PI * 2;
    const r = 6 + Math.sin(a * 3) * 1.6;
    px.set(Math.round(cx + Math.cos(a) * r * 1.3), Math.round(cy + Math.sin(a) * r * 0.8), '#5eead4');
  }
  px.set(cx + 8, cy - 1, '#f0c24a');
  // speed bars and a lap graph
  for (let i = 0; i < 6; i++) px.rect(x + 28 + i * 3, y + 16 - (i * 2 + 2), 2, i * 2 + 2, i < 4 ? '#22d3ee' : '#f0b429');
  for (let i = 0; i < 18; i++) px.set(x + 28 + i, y + 6 + Math.round(Math.sin(i * 0.7) * 2), '#a3e635');
  px.rect(x + 4, y + 18, 10, 1, '#f4f1ea');
  px.rect(x + w / 2 - 2, y + h - 3, 4, 3, '#2a2c33');
}

function storageShelves(px: Px) {
  const { x, y, w } = LAYOUT.wallR;
  for (const sy of [y + 9, y + 19]) shelf(px, x, sy, w);
  // top shelf: boxes and an oil can
  px.rect(x + 3, y + 1, 10, 8, '#a0723f');
  px.rect(x + 3, y + 1, 10, 1, '#c99a5c');
  px.rect(x + 7, y + 3, 2, 2, '#7a5330');
  px.rect(x + 15, y + 3, 8, 6, '#5aa9e6');
  px.rect(x + 15, y + 3, 8, 1, '#9fd0ff');
  px.rect(x + 26, y + 2, 5, 7, '#c0392b');
  px.rect(x + 27, y, 2, 2, '#c0392b');
  px.rect(x + 34, y + 4, 10, 5, '#2a2c33');
  // bottom shelf: spare wheel, spray cans, a box
  px.disc(x + 8, y + 14, 5, '#1b1c21');
  px.disc(x + 8, y + 14, 2, '#9aa0aa');
  for (let i = 0; i < 3; i++) {
    px.rect(x + 17 + i * 3, y + 12, 2, 7, ['#f0b429', '#22d3ee', '#f472b6'][i]);
    px.set(x + 17 + i * 3, y + 11, '#d9dde3');
  }
  px.rect(x + 30, y + 11, 14, 8, '#a0723f');
  px.rect(x + 30, y + 11, 14, 1, '#c99a5c');
}

function helmetShelf(px: Px) {
  const { x, y, w } = LAYOUT.wallR;
  shelf(px, x, y + 18, w);
  ['#d7263d', '#f4f1ea', '#1f6fff'].forEach((c, i) => {
    const hx = x + 8 + i * 15;
    const hy = y + 12;
    const r = ramp(c);
    px.disc(hx, hy, 6, r[3]);
    px.disc(hx - 1, hy - 1, 4, r[4]);
    px.rect(hx - 6, hy, 13, 6, r[2]);
    px.rect(hx - 6, hy + 5, 13, 1, r[1]);
    // visor
    px.rect(hx, hy - 1, 6, 3, '#1a2533');
    px.set(hx + 1, hy - 1, '#5d708c');
    px.set(hx - 3, hy - 4, r[6]);
  });
}

function trophyCase(px: Px) {
  const { x, y, w, h } = LAYOUT.wallR;
  const cx = x + 6;
  const cw = w - 12;
  px.rect(cx, y, cw, h, '#3a2a1e');
  px.rect(cx + 1, y + 1, cw - 2, h - 2, '#1d2a36');
  for (let j = y + 1; j < y + h - 1; j++) for (let i = cx + 1; i < cx + cw - 1; i++) if ((i - j) % 9 === 0) px.set(i, j, '#ffffff', 0.08);
  for (const sy of [y + 11, y + 21]) px.rect(cx + 1, sy, cw - 2, 1, '#9fb7d4');
  cup(px, cx + 4, y + 2);
  cup(px, cx + 20, y + 3);
  plaque(px, cx + 4, y + 12);
  px.disc(cx + 28, y + 17, 3, '#c0c6cf');
  px.disc(cx + 28, y + 17, 2, '#e2e6ec');
  // warm light inside
  for (let i = cx + 2; i < cx + cw - 2; i++) px.set(i, y + 1, '#ffe2a0');
}

function lounge(px: Px) {
  const r = ramp('#7a3b4a');
  px.rect(1, FLOOR - 14, 24, 6, r[3]);
  px.rect(1, FLOOR - 14, 24, 1, r[5]);
  px.rect(0, FLOOR - 9, 26, 6, r[4]);
  px.rect(0, FLOOR - 9, 26, 1, r[6]);
  px.rect(0, FLOOR - 11, 3, 8, r[2]);
  px.rect(23, FLOOR - 11, 3, 8, r[2]);
  px.rect(12, FLOOR - 9, 1, 5, r[2]);
  px.rect(1, FLOOR - 3, 2, 3, '#16171c');
  px.rect(23, FLOOR - 3, 2, 3, '#16171c');
  // coffee machine on a little cabinet behind the sofa
  px.rect(2, FLOOR - 28, 12, 12, '#2a2c33');
  px.rect(2, FLOOR - 28, 12, 1, '#4a4d57');
  px.rect(4, FLOOR - 25, 8, 5, '#16171c');
  px.set(6, FLOOR - 23, '#7cff9a');
  px.rect(7, FLOOR - 19, 3, 3, '#f4f1ea');
  px.rect(1, FLOOR - 16, 14, 2, '#5a4030');
  // a small lamp on the cabinet, its light falling on the sofa
  px.rect(19, FLOOR - 24, 1, 10, '#2a2c33');
  px.rect(16, FLOOR - 28, 7, 4, '#f0d9a0');
  px.rect(16, FLOOR - 28, 7, 1, '#fff1c2');
  cone(px, 19, FLOOR - 24, 6, '#ffe2a0', 0.1);
}

function toolCabinet(px: Px) {
  const r = ramp('#c0392b');
  const x = 3;
  const top = FLOOR - 28;
  px.rect(x, top, 22, 25, r[3]);
  px.rect(x, top, 22, 1, r[5]);
  px.rect(x, top + 1, 1, 24, r[4]);
  // a worktop with a few tools
  px.rect(x - 1, top - 1, 24, 2, '#8d939d');
  px.rect(x + 3, top - 3, 6, 2, '#2a2c33');
  px.rect(x + 13, top - 2, 6, 1, '#c9ced6');
  for (let j = 3; j < 24; j += 4) {
    px.rect(x + 1, top + j, 20, 1, r[1]);
    px.rect(x + 8, top + j + 2, 6, 1, '#d9dde3');
  }
  // castors
  for (const cx of [x + 2, x + 18]) {
    px.rect(cx, FLOOR - 3, 2, 2, '#2a2c33');
    px.rect(cx, FLOOR - 1, 2, 1, '#16171c');
  }
}

function workbench(px: Px) {
  const x = 1;
  const top = FLOOR - 14;
  px.rect(x, top, 26, 3, '#a0723f');
  px.rect(x, top, 26, 1, '#c99a5c');
  for (const lx of [x + 1, x + 23]) px.rect(lx, top + 3, 2, 11, '#5a4030');
  px.rect(x + 1, FLOOR - 4, 24, 1, '#5a4030');
  // vice
  px.rect(x + 19, top - 4, 6, 4, '#3b5b8a');
  px.rect(x + 18, top - 3, 1, 2, '#c9ced6');
  // a lamp on an arm
  px.rect(x + 3, top - 12, 1, 12, '#2a2c33');
  px.rect(x + 3, top - 12, 7, 1, '#2a2c33');
  px.rect(x + 8, top - 12, 4, 3, '#e5b80b');
  cone(px, x + 10, top - 9, 4, '#ffe2a0', 0.12);
  // a drawer and a box underneath
  px.rect(x + 6, top + 4, 12, 4, '#7a5330');
  px.rect(x + 11, top + 5, 2, 1, '#d9dde3');
}

function toolbox(px: Px, x: number, y: number) {
  const r = ramp('#c0392b');
  px.rect(x, y, 18, 14, r[3]);
  px.rect(x, y, 18, 1, r[5]);
  for (let j = 3; j < 14; j += 4) {
    px.rect(x + 1, y + j, 16, 1, r[1]);
    px.rect(x + 7, y + j - 2, 4, 1, '#d9dde3');
  }
  px.rect(x + 1, y + 14, 2, 1, '#16171c');
  px.rect(x + 15, y + 14, 2, 1, '#16171c');
}

/* ---- floors (they replace the place's own floor) ---- */

function glossFloor(px: Px) {
  for (let y = FLOOR + 1; y < SCENE_H; y++) for (let x = 0; x < SCENE_W; x++) px.set(x, y, '#0d0f14', 0.5);
  for (let y = FLOOR + 1; y < SCENE_H; y++) {
    const k = y - FLOOR;
    for (const x0 of [34, 120]) for (let i = 0; i < 6; i++) if ((i + y) % 2 === 0) px.set(x0 + i - k, y, '#ffffff', 0.14);
  }
  for (let x = 0; x < SCENE_W; x++) px.set(x, FLOOR, '#ffffff', 0.25);
}

function checkerFloor(px: Px) {
  for (let y = FLOOR; y < SCENE_H; y++) {
    const row = Math.floor((y - FLOOR) / 3);
    for (let x = 0; x < SCENE_W; x++) {
      // tiles widen towards you, like a real floor in perspective
      const k = 0.7 + ((y - FLOOR) / (SCENE_H - FLOOR)) * 0.3;
      const col = Math.floor((x - SCENE_W / 2) / (8 * k) + 100);
      px.set(x, y, (col + row) % 2 ? (y === FLOOR ? '#ffffff' : '#ece9e2') : '#1d1e23');
    }
  }
}

function epoxyFloor(px: Px) {
  for (let y = FLOOR; y < SCENE_H; y++) for (let x = 0; x < SCENE_W; x++) px.set(x, y, y === FLOOR ? '#a9aeb6' : mixHex('#8a9099', '#767c85', (y - FLOOR) / (SCENE_H - FLOOR)));
  for (let x = 0; x < SCENE_W; x++) if (Math.floor(x / 5) % 2 === 0) px.set(x, FLOOR + 10, '#f0c24a');
  for (let y = FLOOR + 1; y < SCENE_H; y++) {
    px.set(48 - (y - FLOOR), y, '#f0c24a');
    px.set(49 - (y - FLOOR), y, '#f0c24a');
  }
  for (let x = 0; x < SCENE_W; x += 7) px.set(x, FLOOR + 4, '#ffffff', 0.18);
}

/* ---- lighting ---- */

function ledCeiling(px: Px) {
  px.rect(0, 0, SCENE_W, 2, '#16171c');
  for (const x of [22, 78, 134]) {
    px.rect(x, 2, 36, 2, '#2a2c33');
    px.rect(x + 1, 3, 34, 1, '#f4fbff');
    for (let i = 0; i < 36; i += 2) px.set(x + i, 4, '#cfefff', 0.5);
  }
  for (let y = 4; y < FLOOR; y++) for (let x = 0; x < SCENE_W; x++) if ((x + y) % 3 === 0) px.set(x, y, '#ffffff', 0.035);
  for (const x of [40, 96, 152]) cone(px, x, 4, 30, '#eaf6ff', 0.07);
}

function trackSpots(px: Px, stage?: Stage) {
  px.rect(0, 1, SCENE_W, 2, '#2a2c33');
  const mid = stage ? Math.round((stage.x0 + stage.x1) / 2) : 120;
  for (const x of [mid - 44, mid, mid + 40]) {
    px.rect(x - 2, 2, 5, 2, '#16171c');
    px.rect(x - 1, 4, 3, 1, '#fff1c2');
    cone(px, x, 5, 18, '#ffe2a0', 0.1);
  }
}

function chandelier(px: Px) {
  // a long crystal bar right under the ceiling, so it never hangs into the trophies
  const x0 = 92;
  const x1 = 140;
  px.rect(x0 + 10, 0, 1, 2, '#d4a63a');
  px.rect(x1 - 10, 0, 1, 2, '#d4a63a');
  px.rect(x0, 2, x1 - x0, 2, '#d4a63a');
  px.rect(x0, 2, x1 - x0, 1, '#f3d27a');
  for (let x = x0 + 1; x < x1; x += 2) {
    const len = 1 + ((x * 7) % 3);
    for (let j = 0; j < len; j++) px.set(x, 4 + j, j === len - 1 ? '#ffffff' : '#cfefff');
  }
  cone(px, (x0 + x1) / 2, 6, 52, '#fff1c2', 0.08);
}

/* ---- neon ---- */

function neonStrip(px: Px, y: number, c: string, core: string, stage?: Stage) {
  for (let x = 0; x < SCENE_W; x++) {
    px.set(x, y, core);
    px.set(x, y - 1, c, 0.5);
    px.set(x, y + 1, c, 0.5);
    if ((x + y) % 2 === 0) {
      px.set(x, y - 2, c, 0.18);
      px.set(x, y + 2, c, 0.18);
    }
  }
  const x0 = stage?.x0 ?? 60;
  const x1 = stage?.x1 ?? 186;
  for (let yy = FLOOR + 1; yy < Math.min(SCENE_H, FLOOR + 6); yy++) for (let x = x0 + 4; x < x1 - 4; x++) if ((x + yy) % 2 === 0) px.set(x, yy, c, 0.28 - (yy - FLOOR) * 0.04);
}

/* ---- stages: always placed around the ride, whatever its size ---- */

function plinth(px: Px, stage?: Stage) {
  const x0 = (stage?.x0 ?? 60) - 4;
  const x1 = (stage?.x1 ?? 186) + 4;
  const top = FLOOR - STAGE_LIFT;
  px.rect(x0, top, x1 - x0, STAGE_LIFT + 4, '#1f2229');
  px.rect(x0, top, x1 - x0, 1, '#8d939d');
  px.rect(x0, top + 1, x1 - x0, 1, '#4a4d57');
  for (let x = x0 + 3; x < x1 - 2; x += 6) {
    px.set(x, top + STAGE_LIFT + 1, '#ffe2a0');
    px.set(x, top + STAGE_LIFT + 2, '#ffe2a0', 0.35);
  }
}

function turntable(px: Px, stage?: Stage) {
  const x0 = (stage?.x0 ?? 60) - 6;
  const x1 = Math.min(SCENE_W, (stage?.x1 ?? 186) + 6);
  const top = FLOOR - 2;
  // a flat disc seen from the side: lit rim, darker deck
  px.rect(x0, top, x1 - x0, 4, '#2a3040');
  px.rect(x0 + 2, top, x1 - x0 - 4, 1, '#9fb7d4');
  for (let x = x0; x < x1; x++) px.set(x, top + 3, '#5aa9e6', 0.6);
  for (let x = x0 + 4; x < x1 - 4; x += 10) px.set(x, top + 1, '#cfefff');
}

function lift(px: Px, stage?: Stage) {
  const x0 = (stage?.x0 ?? 62) - 9;
  const x1 = Math.min(SCENE_W - 4, (stage?.x1 ?? 182) + 4);
  for (const x of [x0, x1]) {
    px.rect(x, 48, 4, FLOOR - 48, '#d4a63a');
    px.rect(x, 48, 1, FLOOR - 48, '#f0cf73');
    px.rect(x + 3, 48, 1, FLOOR - 48, '#a07a22');
    for (let y = 52; y < FLOOR - 4; y += 6) px.rect(x, y, 4, 1, '#7a5a1e');
    px.rect(x - 1, FLOOR - 2, 6, 2, '#2a2c33');
  }
  // the beam across the top (under the wall pieces, over the roof), and a control box
  px.rect(x0 - 1, 47, x1 - x0 + 6, 2, '#2a2c33');
  px.rect(x0 - 1, 47, x1 - x0 + 6, 1, '#4a4d57');
  px.rect(x0 + 5, FLOOR - 26, 4, 6, '#16171c');
  px.set(x0 + 6, FLOOR - 24, '#7cff9a');
  px.set(x0 + 7, FLOOR - 24, '#e11d48');
}

/* ------------------------------------------------------------------ places */

interface Ctx {
  t: Set<string>;
  on: Set<string>;
  /** Your wall finish, if this place has one fitted. */
  wall?: string;
}

interface Place {
  /** Wall, floor and the place's own fixed features. */
  base(px: Px, c: Ctx): void;
  /** Height of the neon strip on this place's wall. */
  neonY: number;
  /** The place's own things for slots you left empty. */
  own?: Partial<Record<Slot, (px: Px, stage?: Stage) => void>>;
}

const PLACES: Record<string, Place> = {
  /** Starter lock-up: block walls, a low roller door, one work light. */
  'gx-lockup': {
    neonY: 50,
    base(px, c) {
      if (c.wall) wallFinish(px, c.wall);
      else {
        vgrad(px, 0, FLOOR, '#3a4150', '#2a303b');
        for (let y = 2; y < FLOOR; y += 6) for (let x = (y / 6) % 2 ? 0 : 8; x < SCENE_W; x += 16) px.rect(x, y, 1, 6, '#232833');
        for (let y = 2; y < FLOOR; y += 6) px.rect(0, y, SCENE_W, 1, '#232833');
      }
      // roller door behind the ride, below the wall decorations
      px.rect(66, 52, 110, FLOOR - 52, '#4b5363');
      for (let y = 54; y < FLOOR; y += 3) px.rect(66, y, 110, 1, '#3a4150');
      px.rect(64, 50, 114, 3, '#1d222b');
      px.rect(64, 50, 2, FLOOR - 50, '#1d222b');
      px.rect(176, 50, 2, FLOOR - 50, '#1d222b');
      floorTiles(px, '#4a515e', '#3a404b');
      dither(px, 96, FLOOR + 4, 24, 3, '#1d222b', 0.5);
    },
    own: {
      ceiling(px) {
        px.rect(110, 0, 1, 6, '#16171c');
        px.rect(106, 6, 9, 3, '#2a2c33');
        px.rect(107, 9, 7, 1, '#fff1c2');
        cone(px, 110, 10, 52, '#ffe2a0', 0.12);
      },
      corner: (px) => toolbox(px, 6, FLOOR - 15),
    },
  },
  /** Tuning workshop: pegboard tools, a lift, a parts shelf. */
  'gx-workshop': {
    neonY: 50,
    base(px, c) {
      if (c.wall) wallFinish(px, c.wall);
      else vgrad(px, 0, FLOOR, '#3f4a42', '#2c352f');
      floorTiles(px, '#5b6560', '#47504b');
    },
    own: {
      ceiling(px) {
        px.rect(0, 0, SCENE_W, 4, '#1d241f');
        for (const x of [30, 100, 160]) {
          px.rect(x - 6, 4, 13, 2, '#e9e6dd');
          cone(px, x, 6, 34, '#f4f1ea', 0.08);
        }
      },
      wallC: toolWall,
      wallR: storageShelves,
      corner: (px) => toolbox(px, 6, FLOOR - 15),
      stage: lift,
    },
  },
  /** Pro race workshop: a team-stripe wall, epoxy floor, everything has its place. */
  'gx-pro': {
    neonY: 50,
    base(px, c) {
      if (c.wall) wallFinish(px, c.wall);
      else {
        vgrad(px, 0, FLOOR, '#e9ecef', '#c9ced6');
        for (let x = 0; x < SCENE_W; x += 32) px.rect(x, 0, 1, FLOOR, '#b8bec7');
      }
      // team stripe across the lower wall
      px.rect(0, 56, SCENE_W, 5, '#1f4fa8');
      px.rect(0, 61, SCENE_W, 2, '#d7263d');
      px.rect(0, 63, SCENE_W, 1, '#f4f1ea');
      epoxyFloor(px);
    },
    own: {
      ceiling: ledCeiling,
      wallC: screen,
      wallR: helmetShelf,
      corner: toolCabinet,
      stage: lift,
    },
  },
  /** Private gallery: dark walnut, gold trim, marble floor, warm lights. */
  'gx-luxury': {
    neonY: 50,
    base(px, c) {
      if (c.wall) wallFinish(px, c.wall);
      else {
        for (let y = 0; y < FLOOR; y++)
          for (let x = 0; x < SCENE_W; x++) {
            const grain = Math.sin(x * 0.9 + Math.sin(y * 0.15) * 3) > 0.7;
            px.set(x, y, mixHex(grain ? '#4a2f22' : '#3d271c', '#21150f', y / FLOOR));
          }
        for (let x = 0; x < SCENE_W; x += 48) px.rect(x, 0, 2, FLOOR, '#1a100b');
      }
      // gold dado rail and skirting
      px.rect(0, 52, SCENE_W, 1, '#f3d27a');
      px.rect(0, 53, SCENE_W, 1, '#a07a22');
      px.rect(0, FLOOR - 3, SCENE_W, 3, '#1a100b');
      px.rect(0, FLOOR - 3, SCENE_W, 1, '#d4a63a');
      // marble floor
      for (let y = FLOOR; y < SCENE_H; y++)
        for (let x = 0; x < SCENE_W; x++) {
          const vein = Math.abs(Math.sin(x * 0.12 + y * 0.9) + Math.sin(x * 0.05 - y * 0.4)) < 0.08;
          px.set(x, y, y === FLOOR ? '#ffffff' : vein ? '#b8b2a7' : mixHex('#efebe3', '#d9d3c8', (y - FLOOR) / (SCENE_H - FLOOR)));
        }
      for (let x = 0; x < SCENE_W; x += 32) for (let y = FLOOR + 1; y < SCENE_H; y++) px.set(x + Math.round((x - 96) * (y - FLOOR) * 0.01), y, '#c9c2b6', 0.7);
    },
    own: {
      ceiling: chandelier,
      wallC(px) {
        // a framed abstract painting with a picture light
        const { x, y } = LAYOUT.wallC;
        px.rect(x + 8, y + 2, 38, 24, '#d4a63a');
        px.rect(x + 9, y + 3, 36, 22, '#a07a22');
        px.rect(x + 10, y + 4, 34, 20, '#f1eee4');
        px.disc(x + 20, y + 14, 6, '#1f4fa8');
        px.rect(x + 26, y + 6, 12, 12, '#d7263d');
        px.poly([[x + 12, y + 23], [x + 42, y + 23], [x + 34, y + 12]], '#f0b429');
        px.rect(x + 20, y, 14, 2, '#d4a63a');
        wash(px, x + 27, y + 2, y + 24, 14, '#fff1c2', 0.12);
      },
      wallR(px) {
        // two warm wall lights
        const { x, y } = LAYOUT.wallR;
        for (const lx of [x + 10, x + 34]) {
          px.rect(lx - 2, y + 10, 5, 6, '#d4a63a');
          px.rect(lx - 1, y + 7, 3, 3, '#fff1c2');
          wash(px, lx, y + 9, y + 22, 5, '#ffe2a0', 0.16);
        }
      },
    },
  },
  /** Glass showroom: tall windows with the city, spotlights, a turntable. */
  'gx-showroom': {
    neonY: 71,
    base(px) {
      vgrad(px, 0, FLOOR, '#1c2433', '#121822');
      for (let w = 0; w < 4; w++) {
        const x0 = 8 + w * 46;
        vgrad(px, 8, 70, '#3b5b8a', '#9fb7d4', x0, x0 + 40);
        for (let b = 0; b < 5; b++) {
          const bx = x0 + b * 8 + ((w * 3 + b) % 3);
          const bh = 14 + ((w * 7 + b * 5) % 22);
          px.rect(bx, 70 - bh, 7, bh, '#2b3d5a');
          for (let y = 72 - bh; y < 68; y += 3) for (let x = bx + 1; x < bx + 6; x += 2) if ((x + y + w) % 5 === 0) px.set(x, y, '#ffe2a0');
        }
        px.rect(x0 - 2, 6, 2, 66, '#0d1118');
        px.rect(x0 + 40, 6, 2, 66, '#0d1118');
      }
      px.rect(0, 6, SCENE_W, 2, '#0d1118');
      px.rect(0, 70, SCENE_W, 3, '#0d1118');
      const r = ramp('#2a3242');
      for (let y = FLOOR; y < SCENE_H; y++) for (let x = 0; x < SCENE_W; x++) px.set(x, y, y === FLOOR ? r[5] : r[2]);
    },
    own: {
      ceiling(px) {
        for (const x of [70, 120]) {
          px.rect(x - 3, 0, 7, 3, '#2a2c33');
          cone(px, x, 3, 40, '#fff6dc', 0.13);
        }
      },
      stage: turntable,
    },
  },
  /** Rooftop at night: city lights, string lights, parking lines. */
  'gx-rooftop': {
    neonY: 65,
    base(px) {
      vgrad(px, 0, 60, '#0b1026', '#2a2350');
      for (let i = 0; i < 40; i++) px.set((i * 53) % SCENE_W, (i * 29) % 40, i % 3 ? '#9fb7d4' : '#ffffff');
      px.disc(160, 14, 6, '#f3efe0');
      px.disc(163, 12, 5, '#1a1a3a');
      for (let b = 0; b < 16; b++) {
        const bx = b * 12 + (b % 3);
        const bh = 18 + ((b * 13) % 26);
        px.rect(bx, 64 - bh, 11, bh + 4, b % 2 ? '#151a33' : '#1b2140');
        for (let y = 66 - bh; y < 64; y += 3) for (let x = bx + 1; x < bx + 10; x += 2) if ((x * 3 + y + b) % 7 === 0) px.set(x, y, '#ffcf6b');
      }
      px.rect(0, 64, SCENE_W, FLOOR - 64, '#2a2f3d');
      px.rect(0, 64, SCENE_W, 2, '#4a5164');
      for (let x = 0; x < SCENE_W; x += 24) px.rect(x, 66, 1, FLOOR - 66, '#232838');
      for (let x = 0; x < SCENE_W; x++) {
        const y = 20 + Math.round(Math.sin((x / SCENE_W) * Math.PI) * 10);
        px.set(x, y, '#3a3d46');
        if (x % 10 === 5) {
          px.set(x, y + 1, '#ffd27a');
          px.set(x, y + 2, '#ffe9b0');
          dither(px, x - 2, y, 5, 5, '#ffd27a', 0.18);
        }
      }
      floorTiles(px, '#3a3f4c', '#2c303b');
      for (const x of [44, 182]) for (let y = FLOOR + 2; y < SCENE_H; y++) px.set(x, y, '#e9e6dd', 0.7);
    },
  },
  /** Pit lane: grandstand, pit board, tyre stacks. */
  'gx-pitlane': {
    neonY: 57,
    base(px) {
      vgrad(px, 0, 40, '#6fa8dc', '#cfe3f2');
      px.rect(0, 26, SCENE_W, 30, '#5b616e');
      for (let y = 28; y < 56; y += 4) {
        px.rect(0, y, SCENE_W, 1, '#3b3e46');
        for (let x = (y % 8) / 2; x < SCENE_W; x += 3) px.set(x, y - 1, ['#d7263d', '#f0b429', '#5aa9e6', '#f4f1ea'][(x + y) % 4], 0.85);
      }
      px.rect(0, 22, SCENE_W, 4, '#2a2c33');
      px.rect(0, 56, SCENE_W, FLOOR - 56, '#e9e6dd');
      for (let x = 0; x < SCENE_W; x += 12) px.rect(x, 56, 6, 3, '#d7263d');
      px.rect(0, 59, SCENE_W, 1, '#b8b4aa');
      // pit board on its pole, just right of the corner
      px.rect(36, 62, 22, 12, '#16171c');
      px.rect(38, 64, 8, 3, '#f0b429');
      px.rect(38, 69, 16, 2, '#f4f1ea');
      px.rect(46, 74, 2, FLOOR - 74, '#8d939d');
      const r = ramp('#3b3e46');
      for (let y = FLOOR; y < SCENE_H; y++) for (let x = 0; x < SCENE_W; x++) px.set(x, y, y === FLOOR ? r[5] : (x * 7 + y * 3) % 11 === 0 ? r[4] : r[3]);
      for (let x = 0; x < SCENE_W; x++) px.set(x, FLOOR + 9, '#e9e6dd');
    },
    own: { corner: (px) => tyreStack(px, 6, 4) },
  },
};

/** Garage places that exist (for tests and the shop). */
export const GARAGE_PLACES = Object.keys(PLACES);

/** What each decoration draws, by slot. */
const DECOR_ART: Record<string, { slot: Slot; draw: (px: Px, stage?: Stage) => void }> = {
  'gu-lights': { slot: 'ceiling', draw: ledCeiling },
  'gu-spots': { slot: 'ceiling', draw: trackSpots },
  'gu-chandelier': { slot: 'ceiling', draw: chandelier },
  'gu-toolwall': { slot: 'wallC', draw: toolWall },
  'gu-posters': { slot: 'wallC', draw: posters },
  'gu-neonsign': { slot: 'wallC', draw: neonSign },
  'gu-screen': { slot: 'wallC', draw: screen },
  'gu-shelves': { slot: 'wallR', draw: storageShelves },
  'gu-helmets': { slot: 'wallR', draw: helmetShelf },
  'gu-trophycase': { slot: 'wallR', draw: trophyCase },
  'gu-lounge': { slot: 'corner', draw: lounge },
  'gu-toolcab': { slot: 'corner', draw: toolCabinet },
  'gu-bench': { slot: 'corner', draw: workbench },
  'gu-floor': { slot: 'floor', draw: glossFloor },
  'gu-checker': { slot: 'floor', draw: checkerFloor },
  'gu-epoxy': { slot: 'floor', draw: epoxyFloor },
  'gu-plinth': { slot: 'stage', draw: plinth },
  'gu-lift': { slot: 'stage', draw: lift },
  'gu-turntable': { slot: 'stage', draw: turntable },
  'gu-neon': { slot: 'neon', draw: () => undefined },
  'gu-neonice': { slot: 'neon', draw: () => undefined },
};
/** Wall finishes are drawn by the place itself (under its own fixtures). */
const WALLS = new Set(['gu-brick', 'gu-wood', 'gu-concrete', 'gu-carbonwall']);
export const DECOR_IDS = [...Object.keys(DECOR_ART), ...WALLS];

/**
 * Draw a garage. `on` holds the decorations showing (one per slot, see garageDecorOf), already
 * filtered to the ones this place has a spot for.
 */
export function drawGarage(env: string, earned: Set<string>, on: Set<string> = new Set(), stage?: Stage): Px {
  const px = new Px(SCENE_W, SCENE_H);
  const place = PLACES[env] ?? PLACES['gx-lockup'];
  const wall = [...on].find((id) => WALLS.has(id));
  place.base(px, { t: earned, on, wall });
  const bySlot = new Map<Slot, string>();
  for (const id of on) if (DECOR_ART[id]) bySlot.set(DECOR_ART[id].slot, id);
  const draw = (slot: Slot) => {
    const id = bySlot.get(slot);
    if (id) DECOR_ART[id].draw(px, stage);
    else place.own?.[slot]?.(px, stage);
  };
  // back to front: floor, lights, wall pieces, trophies, neon, the corner, then the stage
  draw('floor');
  draw('ceiling');
  draw('wallC');
  draw('wallR');
  trophies(px, earned);
  const neon = bySlot.get('neon');
  if (neon === 'gu-neon') neonStrip(px, place.neonY, '#ff4fd8', '#ffd1f4', stage);
  if (neon === 'gu-neonice') neonStrip(px, place.neonY, '#38bdf8', '#e0f7ff', stage);
  draw('corner');
  draw('stage');
  return px;
}

const sceneCache = new Map<string, string>();
export function garageSceneUrl(env: string, earned: Set<string>, up: Set<string> = new Set(), stage?: Stage): string {
  const key = `${env}|${[...earned].sort().join(',')}|${[...up].sort().join(',')}|${stage ? `${stage.x0}-${stage.x1}` : ''}`;
  let url = sceneCache.get(key);
  if (!url) {
    url = drawGarage(env, earned, up, stage).toDataURL();
    if (sceneCache.size > 40) sceneCache.clear();
    sceneCache.set(key, url);
  }
  return url;
}

/** The character as a sprite at the scene's pixel size. */
export function characterUrl(grid: (string | null)[][]): string {
  const px = new Px(grid[0]?.length ?? 32, grid.length);
  grid.forEach((row, y) => row.forEach((c, x) => c && px.set(x, y, c)));
  return px.toDataURL();
}
