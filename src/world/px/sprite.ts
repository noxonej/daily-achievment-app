import type { CarMods } from '../../lib/types';
import type { Vehicle } from '../catalog';
import { GLOW_COLORS, RIM_COLORS, factoryParts } from '../catalog';
import { RIM_FINISH, SHAPES, drawCar, drawWheel, spyWheels, type WheelCall } from './cars';
import { finishSwatch } from './finish';
import { Px } from './raster';
import { drawTwoWheeler } from './twowheel';

export interface Sprite {
  url: string;
  w: number;
  h: number;
}

const cache = new Map<string, Sprite>();
const pxCache = new Map<string, Px>();

/** The vehicle as pixels, every vehicle drawn at the same pixel scale. */
export function vehiclePixels(v: Vehicle, hex: string, parts?: CarMods, lights = false): Px {
  const key = `${v.id}|${hex}|${JSON.stringify(parts ?? {})}|${lights}`;
  const hit = pxCache.get(key);
  if (hit) return hit;
  const px = drawVehicle(v, hex, parts, lights);
  if (pxCache.size > 400) pxCache.clear();
  pxCache.set(key, px);
  return px;
}

/** Draw a vehicle from scratch (no cache). */
function drawVehicle(v: Vehicle, hex: string, parts?: CarMods, lights = false): Px {
  let px: Px;
  if (v.art.type === 'car') {
    const shape = SHAPES[v.art.shape] ?? SHAPES.hatch;
    px = drawCar(shape, {
      paint: hex,
      rim: parts?.rim,
      rimColor: parts?.rimColor && RIM_COLORS[parts.rimColor] ? RIM_COLORS[parts.rimColor] : undefined,
      spoiler: parts?.spoiler,
      kit: parts?.kit,
      stance: parts?.stance,
      livery: parts?.livery,
      tint: parts?.tint,
      glow: parts?.glow === undefined || parts.glow === 'factory' ? undefined : GLOW_COLORS[parts.glow] ?? 'none',
      lights,
      finish: parts?.finish,
      rimMetal: parts?.rimColor ? RIM_FINISH[parts.rimColor]?.metal : undefined,
    });
  } else {
    // Only swap what differs from the drawing, so factory bikes keep their own mixed wheels.
    const f = factoryParts(v);
    px = drawTwoWheeler(v.art.model, {
      paint: hex,
      rim: parts?.rim && parts.rim !== f.rim ? parts.rim : undefined,
      rimColor: parts?.rimColor && parts.rimColor !== f.rimColor ? RIM_COLORS[parts.rimColor] : undefined,
      stance: parts?.stance,
      glow: parts?.glow ? GLOW_COLORS[parts.glow] : undefined,
      rimMetal: parts?.rimColor && parts.rimColor !== f.rimColor ? RIM_FINISH[parts.rimColor]?.metal : undefined,
      finish: parts?.finish,
      exhaust: parts?.exhaust,
      screen: parts?.screen,
      seat: parts?.seat,
      bars: parts?.bars,
      mirrors: parts?.mirrors,
      decal: parts?.decal,
      fairing: parts?.fairing,
      tyre: parts?.tyre,
    });
  }
  return px;
}

/** Trim empty space around the drawing (keeps 1 pixel of margin). */
export function crop(px: Px): Px {
  let x0 = px.w;
  let y0 = px.h;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < px.h; y++)
    for (let x = 0; x < px.w; x++)
      if (px.d[(y * px.w + x) * 4 + 3] > 30) {
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
      }
  if (x1 < 0) return px;
  const out = new Px(x1 - x0 + 3, y1 - y0 + 3);
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const i = (y * px.w + x) * 4;
      const j = ((y - y0 + 1) * out.w + (x - x0 + 1)) * 4;
      out.d[j] = px.d[i];
      out.d[j + 1] = px.d[i + 1];
      out.d[j + 2] = px.d[i + 2];
      out.d[j + 3] = px.d[i + 3];
    }
  return out;
}

export function vehicleSprite(v: Vehicle, hex: string, parts?: CarMods, opts: { crop?: boolean; lights?: boolean } = {}): Sprite {
  const key = `${v.id}|${hex}|${JSON.stringify(parts ?? {})}|${opts.crop ? 1 : 0}|${opts.lights ? 1 : 0}`;
  const hit = cache.get(key);
  if (hit) return hit;
  let px = vehiclePixels(v, hex, parts, opts.lights);
  if (opts.crop) px = crop(px);
  const s = { url: px.toDataURL(), w: px.w, h: px.h };
  if (cache.size > 400) cache.clear();
  cache.set(key, s);
  return s;
}

const thumbs = new Map<string, string>();
function cached(key: string, make: () => Px): string {
  let u = thumbs.get(key);
  if (!u) {
    u = make().toDataURL();
    if (thumbs.size > 300) thumbs.clear();
    thumbs.set(key, u);
  }
  return u;
}

/** A big close-up of one wheel, so rim shapes and finishes can be compared (2026-12-09). */
export function rimThumb(style: string, finish: string): string {
  return cached(`rim|${style}|${finish}`, () => {
    const f = RIM_FINISH[finish] ?? RIM_FINISH.silver;
    const px = new Px(28, 28);
    drawWheel(px, 14, 14, 13, style, f.hex, { tyre: 3, metal: f.metal });
    px.outline('#0b0c10');
    return px;
  });
}

/** A small curved slab of paint in a finish, light from the top left. */
export function finishThumb(hex: string, finish: string): string {
  return cached(`fin|${hex}|${finish}`, () => {
    const s = finishSwatch(hex, finish, 30, 20);
    const px = new Px(s.w, s.h);
    for (let y = 0; y < s.h; y++)
      for (let x = 0; x < s.w; x++) {
        const c = s.at(x, y);
        if (c) px.set(x, y, c);
      }
    return px;
  });
}

/**
 * A close-up of the wheel this vehicle really wears with these parts (2026-12-13): the same size,
 * rim, finish and tyre as on the car, pixel for pixel, so a tuning card never shows a wheel
 * the car doesn't have. Small wheels stay small (the card scales them up crisply).
 */
export function vehicleWheelThumb(v: Vehicle, hex: string, parts: CarMods): Sprite {
  const key = `wheel|${v.id}|${hex}|${parts.rim}|${parts.rimColor}|${parts.stance}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const px = crop(vehicleWheelPixels(v, hex, parts).px);
  const s = { url: px.toDataURL(), w: px.w, h: px.h };
  if (cache.size > 400) cache.clear();
  cache.set(key, s);
  return s;
}

/** The wheel close-up as pixels, and where its centre sits on the car (for the tests). */
export function vehicleWheelPixels(v: Vehicle, hex: string, parts: CarMods): { px: Px; wheel?: WheelCall; at: [number, number] } {
  const calls = spyWheels(() => drawVehicle(v, hex, parts));
  // the biggest wheel is a road wheel (a car's spare or a sidecar is smaller)
  const w = calls.reduce<WheelCall | undefined>((best, c) => (!best || c.r > best.r ? c : best), undefined);
  if (!w) {
    const px = new Px(28, 28);
    const f = RIM_FINISH[parts.rimColor ?? ''] ?? RIM_FINISH.silver;
    drawWheel(px, 14, 14, 13, parts.rim ?? 'five', f.hex, { tyre: 3, metal: f.metal });
    px.outline('#0b0c10');
    return { px, at: [14, 14] };
  }
  // keep the centre's sub-pixel offset so every pixel lands exactly as on the car
  const R = Math.ceil(w.r) + 1;
  const at: [number, number] = [R + w.cx - Math.floor(w.cx), R + w.cy - Math.floor(w.cy)];
  const px = new Px(2 * R + 2, 2 * R + 2);
  drawWheel(px, at[0], at[1], w.r, w.style, w.rimColor, w.opts);
  px.outline('#0b0c10');
  return { px, wheel: w, at };
}
