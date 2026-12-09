import { Mask, Px, luma, mixHex, ramp, type Pt } from './raster';
import { digits, drawWheel, underglow, type Metal } from './cars';
import { shade } from './finish';

/**
 * Pixel-art bicycles, motorcycles and e-scooters (2026-11-16), drawn at exactly the same pixel
 * scale and light direction as the cars, so a scooter really is small next to a pickup.
 * Facing right. Points are [x, height above the ground].
 */

export const TW_W = 76;
export const TW_H = 50;
const GY = 46;
const OUTLINE = '#0b0c10';
const TRIM = '#16171c';
const CHROME = '#c9ced6';
const RUBBER = '#1b1c21';

export interface TwoWheelLook {
  paint: string;
  /** Second colour (seat stitching, accents). */
  accent?: string;
  /** Tuning (2026-12-04). Unset = the model's own wheels. */
  rim?: string;
  rimColor?: string;
  /** stock, low (1 px) or slammed (2 px): the body sits lower on its wheels. */
  stance?: string;
  /** Underglow colour as hex. */
  glow?: string;
  /** Garage expansion (2026-12-09): rim material, paint finish and rider parts. Unset = stock. */
  rimMetal?: Metal;
  finish?: string;
  exhaust?: string;
  screen?: string;
  seat?: string;
  bars?: string;
  mirrors?: string;
  decal?: string;
  fairing?: string;
  tyre?: string;
}

/**
 * While one vehicle is drawn: the tuned parts to use, the separate layer the wheels go on (so a
 * lowered body can be moved down over them), and anchors the models report as they draw (where
 * the headlight and the bar ends are, which pixels are tank or frame). Drawing is synchronous, so
 * this module-level state is safe.
 */
interface Tuning {
  rim?: string;
  rimColor?: string;
  rimMetal?: Metal;
  wheels?: Px;
  paint?: string;
  finish?: string;
  exhaust?: string;
  seat?: string;
  bars?: string;
  tyre?: string;
  /** Where the headlight is ([x, height]). */
  lamp?: Pt;
  /** Where the bars end (scene pixels). */
  barEnd?: [number, number];
  decal?: string;
  /** Pixels of the fuel tank (motorcycles) or painted frame tubes (bicycles). */
  tank?: Mask;
  frame?: Mask;
}
let tuning: Tuning = {};

/** Paint pixel with the chosen finish (only for the vehicle's own paint). */
function paintPx(base: string, i: number, x: number, y: number, v: number): string {
  if (base === tuning.paint && tuning.finish && tuning.finish !== 'gloss') return shade(tuning.finish, base, i, x, y, v);
  return ramp(base)[i];
}

type Draw = (px: Px, look: TwoWheelLook) => void;

const P = (x: number, h: number): Pt => [x, GY - h];

/** Fill a shape with paint shading: lit top edge, darker underside. `tank` marks it for decals. */
function panel(px: Px, pts: Pt[], base: string, opts: { gloss?: boolean; tank?: boolean } = {}) {
  const m = new Mask(px.w, px.h);
  m.poly(pts.map(([x, h]) => P(x, h)));
  const gloss = opts.gloss && (!tuning.finish || !['matte', 'satin', 'chrome'].includes(tuning.finish));
  for (let x = 0; x < px.w; x++) {
    const top = m.top(x);
    if (top < 0) continue;
    const bot = m.bottom(x);
    for (let y = top; y <= bot; y++) {
      if (!m.on(x, y)) continue;
      const t = (y - top) / Math.max(1, bot - top);
      let i = y === top ? 6 : t < 0.3 ? 4 : t < 0.65 ? 3 : t < 0.9 ? 2 : 1;
      if (!m.on(x + 1, y) || !m.on(x - 1, y)) i = Math.max(0, i - 1);
      if (gloss && y === top + 2 && m.on(x - 1, y) && m.on(x + 1, y)) i = 5;
      px.set(x, y, paintPx(base, i, x, y, t));
      if (opts.tank) {
        tuning.tank ??= new Mask(px.w, px.h);
        tuning.tank.put(x, y);
      }
    }
  }
}

/** A tube two pixels thick: lit upper edge, shaded lower edge. Painted tubes take the finish. */
function tube(px: Px, a: Pt, b: Pt, base: string, thick = 2) {
  const [ax, ay] = P(a[0], a[1]);
  const [bx, by] = P(b[0], b[1]);
  const flat = Math.abs(bx - ax) >= Math.abs(by - ay);
  const painted = base === tuning.paint;
  const line = (x0: number, y0: number, x1: number, y1: number, i: number, v: number) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let k = 0; k <= n; k++) {
      const x = Math.round(x0 + ((x1 - x0) * k) / n);
      const y = Math.round(y0 + ((y1 - y0) * k) / n);
      px.set(x, y, painted ? paintPx(base, i, x, y, v) : ramp(base)[i]);
      if (painted) {
        tuning.frame ??= new Mask(px.w, px.h);
        tuning.frame.put(x, y);
      }
    }
  };
  line(ax, ay, bx, by, 5, 0.2);
  if (thick >= 2) {
    if (flat) line(ax, ay + 1, bx, by + 1, 2, 0.7);
    else line(ax + 1, ay, bx + 1, by, 2, 0.7);
  }
  if (thick >= 3) {
    if (flat) line(ax, ay + 2, bx, by + 2, 1, 0.9);
    else line(ax + 2, ay, bx + 2, by, 1, 0.9);
  }
}

/** Thin-tyred bicycle wheel with wire spokes (deep = carbon aero rim). */
function spokedWheel(px: Px, cx: number, r: number, opts: { rim?: string; deep?: boolean; spokes?: number; tyre?: number; style?: string } = {}) {
  if (tuning.wheels) px = tuning.wheels;
  if (tuning.rimColor) opts = { ...opts, rim: tuning.rimColor };
  if (tuning.rim) {
    const style = {
      wire: { deep: false, spokes: 14, style: 'wire' },
      aero: { deep: true, spokes: 10, style: 'aero' },
      rays: { deep: true, spokes: 6, style: 'rays' },
      five: { deep: true, spokes: 5, style: 'five' },
      // garage expansion (2026-12-09)
      deep: { deep: true, spokes: 16, style: 'deep' },
      disc: { deep: true, spokes: 0, style: 'disc' },
      tri: { deep: true, spokes: 0, style: 'tri' },
    }[tuning.rim];
    if (style) opts = { ...opts, ...style };
  }
  const cy = GY - r;
  const rimC = ramp(opts.rim ?? '#c9ced6');
  const tyre = opts.tyre ?? 1.6;
  const rimW = opts.style === 'deep' ? 4.6 : opts.deep ? 3.2 : 1.1;
  const tyreStyle = tuning.tyre;
  for (let y = Math.floor(cy - r - 1); y <= Math.ceil(cy + r + 1); y++)
    for (let x = Math.floor(cx - r - 1); x <= Math.ceil(cx + r + 1); x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const d = Math.hypot(dx, dy);
      const lit = -dx - dy > 0;
      if (d <= r && d > r - tyre) {
        let col = d > r - 0.7 ? '#111216' : lit ? '#2c2e35' : RUBBER;
        // tyres (2026-12-09): tan gum wall, white wall, bright colour
        if (tyreStyle === 'gum' && d <= r - 0.7) col = lit ? '#c8925a' : '#a8753f';
        if (tyreStyle === 'white' && d <= r - 0.7) col = lit ? '#f4f1ea' : '#d9d4c8';
        if (tyreStyle === 'neon' && d > r - 0.7) col = '#22d3ee';
        px.set(x, y, col);
      } else if (d <= r - tyre && d > r - tyre - rimW) px.set(x, y, lit ? rimC[5] : rimC[2]);
      else if (d <= r - tyre - rimW && opts.style === 'disc') px.set(x, y, d < 1.5 ? rimC[4] : lit ? rimC[3] : rimC[2]);
      else if (d <= r - tyre - rimW && opts.style === 'tri') {
        const a = Math.atan2(dy, dx);
        for (let k = 0; k < 3; k++) {
          const th = -Math.PI / 2 + (k * Math.PI * 2) / 3;
          if (Math.cos(a - th) > 0 && Math.abs(Math.sin(a - th) * d) < 1.3) px.set(x, y, lit ? rimC[4] : rimC[2]);
        }
      }
    }
  if (tyreStyle === 'knobby') {
    for (let k = 0; k < 22; k++) {
      const a = (k / 22) * Math.PI * 2;
      px.set(Math.round(cx + Math.cos(a) * (r + 0.6)), Math.round(cy + Math.sin(a) * (r + 0.6)), '#1b1c21');
    }
  }
  if (opts.deep) {
    // decal on the deep rim
    for (let k = 0; k < 2; k++) {
      const a = -0.6 + k * Math.PI;
      px.set(Math.round(cx + Math.cos(a) * (r - tyre - rimW / 2)), Math.round(cy + Math.sin(a) * (r - tyre - rimW / 2)), '#f4f1ea');
    }
  }
  const n = opts.spokes ?? 14;
  const inner = r - tyre - rimW;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + 0.1;
    const ex = cx + Math.cos(a) * inner;
    const ey = cy + Math.sin(a) * inner;
    const hx = cx + Math.cos(a + 0.5) * 1.2;
    const hy = cy + Math.sin(a + 0.5) * 1.2;
    lineAlpha(px, hx, hy, ex, ey, '#8d939d', 0.75);
  }
  px.rect(Math.round(cx) - 1, Math.round(cy) - 1, 2, 2, '#7d838d');
  px.set(Math.round(cx) - 1, Math.round(cy) - 1, CHROME);
}

function lineAlpha(px: Px, x0: number, y0: number, x1: number, y1: number, c: string, a: number) {
  const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)));
  for (let i = 0; i <= n; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / n);
    const y = Math.round(y0 + ((y1 - y0) * i) / n);
    px.set(x, y, c, a);
  }
}

function motoWheel(px: Px, cx: number, r: number, style: string, rim = '#2a2c33', opts: { tyre?: number; knobby?: boolean; disc?: boolean } = {}) {
  if (tuning.wheels) px = tuning.wheels;
  if (tuning.rim) style = tuning.rim;
  if (tuning.rimColor) rim = tuning.rimColor;
  const t = opts.tyre ?? 2.5;
  drawWheel(px, cx, GY - r, r, style, rim, { tyre: t, metal: tuning.rimMetal });
  if (opts.knobby) {
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * Math.PI * 2;
      px.set(Math.round(cx + Math.cos(a) * (r + 0.6)), Math.round(GY - r + Math.sin(a) * (r + 0.6)), '#1b1c21');
    }
  }
  if (opts.disc !== false) {
    // brake disc ring just inside the rim
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      const rr = (r - t) * 0.62;
      if (k % 2 === 0) px.set(Math.round(cx + Math.cos(a) * rr), Math.round(GY - r + Math.sin(a) * rr), '#9aa0aa');
    }
  }
}

/** Seat and saddle covers (2026-12-09): colour, and a pattern where it has one. */
const SEATS: Record<string, { col: string; stitch?: string; stripe?: string }> = {
  tan: { col: '#a8733f' },
  oxblood: { col: '#5c1d22' },
  quilted: { col: '#24201f', stitch: '#7a6a5c' },
  racing: { col: '#3b3e46', stripe: '#d7263d' },
  white: { col: '#e4ded2' },
  leather: { col: '#8a5a32', stitch: '#d9b27c' },
  racesaddle: { col: '#f1eee8', stripe: '#16171c' },
  gel: { col: '#1f2026' },
  sprung: { col: '#6b4226', stitch: '#c9ced6' },
};

function seat(px: Px, pts: Pt[], col = '#26201d') {
  const custom = tuning.seat ? SEATS[tuning.seat] : undefined;
  const r = ramp(custom?.col ?? col);
  const m = new Mask(px.w, px.h);
  m.poly(pts.map(([x, h]) => P(x, h)));
  let x0 = px.w;
  let x1 = 0;
  let yb = 0;
  for (let y = 0; y < px.h; y++)
    for (let x = 0; x < px.w; x++)
      if (m.on(x, y)) {
        let c = !m.on(x, y - 1) ? r[5] : !m.on(x, y + 1) ? r[1] : r[3];
        if (custom?.stitch && m.on(x, y - 1) && m.on(x, y + 1) && (x + y) % 3 === 0) c = custom.stitch;
        // a racing stripe along the second row of the seat
        if (custom?.stripe && m.on(x, y - 1) && !m.on(x, y - 2)) c = custom.stripe;
        px.set(x, y, c);
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        yb = Math.max(yb, y);
      }
  if (tuning.seat === 'sprung' && x1 > x0) {
    // two little coil springs under a sprung touring saddle
    for (const sx of [x0 + 1, x1 - 1]) for (let k = 1; k <= 3; k++) px.set(sx + (k % 2), yb + k, '#c9ced6');
  }
}

function headlight(px: Px, x: number, h: number, round = true) {
  tuning.lamp ??= [x, h];
  const [cx, cy] = P(x, h);
  if (round) {
    px.disc(cx, cy, 2.2, '#2a2c33');
    px.disc(cx + 0.5, cy, 1.5, '#f3efe0');
    px.set(cx, cy - 1, '#ffffff');
  } else {
    px.rect(cx - 1, cy - 1, 3, 2, '#f3efe0');
    px.set(cx - 1, cy - 1, '#ffffff');
  }
}

/** Motorcycle engine: crankcase, finned cylinder, cover, radiator in front. */
function motoEngine(px: Px, x0: number, x1: number, aircooled = false, lift = 0) {
  const h = (v: number) => v + lift;
  panel(px, [[x0, h(6)], [x0 - 1, h(12)], [x0 + 3, h(15)], [x1 - 2, h(15)], [x1, h(11)], [x1 - 2, h(5)], [x0 + 2, h(4)]], '#4a4e58');
  // cylinder leaning forward
  panel(px, [[x0 + 5, h(14)], [x0 + 6, h(21)], [x1 - 4, h(22)], [x1 - 2, h(14)]], aircooled ? '#9aa0aa' : '#3b3e46');
  if (aircooled) for (let v = 15; v < 22; v += 2) tube(px, [x0 + 6, h(v)], [x1 - 3, h(v)], '#5d616b', 1);
  // clutch cover
  px.disc(...P(x0 + 6, h(9)), 3, '#7d838d');
  px.disc(...P(x0 + 6, h(9)), 2, '#a7adb7');
  px.set(P(x0 + 5, h(10))[0], P(x0 + 5, h(10))[1], '#e2e6ec');
  if (!aircooled) {
    // radiator
    px.rect(...P(x1 - 1, h(22)), 3, 10, '#202228');
    for (let v = 13; v < 22; v += 2) px.rect(...P(x1 - 1, h(v)), 3, 1, '#3b3e46');
  }
}

/**
 * Header pipe and a silencer. With an exhaust fitted (2026-12-09) the same pipe route gets the
 * chosen silencer instead; `stock` draws a model's own pipe when it isn't a plain one.
 */
function exhaust(px: Px, from: Pt, via: Pt, end: Pt, megaphone = false, fishtail = false, stock?: () => void) {
  const fit = tuning.exhaust && tuning.exhaust !== 'stock' ? tuning.exhaust : null;
  if (!fit && stock) return stock();
  tube(px, from, via, CHROME, 2);
  const [vx, vy] = P(via[0], via[1]);
  if (fit === 'short') {
    // a stubby can right behind the header
    px.rect(vx - 5, vy - 2, 6, 4, '#2a2c33');
    px.rect(vx - 5, vy - 2, 6, 1, '#5d616b');
    px.rect(vx - 6, vy - 1, 1, 2, CHROME);
    return;
  }
  tube(px, via, end, CHROME, 2);
  const [ex, ey] = P(end[0], end[1]);
  const style = fit ?? (megaphone ? 'megaphone' : fishtail ? 'fishtail' : 'can');
  switch (style) {
    case 'megaphone':
      px.poly([[ex - 1, ey - 2], [ex + 8, ey - 1], [ex + 8, ey + 2], [ex - 1, ey + 3]], '#b9bfc8');
      px.rect(ex - 1, ey - 2, 9, 1, '#eef1f5');
      break;
    case 'fishtail':
      px.rect(ex - 2, ey - 1, 3, 3, '#b9bfc8');
      px.rect(ex - 3, ey - 2, 1, 5, '#eef1f5');
      break;
    case 'twin':
      // two short upswept cans, one above the other
      for (const dy of [-3, 1]) {
        px.rect(ex - 1, ey + dy, 8, 3, '#2a2c33');
        px.rect(ex - 1, ey + dy, 8, 1, '#6b707b');
        px.set(ex - 2, ey + dy + 1, CHROME);
      }
      break;
    case 'titanium':
      // long can with the blue-purple heat tint of real titanium
      ['#c3c8d0', '#a9a3c9', '#7c6fd6', '#4f7fe0', '#3b82f6', '#6d5bd0', '#9aa0aa', '#c3c8d0', '#1d1f25', '#1d1f25'].forEach((c, i) => {
        px.rect(ex - 1 + i, ey - 2, 1, 4, c);
        px.set(ex - 1 + i, ey - 2, mixHex(c, '#ffffff', 0.4));
      });
      break;
    case 'carbon':
      for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) px.set(ex - 1 + i, ey - 2 + j, ((i >> 1) + (j >> 1)) % 2 ? '#24262d' : '#15161b');
      px.rect(ex - 2, ey - 1, 1, 2, CHROME);
      px.rect(ex + 8, ey - 2, 1, 4, CHROME);
      break;
    default:
      px.rect(ex - 1, ey - 2, 9, 4, '#3b3e46');
      px.rect(ex - 1, ey - 2, 9, 1, '#6b707b');
      px.rect(ex - 2, ey - 1, 1, 2, CHROME);
  }
}

/**
 * Handlebars (2026-12-09). `stock` draws the model's own bars; a fitted style replaces them,
 * mounted at `head` (top of the steering head). Remembers the bar end for mirrors.
 */
function bars(px: Px, head: Pt, stockEnd: Pt, stock: () => void) {
  const style = tuning.bars && tuning.bars !== 'stock' ? tuning.bars : null;
  if (!style) {
    stock();
    tuning.barEnd = P(stockEnd[0], stockEnd[1]);
    return;
  }
  const [hx, hh] = head;
  const c = '#2a2c33';
  let end: Pt;
  switch (style) {
    case 'clip': // low clip-ons, forward and down
      tube(px, [hx, hh], [hx - 4, hh - 1], c);
      end = [hx - 4, hh - 1];
      break;
    case 'flat': // flat bar straight back
      tube(px, [hx, hh], [hx, hh + 2], c);
      tube(px, [hx, hh + 2], [hx - 6, hh + 2], c);
      end = [hx - 6, hh + 2];
      break;
    case 'tracker': // wide tracker bar with a cross brace
      tube(px, [hx, hh], [hx + 1, hh + 4], c);
      tube(px, [hx + 1, hh + 4], [hx - 7, hh + 4], c);
      tube(px, [hx - 1, hh + 2], [hx - 5, hh + 3], c, 1);
      end = [hx - 7, hh + 4];
      break;
    case 'ape': // tall ape hangers
      tube(px, [hx, hh], [hx - 1, hh + 10], '#c9ced6');
      tube(px, [hx - 4, hh + 10], [hx + 1, hh + 10], '#c9ced6');
      end = [hx - 4, hh + 10];
      break;
    case 'drop': // road drop bar
      tube(px, [hx, hh], [hx + 4, hh + 1], c);
      px.line(...P(hx + 4, hh + 1), ...P(hx + 6, hh), c);
      px.line(...P(hx + 6, hh), ...P(hx + 6, hh - 3), c);
      px.line(...P(hx + 6, hh - 3), ...P(hx + 4, hh - 4), c);
      end = [hx + 4, hh - 4];
      break;
    case 'bullhorn': // forward horns
      tube(px, [hx, hh], [hx + 3, hh + 1], c);
      tube(px, [hx + 3, hh + 1], [hx + 7, hh + 3], c);
      end = [hx + 7, hh + 3];
      break;
    case 'riser': // up and back
      tube(px, [hx, hh], [hx + 1, hh + 3], c);
      tube(px, [hx + 1, hh + 3], [hx - 4, hh + 4], c);
      end = [hx - 4, hh + 4];
      break;
    case 'cruiser': // swept-back town bar
      tube(px, [hx, hh], [hx + 1, hh + 4], '#c9ced6');
      tube(px, [hx + 1, hh + 4], [hx - 6, hh + 3], '#c9ced6');
      end = [hx - 6, hh + 3];
      break;
    default:
      stock();
      end = stockEnd;
  }
  // grip
  const [gx, gy] = P(end[0], end[1]);
  px.rect(gx - 1, gy, 2, 1, '#16171c');
  tuning.barEnd = [gx, gy];
}

/* ------------------------------------------------------------------ models */

export const TWO_WHEELERS: Record<string, Draw> = {
  /** Dutch-style city bike: step-through frame, basket, fenders, rack. */
  citybike(px, { paint }) {
    spokedWheel(px, 20, 8.5);
    spokedWheel(px, 50, 8.5);
    const bb: Pt = [33, 8];
    tube(px, bb, [26, 22], paint); // seat tube
    tube(px, [21, 8.5], bb, paint); // chain stay
    tube(px, [21, 8.5], [27, 20], paint); // seat stay
    tube(px, bb, [44, 20], paint, 3); // low step-through down tube
    tube(px, [44, 18], [46, 25], paint); // head tube
    tube(px, [46, 22], [50, 8.5], '#c9ced6'); // fork
    // fenders
    for (const cx of [20, 50]) for (let k = 0; k < 14; k++) {
      const a = Math.PI + 0.25 + (k / 13) * (Math.PI - 0.5);
      px.set(Math.round(cx + Math.cos(a) * 10), Math.round(GY - 8.5 + Math.sin(a) * 10), ramp(paint)[2]);
    }
    // rack + basket
    tube(px, [13, 19], [24, 19], '#3b3e46');
    px.rect(...P(46, 28), 9, 6, '#a0723f');
    for (let i = 0; i < 9; i += 2) px.rect(P(46, 28)[0] + i, P(46, 28)[1], 1, 6, '#7a5330');
    px.rect(...P(46, 28), 9, 1, '#c99a5c');
    // seat, bars
    seat(px, [[22, 25], [30, 25], [29, 23], [23, 23]], '#5a3a26');
    bars(px, [47, 29], [42, 30], () => {
      tube(px, [46, 25], [47, 29], '#3b3e46');
      tube(px, [42, 30], [48, 29], '#3b3e46');
    });
    headlight(px, 51, 22);
    px.disc(...P(33, 8), 2.4, '#3b3e46');
  },
  /** Carbon road racer: drop bars, deep-section rims. */
  racebike(px, { paint }) {
    spokedWheel(px, 20, 8.5, { deep: true, rim: '#202228', spokes: 10 });
    spokedWheel(px, 51, 8.5, { deep: true, rim: '#202228', spokes: 10 });
    const bb: Pt = [34, 8.5];
    tube(px, bb, [28, 25], paint);
    tube(px, [20, 8.5], bb, paint);
    tube(px, [20, 8.5], [29, 23], paint);
    tube(px, [29, 24], [45, 25.5], paint);
    tube(px, bb, [45, 23], paint, 3);
    tube(px, [45, 22], [46, 27], paint);
    tube(px, [46, 23], [51, 8.5], '#202228');
    seat(px, [[23, 28], [32, 28], [31, 26.5], [24, 26.5]]);
    tube(px, [28, 25], [27, 27], '#202228');
    // stem and drop bar
    bars(px, [46, 27], [50, 23], () => {
      tube(px, [46, 27], [50, 28], '#202228');
      const [dx, dy] = P(50, 28);
      px.line(dx, dy, dx + 2, dy + 1, '#202228');
      px.line(dx + 2, dy + 1, dx + 2, dy + 4, '#202228');
      px.line(dx + 2, dy + 4, dx, dy + 5, '#202228');
    });
    px.disc(...P(34, 8.5), 2.2, '#9aa0aa');
    // a white accent on the down tube
    tube(px, [38, 14], [41, 18], '#f4f1ea', 1);
  },
  /** Commuter kick e-scooter: low deck, tall stem, small wheels. */
  escooter(px, { paint }) {
    motoWheel(px, 16, 4.5, 'aero', '#2a2c33', { tyre: 1.6, disc: false });
    motoWheel(px, 44, 4.5, 'aero', '#2a2c33', { tyre: 1.6, disc: false });
    panel(px, [[14, 7], [16, 9], [40, 9], [41, 7], [38, 5], [18, 5]], paint, { gloss: true });
    px.rect(...P(19, 9.5), 18, 1, '#26282f'); // grip tape
    tube(px, [41, 7], [44, 4.5], paint);
    tube(px, [41, 8], [47, 33], paint, 3); // stem
    tube(px, [43, 33], [51, 34], '#26282f');
    px.rect(...P(43, 34), 2, 2, '#16171c');
    px.rect(...P(50, 35), 2, 2, '#16171c');
    headlight(px, 46, 28, false);
    // rear fender + brake light
    tube(px, [11, 8], [17, 9], paint);
    px.rect(...P(11, 8), 2, 1, '#e11d48');
    // LED strip under the deck
    for (let x = 20; x < 37; x++) px.set(x, GY - 5 + 1, '#22d3ee', 0.8);
  },
  /** Dual-motor performance scooter: chunky tyres, suspension, wide deck, light bar. */
  escooterpro(px, { paint }) {
    motoWheel(px, 15, 6, 'rays', '#2a2c33', { tyre: 2.4 });
    motoWheel(px, 47, 6, 'rays', '#2a2c33', { tyre: 2.4 });
    panel(px, [[12, 10], [15, 12.5], [42, 12.5], [44, 10], [41, 7], [16, 7]], paint, { gloss: true });
    px.rect(...P(17, 13), 22, 1, '#26282f');
    // swing arms + springs
    tube(px, [15, 6], [20, 9], '#3b3e46');
    tube(px, [42, 10], [47, 6], '#3b3e46');
    for (let i = 0; i < 4; i++) px.set(P(19 + i, 8)[0], P(19 + i, 8)[1] - (i % 2), '#e5b80b');
    // dual stem
    tube(px, [43, 11], [49, 35], paint, 3);
    tube(px, [45, 11], [51, 35], ramp(paint)[1]);
    tube(px, [44, 35], [55, 36], '#26282f');
    px.rect(...P(44, 36), 3, 2, '#16171c');
    px.rect(...P(53, 37), 3, 2, '#16171c');
    // display + light bar
    px.rect(...P(48, 34), 3, 2, '#22d3ee');
    headlight(px, 49, 28, false);
    headlight(px, 50, 22, false);
    // rear light and fender
    tube(px, [8, 12], [16, 13], paint);
    px.rect(...P(8, 12), 3, 2, '#e11d48');
  },
  /** Naked street bike: round light, big exposed engine, short tail. */
  naked(px, { paint }) {
    motoWheel(px, 15, 8.5, 'rays');
    motoWheel(px, 57, 8.5, 'rays');
    tube(px, [15, 8.5], [30, 13], '#2a2c33', 3); // swingarm
    motoEngine(px, 26, 44);
    exhaust(px, [32, 7], [17, 10], [9, 16]);
    // trellis frame over the engine
    tube(px, [28, 17], [48, 30], '#e5b80b', 2);
    tube(px, [30, 12], [44, 24], '#e5b80b', 1);
    // tank, seat, tail
    panel(px, [[30, 22], [32, 28], [38, 31], [46, 30.5], [49, 27], [46, 21], [33, 20]], paint, { gloss: true, tank: true });
    seat(px, [[15, 26], [31, 25], [32, 22], [17, 22.5]]);
    panel(px, [[7, 29], [16, 27], [17, 23], [10, 24]], paint, { gloss: true });
    px.rect(...P(7, 28), 2, 1, '#e11d48');
    // fork, bars, light, fender
    tube(px, [49, 30], [57, 8.5], '#c9ced6', 3);
    bars(px, [50, 31], [45, 33], () => tube(px, [45, 33], [52, 32], '#2a2c33'));
    headlight(px, 53, 27);
    panel(px, [[52, 18.5], [57, 19.5], [62, 17], [61, 15.5], [53, 16.5]], paint);
  },
  /** Café racer: long tank, humped seat, clip-ons, wire wheels, megaphone pipe. */
  cafe(px, { paint }) {
    motoWheel(px, 15, 8.5, 'wire', '#c9ced6', { tyre: 2 });
    motoWheel(px, 57, 8.5, 'wire', '#c9ced6', { tyre: 2 });
    tube(px, [15, 8.5], [30, 13], '#2a2c33', 2);
    motoEngine(px, 27, 43, true);
    exhaust(px, [31, 7], [16, 11], [7, 15], true);
    tube(px, [28, 18], [48, 29], '#202228', 2);
    panel(px, [[28, 22], [30, 28], [36, 31], [46, 30.5], [50, 27], [47, 22]], paint, { gloss: true, tank: true });
    if (!tuning.decal) tube(px, [33, 26], [45, 26.5], '#f4f1ea', 1);
    seat(px, [[15, 25.5], [27, 24], [28, 22], [16, 22]], '#3d2a20');
    panel(px, [[8, 30], [15, 27], [16, 22], [10, 23]], paint, { gloss: true });
    px.rect(...P(7, 25), 2, 1, '#e11d48');
    tube(px, [50, 29], [57, 8.5], '#c9ced6', 2);
    bars(px, [51, 28], [47, 28], () => tube(px, [47, 28], [53, 27], '#2a2c33'));
    headlight(px, 54, 24);
    panel(px, [[52, 18], [57, 18.5], [61, 16], [53, 16]], '#c9ced6');
  },
  /** Fully faired sport bike: windscreen, high tail, tucked bars. */
  sport(px, { paint }) {
    motoWheel(px, 15, 8.5, 'split', '#2a2c33');
    motoWheel(px, 57, 8.5, 'split', '#2a2c33');
    tube(px, [15, 8.5], [31, 12], '#2a2c33', 3);
    // fairing covering the engine
    panel(px, [[28, 9], [26, 15], [30, 22], [44, 27], [53, 28], [58, 24], [56, 19], [50, 14], [44, 9]], paint, { gloss: true });
    // belly pan + side vent
    px.rect(...P(33, 12), 6, 1, '#16171c');
    px.rect(...P(34, 14), 5, 1, '#16171c');
    // screen
    for (let i = 0; i < 6; i++) px.set(P(52 + i, 28 + i * 0.3)[0], P(52 + i, 28 + i * 0.3)[1], '#5d708c');
    px.poly([P(50, 29), P(55, 31.5), P(57, 29)], '#2f3a4c');
    // tank + tail (up high)
    panel(px, [[32, 23], [36, 28], [44, 28], [44, 25]], ramp(paint)[2], { tank: true });
    seat(px, [[20, 26.5], [32, 25.5], [32, 24], [21, 24]]);
    panel(px, [[6, 30], [20, 27.5], [21, 23], [10, 25]], paint, { gloss: true });
    px.rect(...P(6, 29), 3, 1, '#e11d48');
    // undertail exhaust (or a fitted one along the side)
    exhaust(px, [30, 8], [22, 9], [11, 13], false, false, () => px.rect(...P(10, 23), 7, 2, '#3b3e46'));
    tube(px, [53, 24], [57, 8.5], '#d4a63a', 2); // gold forks
    px.rect(...P(56, 22), 3, 2, '#f3efe0'); // twin lights
    px.set(P(56, 22)[0], P(56, 22)[1], '#ffffff');
    panel(px, [[52, 18], [57, 18.5], [61, 16], [53, 16]], paint);
  },
  /** Adventure / dirt: tall, long-travel forks, knobby tyres, high fender, number board. */
  adventure(px, { paint }) {
    tuning.lamp = [56, 31];
    motoWheel(px, 14, 9.5, 'wire', '#2a2c33', { tyre: 3, knobby: true });
    motoWheel(px, 58, 10, 'wire', '#2a2c33', { tyre: 3, knobby: true });
    tube(px, [14, 9.5], [31, 16], '#3b3e46', 3);
    motoEngine(px, 27, 43, false, 6);
    tube(px, [29, 20], [48, 33], '#2a2c33', 2);
    exhaust(px, [31, 14], [20, 22], [11, 25]);
    panel(px, [[30, 25], [33, 32], [46, 34], [51, 31], [46, 24], [34, 22]], paint, { gloss: true, tank: true });
    panel(px, [[50, 31], [55, 35], [58, 28], [53, 25.5]], '#f4f1ea');
    px.rect(...P(54, 32), 2, 4, '#16171c');
    seat(px, [[13, 31], [32, 31], [33, 28.5], [14, 28.5]]);
    panel(px, [[5, 33], [14, 31.5], [15, 28], [9, 28.5]], paint, { gloss: true });
    px.rect(...P(5, 32), 2, 1, '#e11d48');
    tube(px, [51, 33], [58, 10], '#d4a63a', 3);
    bars(px, [52, 35], [46, 37], () => tube(px, [46, 37], [55, 36], '#2a2c33'));
    px.rect(...P(54, 37.5), 3, 2, paint);
    panel(px, [[53, 25], [58, 26], [65, 24], [59, 22.5]], paint);
  },
  /** Cruiser chopper: raked fork, fat rear tyre, ape bars, teardrop tank, chrome V-twin. */
  cruiser(px, { paint }) {
    motoWheel(px, 14, 9.5, 'turbine', '#c9ced6', { tyre: 3.5 });
    motoWheel(px, 63, 8, 'wire', '#c9ced6', { tyre: 2 });
    tube(px, [14, 9.5], [29, 9], '#c9ced6', 2);
    // V-twin with two chrome cylinders
    panel(px, [[25, 5], [24, 12], [40, 13], [42, 6], [38, 4], [28, 4]], '#5b606b');
    panel(px, [[27, 12], [29, 21], [34, 21], [34, 12]], '#c9ced6');
    panel(px, [[35, 12], [38, 21], [43, 21], [41, 12]], '#c9ced6');
    for (let h = 13; h < 21; h += 2) {
      tube(px, [27, h], [34, h], '#7d838d', 1);
      tube(px, [35, h], [42, h], '#7d838d', 1);
    }
    exhaust(px, [30, 8], [16, 10], [4, 11], false, true);
    exhaust(px, [37, 10], [18, 13], [4, 14], false, true);
    tube(px, [22, 22], [47, 27], '#202228', 2);
    panel(px, [[31, 23], [34, 29], [43, 30.5], [48, 28], [45, 23]], paint, { gloss: true, tank: true });
    if (!tuning.decal) {
      tube(px, [36, 26], [44, 27.5], '#ff9a3c', 1);
      tube(px, [38, 25], [44, 26], '#ffd23f', 1);
    }
    seat(px, [[15, 24], [31, 22.5], [31, 20], [17, 19.5]], '#2b2220');
    panel(px, [[7, 21], [16, 22.5], [16, 18], [9, 17]], paint);
    px.rect(...P(7, 20), 2, 1, '#e11d48');
    tube(px, [47, 28], [63, 8], '#c9ced6', 2);
    bars(px, [48, 28], [44, 38], () => {
      tube(px, [48, 28], [47, 38], '#c9ced6');
      tube(px, [44, 38], [49, 38], '#c9ced6');
    });
    headlight(px, 52, 25);
  },

  /* --------------------------- garage expansion (2026-12-09): new motorcycles */
  /** Hyper superbike: longer and meaner than the sport bike, winglets, slim light, stubby can. */
  hyper(px, { paint }) {
    tuning.lamp = [59, 23];
    motoWheel(px, 14, 8.5, 'forged', '#d4a63a');
    motoWheel(px, 58, 8.5, 'forged', '#d4a63a');
    tube(px, [14, 8.5], [31, 12], '#3b3e46', 3);
    panel(px, [[27, 8], [25, 14], [29, 21], [40, 25], [50, 27.5], [57, 26.5], [62, 22], [60, 17], [53, 12], [46, 8]], paint, { gloss: true });
    // winglets and side vents
    px.poly([P(52, 21), P(58, 22.5), P(59, 20.5), P(53, 19.5)], '#16171c');
    for (let k = 0; k < 3; k++) tube(px, [34 + k * 3, 12], [37 + k * 3, 17], '#16171c', 1);
    // screen
    px.poly([P(49, 28), P(55, 31.5), P(59, 27)], '#2f3a4c');
    for (let i = 0; i < 5; i++) px.set(P(51 + i, 28.6 + i * 0.5)[0], P(51 + i, 28.6 + i * 0.5)[1], '#7d93b5');
    panel(px, [[33, 23], [37, 29], [46, 29.5], [47, 25.5]], paint, { gloss: true, tank: true });
    seat(px, [[20, 27.5], [32, 26.5], [32, 24.5], [21, 24.5]]);
    panel(px, [[4, 32], [20, 29.5], [22, 23], [12, 24], [6, 28]], paint, { gloss: true });
    px.rect(...P(5, 30), 3, 1, '#e11d48');
    exhaust(px, [31, 8], [25, 9.5], [18, 12], false, false, () => {
      px.poly([P(16, 13.5), P(26, 11.5), P(26, 8), P(18, 9)], '#3b3e46');
      px.rect(...P(16, 13), 2, 3, '#7c6fd6');
    });
    tube(px, [54, 24], [58, 8.5], '#d4a63a', 2);
    tube(px, [49, 27], [54, 26.5], '#2a2c33');
    px.rect(...P(57, 23), 4, 1, '#f3efe0');
    px.set(P(60, 23)[0], P(60, 23)[1], '#ffffff');
    panel(px, [[53, 18], [58, 18.5], [62, 16], [54, 16]], paint);
  },
  /** Touring bike: big fairing with a tall screen, two-up seat with a backrest, side cases. */
  tourer(px, { paint }) {
    motoWheel(px, 15, 8.5, 'five', '#2a2c33');
    motoWheel(px, 58, 8.5, 'five', '#2a2c33');
    tube(px, [15, 8.5], [31, 12], '#2a2c33', 3);
    motoEngine(px, 27, 44);
    exhaust(px, [32, 7], [22, 9], [13, 10]);
    // side case over the back wheel, and a top box
    panel(px, [[6, 23], [7, 13], [20, 12], [21, 23]], paint, { gloss: true });
    px.rect(...P(8, 19), 11, 1, ramp(paint)[1]);
    panel(px, [[3, 35], [4, 29], [11, 29], [11, 35]], '#2a2c33');
    seat(px, [[12, 28], [22, 28], [23, 26], [31, 26.5], [33, 23.5], [13, 24]], '#26201d');
    panel(px, [[11, 33], [13, 34], [14, 28], [12, 28]], '#26201d');
    panel(px, [[32, 23], [35, 29], [45, 30], [47, 25]], paint, { gloss: true, tank: true });
    // big front fairing and tall screen
    panel(px, [[44, 12], [42, 22], [46, 30], [53, 31.5], [60, 26], [61, 20], [57, 14], [50, 11]], paint, { gloss: true });
    px.poly([P(48, 31), P(52, 39), P(55, 38.5), P(54, 30.5)], '#3a4a63');
    for (let i = 0; i < 6; i++) px.set(P(50 + i * 0.6, 32 + i)[0], P(50 + i * 0.6, 32 + i)[1], '#9fb3d1');
    tube(px, [53, 22], [58, 8.5], '#c9ced6', 2);
    bars(px, [50, 31], [46, 32], () => tube(px, [46, 32], [51, 31], '#2a2c33'));
    headlight(px, 59, 23, false);
    headlight(px, 59, 20, false);
    panel(px, [[53, 18], [58, 18.5], [62, 16], [54, 16]], paint);
  },
  /** Scrambler: dual-purpose street bike, high pipe, flat bench seat, block tyres, round light. */
  scrambler(px, { paint }) {
    motoWheel(px, 14, 9, 'wire', '#2a2c33', { tyre: 3, knobby: true });
    motoWheel(px, 58, 9, 'wire', '#2a2c33', { tyre: 3, knobby: true });
    tube(px, [14, 9], [30, 13], '#2a2c33', 3);
    motoEngine(px, 27, 43, true);
    tube(px, [28, 18], [48, 30], '#202228', 2);
    exhaust(px, [31, 11], [24, 20], [10, 22]);
    panel(px, [[30, 24], [32, 30], [38, 32], [46, 31], [49, 27], [46, 23], [33, 22]], paint, { gloss: true, tank: true });
    seat(px, [[11, 28.5], [31, 27.5], [31, 25], [12, 25.5]], '#6b4a2e');
    tube(px, [8, 26], [12, 28], '#202228');
    px.rect(...P(8, 26), 2, 1, '#e11d48');
    // side number board
    px.disc(...P(21, 19), 3, '#f4f1ea');
    px.disc(...P(21, 19), 2, '#e9e4d8');
    tube(px, [49, 30], [58, 9], '#c9ced6', 3);
    for (let h = 14; h < 20; h += 2) tube(px, [53, h + 0.5], [55, h], '#16171c', 1);
    bars(px, [50, 32], [45, 35], () => tube(px, [45, 35], [54, 34], '#2a2c33'));
    headlight(px, 54, 27);
    panel(px, [[53, 22], [58, 23], [63, 21], [57, 20]], paint);
  },
  /** Bobber: low and stripped, fat tyres, floating sprung solo seat, springer fork, chopped fender. */
  bobber(px, { paint }) {
    motoWheel(px, 14, 9.5, 'multi', '#2a2c33', { tyre: 3.6 });
    motoWheel(px, 60, 9.5, 'multi', '#2a2c33', { tyre: 3.6 });
    tube(px, [14, 9.5], [28, 9], '#202228', 2);
    tube(px, [14, 9.5], [24, 21], '#202228', 2);
    panel(px, [[25, 5], [24, 12], [40, 13], [42, 6], [38, 4], [28, 4]], '#3b3e46');
    panel(px, [[27, 12], [29, 20], [34, 20], [34, 12]], '#9aa0aa');
    panel(px, [[35, 12], [38, 20], [43, 20], [41, 12]], '#9aa0aa');
    for (let h = 13; h < 20; h += 2) {
      tube(px, [27, h], [34, h], '#5d616b', 1);
      tube(px, [35, h], [42, h], '#5d616b', 1);
    }
    exhaust(px, [30, 8], [18, 7], [8, 7], false, false, () => {
      tube(px, [30, 8], [6, 6], '#c9ced6', 2);
      tube(px, [37, 10], [6, 9], '#c9ced6', 2);
    });
    tube(px, [22, 21], [46, 26], '#202228', 2);
    // chopped rear fender hugging the tyre
    for (let k = 0; k < 10; k++) {
      const a = Math.PI + 0.9 + (k / 9) * 1.4;
      const [fx, fy] = [Math.round(14 + Math.cos(a) * 11), Math.round(GY - 9.5 + Math.sin(a) * 11)];
      px.set(fx, fy, ramp(paint)[4]);
      px.set(fx, fy + 1, ramp(paint)[2]);
    }
    panel(px, [[31, 22], [33, 28], [42, 29], [46, 26], [43, 22]], paint, { gloss: true, tank: true });
    seat(px, [[18, 25], [28, 25], [27, 23], [19, 23.5]], '#6b4226');
    for (const sx of [20, 26]) for (let k = 1; k <= 3; k++) px.set(P(sx + (k % 2), 23 - k)[0], P(sx + (k % 2), 23 - k)[1], '#c9ced6');
    tube(px, [46, 27], [60, 9.5], '#c9ced6', 2);
    tube(px, [48, 27], [61, 12], '#9aa0aa', 1);
    bars(px, [47, 28], [43, 30], () => tube(px, [43, 30], [50, 30], '#202228'));
    headlight(px, 51, 24);
  },
  /** Motocross: tall and light, long-travel forks, number boards, beak fender, high pipe. */
  mx(px, { paint }) {
    tuning.lamp = [56, 32];
    motoWheel(px, 14, 10, 'wire', '#2a2c33', { tyre: 3, knobby: true });
    motoWheel(px, 60, 10.5, 'wire', '#2a2c33', { tyre: 3, knobby: true });
    tube(px, [14, 10], [31, 17], '#9aa0aa', 3);
    motoEngine(px, 28, 41, false, 6);
    tube(px, [30, 22], [48, 35], '#2a2c33', 2);
    exhaust(px, [31, 17], [24, 25], [11, 29]);
    panel(px, [[34, 25], [36, 33], [44, 34], [49, 31], [44, 25]], paint, { gloss: true, tank: true });
    seat(px, [[12, 34], [37, 33], [37, 31], [13, 31.5]], '#1f2026');
    panel(px, [[2, 37], [13, 34], [15, 32], [7, 32]], paint, { gloss: true });
    // side number board with a race number
    panel(px, [[15, 31], [16, 24], [25, 24.5], [25, 31]], '#f4f1ea');
    digits(px, '7', ...P(19, 30), '#16171c');
    tube(px, [50, 35], [60, 10.5], '#d4a63a', 3);
    bars(px, [51, 37], [47, 39], () => tube(px, [47, 39], [56, 38], '#2a2c33'));
    panel(px, [[51, 34], [55, 38], [58, 31], [54, 28]], '#f4f1ea');
    panel(px, [[55, 26], [61, 27.5], [69, 24], [61, 23]], paint);
  },
  /**
   * Neon Arc 88 (2026-12-09): an original light-cycle — one smooth shell over two hubless,
   * glowing wheels, the rider tucked under a dark canopy. No other vehicle looks like it.
   */
  arc(px, { paint, glow }) {
    const line = glow ?? '#22d3ee';
    tuning.lamp = [72, 15];
    const w = tuning.wheels ?? px;
    for (const cx of [15, 59]) {
      const r = 10;
      const cy = GY - r;
      for (let y = cy - r - 1; y <= cy + r + 1; y++)
        for (let x = cx - r - 1; x <= cx + r + 1; x++) {
          const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
          if (d <= r && d > r - 2.2) w.set(x, y, d > r - 0.8 ? '#0d0e12' : '#1b1c21');
          else if (d <= r - 2.2 && d > r - 3.4) w.set(x, y, line);
          else if (d <= r - 3.4 && d > r - 4.6) w.set(x, y, line, 0.25);
        }
    }
    // the shell: low at both ends, over the tops of both wheels, a hump for the rider
    panel(px, [[1, 12], [2, 19], [8, 24], [20, 25], [30, 27], [44, 27.5], [56, 25], [66, 22], [74, 15], [74, 12], [69, 12], [66, 17], [59, 19.5], [52, 17], [44, 13], [26, 13], [20, 17], [15, 19.5], [9, 17], [6, 12]], paint, { gloss: true, tank: true });
    // canopy
    px.poly([P(27, 27), P(33, 32), P(44, 32.5), P(50, 28)], '#141a24');
    for (let i = 0; i < 7; i++) px.set(P(33 + i, 31.6)[0], P(33 + i, 31.6)[1], '#3c5372');
    // light lines along the body
    tube(px, [4, 16], [24, 22], line, 1);
    tube(px, [24, 22], [56, 22.5], line, 1);
    tube(px, [56, 22.5], [70, 15], line, 1);
    px.rect(...P(70, 15), 4, 1, '#f3efe0');
    px.rect(...P(1, 15), 2, 2, '#e11d48');
  },

  /* ----------------------------- garage expansion (2026-12-09): new bicycles */
  /** Full-suspension mountain bike: rear shock, suspension fork, riser bars, dropper post. */
  mtbbike(px, { paint }) {
    spokedWheel(px, 19, 9, { rim: '#202228', tyre: 2.2, spokes: 12 });
    spokedWheel(px, 53, 9, { rim: '#202228', tyre: 2.2, spokes: 12 });
    if (!tuning.tyre) for (const cx of [19, 53]) for (let k = 0; k < 22; k++) {
      const a = (k / 22) * Math.PI * 2;
      (tuning.wheels ?? px).set(Math.round(cx + Math.cos(a) * 9.6), Math.round(GY - 9 + Math.sin(a) * 9.6), '#1b1c21');
    }
    const bb: Pt = [34, 9];
    tube(px, [19, 9], [32, 12], paint, 2); // swing arm
    tube(px, [19, 9], [29, 18], '#202228');
    tube(px, bb, [30, 23], paint, 2);
    tube(px, bb, [46, 24], paint, 3);
    tube(px, [30, 22], [46, 25.5], paint, 2);
    // rear shock with a gold coil
    tube(px, [30, 19], [38, 20], '#202228', 2);
    for (let i = 0; i < 4; i++) px.set(P(32 + i * 1.5, 19.5)[0], P(32 + i * 1.5, 19.5)[1] - (i % 2), '#e5b80b');
    tube(px, [46, 25], [53, 9], '#202228', 3);
    tube(px, [47, 22], [49, 17], '#e5b80b', 1);
    tube(px, [30, 24], [29, 27], '#202228');
    seat(px, [[24, 29], [33, 29], [32, 27.5], [25, 27.5]]);
    bars(px, [47, 28], [44, 30], () => {
      tube(px, [46, 25], [47, 28], '#202228');
      tube(px, [43, 29.5], [51, 29.5], '#202228');
    });
    for (const cx of [19, 53]) px.disc(...P(cx, 9), 2.6, '#9aa0aa');
    px.disc(...P(34, 9), 2.2, '#3b3e46');
  },
  /** BMX: 20-inch wheels, tall riser bars, pegs, a small frame, made for tricks. */
  bmxbike(px, { paint }) {
    spokedWheel(px, 21, 6.5, { rim: '#c9ced6', tyre: 2.2, spokes: 12 });
    spokedWheel(px, 49, 6.5, { rim: '#c9ced6', tyre: 2.2, spokes: 12 });
    const bb: Pt = [34, 7];
    tube(px, [21, 6.5], bb, paint);
    tube(px, [21, 6.5], [31, 17], paint);
    tube(px, bb, [31, 18], paint, 2);
    tube(px, bb, [44, 17], paint, 3);
    tube(px, [31, 17], [44, 18.5], paint, 2);
    tube(px, [44, 16], [49, 6.5], '#c9ced6', 2);
    seat(px, [[26, 21], [34, 21], [33, 19.5], [27, 19.5]]);
    bars(px, [45, 21], [41, 27], () => {
      tube(px, [44, 18], [45, 21], '#c9ced6');
      tube(px, [45, 21], [42, 27], '#c9ced6');
      tube(px, [45, 22], [43, 24], '#c9ced6', 1);
      tube(px, [40, 27], [46, 27], '#26282f');
    });
    for (const cx of [21, 49]) px.rect(...P(cx - 2, 7.5), 4, 2, '#9aa0aa');
    px.disc(...P(34, 7), 2.6, '#c9ced6');
  },
  /** Time-trial bike: rear disc wheel, deep front, aero tubes, tri-bars stretched forward. */
  ttbike(px, { paint }) {
    spokedWheel(px, 20, 8.5, { rim: '#202228', deep: true, spokes: 0, style: 'disc' });
    spokedWheel(px, 52, 8.5, { rim: '#202228', deep: true, spokes: 0, style: 'tri' });
    const bb: Pt = [35, 8.5];
    tube(px, [20, 8.5], bb, paint);
    tube(px, [20, 8.5], [29, 22], paint);
    tube(px, bb, [29, 24], paint, 3);
    tube(px, [29, 24], [47, 25], paint, 2);
    tube(px, bb, [47, 22], paint, 3);
    tube(px, [47, 21], [47.5, 26], paint, 2);
    tube(px, [47.5, 23], [52, 8.5], '#202228', 3);
    seat(px, [[25, 27.5], [33, 27.5], [32, 26], [26, 26]]);
    tube(px, [29, 24], [29, 26], '#202228');
    bars(px, [48, 26], [55, 27], () => {
      tube(px, [48, 26], [56, 27], '#202228');
      px.rect(...P(48, 27.5), 3, 1, '#3b3e46');
    });
    px.disc(...P(35, 8.5), 2.4, '#202228');
    tube(px, [37, 13], [42, 17], '#f4f1ea', 1);
  },
  /** Fat bike: huge balloon tyres for snow and sand, a rack, a simple strong frame. */
  fatbike(px, { paint }) {
    spokedWheel(px, 19, 9.5, { rim: '#c9ced6', tyre: 3.8, spokes: 12 });
    spokedWheel(px, 54, 9.5, { rim: '#c9ced6', tyre: 3.8, spokes: 12 });
    const bb: Pt = [35, 9.5];
    tube(px, [19, 9.5], bb, paint, 2);
    tube(px, [19, 9.5], [29, 22], paint, 2);
    tube(px, bb, [29, 24], paint, 3);
    tube(px, bb, [47, 24], paint, 3);
    tube(px, [29, 23], [47, 26], paint, 3);
    tube(px, [47, 25], [54, 9.5], paint, 3);
    tube(px, [10, 21], [26, 21], '#3b3e46');
    tube(px, [12, 21], [17, 12], '#3b3e46', 1);
    seat(px, [[23, 28], [32, 28], [31, 26.5], [24, 26.5]]);
    tube(px, [29, 24], [28, 27], '#202228');
    bars(px, [48, 29], [44, 30], () => {
      tube(px, [47, 26], [48, 29], '#202228');
      tube(px, [43, 29.5], [52, 29.5], '#202228');
    });
    px.disc(...P(35, 9.5), 2.2, '#3b3e46');
  },
  /** High-wheeler: a giant front wheel, a tiny one behind and a saddle way up top. */
  highbike(px, { paint }) {
    spokedWheel(px, 50, 19, { rim: '#202228', tyre: 1.6, spokes: 24 });
    spokedWheel(px, 15, 5, { rim: '#202228', tyre: 1.4, spokes: 8 });
    tube(px, [49, 38], [36, 36], paint, 2);
    tube(px, [36, 36], [25, 28], paint, 2);
    tube(px, [25, 28], [18, 16], paint, 2);
    tube(px, [18, 16], [15, 5], paint, 2);
    tube(px, [50, 38], [50, 19], '#3b3e46', 1);
    seat(px, [[38, 40], [46, 40], [45, 38], [39, 38]], '#4a2f1d');
    tube(px, [49, 38], [52, 41], '#3b3e46');
    tube(px, [47, 42], [56, 42], '#3b3e46');
    px.rect(...P(46, 42.5), 2, 2, '#a0723f');
    px.rect(...P(55, 42.5), 2, 2, '#a0723f');
    // cranks and pedals on the front hub
    tube(px, [50, 19], [53, 15], '#3b3e46', 1);
    px.rect(...P(52, 15), 3, 1, '#16171c');
    px.disc(...P(50, 19), 1.8, '#9aa0aa');
  },
  /** Beach cruiser: balloon tyres, swooping double top tube, swept-back bars, sprung saddle. */
  beachbike(px, { paint }) {
    spokedWheel(px, 19, 9, { rim: '#c9ced6', tyre: 2.8, spokes: 14 });
    spokedWheel(px, 52, 9, { rim: '#c9ced6', tyre: 2.8, spokes: 14 });
    const bb: Pt = [33, 8];
    tube(px, [19, 9], bb, paint);
    tube(px, [19, 9], [27, 22], paint);
    tube(px, bb, [27, 24], paint, 2);
    tube(px, bb, [38, 13], paint, 3);
    tube(px, [38, 13], [45, 22], paint, 3);
    tube(px, [27, 22], [36, 19], paint, 2);
    tube(px, [36, 19], [45, 24], paint, 2);
    tube(px, [27, 20], [36, 17], paint, 1);
    tube(px, [36, 17], [45, 21], paint, 1);
    tube(px, [45, 22], [46, 26], paint, 2);
    tube(px, [46, 23], [52, 9], '#c9ced6', 2);
    for (const cx of [19, 52]) for (let k = 0; k < 30; k++) {
      const a = Math.PI + 0.25 + (k / 29) * (Math.PI - 0.5);
      px.set(Math.round(cx + Math.cos(a) * 10.6), Math.round(GY - 9 + Math.sin(a) * 10.6), ramp(paint)[3]);
    }
    seat(px, [[21, 27], [30, 27], [29, 25], [22, 25]], '#6b4226');
    tube(px, [27, 24], [26, 25], '#3b3e46');
    bars(px, [47, 29], [40, 29], () => {
      tube(px, [46, 26], [47, 29], '#c9ced6');
      tube(px, [47, 29], [40, 29.5], '#c9ced6');
      px.rect(...P(39, 30), 3, 1, '#e4ded2');
    });
    px.disc(...P(33, 8), 2.4, '#c9ced6');
  },
};

/** Pixels of a mask as a list, with its bounds. */
function maskPixels(m: Mask | undefined) {
  const pts: Array<[number, number]> = [];
  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  if (m)
    for (let y = 0; y < m.h; y++)
      for (let x = 0; x < m.w; x++)
        if (m.on(x, y)) {
          pts.push([x, y]);
          x0 = Math.min(x0, x);
          x1 = Math.max(x1, x);
          y0 = Math.min(y0, y);
          y1 = Math.max(y1, y);
        }
  return { pts, x0, x1, y0, y1 };
}

/** Tank decals (motorcycles) and frame decals (bicycles), 2026-12-09. */
function applyDecal(px: Px, kind: string, paint: string) {
  const tank = maskPixels(tuning.tank);
  const frame = maskPixels(tuning.frame);
  const light = luma(paint) > 0.6 ? '#16171c' : '#f4f1ea';
  const T = tank;
  const u = (x: number) => (x - T.x0) / Math.max(1, T.x1 - T.x0);
  const v = (y: number) => (y - T.y0) / Math.max(1, T.y1 - T.y0);
  switch (kind) {
    case 'stripe':
      for (const [x, y] of T.pts) if (Math.abs(v(y) - 0.45) < 0.12 || Math.abs(v(y) - 0.72) < 0.08) px.set(x, y, light);
      break;
    case 'flame':
      for (const [x, y] of T.pts) {
        const k = u(x);
        const reach = 0.25 + k * 0.7 + Math.sin(y * 1.7) * 0.12;
        if (1 - k < reach * 0.9 && v(y) > 0.2) px.set(x, y, k > 0.82 ? '#ffd23f' : k > 0.6 ? '#ff9a3c' : '#e8481c');
      }
      break;
    case 'number': {
      const cx = Math.round((T.x0 + T.x1) / 2);
      const cy = Math.round((T.y0 + T.y1) / 2) + 1;
      for (const [x, y] of T.pts) if (Math.hypot(x - cx, (y - cy) * 1.2) < 3.6) px.set(x, y, '#f4f1ea');
      digits(px, '7', cx - 1, cy - 2, '#16171c');
      break;
    }
    case 'checker':
      for (const [x, y] of T.pts) if (v(y) > 0.35 && v(y) < 0.8) px.set(x, y, ((x >> 1) + (y >> 1)) % 2 ? '#f4f1ea' : '#16171c');
      break;
    case 'race':
      for (const [x, y] of T.pts) {
        const d = x - T.x0 - (T.y1 - y) * 1.1;
        if (d > 3 && d < 6) px.set(x, y, '#f4f1ea');
        else if (d >= 6 && d < 8) px.set(x, y, '#d7263d');
      }
      break;
    case 'pin':
      for (const [x, y] of T.pts) {
        const edge = !tuning.tank!.on(x, y - 2) || !tuning.tank!.on(x + 2, y) || !tuning.tank!.on(x - 2, y) || !tuning.tank!.on(x, y + 2);
        const inner = tuning.tank!.on(x, y - 1) && tuning.tank!.on(x + 1, y) && tuning.tank!.on(x - 1, y) && tuning.tank!.on(x, y + 1);
        if (edge && inner) px.set(x, y, '#e3b94f');
      }
      break;
    // ---- exclusive decals
    case 'arc':
      // Neon Arc: circuit lines that light up the bodywork
      for (const [x, y] of T.pts) {
        // sparse traces: a broken line every 5 rows, short risers between them, a pad at each end
        const row = (y - T.y0) % 5 === 2 && (x + y * 3) % 14 < 9;
        const riser = (x + y * 3) % 14 === 9 && (y - T.y0) % 5 < 3;
        if (row || riser) px.set(x, y, '#5eead4');
        else if ((x + y * 3) % 14 === 10 && (y - T.y0) % 5 === 2) px.set(x, y, '#ecfeff');
      }
      for (const [x, y] of T.pts) if (x === T.x1 - 2 && y % 2 === 0) px.set(x, y, '#ecfeff');
      break;
    case 'corsa':
      // Veloce RR: a gold band, a black edge and a race number
      for (const [x, y] of T.pts) {
        const d = x - T.x0 - (T.y1 - y);
        if (d > 2 && d < 5) px.set(x, y, '#d4a63a');
        else if (d >= 5 && d < 6) px.set(x, y, '#16171c');
      }
      digits(px, '1', T.x1 - 4, T.y0 + 1, '#f4f1ea');
      break;
    // ---- bicycle frame decals
    case 'bands':
      for (const [x, y] of frame.pts) if (((x * 2 + y) % 16) < 2) px.set(x, y, '#f4f1ea');
      break;
    case 'fade':
      for (const [x, y] of frame.pts) {
        const k = (x - frame.x0) / Math.max(1, frame.x1 - frame.x0);
        if (k > 0.45) px.set(x, y, mixHex(px.hex(x, y) ?? paint, '#f472b6', Math.min(1, (k - 0.45) * 1.8)));
      }
      break;
    case 'rainbow':
      // five colour bands near the head tube
      for (const [x, y] of frame.pts) {
        const k = frame.x1 - x;
        if (k >= 6 && k < 16) px.set(x, y, ['#2563eb', '#dc2626', '#16171c', '#f5c542', '#16a34a'][Math.floor((k - 6) / 2)]);
      }
      break;
    case 'weave':
      for (const [x, y] of frame.pts) px.set(x, y, ((x >> 1) + (y >> 1)) % 2 ? '#2a2c33' : '#16171c');
      break;
    case 'team':
      for (const [x, y] of frame.pts) {
        const k = (x - frame.x0) / Math.max(1, frame.x1 - frame.x0);
        if (k > 0.5 && k < 0.78) px.set(x, y, (x + y) % 3 === 0 ? '#e11d48' : '#f4f1ea');
      }
      break;
  }
}

/** Front fairing and windscreen (motorcycles without a factory fairing), 2026-12-09. */
function applyFront(px: Px, fairing: string | undefined, screen: string | undefined, paint: string) {
  if (!tuning.lamp) return;
  const [lx, lh] = tuning.lamp;
  if (fairing === 'bikini') {
    panel(px, [[lx - 2, lh + 4], [lx + 2, lh + 5], [lx + 4, lh + 2], [lx + 3, lh - 2], [lx - 1, lh - 3]], paint, { gloss: true });
    headlight(px, lx + 1, lh);
  } else if (fairing === 'half') {
    panel(px, [[lx - 6, lh + 5], [lx + 1, lh + 6], [lx + 4, lh + 3], [lx + 4, lh - 3], [lx, lh - 9], [lx - 6, lh - 8], [lx - 8, lh - 2]], paint, { gloss: true });
    // a dark vent line along the side panel
    tube(px, [lx - 6, lh - 5], [lx - 1, lh - 7], '#16171c', 1);
    headlight(px, lx + 1, lh);
  }
  const base = fairing ? lh + 5 : lh + 2;
  if (screen === 'fly' || screen === 'smoke' || screen === 'tour') {
    const tall = screen === 'tour' ? 9 : screen === 'smoke' ? 6 : 4;
    const col = screen === 'smoke' ? '#2b3240' : '#7f93ad';
    for (let k = 0; k <= tall; k++) {
      const [x, y] = P(lx + 1 - k * 0.45, base + k);
      px.set(x, y, col, screen === 'smoke' ? 0.95 : 0.8);
      px.set(x - 1, y, col, 0.55);
      if (k === tall) px.set(x, y, '#e8eef6');
    }
  }
}

function applyMirrors(px: Px, kind: string | undefined) {
  if (!kind || kind === 'none' || !tuning.barEnd) return;
  const [x, y] = tuning.barEnd;
  if (kind === 'barend') {
    px.rect(x - 2, y - 1, 2, 2, '#c9ced6');
    px.set(x - 2, y - 1, '#ffffff');
  } else if (kind === 'round') {
    px.line(x + 1, y, x + 2, y - 3, '#2a2c33');
    px.disc(x + 2, y - 5, 1.6, '#c9ced6');
    px.set(x + 2, y - 6, '#ffffff');
  } else if (kind === 'square') {
    px.line(x + 1, y, x + 2, y - 3, '#2a2c33');
    px.rect(x + 1, y - 6, 4, 3, '#2a2c33');
    px.rect(x + 2, y - 5, 2, 1, '#8ea2bd');
  }
}

export function drawTwoWheeler(model: string, look: TwoWheelLook): Px {
  const drop = look.stance === 'slammed' ? 2 : look.stance === 'low' ? 1 : 0;
  const body = new Px(TW_W, TW_H);
  const wheels = new Px(TW_W, TW_H);
  tuning = {
    rim: look.rim,
    rimColor: look.rimColor,
    rimMetal: look.rimMetal,
    wheels: drop ? wheels : undefined,
    paint: look.paint,
    finish: look.finish,
    exhaust: look.exhaust,
    seat: look.seat && look.seat !== 'stock' ? look.seat : undefined,
    bars: look.bars,
    tyre: look.tyre && look.tyre !== 'stock' ? look.tyre : undefined,
    decal: look.decal && look.decal !== 'none' ? look.decal : undefined,
  };
  try {
    (TWO_WHEELERS[model] ?? TWO_WHEELERS.citybike)(body, look);
    if (tuning.decal) applyDecal(body, tuning.decal, look.paint);
    const fairing = look.fairing && look.fairing !== 'none' ? look.fairing : undefined;
    const screen = look.screen && look.screen !== 'none' ? look.screen : undefined;
    if (fairing || screen) applyFront(body, fairing, screen, look.paint);
    applyMirrors(body, look.mirrors);
  } finally {
    tuning = {};
  }
  let px = body;
  if (drop) {
    // Lowered: wheels stay on the ground, everything else sits a pixel or two lower.
    px = wheels;
    px.stamp(body, 0, drop);
  }
  px.outline(OUTLINE);
  // shadow
  let a = TW_W;
  let b = 0;
  for (let x = 0; x < TW_W; x++) if (px.has(x, GY - 1)) {
    a = Math.min(a, x);
    b = Math.max(b, x);
  }
  for (let x = a - 3; x <= b + 3; x++) if (!px.has(x, GY + 1)) px.set(x, GY + 1, '#000000', x < a || x > b ? 0.12 : 0.28);
  if (look.glow && b > a) underglow(px, a + 2, b - 2, GY, look.glow);
  void TRIM;
  return px;
}
