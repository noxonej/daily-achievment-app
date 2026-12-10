import { Mask, Px, mixHex, ramp, type Pt } from '../../world/px/raster';

/**
 * The daily box as pixel art. Rebuilt 2026-12-09 as a premium crate in 3/4 view: midnight
 * lacquer, brass corner brackets, a gem emblem, a latch on the front and a lid on a hinge at the
 * back. Separate layers (plinth, body, lid, open lid, latch, seam light) let CSS animate the
 * opening with transform and opacity only. Same raster as the vehicles. 48×48 grid.
 */
export const GIFT = 48;

const LACQUER = '#1f2b55';
const BRASS = '#d9a93f';
const GEM = '#5eead4';
const OUTLINE = '#0b0c10';

/* Body: front face x 11–34, y 25–39; side face goes 6 right, 4 up. Lid sits on top (y 19–24). */
const B = { x: 11, y: 25, w: 24, h: 15, dx: 6, dy: 4 };
const LID = { x: 10, y: 19, w: 26, h: 6, dx: 6, dy: 4 };

function face(px: Px, pts: Pt[], col: (x: number, y: number) => string) {
  const m = new Mask(px.w, px.h);
  m.poly(pts);
  for (let y = 0; y < px.h; y++) for (let x = 0; x < px.w; x++) if (m.on(x, y)) px.set(x, y, col(x, y));
}

interface Look {
  body: string;
  trim: string;
  gem: string;
}

function look(locked?: boolean): Look {
  return locked ? { body: '#4b5160', trim: '#8d939d', gem: '#9aa0aa' } : { body: LACQUER, trim: BRASS, gem: GEM };
}

/** Brass L-brackets on a corner: `sx`/`sy` say which way the arms run. */
function bracket(px: Px, x: number, y: number, sx: number, sy: number, trim: string) {
  const g = ramp(trim);
  for (let i = 0; i < 4; i++) {
    px.set(x + i * sx, y, i === 0 ? g[6] : g[4]);
    px.set(x, y + i * sy, i === 0 ? g[6] : g[3]);
  }
  px.set(x + sx, y + sy, g[2]);
}

function body(px: Px, l: Look, open: boolean) {
  const r = ramp(l.body);
  const g = ramp(l.trim);
  const { x, y, w, h, dx, dy } = B;
  // top: closed under the lid, or the glowing inside when open
  if (open) {
    face(px, [[x, y], [x + dx, y - dy], [x + w + dx, y - dy], [x + w, y]], (_x, py) => (py <= y - dy + 1 ? '#fff6dc' : py <= y - 2 ? '#ffe2a0' : '#f3c66b'));
  }
  // front: lacquer with a soft vertical gradient and a gloss streak
  face(px, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], (fx, fy) => {
    const t = (fy - y) / h;
    let c = t < 0.12 ? r[4] : t < 0.5 ? r[3] : t < 0.85 ? r[2] : r[1];
    if (fx === x + 3 || (fx === x + 4 && t < 0.6)) c = mixHex(c, '#ffffff', 0.18);
    return c;
  });
  // side, in shade
  face(px, [[x + w, y], [x + w + dx, y - dy], [x + w + dx, y + h - dy], [x + w, y + h]], (_fx, fy) => (fy > y + h * 0.55 ? r[0] : r[1]));
  // a brass strip along the bottom, and down the front corner of the side
  for (let i = x; i < x + w; i++) px.set(i, y + h - 1, g[3]);
  for (let i = 0; i <= dx; i++) px.set(x + w + i, y + h - 1 - Math.round((i / dx) * dy), g[2]);
  bracket(px, x, y + h - 1, 1, -1, l.trim);
  bracket(px, x + w - 1, y + h - 1, -1, -1, l.trim);
  bracket(px, x, y, 1, 1, l.trim);
  bracket(px, x + w - 1, y, -1, 1, l.trim);
  // the emblem: a brass diamond with a gem
  const cx = x + Math.floor(w / 2);
  const cy = y + 8;
  for (let j = -3; j <= 3; j++)
    for (let i = -3; i <= 3; i++) {
      const d = Math.abs(i) + Math.abs(j);
      if (d > 3) continue;
      px.set(cx + i, cy + j, d === 3 ? g[2] : d === 2 ? g[4] : ramp(l.gem)[j < 0 ? 5 : 3]);
    }
  px.set(cx - 1, cy - 1, '#ffffff');
}

function lid(px: Px, l: Look) {
  const r = ramp(l.body);
  const g = ramp(l.trim);
  const { x, y, w, h, dx, dy } = LID;
  // top face with a brass frame
  face(px, [[x, y], [x + dx, y - dy], [x + w + dx, y - dy], [x + w, y]], (fx, fy) => {
    const edge = fy === y - dy || fy === y || fx <= x + Math.round(((y - fy) / dy) * dx) + 1 || fx >= x + w + Math.round(((y - fy) / dy) * dx) - 2;
    return edge ? (fy === y - dy ? g[6] : g[4]) : fy === y - dy + 1 ? r[6] : r[5];
  });
  // front face of the lid
  face(px, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], (_fx, fy) => (fy === y ? r[5] : fy === y + h - 1 ? g[3] : fy === y + h - 2 ? g[5] : r[3]));
  face(px, [[x + w, y], [x + w + dx, y - dy], [x + w + dx, y + h - dy], [x + w, y + h]], (_fx, fy) => (fy >= y + h - 2 ? g[2] : r[1]));
  bracket(px, x, y, 1, 1, l.trim);
  bracket(px, x + w - 1, y, -1, 1, l.trim);
}

/** The lid swung open on its back hinge: you see its brass-framed inside, lit from below. */
function lidOpen(px: Px, l: Look) {
  const r = ramp(l.body);
  const g = ramp(l.trim);
  const { x, w, dx, dy } = B;
  const hy = B.y - dy; // hinge line
  const x0 = x + dx - 1;
  const x1 = x + w + dx + 1;
  const top = hy - 13;
  face(px, [[x0, hy], [x1, hy], [x1 + 2, top], [x0 + 2, top]], (fx, fy) => {
    const t = (hy - fy) / (hy - top);
    const rim = fy === top || fx <= x0 + 1 + Math.round(t * 2) || fx >= x1 - 1 + Math.round(t * 2);
    if (rim) return fy === top ? g[6] : g[4];
    // inside of the lid catches the light from the box
    return mixHex(r[2], '#ffe2a0', Math.max(0, 0.42 - t * 0.4));
  });
  // its thickness, on top
  for (let i = x0 + 2; i <= x1 + 2; i++) px.set(i, top - 1, r[5]);
}

/**
 * In-between frame (2026-12-10): the lid half way up on its hinge, tipped towards you. You see the
 * front lip on top and the underside below it, lit by the glow inside. Shown for a few frames
 * between the closed lid and the open one, so the lid really swings instead of popping.
 */
function lidMid(px: Px, l: Look) {
  const r = ramp(l.body);
  const g = ramp(l.trim);
  const { x, w, dx, dy } = B;
  const hy = B.y - dy; // hinge line
  const x0 = x + dx - 1;
  const x1 = x + w + dx + 1;
  const top = hy - 8; // underside reaches up to here
  const lean = -4; // the free edge comes forward (left/down in this 3/4 view)
  // the underside, catching the light from the box (brightest near the opening)
  face(px, [[x0, hy], [x1, hy], [x1 + lean, top], [x0 + lean, top]], (fx, fy) => {
    const t = (hy - fy) / (hy - top);
    const shift = Math.round(t * lean);
    if (fx <= x0 + shift + 1 || fx >= x1 + shift - 1) return g[4];
    return mixHex(r[2], '#ffe2a0', Math.max(0, 0.55 - t * 0.45));
  });
  // the front lip, now facing up: lacquer with its brass band
  const lip = 4;
  face(px, [[x0 + lean, top], [x1 + lean, top], [x1 + lean, top - lip], [x0 + lean, top - lip]], (_fx, fy) =>
    fy === top - lip ? g[6] : fy === top - 1 ? g[3] : fy === top - 2 ? g[5] : r[4],
  );
  bracket(px, x0 + lean, top - lip, 1, 1, l.trim);
  bracket(px, x1 + lean - 1, top - lip, -1, 1, l.trim);
}

function latch(px: Px, l: Look) {
  const g = ramp(l.trim);
  const cx = B.x + Math.floor(B.w / 2);
  px.rect(cx - 2, B.y - 3, 5, 6, g[4]);
  px.rect(cx - 2, B.y - 3, 5, 1, g[6]);
  px.rect(cx + 2, B.y - 3, 1, 6, g[2]);
  px.set(cx, B.y, OUTLINE);
  px.set(cx, B.y + 1, OUTLINE);
}

/** White seam light round the lid (CSS colours and fades it in the prize's tier colour). */
function seam(px: Px) {
  const { x, y, w, dx, dy } = B;
  for (let i = x - 1; i <= x + w; i++) px.set(i, y, '#ffffff');
  for (let i = 0; i <= dx; i++) px.set(x + w + i, y - Math.round((i / dx) * dy), '#ffffff');
}

function plinth(px: Px) {
  const s = ramp('#3a3f4c');
  const g = ramp(BRASS);
  for (let y = 41; y < 47; y++) for (let x = 5; x < 45; x++) px.set(x, y, y === 41 ? s[6] : y === 42 ? s[5] : y < 45 ? s[3] : s[1]);
  // a thin brass inlay
  for (let x = 7; x < 43; x++) px.set(x, 43, x % 6 === 0 ? g[5] : g[2]);
}

function single(draw: (px: Px) => void, outline = true): Px {
  const px = new Px(GIFT, GIFT);
  draw(px);
  if (outline) px.outline(OUTLINE);
  return px;
}

export type GiftPart = 'base' | 'lid' | 'lidMid' | 'lidOpen' | 'latch' | 'seam' | 'plinth';

export function giftPart(part: GiftPart, opts: { locked?: boolean; open?: boolean } = {}): Px {
  const l = look(opts.locked);
  switch (part) {
    case 'base':
      return single((px) => body(px, l, !!opts.open));
    case 'lid':
      return single((px) => lid(px, l));
    case 'lidMid':
      return single((px) => lidMid(px, l));
    case 'lidOpen':
      return single((px) => lidOpen(px, l));
    case 'latch':
      return single((px) => latch(px, l));
    case 'seam':
      return single(seam, false);
    case 'plinth':
      return single(plinth);
  }
}

const urls = new Map<string, string>();
export function giftUrl(part: GiftPart, opts: { locked?: boolean; open?: boolean } = {}): string {
  const key = `${part}|${opts.locked ? 1 : 0}|${opts.open ? 1 : 0}`;
  let u = urls.get(key);
  if (!u) {
    u = giftPart(part, opts).toDataURL();
    urls.set(key, u);
  }
  return u;
}
