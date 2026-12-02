/**
 * Pixel emote icons (2026-12-02): a tiny Squzo character acting out each move, drawn on a 16×16
 * grid so it matches the pixel room. They replace the emoji in the emote menu.
 *
 * Legend: k outline, h hair, s skin, S skin shade, t teal shirt, T teal shade, p trousers,
 * P trousers shade, y spark, w bubble. Anything else is empty.
 */
import type { ClipName } from '../char/anim';

const PAL: Record<string, string> = {
  k: '#1a1426', h: '#3b2a20', s: '#f2c29b', S: '#d39a72', t: '#2dd4bf', T: '#0f9488',
  p: '#334155', P: '#1e293b', y: '#fde047', w: '#ffffff',
};

export const EMOTE_ART: Partial<Record<ClipName, string[]>> = {
  nod: [
    '................',
    '.....kkkkkk.....',
    '....khhhhhhk....',
    '....khssssshk...',
    '....kskssksk....',
    '..y.ksssssSk.y..',
    '.yy..kkkkkk..yy.',
    '..y.kttttttk.y..',
    '...kktttttTkk...',
    '...kstttttTsk...',
    '...kstttttTsk...',
    '...kkpppppPkk...',
    '....kppk.kPk....',
    '....kppk.kPk....',
    '....kkkk.kkk....',
    '................',
  ],
  wave: [
    '...........y.ks.',
    '..........y.kssk',
    '.....kkkkkk.kssk',
    '....khhhhhhkksk.',
    '....khsssssk.kk.',
    '....kskssksktk..',
    '....ksssssSktk..',
    '.....kkkkkkktk..',
    '...kkttttttTk...',
    '...kstttttTk....',
    '...kstttttTk....',
    '...kkpppppPk....',
    '....kppk.kPk....',
    '....kppk.kPk....',
    '....kkkk.kkk....',
    '................',
  ],
  clap: [
    '................',
    '.....kkkkkk.....',
    '....khhhhhhk....',
    '....khsssssk....',
    '....kskssksk....',
    '.y..ksssssSk..y.',
    '..y..kkkkkk..y..',
    '....kttttttk....',
    'y..ktkksskkTk..y',
    '...ktkssssktk...',
    '...kttkkkktTk...',
    '....kpppppPk....',
    '....kppk.kPk....',
    '....kppk.kPk....',
    '....kkkk.kkk....',
    '................',
  ],
  bow: [
    '................',
    '................',
    '................',
    '................',
    '......kkkkkkk...',
    '.....ktttttTTk..',
    '...kkkttttttTk..',
    '..khhhkkttttTk..',
    '..khsskk.ktpPk..',
    '..ksksk..kpppk..',
    '..kssSk..kpPk...',
    '...kkk...kpPk...',
    '.........kpPk...',
    '.........kpPk...',
    '........kkkkk...',
    '................',
  ],
  flex: [
    '................',
    '.kk..kkkkkk..kk.',
    'ksSkkhhhhhhkkSsk',
    'kssk.khsssk.kssk',
    '.ksk.kskskk.ksk.',
    '.kssksssssSkssk.',
    '..ksskkkkkkkssk.',
    '...kssttttttsk..',
    '....kttttttTk...',
    '....kttttttTk...',
    '....ktttttTTk...',
    '....kpppppPPk...',
    '....kppk.kPPk...',
    '....kppk..kPk...',
    '....kkkk..kkk...',
    '................',
  ],
  dance: [
    '.kk.......y.....',
    'kssk......yy....',
    'kssk.kkkk.y.y...',
    '.kskkhhhhk.yy...',
    '..kkkhsssk.y....',
    '...ktkskskk.....',
    '...ktksssSk.....',
    '....ktkkkkk.....',
    '....ktttttTkk...',
    '....ktttttTssk..',
    '....kpppppPkk...',
    '...kppk.kPPk....',
    '..kppk...kPPk...',
    '..kkk.....kkk...',
    '................',
    '................',
  ],
  think: [
    '..........kkkkk.',
    '.........kwwwwwk',
    '.........kwkwkwk',
    '.........kwwwwwk',
    '.....kkkk..kkkk.',
    '....khhhhk..kk..',
    '....khssssk.k...',
    '....kskssk......',
    '....ksssSk......',
    '.....kkkk.......',
    '...kktttTkk.....',
    '..kttttttTsk....',
    '..ktttttTksk....',
    '..kkpppPkk......',
    '...kpk.kPk......',
    '...kkk.kkk......',
  ],
  shrug: [
    '................',
    '.....kkkkkk.....',
    '....khhhhhhk....',
    '....khsssssk....',
    '....kskssksk....',
    '....ksskkssk....',
    'kk...kkkkkk...kk',
    'ksk.kttttttk.ksk',
    '.kskttttttttksk.',
    '..kktttttttTkk..',
    '....kttttttTk...',
    '....kppppppPk...',
    '....kppk.kPPk...',
    '....kppk.kPPk...',
    '....kkkk.kkkk...',
    '................',
  ],
  salute: [
    '................',
    '.....kkkkkk.....',
    '....khhhhhhkkk..',
    '....khssssskssk.',
    '....kskssksksk..',
    '....ksssssSkkk..',
    '.....kkkkkkktk..',
    '....kttttttTtk..',
    '...kktttttTkk...',
    '...kstttttTk....',
    '...kstttttTk....',
    '...kkpppppPk....',
    '....kppk.kPk....',
    '....kppk.kPk....',
    '....kkkk.kkk....',
    '................',
  ],
  stretch: [
    '...kk......kk...',
    '..kssk....kssk..',
    '..ksk......ksk..',
    '..ktk.kkkk.ktk..',
    '..ktkkhhhhkktk..',
    '...ktkhssskTk...',
    '...ktkskskkTk...',
    '....kksssSkk....',
    '.....kkkkkk.....',
    '....kttttttk....',
    '....kttttttTk...',
    '....kpppppPPk...',
    '....kppk.kPPk...',
    '....kppk.kPPk...',
    '....kkkk.kkkk...',
    '................',
  ],
};

/** Merge runs of the same colour on each row into one rect, so each icon is a few dozen rects. */
function rects(grid: string[]): Array<[number, number, number, string]> {
  const out: Array<[number, number, number, string]> = [];
  grid.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const c = row[x];
      let w = 1;
      while (row[x + w] === c) w++;
      if (PAL[c]) out.push([x, y, w, PAL[c]]);
      x += w;
    }
  });
  return out;
}

const CACHE = new Map<string, Array<[number, number, number, string]>>();

export function EmoteIcon({ id, size = 28 }: { id: ClipName; size?: number }) {
  const grid = EMOTE_ART[id];
  if (!grid) return null;
  let r = CACHE.get(id);
  if (!r) CACHE.set(id, (r = rects(grid)));
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true" className="room-emote-icon">
      {r.map(([x, y, w, fill], i) => (
        <rect key={i} x={x} y={y} width={w} height={1} fill={fill} />
      ))}
    </svg>
  );
}

/** A small pixel star for "make it my move". */
export function PixelStar({ on }: { on: boolean }) {
  const f = on ? '#fde047' : 'rgba(255,255,255,.45)';
  return (
    <svg width={12} height={12} viewBox="0 0 7 7" shapeRendering="crispEdges" aria-hidden="true">
      <rect x={3} y={0} width={1} height={2} fill={f} />
      <rect x={0} y={2} width={7} height={1} fill={f} />
      <rect x={1} y={3} width={5} height={1} fill={f} />
      <rect x={2} y={4} width={3} height={1} fill={f} />
      <rect x={1} y={5} width={2} height={1} fill={f} />
      <rect x={4} y={5} width={2} height={1} fill={f} />
      <rect x={0} y={6} width={2} height={1} fill={f} />
      <rect x={5} y={6} width={2} height={1} fill={f} />
    </svg>
  );
}
