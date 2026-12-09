import { luma, mixHex, ramp, rgb, toHex } from './raster';

/**
 * Paint finishes (garage expansion 2026-12-09). The car and bike drawers pick a shade from the
 * paint's 7-step ramp (0 darkest, 3 the paint itself, 6 the highlight). A finish changes how that
 * shade turns into a colour, so the same red can look like:
 *
 * - gloss: the classic look, a sharp top highlight and a reflection band along the flank.
 * - satin: softer highlight, no band. matte: almost flat, no highlights at all.
 * - metallic: tiny bright and dark flakes; flake: bigger gold-tinted flakes (chest only).
 * - pearl: the highlights turn a soft complementary colour. candy: deep, saturated, glassy.
 * - chrome: a mirror. Sky on top, a dark horizon line, the floor reflected below.
 * - shift: colour-shifting. The hue slides across the body in a few clean bands.
 *
 * Pure functions on hex strings, cached, so sprites stay cheap to draw.
 */

export const FINISH_IDS = ['gloss', 'satin', 'matte', 'metallic', 'pearl', 'candy', 'chrome', 'shift', 'flake'] as const;
export type Finish = (typeof FINISH_IDS)[number];

export const isFinish = (f: string | undefined): f is Finish => !!f && (FINISH_IDS as readonly string[]).includes(f);

/** Does this finish get the gloss reflection band along the flank? */
export const hasReflection = (f: string | undefined) => !f || !['matte', 'satin', 'chrome'].includes(f);

function hsl(hex: string): [number, number, number] {
  const [r, g, b] = rgb(hex).map((v) => v / 255) as [number, number, number];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  return [h, s, l];
}

export function fromHsl(h: number, s: number, l: number): string {
  h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return toHex([(r + m) * 255, (g + m) * 255, (b + m) * 255]);
}

/** Shift a colour's hue by `deg`. Greys get a little colour first, so they shift too. */
export function hueShift(hex: string, deg: number): string {
  const [h, s, l] = hsl(hex);
  return fromHsl(h + deg, Math.max(s, 0.45), Math.min(0.72, Math.max(0.26, l)));
}

const cache = new Map<string, string[]>();
function memo(key: string, make: () => string[]): string[] {
  let r = cache.get(key);
  if (!r) {
    r = make();
    if (cache.size > 600) cache.clear();
    cache.set(key, r);
  }
  return r;
}

/** Deep, saturated, glassy ramp for candy paint. */
function candyRamp(paint: string): string[] {
  return memo(`candy|${paint}`, () => {
    const [h, s, l] = hsl(paint);
    // Greys and whites have no colour to deepen: give them a glassy, deep-shadowed gloss instead.
    const [cr, cg, cb] = rgb(paint);
    if (Math.max(cr, cg, cb) - Math.min(cr, cg, cb) < 40 || s < 0.15) {
      const r = ramp(paint);
      return [mixHex(r[0], '#000000', 0.4), mixHex(r[1], '#000000', 0.3), r[2], r[3], r[4], r[6], '#ffffff'];
    }
    const sat = Math.min(1, s * 1.25 + 0.15);
    const base = Math.min(0.5, Math.max(0.3, l));
    return [0.08, 0.14, 0.22, base, base + 0.1, base + 0.22, 0.88].map((k, i) => fromHsl(h + (i - 3) * 4, i === 6 ? 0.55 : sat, Math.min(0.92, k)));
  });
}

/** Pearl: highlights slide toward a soft complementary tint. */
function pearlRamp(paint: string): string[] {
  return memo(`pearl|${paint}`, () => {
    const r = ramp(paint);
    const [h, s] = hsl(paint);
    const tint = fromHsl(h + 150, Math.max(0.35, s * 0.8), 0.84);
    return r.map((c, i) => (i >= 4 ? mixHex(c, tint, i === 6 ? 0.45 : i === 5 ? 0.3 : 0.14) : i === 3 ? mixHex(c, fromHsl(h + 20, s, hsl(c)[2]), 0.18) : c));
  });
}

/** Cheap stable per-pixel hash for flakes. */
const hash = (x: number, y: number) => {
  let n = (x * 374761393 + y * 668265263) | 0;
  n = (n ^ (n >>> 13)) * 1274126177;
  return (n ^ (n >>> 16)) >>> 0;
};

/**
 * The colour of one paint pixel.
 * @param i  shade index 0..6 the drawer picked (light from the top left)
 * @param v  0 at the top of the panel, 1 at the bottom (chrome uses it for the horizon)
 */
export function shade(finish: string | undefined, paint: string, i: number, x: number, y: number, v: number): string {
  const r = ramp(paint);
  switch (finish) {
    case 'matte': {
      // dead flat: almost one tone, a little dusty, no highlight at all
      const m = [1, 2, 3, 3, 3, 3, 3];
      return mixHex(r[m[i]], luma(paint) < 0.2 ? '#4a4c52' : '#7d7f86', luma(paint) < 0.2 ? 0.1 : 0.14);
    }
    case 'satin':
      return mixHex(r[[1, 1, 2, 3, 3, 4, 4][i]], '#8a8c93', 0.05);
    case 'metallic': {
      const n = hash(x, y);
      if (i >= 1 && i <= 4 && n % 15 === 0) return r[Math.min(6, i + 2)];
      if (i >= 2 && i <= 5 && n % 13 === 3) return r[i - 1];
      return r[i];
    }
    case 'flake': {
      const n = hash(x, y);
      if (i >= 1 && i <= 5 && n % 7 === 0) return mixHex(r[Math.min(6, i + 2)], '#ffe6a3', 0.55);
      if (i >= 2 && n % 9 === 4) return r[i - 1];
      return r[i];
    }
    case 'pearl':
      return pearlRamp(paint)[i];
    case 'candy':
      return candyRamp(paint)[i];
    case 'chrome': {
      // Mirror: sky above, a hard dark horizon, the floor below. Edges stay dark so it reads as metal.
      const tint = (c: string) => mixHex(c, paint, 0.28);
      if (i <= 0) return tint('#1a1d24');
      if (v < 0.42) return tint(i >= 5 ? '#ffffff' : mixHex('#eef3fb', '#8fa3bf', v / 0.42));
      if (v < 0.56) return tint(v < 0.49 ? '#3a4150' : '#20242d');
      return tint(mixHex('#5d6472', '#c9ced6', Math.min(1, (v - 0.56) / 0.44)));
    }
    case 'shift': {
      // Colour-shift: 6 clean hue bands running diagonally across the body.
      const band = Math.floor(((x * 0.9 + y * 1.4) / 22) % 6);
      const deg = [0, 28, 62, 104, 62, 28][band];
      return memo(`shift|${paint}|${deg}`, () => ramp(hueShift(paint, deg)))[i];
    }
    default:
      return r[i];
  }
}

/** A small finish swatch (curved slab, light from the top left) for the Finish tab. */
export function finishSwatch(paint: string, finish: string, w = 30, h = 20): { w: number; h: number; at: (x: number, y: number) => string | null } {
  return {
    w,
    h,
    at(x, y) {
      const cx = (x + 0.5) / w - 0.5;
      const cy = (y + 0.5) / h - 0.5;
      // rounded rectangle
      const ax = Math.abs(cx) * 2;
      const ay = Math.abs(cy) * 2;
      if (ax > 1 || ay > 1 || (ax > 0.8 && ay > 0.8 && (ax - 0.8) ** 2 + (ay - 0.8) ** 2 > 0.04)) return null;
      const v = (y + 0.5) / h;
      // dome: brighter top left, darker bottom right
      const lit = -cx * 0.8 - cy * 1.4;
      const i = v < 0.12 ? 6 : lit > 0.5 ? 5 : lit > 0.15 ? 4 : lit > -0.25 ? 3 : lit > -0.55 ? 2 : 1;
      // Shiny finishes mirror the sky: a bright diagonal streak with a dark
      // horizon line under it. Matte, satin and chrome (which already
      // mirrors) skip it, so the swatches read differently even on white.
      if (hasReflection(finish)) {
        const d = x * 0.55 + y - h * 0.62;
        if (d >= 0 && d < 1.6) return '#ffffff';
        if (d >= 1.6 && d < 2.6) return shade(finish, paint, 1, x, y, v);
      }
      return shade(finish, paint, i, x, y, v);
    },
  };
}
