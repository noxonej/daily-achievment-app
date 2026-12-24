import { createContext, useContext, useId, useMemo } from 'react';
import type { Character } from '../lib/types';
import { findItem, normalizeLook, type AvatarItem } from '../data/avatar';
import { useTodayMood } from '../store/AppContext';
import { Backdrop } from './AvatarBackdrop';

/*
 * Squzo's pixel-art character: a small full-body sprite on a 32×32 grid, drawn layer by layer
 * (back hair, cape, body, legs, head, face, hair, glasses, hat, pet), then outlined in one dark
 * pixel so it reads like a classic 2D game sprite. Every colour comes from the chosen items, so
 * skin, hair and clothes colours always show clearly.
 *
 * Layout (x right, y down): head x11–20 / y6–14, body x13–18 / y15–22, arms x11–12 and x19–20,
 * legs y23–27, boots y28–29, pet at the bottom right.
 */

const N = 32;
type Grid = (string | null)[][];
const OUTLINE = '#14100e';
const WHITE = '#f8fafc';
const EYE = '#2b1d16';

function hex(c: string): [number, number, number] {
  const n = parseInt(c.replace('#', '').slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function shade(c: string, amt: number): string {
  const [r, g, b] = hex(c);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt)));
  return `#${[f(r), f(g), f(b)].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}
/** A warm key and cool shadow, mixed from the equipped colour so custom dyes keep their hue. */
function tone(c: string, target: string, amount: number): string {
  const to = hex(target);
  return '#' + hex(c).map((v, i) => Math.round(v + (to[i] - v) * amount).toString(16).padStart(2, '0')).join('');
}

function blank(): Grid {
  return Array.from({ length: N }, () => Array<string | null>(N).fill(null));
}
function put(g: Grid, x: number, y: number, c: string | null) {
  if (x >= 0 && y >= 0 && x < N && y < N && c) g[y][x] = c;
}
function rect(g: Grid, x: number, y: number, w: number, h: number, c: string) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put(g, x + i, y + j, c);
}
/** Paints a text sprite: each character maps to a colour in `pal` ('.' and unknown are see-through). */
function sprite(g: Grid, x0: number, y0: number, rows: string[], pal: Record<string, string | undefined>) {
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const c = pal[row[i]];
      if (c) put(g, x0 + i, y0 + j, c);
    }
  });
}

/* ------------------------------------------------------------------ hair */
// Front hair, 14 columns wide starting at x=9 and row y=0. H hair, L dye, S sheen, D darker, A accent.
const HAIR: Record<string, string[]> = {
  short: ['', '', '', '....HHHHHH', '...HLLHHHHH', '..HHHHHHHHHH', '..HHHHHHHHHH', '..HHHHHHHHHH', '..HH.HH...HH', '..H........H', '..H........H'],
  buzz: ['', '', '', '', '....DDDDDD', '...DDDDDDDD', '..DDDDDDDDDD', '..D........D'],
  long: ['', '', '', '....HHHHHH', '...HLLHHHHH', '..HHHHHHHHHH', '..HHHHHHHHHH', '..HHHHHHH.HH', '..HHH.....HH', '..HH......HH', '..HH......HH', '..HH......HH', '..H........H', '..H........H', '..H........H', '..H........H', '..H........H'],
  clips: ['', '', '', '....HHHHHH', '...HLLHHHHH', '..HHAHHHBHHH', '..HHHHHHCHHH', '..HHHHHHH.HH', '..HHH.....HH', '..HH......HH', '..HH......HH', '..HH......HH', '..H........H', '..H........H', '..H........H', '..H........H', '..H........H'],
  curly: ['', '', '....H.HH.H', '...HHHHHHHH', '..HHHLHHHHHH', '.HHHHHHHHHHHH', '.HHHHHHHHHHHH', '.HHHHHHHHHHHH', '.HH.H.H.H..HH', '.HH........HH', '.H..........H'],
  ponytail: ['', '', '', '....HHHHHH', '...HLLHHHHH', '..HHHHHHHHHH', '..HHHHHHHHHHA', '..HHHHHHHHHHH', '..H........HHH', '..H.........HH', '.............H', '............HH', '............H'],
  bald: [],
  bun: ['', '.....HHHH', '.....HLHH', '....HHHHHH', '...HHHHHHHH', '..HHHHHHHHHH', '..HHHHHHHHHH', '..H........H'],
  spiky: ['', '..H...H...H', '..HH.HHH.HH.H', '..HHHHHHHHHHH', '.HHHLHHHHHHHH', '.HHHHHHHHHHHH', '..HHHHHHHHHH', '..HH.H.H.HHH', '..H........H'],
  afro: ['...HHHHHHHH', '..HHHHHHHHHH', '.HHHLLHHHHHHH', 'HHHHHHHHHHHHHH', 'HHHHHHHHHHHHHH', 'HHHHHHHHHHHHHH', 'HHHHHHHHHHHHHH', 'HHH........HHH', 'HH..........HH', 'HH..........HH', '.H..........H'],
  mohawk: ['......HH', '......HH', '.....HHHH', '.....HLHH', '.....HHHH', '...DDHHHHDD', '..DDDDDDDDDD', '..D........D'],
  quiff: ['', '.....HHHH', '....HLLHHH', '...HHHHHHHH', '...HHHHHHHHH', '..HHHHHHHHHH', '..HHHHHHHHHH', '..HH.....HHH', '..H........H'],
  bob: ['', '', '', '....HHHHHH', '...HLLHHHHH', '..HHHHHHHHHH', '.HHHHHHHHHHHH', '.HHHHHHHHHHHH', '.HHHHHHHHHHHH', '.HH........HH', '.HH........HH', '.HH........HH', '.HHH......HHH'],
  pigtails: ['', '', '', '....HHHHHH', '...HLLHHHHH', '..HHHHHHHHHH', '.AHHHHHHHHHHA', 'HH.HHHHHHHH.HH', 'HH.H......H.HH', 'HH..........HH', '.H..........H'],
  braids: ['', '', '', '....HHHHHH', '...HHHHDHHH', '..HHHHHDHHHH', '..HHHHHDHHHH', '..HHH.....HH', '.HH........HH', '.HD........DH', '.HH........HH', '.HD........DH', '.HH........HH', '.HD........DH', '.HH........HH', '.AA........AA'],
  messy: ['', '', '...H.H..H.H', '..HHHHHHHHHH', '.HHHLHHHHHHHH', '..HHHHHHHHHHH', '.HHHHHHHHHHHH', '..HH.HHH.H.HH', '..H...H....H'],
  twists: [
    '', '....HH.HH.H', '..HSLHDHSHHH', '.HSLHDHSHDHHH', '.HHHDHHDHHDHH',
    '..HDHHDHHHDD', '..DDHDHDDHHD', '..D..H...D.D', '..D........D',
  ],
  frosted: ['..F...F...F', '..HF.FHF.FH', '..HHHHHHHHHHF', '.FHHHHHHHHHHH', '.HHHHHHHHHHHH', '..HHHHHHHHHH', '..HHHHHHHHHH', '..HH.H.H.HHH', '..H........H'],
  spacebuns: ['', '..HH......HH', '.HHLH....HLHH', '.HHHHHHHHHHHH', '..HHHHHHHHHH', '..HHHHHHHHHH', '..HHHHHHHHHH', '..H........H'],
  dreads: ['', '', '...H.HH.HH.H', '..HHHHHHHHHH', '.HHHLHHHHLHHH', '.HHHHHHHHHHHH', '.HD.HHHHHH.DH', '.HD........DH', '.HH........HH', '.HD........DH', '.HH........HH', '.D..........D'],
  longdreads: ['', '', '...H.HH.HH.H', '..HHHHHHHHHH', '.HHHLHHHHLHHH', '.HHHHHHHHHHHH', '.HD.HHHHHH.DH', '.HD........DH', '.HH........HH', '.HD........DH', '.HH........HH', '.HD........DH', '.HH........HH', '.HD........DH', '.HH........HH', '.D..........D'],
  mullet: ['', '', '', '....HHHHHH', '...HLLHHHHH', '..HHHHHHHHHH', '..HHHHHHHHHH', '..HHHHHHHHHH', '..HH.HH...HH', '.HH........HH', '.HH........HH', '.HH........HH', '.H..........H'],
  // 2026-12-07: shaggy layers, longer at the sides.
  wolfcut: ['', '', '...H.HH.HH', '..HHHHHHHHHH', '.HHHLLHHHHHHH', '.HHHHHHHHHHHH', '.HHHHHHHHHHHH', '.HH.HHHHH.HHH', '.HH........HH', '.HH........HH', '.H.H......H.H', '.H..........H'],
  curtains: ['', '', '', '....HHHHHH', '...HHHHHHHH', '..HHHHHHHHHH', '..HHHHHDHHHH', '..HHHH..HHHH', '..HHH....HHH', '..HH......HH', '..H........H'],
};
/** Hair that hangs behind the head (drawn first), 14 wide from x=9. */
const HAIR_BACK: Record<string, string[]> = {
  long: ['', '', '', '', '', '.HHHHHHHHHHHH', '.HHHHHHHHHHHH', '.HHHHHHHHHHHH', '.HHHHHHHHHHHH', '.HHHHHHHHHHHH', '.HHHHHHHHHHHH', '.HHHHHHHHHHHH', '.HHHHHHHHHHHH', '.HHHHHHHHHHHH', '.HHHHHHHHHHHH'],
  bob: ['', '', '', '', '', '.HHHHHHHHHHHH', '.HHHHHHHHHHHH', '.HHHHHHHHHHHH', '.HHHHHHHHHHHH', '.HHHHHHHHHHHH', '.HHHHHHHHHHHH', '.HHHHHHHHHHHH', '.HHHHHHHHHHHH'],
};
HAIR_BACK.longdreads = ['', '', '', '', '', 'H.H.HHHHHH.H.H', 'H.H.HHHHHH.H.H', 'HDH.HHHHHH.HDH', 'H.H.HHHHHH.H.H', 'HDH.HHHHHH.HDH', 'H.H.HHHHHH.H.H', 'HDH.HHHHHH.HDH', 'H.H.HHHHHH.H.H', 'D.D.HHHHHH.D.D'];
HAIR_BACK.clips = HAIR_BACK.long;

function drawHair(g: Grid, rows: string[] | undefined, hair: string, streak?: string) {
  if (!rows?.length) return;
  const sheen = tone(hair, '#ffdeae', 0.23);
  const dark = tone(hair, '#160f23', 0.42);
  sprite(g, 9, 0, rows, {
    H: hair,
    L: streak ?? tone(hair, '#fff0d6', 0.45),
    S: sheen,
    D: dark,
    F: '#fdf2c2',
    A: '#f472b6',
    B: '#a78bfa',
    C: '#38bdf8',
  });
  // Follow the silhouette of each cut. Keep the streaks and clips the player chose untouched.
  for (let y = 0; y < rows.length; y++)
    for (let x = 9; x < 23; x++) {
      if (g[y][x] !== hair) continue;
      if (!g[y][x + 1] || !g[y + 1][x]) g[y][x] = dark;
      else if (x <= 15 && (!g[y - 1]?.[x] || (!g[y][x - 1] && y <= 6))) g[y][x] = sheen;
    }
}

/* ------------------------------------------------------------------ hats */
// 16 columns wide from x=8, rows from y=0. C main colour, c accent, W white, Y gold, K dark, R red,
// P pink, G green, B sky, V violet, S silver, O orange.
const HATS: Record<string, string[]> = {
  cap: ['', '', '.....CCCCCC', '....CCCCCCCC', '...CCCWCCCCCC', '...CCCCCCCCCC', '..cccccccccccc'],
  trucker: ['', '', '.....CCCCCC', '....cWWWWWWc', '...cWWcWWWWWc', '...cWWWWWWWWc', '..CCCCCCCCCCCC'],
  bandana: ['', '', '', '.....CCCCCC', '....CWCCCWCC', '...CCCCCWCCCC', '...CCCCCCCCCCCC', '............CC'],
  butterflies: ['', '', '', '', '....P..V..B', '...PPP.VVV.BBB'],
  sportvisor: ['', '', '', '', '', '...CCCCCCCCCC', '..cccccccccccc'],
  headband: ['', '', '', '', '', '', '', '...CCCCCCCCCC'],
  beanie: ['', '......WW', '.....CCCCCC', '....CCCCCCCC', '...CCCCCCCCCC', '...CCCCCCCCCC', '...cccccccccc'],
  headphones: ['', '', '.....CCCCCC', '....C......C', '...C........C', '...C........C', '...C........C', '...C........C', '..cC........Cc', '..cC........Cc', '..cC........Cc'],
  flowers: ['', '', '', '', '...PGYGPGYGPG', '...GPYGVYGPYG'],
  catears: ['', '', '...C........C', '...CC......CC', '...CPC....CPC', '...CCC....CCC'],
  viking: ['..W..........W', '..WW........WW', '...W.SSSSSS.W', '...WSSSSSSSSW', '....SSSSSSSS', '...SSYSSSSYSS', '...cccccccccc'],
  wizard: ['.......C', '......CCC', '......CcCC', '.....CCCCC', '.....CCCcCC', '....CCCCCCC', '..CCCCCCCCCCCC'],
  crown: ['', '', '', '....Y..YY..Y', '....YY.YY.YY', '....YYYRYYYY', '....YYYYYYYY'],
  halo: ['......YYYY', '.....Y....Y', '......YYYY'],
  party: ['.......W', '.......C', '......CcC', '......cCc', '.....CcCcC', '.....cCcCc'],
  bucket: ['', '', '.....CCCCCC', '....CCCCCCCC', '....CCCCCCCC', '..cccccccccccc', '..cc........cc'],
  beret: ['', '.......C', '.....CCCCCC', '...CCCCCCCCCC', '..CCCCCCCCCC', '...cccccccccc'],
  chefhat: ['.....WWWWWW', '....WWWWWWWW', '....WWWWWWWW', '.....WWWWWW', '....WWWWWWWW', '....SSSSSSSS'],
  cowboy: ['', '', '......CCCC', '.....CCCCCC', 'C....cccccc....C', 'CCCCCCCCCCCCCCCC'],
  tophat: ['.....CCCCCC', '.....CCCCCC', '.....CCCCCC', '.....cccccc', '.....CCCCCC', '...CCCCCCCCCC'],
  propeller: ['...GGG.K.PPP', '.......K', '.....RRYYBB', '....RRRYYBBB', '...RRRRYYBBBB', '...RRRRYYBBBB'],
  bunny: ['....WW....WW', '....WP....PW', '....WP....PW', '....WP....PW', '....WW....WW', '...PPPPPPPPPP'],
  piratehat: ['', '', '....KKKKKKKK', '...KKKKWWKKKK', '..KKKKKWWKKKKK', '.KKKKKKKKKKKKKK', '..YYYYYYYYYYYY'],
  devil: ['', '', '...R........R', '...RR......RR', '....RR....RR'],
  tam: ['', '....GGGGGGGG', '...GGGGGGGGGG', '..YYYYYYYYYYYY', '..RRRRRRRRRRRR', '...KKKKKKKKKK'],
  duck: ['', '........YYY', '.......YYKYOO', '.......YYYYYO', '....YYYYYYY', '...YYYYYYYYY', '....YYYYYYY'],
  crystalcrown: ['', '', '....B..V..B', '....BB.VV.BB', '....BBVVVVBB', '....SSSSSSSS'],
  // 2026-12-02 style drop
  snapback: ['', '', '.....CCCCCC', '....CCCCCCCC', '...CCCWCCCCCC', '...CCCCCCCCCC', 'cc.cccccccccc'],
  hardhat: ['', '', '.....CCCCCC', '....CCCcCCCC', '...CCCCcCCCCC', '...CCCCcCCCCC', '.cccccccccccccc'],
  gradcap: ['', '', '..KKKKKKKKKKKK', 'KKKKKKKYKKKKKKKK', '..KKKKKKKKKKKK.Y', '....KKKKKKKK...Y', '....KKKKKKKK..YY'],
  earmuffs: ['', '', '', '.....cccccc', '....c......c', '...c........c', '..CC........CC', '..CC........CC', '..CC........CC'],
  antennae: ['...G........G', '....K......K', '.....K....K', '......K..K'],
  kabuto: ['...Y........Y', '....Y......Y', '.....YCCCCY', '....CCCYYCCC', '...CCCCCCCCCC', '..cCCCCCCCCCCc', '.cc.cccccccc.cc'],
  // 2026-12-07
  aviator: ['', '', '.....CCCCCC', '....CCCCCCCC', '...CCCCCCCCCC', '..cKBBKccKBBKc', '..cc........cc', '..cc........cc', '...c........c'],
  laurel: ['', '', '', '....G......G', '...GY......YG', '..G..........G', '..YG........GY', '...G........G'],
  // 2026-12-09 Daily 5 streak rewards: a mortarboard in the main colour with a gold tassel and a book badge.
  scholar: ['', '.......YY', '..CCCCCCCCCCCC', 'CCCCCCCYYCCCCCCC', '..ccCCCCCCCCcc.Y', '....cccccccc...Y', '....CCCCCCCC..YY'],
  suncrown: ['.......Y', '...Y...Y...Y', '....Y.YYY.Y', '.Y...YYOYY...Y', '..YYYYYYYYYYY', '....YRYBYRYY', '....YYYYYYYY'],
};
/**
 * Hats that sit over the hair (2026-12-02). Hair under them is pressed down: any hair above the
 * hat's lowest row, inside the hat's width, is cleared first, so spiky hair, buns and mohawks no
 * longer poke through caps and crowns. Hats not listed (halo, cat ears, flower crowns, headphones,
 * earmuffs...) sit on top of the hair and leave it alone.
 */
const HAT_PRESSES_HAIR = new Set([
  'cap', 'trucker', 'bandana', 'beanie', 'viking', 'wizard', 'crown', 'bucket', 'beret', 'chefhat', 'cowboy', 'tophat', 'propeller',
  'piratehat', 'tam', 'duck', 'crystalcrown', 'snapback', 'hardhat', 'gradcap', 'kabuto', 'suncrown', 'aviator', 'scholar',
]);
const HAT_PAL = (c1: string, c2: string): Record<string, string> => ({
  C: c1,
  c: c2,
  W: WHITE,
  Y: '#facc15',
  K: '#1f2937',
  R: '#dc2626',
  P: '#f472b6',
  G: '#22c55e',
  B: '#38bdf8',
  V: '#a78bfa',
  S: '#cbd5e1',
  O: '#f97316',
});

/** Clears hair that would show above or through a hat (see HAT_PRESSES_HAIR). */
function pressHair(hairG: Grid, rows: string[]) {
  let bottom = -1;
  let left = N;
  let right = -1;
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++)
      if (row[i] !== '.') {
        bottom = Math.max(bottom, j);
        left = Math.min(left, 8 + i);
        right = Math.max(right, 8 + i);
      }
  });
  // Everything above the brim goes (full width, so wide hair can't stick out beside a crown);
  // hair below the brim, at the sides of the face, stays.
  if (right < left) return;
  for (let y = 0; y < bottom; y++) for (let x = 0; x < N; x++) hairG[y][x] = null;
}

/* ------------------------------------------------------------------ eyewear */
// 12 columns wide from x=10, rows from y=8 (eyes are at x13–14 and x17–18, rows 9–10).
const GLASSES: Record<string, string[]> = {
  oval: ['', '..SCCSSCCS', '...CC..CC'],
  round: ['...KK..KK', '..K..KK..K', '..K..KK..K', '...KK..KK'],
  shades: ['', '..YKKYYKKY', '...KK..KK'],
  stars: ['...Y....Y', '..YPY..YPY', '...Y....Y'],
  monocle: ['.......YY', '......Y..Y', '......Y..Y', '.......YY', '.........Y', '.........Y'],
  pixel: ['', '..KWKKKWKK', '...KK..KK'],
  visor: ['', '.BBBBBBBBBB', '.BWBBBBBBBB'],
  nerd: ['..KKKKKKKK', '..K..KK..K', '..K..KK..K', '..KKKKKKKK'],
  '3d': ['', '..WRRWWBBW', '..WRRWWBBW'],
  goggles: ['..KKKKKKKK', 'KKOOOOOOOOKK', '..KKKKKKKK'],
  hearts: ['', '..R.R..R.R', '..RRR..RRR', '...R....R'],
  patch: ['KKKKKKKKKKKK', '.......KK', '.......KK'],
  wrap: ['', '.SBVVVVVVBS', '..BVVVVVVB'],
  // 2026-12-02 style drop
  cateye: ['.K........K', '..KCCKKCCK', '...CC..CC'],
  sport: ['', '.KCCCCCCCCK', '..CC....CC'],
  laser: ['', '.RRRRRRRRRR', '.RWWRRRRWWR'],
  // 2026-12-07: a VR headset over the eyes, two little sensor lights.
  vr: ['.KKKKKKKKKK', 'KSCCCCCCCCSK', 'KSCBCCCCBCSK', '.KKKKKKKKKK'],
  diamond: ['.W........W', '..BWBBBBWB', '...BB..BB'],
  // 2026-12-09 Daily 5 (14 days): round gold rims with a little violet shine.
  thinker: ['..CCCC.CCCC', '.C.c.CCC.c.C', '.C...C.C...C', '..CCC...CCC'],
};

/* ------------------------------------------------------------------ pets */
// 8×8 sprites placed at x=23, y=22. C main colour, c lighter, d darker, K eye/dark, W white, P pink, Y yellow, R red, O orange, B sky.
const PETS: Record<string, string[]> = {
  cat: ['........', '.C....C.', '.CC..CC.', '.CCCCCC.', '.CKCCKC.', '.CCPCCC.', '..CCCC.d', '.CC..CCd'],
  puppy: ['........', 'dd....dd', 'dCCCCCCd', '.CKCCKC.', '.CCCCCC.', '.CCKKCC.', '..CCCC..', '.CC..CC.'],
  bird: ['........', '...CCC..', '..CCKCY.', '.CCCCCYY', 'CCcCCCC.', '.CcccC..', '..CCCC..', '..Y..Y..'],
  robot: ['...Y....', '...K....', '.SSSSSS.', '.SBSSBS.', '.SSSSSS.', '..SKKS..', '.SSSSSS.', '.S....S.'],
  slime: ['........', '........', '...CC...', '..CcCC..', '.CCCCCC.', '.CKCCKC.', 'CCCCCCCC', 'CCCCCCCC'],
  dragon: ['.Y....Y.', '.CC..CC.', 'C.CCCC.C', 'CCCKCKCC', '.CCCCCC.', '..CYYC..', '.CCCCCC.', '.C....CC'],
  frog: ['........', '.CC..CC.', 'CWKCCWKC', 'CCCCCCCC', 'CRRRRRRC', '.CCCCCC.', '..C..C..', '.CC..CC.'],
  bunnypet: ['.C...C..', '.CP..CP.', '.CP..CP.', '.CCCCC..', 'CCKCKCC.', 'CCCPCCC.', '.CCCCC..', '.CC.CC..'],
  penguin: ['........', '..KKKK..', '.KKKKKK.', '.KWKKWK.', '.KWWWWK.', 'KKWOOWKK', '.KWWWWK.', '..O..O..'],
  fox: ['........', '.C....C.', '.CC..CC.', '.CCCCCC.', 'CWKCCKWC', '.WWKKWW.', '..WWWW.C', '.CC..CCC'],
  ghost: ['........', '..WWWW..', '.WWWWWW.', '.WKWWKW.', '.WWWWWW.', '.WWKKWW.', '.WWWWWW.', '.W.WW.W.'],
  phoenix: ['...R....', '..YCY...', 'Y.CKC..Y', 'YYCCCCYY', '.YYCCYY.', '..CYYC..', '..RYYR..', '...RR...'],
  butterfly: ['........', 'CC....CC', 'CcC..CcC', 'CCCKKCCC', '.CCKKCC.', 'CcC..CcC', 'CC....CC', '........'],
  pixelpet: ['..CCCC..', '.CCCCCC.', 'CGGGGGGC', 'CGKGGKGC', 'CGGKKGGC', 'CCCCCCCC', 'CYCYCYCC', '.CCCCCC.'],
  // 2026-12-07
  owl: ['.C....C.', '.CCCCCC.', 'CWWCCWWC', 'CWKCCKWC', 'CCCYYCCC', '.CccccC.', '.CccccC.', '..Y..Y..'],
  turtle: ['........', '........', '..dCCd..', '.dCdCdd.', 'dCCdCCdc', 'ddddddcK', '.c..c.cc', '.c..c...'],
  // 2026-12-09 Daily 5 (60 days): a wise owl in a tiny mortarboard and gold specs.
  sageowl: ['.dddddd.', 'dddddddY', '.CCCCCCY', 'CYYCCYYC', 'CYKCCKYC', 'CCCOOCCC', '.CccccC.', '..O..O..'],
  flipphone: ['......K.', '.CCCCCK.', '.CBBBBC.', '.CBBBBC.', '.CCCCCC.', '.CWCWCd.', '.CWCWCd.', '.CCCCCd.'],
};

/** A walking frame for a pet: its feet (bottom row) shuffle one pixel left or right. */
function petStep(rows: string[], step: number): string[] {
  const last = rows[rows.length - 1];
  const feet = step === 1 ? last.slice(1) + '.' : '.' + last.slice(0, -1);
  return [...rows.slice(0, -1), feet];
}

/* ------------------------------------------------------------------ faces */
type Spec = { eyes: [string, string]; brows?: 'angry' | 'sad' | 'one' | 'raised'; mouth: string; extra?: string[] };
// Same expressions as before, made distinct in pixels.
const FACES: Record<string, Spec> = {
  happy: { eyes: ['open', 'open'], mouth: 'smile' },
  grin: { eyes: ['squint', 'squint'], mouth: 'grin', brows: 'raised' },
  calm: { eyes: ['closed', 'closed'], mouth: 'soft' },
  sad: { eyes: ['open', 'open'], brows: 'sad', mouth: 'sad', extra: ['tear'] },
  angry: { eyes: ['open', 'open'], brows: 'angry', mouth: 'frown', extra: ['vein'] },
  surprised: { eyes: ['round', 'round'], brows: 'raised', mouth: 'o', extra: ['pop'] },
  sleepy: { eyes: ['half', 'half'], mouth: 'yawn', extra: ['zzz'] },
  wink: { eyes: ['open', 'happy'], mouth: 'smile', extra: ['blush'] },
  laugh: { eyes: ['happy', 'happy'], mouth: 'laugh', extra: ['blush'] },
  smirk: { eyes: ['open', 'squint'], brows: 'one', mouth: 'smirk' },
  determined: { eyes: ['squint', 'squint'], brows: 'angry', mouth: 'grit', extra: ['sweat'] },
  starstruck: { eyes: ['star', 'star'], mouth: 'grin', extra: ['blush'] },
  love: { eyes: ['heart', 'heart'], mouth: 'smile', extra: ['blush'] },
  dizzy: { eyes: ['dizzy', 'dizzy'], mouth: 'wavy' },
  cat: { eyes: ['happy', 'happy'], mouth: 'cat', extra: ['blush', 'whiskers'] },
  robot: { eyes: ['robot', 'robot'], mouth: 'robot' },
  fire: { eyes: ['fire', 'fire'], brows: 'angry', mouth: 'smirk' },
  sigma: { eyes: ['half', 'half'], mouth: 'smug' },
  sideeye: { eyes: ['side', 'side'], brows: 'one', mouth: 'side' },
  rizz: { eyes: ['squint', 'happy'], mouth: 'smirk', extra: ['blush', 'bling'] },
  bruh: { eyes: ['half', 'half'], brows: 'raised', mouth: 'flat', extra: ['drop'] },
  unbothered: { eyes: ['closed', 'closed'], brows: 'raised', mouth: 'smug' },
  nerd: { eyes: ['round', 'round'], mouth: 'buck', extra: ['blush'] },
  crylaugh: { eyes: ['happy', 'happy'], mouth: 'laugh', extra: ['tear', 'tear2'] },
  pleading: { eyes: ['puppy', 'puppy'], brows: 'sad', mouth: 'pout', extra: ['blush'] },
  dead: { eyes: ['x', 'x'], mouth: 'tongue' },
  maincharacter: { eyes: ['open', 'open'], brows: 'one', mouth: 'grin', extra: ['bling'] },
  cosmic: { eyes: ['cosmic', 'cosmic'], mouth: 'soft' },
  silly: { eyes: ['happy', 'open'], mouth: 'tongue', extra: ['blush'] },
  sparkle: { eyes: ['sparkle', 'sparkle'], mouth: 'soft', extra: ['bling'] },
  // 2026-12-07: heavy lids, dark stare, flat mouth. Nothing can distract you.
  lockedin: { eyes: ['focus', 'focus'], brows: 'angry', mouth: 'flat', extra: ['sweat'] },
  /** Only while sleeping in a room (not a wardrobe item). */
  asleep: { eyes: ['closed', 'closed'], mouth: 'soft' },
};
const MOOD_FACE: Record<number, string> = { 1: 'sad', 2: 'sleepy', 3: 'calm', 4: 'happy', 5: 'laugh' };

/** One eye; `x` is the left pixel of its 2-wide box, `inner` is which side faces the nose (+1 / -1). */
function drawEye(g: Grid, kind: string, x: number, inner: number, skinDark: string, lookLeft: boolean) {
  const ix = inner > 0 ? x + 1 : x; // pupil column (towards the nose)
  const ox = inner > 0 ? x : x + 1; // white column (towards the ear)
  switch (kind) {
    case 'happy':
      put(g, x - (inner > 0 ? 1 : 0), 10, EYE);
      put(g, x + (inner > 0 ? 0 : 1), 9, EYE);
      put(g, x + (inner > 0 ? 1 : 2), 10, EYE);
      return;
    case 'closed':
      rect(g, x, 10, 2, 1, EYE);
      return;
    case 'focus':
      rect(g, x, 9, 2, 1, skinDark);
      rect(g, x, 10, 2, 1, EYE);
      put(g, ix, 10, '#0b0806');
      return;
    case 'half':
      rect(g, x, 9, 2, 1, skinDark);
      put(g, ox, 10, WHITE);
      put(g, ix, 10, EYE);
      return;
    case 'squint':
      put(g, ox, 10, WHITE);
      put(g, ix, 10, EYE);
      rect(g, x, 9, 2, 1, EYE);
      return;
    case 'side': {
      // Both pupils track the head in world space before the whole sprite is mirrored.
      rect(g, x, 9, 2, 2, WHITE);
      rect(g, lookLeft ? x : x + 1, 9, 1, 2, EYE);
      return;
    }
    case 'round':
      rect(g, x, 8, 2, 3, WHITE);
      put(g, ix, 9, EYE);
      return;
    case 'star':
      put(g, x, 9, '#facc15');
      put(g, x + 1, 9, '#facc15');
      put(g, x, 10, '#facc15');
      put(g, x + 1, 10, '#fde68a');
      put(g, x + (inner > 0 ? -1 : 2), 9, '#fde047');
      return;
    case 'heart':
      put(g, x, 9, '#f43f5e');
      put(g, x + 1, 9, '#f43f5e');
      put(g, x, 10, '#e11d48');
      put(g, x + 1, 10, '#e11d48');
      return;
    case 'dizzy':
      rect(g, x, 9, 2, 2, WHITE);
      put(g, x, 9, EYE);
      put(g, x + 1, 10, EYE);
      return;
    case 'robot':
      rect(g, x, 9, 2, 2, '#22d3ee');
      put(g, x, 9, '#a5f3fc');
      return;
    case 'fire':
      put(g, ox, 9, '#fde047');
      put(g, ix, 9, '#f97316');
      put(g, ox, 10, '#f97316');
      put(g, ix, 10, '#ea580c');
      return;
    case 'x':
      put(g, x, 9, EYE);
      put(g, x + 1, 10, EYE);
      put(g, x + 1, 9, '#7f1d1d');
      put(g, x, 10, '#7f1d1d');
      return;
    case 'sparkle':
      put(g, ox, 9, WHITE);
      put(g, ix, 9, '#fde047');
      put(g, ox, 10, EYE);
      put(g, ix, 10, EYE);
      return;
    case 'puppy':
      rect(g, x, 9, 2, 2, EYE);
      put(g, ox, 9, WHITE);
      put(g, x + (inner > 0 ? 0 : 1), 11, '#7dd3fc');
      return;
    case 'cosmic':
      rect(g, x, 9, 2, 2, '#4c1d95');
      put(g, ix, 9, '#22d3ee');
      put(g, ox, 10, '#f0abfc');
      return;
    default:
      // open: white on the ear side, a dark pupil on the nose side, two pixels tall
      put(g, ox, 9, '#e1dfea');
      put(g, ox, 10, WHITE);
      put(g, ix, 9, EYE);
      put(g, ix, 10, '#48302c');
  }
}

function drawMouth(g: Grid, kind: string, lip: string) {
  const D = '#3b1a14';
  const T = '#e2626f';
  const p = (pts: Array<[number, number]>, c: string) => pts.forEach(([x, y]) => put(g, x, y, c));
  switch (kind) {
    case 'grin':
      rect(g, 14, 12, 4, 1, WHITE);
      rect(g, 15, 13, 2, 1, D);
      return;
    case 'laugh':
      rect(g, 14, 12, 4, 1, D);
      p([[14, 13], [17, 13]], D);
      rect(g, 15, 13, 2, 1, T);
      return;
    case 'soft':
      rect(g, 15, 13, 2, 1, D);
      return;
    case 'sad':
    case 'frown':
      p([[14, 13], [15, 12], [16, 12], [17, 13]], D);
      return;
    case 'o':
      rect(g, 15, 12, 2, 2, D);
      return;
    case 'yawn':
      rect(g, 15, 12, 2, 2, D);
      put(g, 15, 13, T);
      return;
    case 'smirk':
      p([[15, 13], [16, 13], [17, 12]], D);
      return;
    case 'smug':
      p([[14, 13], [15, 13], [16, 13], [17, 12]], D);
      put(g, 18, 12, shadeOf(lip));
      return;
    case 'side':
      p([[16, 13], [17, 13]], D);
      return;
    case 'cat':
      p([[14, 12], [15, 13], [16, 12], [17, 13]], D);
      return;
    case 'wavy':
      p([[14, 13], [15, 12], [16, 13], [17, 12]], D);
      return;
    case 'robot':
      rect(g, 14, 12, 4, 1, '#0f172a');
      p([[15, 12], [16, 12]], '#22d3ee');
      return;
    case 'grit':
      rect(g, 14, 12, 4, 2, WHITE);
      p([[15, 12], [16, 13]], D);
      return;
    case 'small':
      put(g, 15, 13, D);
      return;
    case 'flat':
      rect(g, 14, 13, 4, 1, D);
      return;
    case 'buck':
      rect(g, 14, 12, 4, 1, D);
      p([[15, 13], [16, 13]], WHITE);
      return;
    case 'pout':
      rect(g, 15, 13, 2, 1, lip);
      return;
    case 'tongue':
      rect(g, 14, 12, 4, 1, D);
      p([[16, 13], [17, 13]], T);
      return;
    default:
      // smile
      p([[14, 12], [15, 13], [16, 13], [17, 12]], D);
  }
}
function shadeOf(c: string) {
  return shade(c, -0.25);
}

/* ------------------------------------------------------------------ outfits */
interface OutfitLook {
  /** 'none' = a tank top: bare arms from the shoulder. */
  sleeves: 'short' | 'long' | 'none';
  pants: string;
  boots: string;
  /** Coat tails over the legs (robes, lab coats…). */
  coat?: number;
  cape?: string;
  /** A wide, flowing cape that shows on both sides of the body (with stars on it). */
  capeWide?: boolean;
}

function outfitLook(item: AvatarItem): OutfitLook {
  const c1 = item.c1 ?? '#64748b';
  const c2 = item.c2 ?? shade(c1, -0.3);
  const s = item.style;
  const base: OutfitLook = { sleeves: 'long', pants: '#3f4a5c', boots: '#4a3426' };
  if (['tee', 'graphic', 'babytee', 'chaintee', 'hawaii', 'jersey', 'meshjersey', 'overalls', 'num67', 'rasta', 'duck', 'pizza'].includes(s)) base.sleeves = 'short';
  if (s === 'suit' || s === 'ninja' || s === 'track') base.pants = c1;
  if (s === 'ninja') base.boots = '#111827';
  if (s === 'overalls') base.pants = c1;
  if (s === 'space') Object.assign(base, { pants: '#e2e8f0', boots: '#94a3b8' });
  if (s === 'armor' || s === 'dragonarmor') Object.assign(base, { pants: c2 === '#facc15' ? '#3f1d1d' : '#64748b', boots: '#334155' });
  if (s === 'hero') Object.assign(base, { pants: c1, boots: c2, cape: c2 });
  if (['robe', 'lab', 'chef', 'pirate', 'trench'].includes(s)) base.coat = s === 'robe' ? 5 : 3;
  if (s === 'trench') Object.assign(base, { pants: '#334155', boots: '#3b2a1e' });
  if (s === 'robe') base.cape = shade(c1, -0.25);
  // 2026-12-02 style drop
  if (s === 'tank' || s === 'bball') base.sleeves = 'none';
  if (s === 'polo' || s === 'kit') base.sleeves = 'short';
  if (s === 'kit') Object.assign(base, { pants: c2, boots: '#111827' });
  if (s === 'bball') Object.assign(base, { pants: c1, boots: '#f8fafc' });
  if (s === 'tux' || s === 'goldtux') Object.assign(base, { pants: c1 === '#eab308' ? '#a16207' : c1, boots: '#111827' });
  if (s === 'raincoat') Object.assign(base, { coat: 3, boots: '#1e40af' });
  if (s === 'wizardrobe') Object.assign(base, { coat: 5, boots: '#312e81' });
  if (s === 'racer') Object.assign(base, { pants: c1, boots: '#111827' });
  if (s === 'ski') Object.assign(base, { pants: c2, boots: '#f8fafc' });
  if (s === 'samurai') Object.assign(base, { pants: '#292524', boots: '#1c1917' });
  if (s === 'mecha') Object.assign(base, { pants: '#94a3b8', boots: '#334155' });
  if (s === 'neonjacket') Object.assign(base, { pants: '#111827', boots: '#0f172a' });
  if (s === 'comet') Object.assign(base, { pants: '#0f172a', boots: '#38bdf8', cape: c1, capeWide: true });
  return base;
}

/** Base fabric stays the same when turning away, even if a print covers most of the front. */
function fabricColor(item: AvatarItem): string {
  if (item.style === 'chromepuffer') return '#cbd5e1';
  if (item.style === 'holo') return '#c4b5fd';
  return item.c1 ?? (item.style === 'galaxyhoodie' ? '#312e81' : '#64748b');
}

function drawOutfit(g: Grid, item: AvatarItem, skin: string, look: OutfitLook, fromBack = false) {
  const s = item.style;
  const c1 = fabricColor(item);
  let c2 = item.c2 ?? shade(c1, -0.3);
  if (s === 'chromepuffer') c2 = '#a5b4fc';
  if (s === 'holo') c2 = '#7dd3fc';
  const dark = tone(c1, '#1b1530', 0.26);
  const fold = tone(c1, '#1b1530', 0.14);
  const light = shade(c1, 0.25);
  const skinShade = shade(skin, -0.14);

  // torso (x13–18) with the right column shaded; arms at x11–12 and x19–20
  rect(g, 13, 15, 6, 8, c1);
  rect(g, 18, 15, 1, 8, dark);
  rect(g, 13, 16, 1, 4, light);
  rect(g, 13, 22, 5, 1, fold);
  put(g, 17, 21, fold);
  const sleeveRows = look.sleeves === 'long' ? 6 : look.sleeves === 'short' ? 3 : 0;
  const sleeve = s === 'varsity' ? c2 : c1;
  // Shoulders taper at the neck. Each arm keeps a lit outer edge and a darker inside seam.
  rect(g, 11, 15, 2, 8, skin);
  rect(g, 12, 16, 1, 7, skinShade);
  rect(g, 19, 15, 2, 8, skinShade);
  rect(g, 19, 16, 1, 7, shade(skin, -0.27));
  put(g, 12, 21, skin);
  put(g, 19, 21, skinShade);
  if (sleeveRows) {
    const seam = tone(sleeve, '#1b1530', 0.23);
    rect(g, 11, 15, 2, sleeveRows, sleeve);
    rect(g, 19, 15, 2, sleeveRows, shade(sleeve, -0.09));
    rect(g, 19, 16, 1, sleeveRows - 1, seam);
    rect(g, 12, 17, 1, sleeveRows - 2, seam);
    put(g, 11, 16, shade(sleeve, 0.3));
    put(g, 11, 14 + sleeveRows, shade(sleeve, -0.08));
    put(g, 20, 14 + sleeveRows, seam);
  }
  g[15][11] = g[15][20] = null;
  if (fromBack) {
    rect(g, 13, 15, 6, 1, dark);
    rect(g, 14, 16, 4, 1, fold);
    rect(g, 17, 17, 1, 2, fold);
    put(g, 14, 21, fold);
    return;
  }

  const p = (pts: Array<[number, number]>, c: string) => pts.forEach(([x, y]) => put(g, x, y, c));
  switch (s) {
    case 'num67': {
      // A big "67" across the chest.
      p([[15, 15], [16, 15]], skin);
      const ink = c2;
      p([[13, 17], [14, 17], [15, 17], [13, 18], [13, 19], [14, 19], [15, 19], [13, 20], [15, 20], [13, 21], [14, 21], [15, 21]], ink);
      p([[16, 17], [17, 17], [18, 17], [18, 18], [18, 19], [17, 20], [17, 21]], ink);
      break;
    }
    case 'rasta':
      rect(g, 13, 15, 6, 3, '#16a34a');
      rect(g, 13, 18, 6, 2, '#facc15');
      rect(g, 13, 20, 6, 3, '#dc2626');
      rect(g, 18, 15, 1, 8, '#00000033');
      rect(g, 11, 15, 2, 2, '#16a34a');
      rect(g, 19, 15, 2, 2, '#15803d');
      p([[15, 15], [16, 15]], skin);
      break;
    case 'duck':
      p([[15, 15], [16, 15]], skin);
      p([[16, 17], [17, 17], [16, 18], [17, 18]], '#facc15');
      put(g, 17, 17, '#1b1512');
      put(g, 18, 18, '#f97316');
      p([[13, 19], [14, 19], [15, 19], [16, 19], [17, 19], [14, 20], [15, 20], [16, 20]], '#facc15');
      break;
    case 'pizza':
      p([[15, 15], [16, 15]], skin);
      p([[13, 17], [14, 17], [15, 17], [16, 17], [17, 17], [18, 17]], '#b45309');
      p([[14, 18], [15, 18], [16, 18], [17, 18], [15, 19], [16, 19], [15, 20], [16, 20]], '#fbbf24');
      p([[15, 18], [16, 20]], '#dc2626');
      break;
    case 'tee':
    case 'graphic':
    case 'babytee':
    case 'chaintee':
    case 'jersey':
    case 'meshjersey':
      p([[15, 15], [16, 15]], skinShade);
      p([[14, 15], [17, 15]], dark);
      rect(g, 15, 16, 2, 1, s === 'jersey' || s === 'meshjersey' ? c2 : fold);
      if (s === 'graphic') {
        p([[14, 18], [17, 18]], '#1b1512');
        p([[14, 20], [15, 21], [16, 21], [17, 20]], '#1b1512');
      }
      if (s === 'babytee') p([[15, 18], [16, 19], [15, 19], [14, 19], [15, 20]], '#e0e7ff');
      if (s === 'chaintee') p([[13, 16], [14, 17], [15, 18], [16, 18], [17, 17], [18, 16]], '#e2e8f0');
      if (s === 'jersey' || s === 'meshjersey') {
        p([[13, 18], [14, 18], [13, 19], [14, 20], [13, 20]], c2);
        p([[16, 18], [17, 18], [16, 19], [17, 19], [16, 20], [17, 20]], c2);
        rect(g, 11, 16, 2, 1, c2);
        rect(g, 19, 16, 2, 1, c2);
      }
      break;
    case 'hoodie':
    case 'flame':
    case 'galaxyhoodie':
    case 'holo':
      rect(g, 13, 15, 6, 1, c2);
      p([[14, 16], [14, 17], [17, 16], [17, 17]], WHITE);
      rect(g, 14, 20, 4, 2, shade(c1, -0.12));
      if (s === 'flame') {
        p([[13, 22], [14, 21], [15, 20], [16, 22], [17, 21], [18, 22]], '#f97316');
        p([[14, 22], [15, 21], [17, 22]], '#facc15');
      }
      if (s === 'galaxyhoodie') p([[13, 18], [17, 17], [18, 20], [14, 21], [16, 19]], WHITE);
      if (s === 'holo') for (let x = 13; x < 19; x++) put(g, x, 17 + (x % 3), ['#f0abfc', '#7dd3fc', '#fde68a'][x % 3]);
      break;
    case 'bomber':
    case 'denim':
    case 'leather':
    case 'puffer':
    case 'chromepuffer':
    case 'varsity':
    case 'track':
      rect(g, 15, 15, 2, 8, s === 'leather' || s === 'track' ? c2 : s === 'varsity' ? WHITE : '#e2e8f0');
      if (s === 'track') {
        rect(g, 11, 15, 1, 6, WHITE);
        rect(g, 20, 15, 1, 6, WHITE);
      }
      if (s === 'puffer' || s === 'chromepuffer') {
        for (const y of [17, 19, 21]) {
          rect(g, 13, y, 2, 1, c2);
          rect(g, 17, y, 2, 1, c2);
        }
      }
      if (s === 'bomber') p([[13, 15], [18, 15]], c2);
      if (s === 'varsity') p([[13, 18], [14, 18], [13, 19]], c2);
      break;
    case 'suit':
      rect(g, 14, 15, 4, 5, WHITE);
      p([[15, 16], [16, 16], [15, 17], [16, 17], [15, 18], [16, 18]], c2);
      p([[14, 15], [17, 15]], c1);
      break;
    case 'ninja':
      rect(g, 13, 20, 6, 1, c2);
      p([[15, 15], [16, 16], [15, 17]], shade(c1, 0.15));
      break;
    case 'space':
      rect(g, 14, 17, 4, 4, '#e2e8f0');
      p([[14, 18], [16, 18], [17, 19]], '#ef4444');
      p([[15, 18], [14, 19]], '#22d3ee');
      break;
    case 'armor':
    case 'dragonarmor':
      for (const y of [17, 20]) rect(g, 13, y, 6, 1, c2);
      rect(g, 10, 15, 3, 2, c2);
      rect(g, 19, 15, 3, 2, shade(c2, -0.15));
      if (s === 'dragonarmor') p([[14, 18], [16, 19], [17, 18], [14, 21], [17, 21]], '#facc15');
      else p([[15, 18], [16, 18], [15, 19], [16, 19]], '#facc15');
      break;
    case 'robe':
    case 'pirate':
    case 'lab':
    case 'chef':
      rect(g, 15, 15, 2, 8, s === 'lab' ? '#e2e8f0' : c2);
      if (s === 'chef') p([[14, 17], [17, 17], [14, 19], [17, 19], [14, 21], [17, 21]], c2);
      if (s === 'lab') p([[14, 18], [14, 19]], c2);
      if (s === 'robe') rect(g, 13, 15, 6, 1, '#facc15');
      break;
    case 'trench':
      // Double-breasted trench coat: open collar, lapels, two rows of buttons and a belt.
      p([[15, 15], [16, 15]], skin);
      p([[14, 15], [17, 15], [14, 16], [17, 16], [15, 16], [16, 16]], shade(c1, 0.18));
      p([[14, 17], [17, 17], [14, 18], [17, 18]], c2);
      rect(g, 13, 20, 6, 1, c2);
      put(g, 15, 20, '#facc15');
      break;
    case 'stripes':
      for (const y of [16, 18, 20, 22]) rect(g, 13, y, 6, 1, c2);
      for (const y of [16, 18, 20]) {
        rect(g, 11, y, 2, 1, c2);
        rect(g, 19, y, 2, 1, c2);
      }
      break;
    case 'flannel':
      for (let y = 15; y < 23; y++) for (let x = 11; x < 21; x++) if ((x + y) % 3 === 0 && g[y][x] !== skin && g[y][x] !== shade(skin, -0.12)) put(g, x, y, c2);
      break;
    case 'hawaii':
      p([[14, 17], [17, 16], [15, 19], [18, 20], [13, 21], [16, 22]], c2);
      p([[15, 15], [16, 15]], skin);
      break;
    case 'overalls':
      rect(g, 13, 15, 6, 2, WHITE);
      rect(g, 14, 17, 4, 6, c1);
      p([[14, 15], [14, 16], [17, 15], [17, 16]], c1);
      p([[14, 17], [17, 17]], c2);
      rect(g, 11, 15, 2, 2, WHITE);
      rect(g, 19, 15, 2, 2, WHITE);
      break;
    case 'hero':
      p([[15, 17], [16, 17], [14, 18], [17, 18], [15, 19], [16, 19]], c2);
      rect(g, 13, 21, 6, 1, '#facc15');
      break;
    // ---------------------------------------------------------- 2026-12-02 style drop
    case 'tank':
    case 'bball':
      // Scoop neck and thin straps, so it clearly reads as a tank top.
      p([[14, 15], [15, 15], [16, 15], [17, 15], [15, 16], [16, 16]], skin);
      if (s === 'tank') p([[13, 16], [18, 16]], c2);
      else {
        // Trim round the neck and arm holes, and a big number 1.
        p([[13, 15], [18, 15], [14, 16], [17, 16]], c2);
        p([[15, 17], [16, 17], [16, 18], [16, 19], [16, 20], [15, 21], [16, 21], [17, 21]], c2);
        rect(g, 13, 22, 6, 1, c2);
      }
      break;
    case 'polo':
      // Collar points, a button placket and a tiny chest logo.
      p([[14, 15], [17, 15]], c2);
      p([[15, 15], [16, 15]], skin);
      p([[15, 16], [15, 17]], shade(c1, -0.3));
      put(g, 16, 16, c2);
      put(g, 17, 18, c2);
      rect(g, 11, 16, 2, 1, shade(c1, -0.2));
      rect(g, 19, 16, 2, 1, shade(c1, -0.3));
      break;
    case 'kit':
      p([[15, 15], [16, 15]], skin);
      rect(g, 15, 16, 2, 7, c2);
      rect(g, 11, 16, 2, 1, c2);
      rect(g, 19, 16, 2, 1, c2);
      put(g, 14, 18, c2);
      break;
    case 'raincoat':
      // Big buttons and a darker hood rim at the collar.
      rect(g, 13, 15, 6, 1, c2);
      rect(g, 15, 16, 1, 7, c2);
      p([[16, 17], [16, 19], [16, 21]], '#1f2937');
      p([[13, 20], [14, 20]], shade(c1, -0.15));
      break;
    case 'cardigan':
      // Open front showing a tee underneath, with buttons down one side.
      rect(g, 15, 15, 2, 8, '#f1f5f9');
      p([[14, 17], [14, 19], [14, 21]], c2);
      rect(g, 13, 22, 2, 1, shade(c1, -0.2));
      rect(g, 17, 22, 2, 1, shade(c1, -0.3));
      break;
    case 'camo': {
      const c3 = '#8a8a5c';
      const blots: Array<[number, number, string]> = [
        [13, 16, c2], [14, 16, c2], [17, 15, c3], [16, 18, c2], [17, 18, c2], [13, 19, c3], [14, 20, c3], [17, 21, c2], [18, 21, c2], [15, 22, c3],
        [11, 16, c3], [12, 18, c2], [19, 17, c2], [20, 19, c3],
      ];
      blots.forEach(([x, y, c]) => put(g, x, y, c));
      rect(g, 15, 15, 2, 1, '#1f2937');
      break;
    }
    case 'ski':
      // Colour-blocked: bright top, dark bottom, a white stripe between and a high collar.
      rect(g, 13, 19, 6, 4, c2);
      rect(g, 13, 18, 6, 1, WHITE);
      rect(g, 11, 18, 2, 1, WHITE);
      rect(g, 19, 18, 2, 1, WHITE);
      rect(g, 11, 19, 2, 2, c2);
      rect(g, 19, 19, 2, 2, shade(c2, -0.15));
      rect(g, 14, 15, 4, 1, shade(c1, -0.25));
      rect(g, 15, 16, 1, 7, '#e2e8f0');
      break;
    case 'tux':
    case 'goldtux':
      // White shirt, a bow tie and satin lapels.
      rect(g, 15, 15, 2, 6, s === 'goldtux' ? '#111827' : WHITE);
      p([[14, 16], [17, 16], [15, 16], [16, 16]], s === 'goldtux' ? '#dc2626' : c2);
      p([[14, 15], [17, 15], [14, 17], [17, 17]], shade(c1, s === 'goldtux' ? 0.35 : 0.25));
      if (s === 'goldtux') p([[13, 19], [18, 18], [11, 17], [20, 20]], '#fff7d6');
      else p([[15, 18], [15, 20]], '#1f2937');
      break;
    case 'racer':
      // Racing overalls: white side stripes, a collar and a patch on the chest.
      rect(g, 13, 15, 1, 8, c2);
      rect(g, 11, 15, 1, 6, c2);
      rect(g, 20, 15, 1, 6, shade(c2, -0.2));
      rect(g, 14, 15, 4, 1, '#111827');
      p([[16, 17], [17, 17]], '#facc15');
      put(g, 17, 18, '#ef4444');
      rect(g, 13, 22, 6, 1, '#111827');
      break;
    case 'samurai':
      // Laced plates in rows, big shoulder guards and a gold crest.
      for (const y of [16, 18, 20, 22]) rect(g, 13, y, 6, 1, c2);
      rect(g, 10, 15, 3, 3, c2);
      rect(g, 19, 15, 3, 3, shade(c2, -0.15));
      p([[10, 16], [12, 16], [19, 16], [21, 16]], c1);
      p([[15, 17], [16, 17]], '#facc15');
      break;
    case 'wizardrobe':
      rect(g, 15, 15, 2, 8, c2);
      p([[13, 17], [18, 19], [14, 21], [17, 16], [11, 19], [20, 17]], '#fde68a');
      rect(g, 13, 20, 6, 1, shade(c1, -0.35));
      break;
    case 'neonjacket':
      // Dark jacket with glowing piping that pops at night.
      rect(g, 15, 15, 1, 8, c2);
      rect(g, 11, 20, 2, 1, c2);
      rect(g, 19, 20, 2, 1, c2);
      p([[13, 15], [18, 15]], '#f0abfc');
      p([[13, 18], [14, 18]], '#f0abfc');
      break;
    case 'mecha':
      // Metal plates, dark joints and a glowing core in the chest.
      rect(g, 13, 19, 6, 1, '#64748b');
      rect(g, 10, 15, 3, 2, '#94a3b8');
      rect(g, 19, 15, 3, 2, '#64748b');
      rect(g, 11, 18, 2, 1, '#475569');
      rect(g, 19, 18, 2, 1, '#334155');
      rect(g, 15, 16, 2, 2, c2);
      put(g, 15, 16, '#e0f2fe');
      p([[14, 16], [17, 16], [15, 15], [16, 15], [14, 17], [17, 17], [15, 18], [16, 18]], '#475569');
      rect(g, 13, 21, 6, 1, '#475569');
      put(g, 14, 21, c2);
      put(g, 17, 21, c2);
      break;
    case 'comet':
      p([[15, 15], [16, 15]], skin);
      p([[14, 17], [15, 18], [16, 18], [17, 17], [15, 19], [16, 19]], c2);
      put(g, 15, 17, WHITE);
      rect(g, 13, 21, 6, 1, '#facc15');
      break;
    default:
      p([[15, 15], [16, 15]], skin);
  }
}

/* ------------------------------------------------------------------ compose */
function drawHands(g: Grid, item: AvatarItem) {
  const c1 = item.c1 ?? '#111827';
  const c2 = item.c2 ?? shade(c1, 0.4);
  switch (item.style) {
    case 'watch':
      // A chunky watch you can actually see: strap round the wrist, a bright 2-pixel face sticking out.
      put(g, 11, 19, c1);
      put(g, 12, 19, c1);
      put(g, 10, 20, c1);
      put(g, 11, 20, c2);
      put(g, 12, 20, shade(c2, 0.25));
      put(g, 11, 21, c1);
      break;
    case 'bracelet':
      put(g, 11, 20, c1);
      put(g, 12, 20, c2);
      put(g, 20, 20, c1);
      break;
    case 'bands':
      put(g, 11, 20, c1);
      put(g, 12, 20, c2);
      put(g, 19, 20, c2);
      put(g, 20, 20, c1);
      break;
    case 'gloves':
      rect(g, 11, 20, 2, 1, c2);
      rect(g, 19, 20, 2, 1, c2);
      rect(g, 11, 21, 2, 2, c1);
      rect(g, 19, 21, 2, 2, shade(c1, -0.15));
      break;
    case 'wraps':
      // Training wraps round the wrists and hands, a coloured stripe on each.
      rect(g, 11, 20, 2, 2, c1);
      rect(g, 19, 20, 2, 2, shade(c1, -0.12));
      put(g, 11, 20, c2);
      put(g, 20, 20, c2);
      break;
    case 'boxing':
      rect(g, 11, 20, 2, 1, c2);
      rect(g, 19, 20, 2, 1, c2);
      rect(g, 10, 21, 3, 3, c1);
      rect(g, 19, 21, 3, 3, shade(c1, -0.15));
      put(g, 10, 21, shade(c1, 0.35));
      put(g, 19, 21, shade(c1, 0.25));
      break;
  }
}

/* ------------------------------------------------------------------ shoes */
/**
 * Shoes (2026-12-03), seen from the front like the rest of the character. Each pattern is the
 * LEFT foot, 4 wide and 2 tall (upper, sole), with column 0 on the outside; the right foot is the
 * mirror image, a shade darker like the outfit boots. `cuff` rows (3 wide, over the shin, inner
 * side first) go up the leg for high-tops and boots, and `side` pixels stick out on the outside
 * (wings, flames). Letters: U upper, u upper dark, H shine, A accent (c2), a light accent,
 * W white sole, w grey sole, K dark sole, k skin, Y yellow, O orange, R red.
 */
interface ShoeArt {
  rows: [string, string];
  cuff?: string[];
  /** [dx outside the foot (1 = next to it), dy from the upper row, letter]. */
  side?: Array<[number, number, string]>;
}
const SHOES: Record<string, ShoeArt> = {
  sneaker: { rows: ['UAAU', 'WWWW'] },
  runner: { rows: ['UWUU', 'AAAA'] },
  slides: { cuff: ['kkk'], rows: ['UAUU', 'wwww'] },
  checker: { rows: ['UWUW', 'WWWW'] },
  rain: { cuff: ['HUU', 'UUU'], rows: ['UUUU', 'uuuu'] },
  boot: { cuff: ['UUU'], rows: ['UAUU', 'KKKK'] },
  loafer: { rows: ['UHUU', 'KKKK'] },
  hightop: { cuff: ['AUU'], rows: ['UAAU', 'WWWW'] },
  chelsea: { cuff: ['UAU'], rows: ['UUHU', 'KKKK'] },
  snow: { cuff: ['AAA', 'UUU'], rows: ['UUUU', 'KKKK'] },
  glow: { rows: ['UAUU', 'aaaa'] },
  moon: { cuff: ['UUU', 'UAU'], rows: ['HUUU', 'uuuu'] },
  lava: { cuff: ['UUU'], rows: ['UOUR', 'OYOY'] },
  wings: { rows: ['UAAU', 'AAAA'], side: [[1, -1, 'W'], [2, -2, 'W'], [2, -1, 'w']] },
  galaxy: { cuff: ['UYU'], rows: ['UUAY', 'aaaa'] },
  flame: { cuff: ['OUU'], rows: ['YOUU', 'KKKK'], side: [[1, -1, 'O'], [1, 0, 'Y']] },
  // 2026-12-07
  cleats: { rows: ['UAAU', 'KwKw'] },
  hover: { cuff: ['UAU', 'UUU'], rows: ['HUUA', 'aAaA'], side: [[1, 1, 'A'], [2, 1, 'a']] },
};

/** Outfit boots have a light on the toe and a dark sole on every step. */
function drawBoot(g: Grid, bx: number, y: number, boot: string, left: boolean) {
  rect(g, bx, y, 4, 1, boot);
  put(g, bx + (left ? 0 : 3), y, tone(boot, '#ffdeae', 0.26));
  rect(g, bx, y + 1, 4, 1, tone(boot, '#140f1d', 0.48));
}

/**
 * Draws one shoe with its sole's left edge at (bx, y). `top` is the highest row a cuff may reach
 * (just under the hips), so a tall boot never runs up into the shirt.
 */
function drawShoe(g: Grid, item: AvatarItem, bx: number, y: number, left: boolean, top: number, skin: string) {
  const art = SHOES[item.style];
  if (!art) return;
  const dim = left ? 0 : -0.12;
  const c1 = item.c1 ?? '#1f2937';
  const c2 = item.c2 ?? '#f8fafc';
  const pal: Record<string, string> = {
    U: c1, u: shade(c1, -0.22), H: shade(c1, 0.4), A: c2, a: shade(c2, 0.35),
    W: '#f1f5f9', w: '#cbd5e1', K: '#231a15', k: skin, Y: '#fde047', O: '#f97316', R: '#ef4444',
  };
  const col = (ch: string) => (pal[ch] ? shade(pal[ch], dim) : null);
  // Column i of a pattern, counted from the outside of the foot.
  const X = (i: number) => (left ? bx + i : bx + 3 - i);
  art.rows.forEach((row, r) => [...row].forEach((ch, i) => put(g, X(i), y + r, col(ch))));
  // The shin sits on the inner three columns of the sole (see the leg code in compose).
  (art.cuff ?? []).forEach((row, n) => {
    const cy = y - (art.cuff!.length - n);
    if (cy < top) return;
    [...row].forEach((ch, i) => put(g, X(i + 1), cy, col(ch)));
  });
  for (const [dx, dy, ch] of art.side ?? []) put(g, left ? bx - dx : bx + 3 + dx, y + dy, col(ch));
}

/** How the character is posed in a room (2026-11-24): standing, sitting on a seat or asleep in bed. */
export interface Pose {
  pose: 'stand' | 'sit' | 'sleep';
  /** A face shown for a moment (a reaction), on top of the chosen expression. */
  face?: string;
  /** Duvet colour when asleep. */
  blanket?: string;
  /**
   * Seen from behind (2026-12-06): sitting at the desk, facing the computer. The face is hidden,
   * the back of the head is hair, the outfit is its plain back, and a cape hangs in front.
   */
  back?: boolean;
  /** Seen from the side, facing right (2026-12-06): half-way round on a swivel chair. Sitting only. */
  side?: boolean;
}

/**
 * One animation frame of the character (2026-11-27 animation overhaul). The sprite is drawn in
 * layers (hair behind, cape, legs, torso, arms, head, raised arms) and each layer can move by
 * whole pixels, so walking, running, jumping and gestures keep the same proportions as the
 * still picture. All numbers are sprite pixels; +y is down.
 */
/**
 * 'type' / 'typeUp' (2026-12-06) are for the back view at the desk: the forearm reaches forward to
 * the keyboard, so from behind only the upper arm shows, and a key press lifts the elbow a pixel.
 * 'scratch' is a hand up at the back of the head.
 */
export type ArmPose = 'down' | 'fwd' | 'back' | 'up' | 'wave' | 'out' | 'bentF' | 'bentB' | 'clap' | 'type' | 'typeUp' | 'scratch';
export interface LegPose {
  /** How far the boot is lifted off the floor. */
  lift?: number;
  /** Sideways step (a stride). */
  dx?: number;
}
export interface Rig {
  /** Torso, arms and head move down (+) or up (−); the legs stretch or bend to stay attached. */
  body?: number;
  /** The head on top of that (a nod), and sideways (a lean). */
  head?: number;
  headX?: number;
  legs?: [LegPose, LegPose];
  arms?: [ArmPose, ArmPose];
  /** Both eyes drawn as this kind (a blink is 'closed'). */
  eyes?: string;
  /** Leave the pet out (it is drawn on the floor on its own while the character jumps). */
  noPet?: boolean;
  /** Animator only (char/anim.ts): sitting or standing, and front or back, for this frame. */
  seat?: boolean;
  view?: 'front' | 'back' | 'side';
}

/** The old two walking frames (1 / 2) as a rig: one boot lifts a pixel. */
function stepRig(step: number): Rig {
  if (step === 1) return { legs: [{ lift: 1 }, {}] };
  if (step === 2) return { legs: [{}, { lift: 1 }] };
  return {};
}

/**
 * The back of the head (2026-12-06, sitting at the desk): hair down to the nape for any haircut,
 * a strip of neck below it, and the ears just showing at the sides. Bald or buzzed heads are skin.
 */
function drawBackOfHead(head: Grid, style: string | undefined, hair: string, skin: string, skinDark: string) {
  const rows = style ? HAIR[style] ?? [] : [];
  const bald = !style || style === 'bald' || rows.length === 0;
  const short = style === 'buzz';
  const fill = bald ? skin : short ? tone(hair, '#160f23', 0.42) : hair;
  const shadow = bald ? skinDark : tone(fill, '#160f23', 0.35);
  // Where the hair stops: buzz cuts and bald heads show more neck.
  const nape = bald ? 15 : short ? 13 : 14;
  rect(head, 11, 6, 10, nape - 6, fill);
  rect(head, 20, 7, 1, nape - 7, shadow);
  rect(head, 11, nape, 10, 15 - nape, skinDark);
  if (!bald) {
    // Let the hair taper into the neck. A single rim catches the light behind the left ear.
    rect(head, 11, 7, 1, 3, tone(fill, '#ffdeae', 0.14));
    rect(head, 19, 9, 1, nape - 9, shadow);
    rect(head, 11, nape - 2, 10, 2, shadow);
    rect(head, 13, nape - 2, 4, 1, fill);
    for (const x of [11, 12, 19, 20]) put(head, x, nape - 1, skinDark);
  }
}

/** Copies the painted pixels of `src` onto `dst`, moved by dx / dy. */
function blit(dst: Grid, src: Grid, dx = 0, dy = 0) {
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const c = src[y][x];
      if (c) put(dst, x + dx, y + dy, c);
    }
}

/**
 * Lifts one arm (rows 16–23 including gloves) out of the torso layer. `c` counts columns
 * outwards from the body (0 = next to the torso), `r` rows down from the shoulder, so the same
 * pose code works for both arms.
 */
function takeArm(t: Grid, left: boolean): Array<{ c: number; r: number; col: string }> {
  const out: Array<{ c: number; r: number; col: string }> = [];
  for (let y = 16; y <= 23; y++)
    for (let x = 0; x < N; x++) {
      const c = left ? 12 - x : x - 19;
      if (c < 0 || c > 2) continue;
      const col = t[y][x];
      if (!col) continue;
      out.push({ c, r: y - 16, col });
      t[y][x] = null;
    }
  return out;
}

/** Puts an arm back in its pose. Raised arms are returned separately: they go over the head. */
function placeArm(lo: Grid, hi: Grid, cells: Array<{ c: number; r: number; col: string }>, left: boolean, pose: ArmPose, dy: number) {
  const X = (c: number) => (left ? 12 - c : 19 + c);
  const sleeve = cells.find((p) => p.r === 0 && p.c === 0)?.col ?? cells[0]?.col;
  for (const p of cells) {
    let { c, r } = p;
    switch (pose) {
      case 'fwd':
        // Swinging towards you: the lower arm drops a pixel, so the arm looks longer.
        if (r >= 2) {
          if (r === 2) put(lo, X(c), 16 + 2 + dy, p.col);
          r += 1;
        }
        break;
      case 'back':
        // Swinging away: a pixel shorter.
        if (r === 1) continue;
        if (r >= 2) r -= 1;
        break;
      case 'clap':
      case 'bentF': {
        // Fold the wrist up across the chest. On the clap's contact frame the
        // elbows come in one pixel, bringing the two palms together at x15–16.
        const inward = pose === 'clap' ? 1 : 0;
        if (r === 4) { c -= 1; r = 3; }
        else if (r >= 5) { c -= 2; r = 7 - r; }
        if (p.r >= 2) c -= inward;
        break;
      }
      case 'bentB': {
        // The elbow swings behind the body, but the fist stays next to the hip.
        if (r === 2 || r === 3) c += 1;
        if (r >= 4) r -= 1;
        break;
      }
      case 'up':
      case 'wave': {
        // Raised: the arm goes up and out in a diagonal (a "hooray" V), hand on top, clear of the head.
        const o = 1 + Math.floor(r * (pose === 'wave' ? 0.8 : 0.6));
        put(hi, X(c + o), 15 - r + dy, p.col);
        continue;
      }
      case 'type':
      case 'typeUp': {
        // Hands on the keyboard (seen from behind): the forearm goes forward out of sight, the
        // elbow sits a pixel out from the body, and a key press lifts it one more pixel.
        const up = pose === 'typeUp' ? 1 : 0;
        if (r > 3 - up) continue;
        if (r >= 2) c += 1;
        put(lo, X(c), 16 + r + dy, p.col);
        continue;
      }
      case 'scratch': {
        // A connected arc from the shoulder to the back of the head. Finish with the
        // gloved fingers, even when a glove extends an extra row past the wrist.
        const o = Math.max(0, Math.min(r, 2, 6 - r));
        put(hi, X(c + o), 16 - Math.max(0, r - 1) + dy, p.col);
        continue;
      }
      case 'out':
        // Held out to the side (reaching, balancing): the arm turns flat.
        put(lo, X(r), 16 + c + dy, p.col);
        continue;
      default:
        break;
    }
    put(lo, X(c), 16 + r + dy, p.col);
  }
  if ((pose === 'up' || pose === 'wave') && sleeve) put(hi, X(1), 16 + dy, sleeve);
}

/**
 * `pad` adds that many rows above the 32: the head and hats can bob above the top edge in a walk
 * or run frame, and without room for them their top row and outline were cut off (the head looked
 * like it glitched while walking, 2026-11-29). The result is then pad + 32 rows tall.
 */
function compose(look: Character, mood: number | undefined, step = 0, pose: Pose = { pose: 'stand' }, rig?: Rig, pad = 0): Grid {
  if (pose.side && pose.pose === 'sit') return composeSide(look, rig ?? {}, pad);
  const R = rig ?? stepRig(step);
  const body = pose.pose === 'sleep' ? 0 : R.body ?? 0;
  const headY = pose.pose === 'sleep' ? 0 : body + (R.head ?? 0);
  const headX = pose.pose === 'sleep' ? 0 : R.headX ?? 0;
  const g = blank();
  const back = blank();
  const cape = blank();
  const legs = blank();
  const torso = blank();
  const head = blank();
  const raised = blank();
  const skin = findItem(look.skin)?.c1 ?? '#f6c9a0';
  const skinDark = shade(skin, -0.18);
  const hairItem = findItem(look.hair);
  const hairColor = findItem(look.hairColor)?.c1 ?? '#6b4429';
  const outfit = findItem(look.outfit)!;
  const hat = findItem(look.headwear);
  const face = findItem(look.face);
  const pet = findItem(look.pet);
  const ostyle = outfitLook(outfit);
  const shoeItem = findItem(look.shoes);
  const shoes = shoeItem && SHOES[shoeItem.style] ? shoeItem : undefined;

  // 1. behind: long hair, capes
  if (hairItem && HAIR_BACK[hairItem.style]) {
    drawHair(back, HAIR_BACK[hairItem.style], hairColor);
    if (hat && HAT_PRESSES_HAIR.has(hat.style)) pressHair(back, HATS[hat.style]);
  }
  if (ostyle.cape && ostyle.capeWide) {
    // Flares out towards the bottom so it shows on both sides, with a few stars on it.
    for (let y = 15; y < 28; y++) {
      const hw = y < 17 ? 5 : 6;
      for (let x = 16 - hw; x < 16 + hw; x++) put(cape, x, y, x >= 16 ? shade(ostyle.cape, -0.18) : ostyle.cape);
    }
    [[10, 19], [21, 22], [10, 25], [21, 26], [11, 27], [20, 24]].forEach(([x, y], i) => put(cape, x, y, i % 2 ? '#38bdf8' : '#fde68a'));
  } else if (ostyle.cape) rect(cape, 12, 15, 8, 13, ostyle.cape);
  const fromBack = !!pose.back && pose.pose !== 'sleep';
  // 2. legs and boots
  if (pose.pose === 'sit' && fromBack) {
    // Sitting, seen from behind: only the seat of the trousers shows; the legs are under the desk.
    rect(legs, 12, 23 + body, 8, 2, ostyle.pants);
    rect(legs, 18, 23 + body, 2, 2, shade(ostyle.pants, -0.15));
  } else if (pose.pose === 'sit') {
    // Sitting, seen from the front: the lap (thighs coming towards you) and short shins.
    if (body < 0) rect(legs, 13, 23 + body, 6, -body, ostyle.pants);
    rect(legs, 12, 23, 4, 2, shade(ostyle.pants, 0.1));
    rect(legs, 16, 23, 4, 2, shade(ostyle.pants, -0.05));
    rect(legs, 15, 24, 2, 1, shade(ostyle.pants, -0.26));
    rect(legs, 12, 25, 3, 2, ostyle.pants);
    rect(legs, 17, 25, 3, 2, shade(ostyle.pants, -0.15));
    if (shoes) {
      drawShoe(legs, shoes, 11, 27, true, 25, skin);
      drawShoe(legs, shoes, 17, 27, false, 25, skin);
    } else {
      drawBoot(legs, 11, 27, ostyle.boots, true);
      drawBoot(legs, 17, 27, shade(ostyle.boots, -0.15), false);
    }
  } else {
    // Each leg hangs from the hips (which move with the body) down to its boot (which can lift
    // and step sideways), so a crouch bends the legs and a stretch lengthens them.
    const top = 23 + body;
    const [lp, rp] = R.legs ?? [{}, {}];
    const leg = (x: number, bx: number, p: LegPose, pants: string, boot: string, left: boolean) => {
      const lift = Math.max(0, p.lift ?? 0);
      const dx = p.dx ?? 0;
      const bootY = 28 - lift;
      rect(legs, x + dx, top, 3, Math.max(1, bootY - top), pants);
      rect(legs, x + dx + 2, top, 1, bootY - top, tone(pants, '#130f25', .31));
      if (bootY - top > 2) put(legs, x + dx, top + 1, shade(pants, 0.14));
      if (shoes) drawShoe(legs, shoes, bx + dx, bootY, left, top + 1, skin);
      else drawBoot(legs, bx + dx, bootY, boot, left);
    };
    leg(13, 12, lp, ostyle.pants, ostyle.boots, true);
    leg(16, 16, rp, shade(ostyle.pants, -0.15), shade(ostyle.boots, -0.15), false);
  }
  // 3. body
  drawOutfit(torso, outfit, skin, ostyle, fromBack);
  if (ostyle.coat) {
    const c = outfit.c1 ?? '#64748b';
    rect(torso, 13, 23, 6, ostyle.coat, c);
    rect(torso, 18, 23, 1, ostyle.coat, shade(c, -0.22));
    if (!fromBack) rect(torso, 15, 23, 2, ostyle.coat, outfit.style === 'lab' ? '#e2e8f0' : outfit.c2 ?? shade(c, -0.3));
  }
  // 3b. hands: gloves, watches and wristbands
  const hands = findItem(look.hands);
  if (hands && hands.style !== 'none') drawHands(torso, hands);
  // 3c. arms come off the torso so they can swing, bend and wave
  const [al, ar] = pose.pose === 'sleep' ? (['down', 'down'] as const) : R.arms ?? (['down', 'down'] as const);
  const armsLo = blank();
  if (al !== 'down' || ar !== 'down') {
    placeArm(armsLo, raised, takeArm(torso, true), true, al, 0);
    placeArm(armsLo, raised, takeArm(torso, false), false, ar, 0);
  }
  // 4. head with a rounded jaw and the far side a little darker
  if (fromBack) drawBackOfHead(head, hairItem?.style, hairColor, skin, skinDark);
  else rect(head, 11, 6, 10, 9, skin);
  head[6][11] = null;
  head[6][20] = null;
  head[14][11] = null;
  head[14][20] = null;
  put(head, 10, 10, skin);
  put(head, 10, 11, skinDark);
  rect(head, 21, 10, 1, 2, skinDark);
  if (!fromBack) {
    const warm = tone(skin, '#cb5554', 0.27);
    const light = shade(skin, 0.2);
    rect(head, 12, 6, 5, 1, light);
    rect(head, 11, 7, 1, 4, light);
    rect(head, 20, 7, 1, 7, skinDark);
    rect(head, 19, 12, 1, 2, skinDark);
    rect(head, 12, 11, 2, 1, warm);
    rect(head, 18, 11, 2, 1, warm);
    rect(head, 12, 14, 8, 1, skinDark);
    rect(head, 13, 14, 3, 1, skin);
  }
  // The face goes on its own layer, left out when seen from behind.
  const fg = fromBack ? blank() : head;
  // 5. face
  const styleKey = findItem(look.expression)?.style ?? 'happy';
  const key = pose.pose === 'sleep' ? 'asleep' : pose.face && FACES[pose.face] ? pose.face : styleKey === 'mood' ? (mood ? MOOD_FACE[mood] : 'happy') : styleKey;
  const f = FACES[key] ?? FACES.happy;
  const eyes: [string, string] = R.eyes && pose.pose !== 'sleep' ? [R.eyes, R.eyes] : f.eyes;
  drawEye(fg, eyes[0], 13, 1, skinDark, headX < 0);
  drawEye(fg, eyes[1], 17, -1, skinDark, headX < 0);
  const brow = shade(hairColor, -0.35);
  if (f.brows === 'angry') {
    [[12, 8], [13, 8], [14, 9], [19, 8], [18, 8], [17, 9]].forEach(([x, y]) => put(fg, x, y, brow));
  } else if (f.brows === 'sad') {
    [[14, 8], [13, 8], [12, 9], [17, 8], [18, 8], [19, 9]].forEach(([x, y]) => put(fg, x, y, brow));
  } else if (f.brows === 'raised') {
    [[13, 7], [14, 7], [17, 7], [18, 7]].forEach(([x, y]) => put(fg, x, y, brow));
  } else if (f.brows === 'one') {
    [[17, 7], [18, 7], [13, 8], [14, 8]].forEach(([x, y]) => put(fg, x, y, brow));
  }
  drawMouth(fg, f.mouth, shade(skin, -0.3));
  const extras = new Set(f.extra ?? []);
  if (extras.has('blush')) {
    put(fg, 12, 12, '#f472b6');
    put(fg, 19, 12, '#f472b6');
  }
  if (extras.has('whiskers')) {
    put(fg, 9, 12, OUTLINE);
    put(fg, 22, 12, OUTLINE);
  }
  // 6. hair, glasses, hat
  if (hairItem) {
    const hairG = blank();
    // A hair colour with a second colour (Electric streaks, 2026-12-07) dyes the light streaks.
    drawHair(hairG, HAIR[hairItem.style], hairColor, findItem(look.hairColor)?.c2);
    if (hat && HATS[hat.style] && HAT_PRESSES_HAIR.has(hat.style)) pressHair(hairG, HATS[hat.style]);
    if (!fromBack) {
      // Cast the fringe shadow on the forehead only, leaving eyes and expressions readable.
      for (let y = 6; y <= 8; y++) for (let x = 12; x <= 19; x++) {
        if (hairG[y - 1][x] && head[y][x] === skin) head[y][x] = skinDark;
      }
    }
    blit(head, hairG);
  }
  // Long hair hangs over the collar from behind, but still goes *under* hats and headphones.
  if (fromBack) blit(head, back);
  if (face && GLASSES[face.style]) {
    sprite(fg, 10, 8, GLASSES[face.style], { ...HAT_PAL(face.c1 ?? '#1f2937', face.c2 ?? '#94a3b8'), C: face.c1 ?? '#f472b6' });
  }
  if (hat && HATS[hat.style]) {
    const rows = HATS[hat.style];
    sprite(head, 8, 0, rows, HAT_PAL(hat.c1 ?? '#2563eb', hat.c2 ?? shade(hat.c1 ?? '#2563eb', -0.3)));
  }
  // 7. after-hair extras (they sit on top of everything)
  if (extras.has('tear')) {
    put(fg, 13, 11, '#7dd3fc');
    put(fg, 13, 12, '#38bdf8');
  }
  if (extras.has('tear2')) {
    put(fg, 18, 11, '#7dd3fc');
    put(fg, 18, 12, '#38bdf8');
  }
  if (extras.has('sweat')) {
    put(fg, 21, 7, '#7dd3fc');
    put(fg, 21, 8, '#38bdf8');
  }
  if (extras.has('drop')) {
    put(fg, 22, 8, '#bae6fd');
    put(fg, 22, 9, '#7dd3fc');
  }
  if (extras.has('vein')) [[23, 4], [24, 5], [23, 6], [25, 4], [25, 6]].forEach(([x, y]) => put(fg, x, y, '#ef4444'));
  if (extras.has('pop')) [[7, 4], [8, 5], [6, 7], [24, 4], [23, 5], [25, 7]].forEach(([x, y]) => put(fg, x, y, OUTLINE));
  if (extras.has('zzz')) [[23, 3], [24, 3], [24, 4], [23, 5], [24, 5], [26, 1], [27, 1], [26, 2]].forEach(([x, y]) => put(fg, x, y, '#e2e8f0'));
  if (extras.has('bling')) [[8, 6], [7, 7], [9, 7], [8, 8], [24, 10], [23, 11], [25, 11], [24, 12]].forEach(([x, y]) => put(fg, x, y, '#fde047'));
  // Put the layers together, back to front.
  if (fromBack) {
    // From behind the cape and long hair hang in front of the body.
    blit(g, legs);
    blit(g, torso, 0, body);
    blit(g, armsLo, 0, body);
    blit(g, cape, 0, body);
    blit(g, head, headX, headY);
    blit(g, raised, 0, body);
  } else {
    blit(g, back, headX, headY);
    blit(g, cape, 0, body);
    blit(g, legs);
    blit(g, torso, 0, body);
    blit(g, armsLo, 0, body);
    blit(g, head, headX, headY);
    blit(g, raised, 0, body);
  }
  // What went above row 0 (head, hat, raised hands) lands in the extra rows on top.
  const top: Grid = Array.from({ length: pad }, () => Array<string | null>(N).fill(null));
  if (pad) {
    const spill = (src: Grid, dx: number, dy: number) => {
      for (let y = 0; y < -dy && y < N; y++)
        for (let x = 0; x < N; x++) {
          const c = src[y][x];
          const ty = pad + y + dy;
          const tx = x + dx;
          if (c && ty >= 0 && tx >= 0 && tx < N) top[ty][tx] = c;
        }
    };
    spill(back, headX, headY);
    spill(torso, 0, body);
    spill(head, headX, headY);
    spill(raised, 0, body);
  }
  // 7b. asleep: tucked in under a duvet (the room turns the whole sprite on its side)
  if (pose.pose === 'sleep') {
    const b = pose.blanket ?? '#8fa3c0';
    // Overhaul stage 2 (2026-11-30): the room lays this sprite on its side, so x becomes "up".
    // The old duvet was a 14-pixel box as tall as the shoulders are wide, so it stood up out of
    // the bed like a crate. Now the body under it is cleared and the duvet is a low mound that
    // follows a body lying down: highest over the shoulders and hips, lower at the knees, a little
    // bump for the feet, and a turned-down band under the chin.
    const up = R.body && R.body < 0 ? 1 : 0;
    for (let y = 16; y < N; y++) for (let x = 0; x < N; x++) g[y][x] = null;
    const crest = (y: number) => (y < 26 ? 18 + up : 17);
    for (let y = 16; y < 31; y++) {
      const t = crest(y);
      for (let x = 9; x <= t; x++) g[y][x] = b;
      g[y][t] = shade(b, 0.22);
      g[y][9] = shade(b, -0.2);
    }
    // Turned-down band (the duvet's lighter inside) right under the head.
    for (let x = 9; x <= crest(16); x++) {
      g[16][x] = shade(b, 0.38);
      g[17][x] = shade(b, 0.3);
    }
    // A soft fold line along the body.
    for (let y = 19; y < 29; y += 3) g[y][12] = shade(b, -0.1);
    return pad ? [...top, ...g] : g;
  }
  // 8. pet
  if (pet && PETS[pet.style] && !R.noPet) {
    const c = pet.c1 ?? (pet.style === 'robot' ? '#cbd5e1' : '#f1f5f9');
    sprite(g, 23, 22, step ? petStep(PETS[pet.style], step) : PETS[pet.style], { C: c, c: shade(c, 0.3), d: shade(c, -0.25), K: '#1b1512', W: WHITE, P: '#f9a8d4', Y: '#facc15', R: '#ef4444', O: '#f97316', B: '#38bdf8', S: '#cbd5e1', G: '#bef264' });
  }
  return pad ? [...top, ...g] : g;
}


/**
 * The character seated, seen from the side and facing right (2026-12-06, PC chair rework). Drawn
 * for the moment half-way through turning round on a swivel chair, so the turn goes front →
 * three-quarter → side → three-quarter back → back instead of popping from front to back.
 * Same 32-pixel grid and colours as the front view: head in profile (nose, one eye, the ear and
 * the hair round the back), a narrow body, one arm resting forward and the legs bent at the knee.
 */
function composeSide(look: Character, R: Rig, pad: number): Grid {
  const g = blank();
  const body = R.body ?? 0;
  const skin = findItem(look.skin)?.c1 ?? '#f6c9a0';
  const skinDark = shade(skin, -0.18);
  const hairItem = findItem(look.hair);
  const hairColor = findItem(look.hairColor)?.c1 ?? '#6b4429';
  const outfit = findItem(look.outfit)!;
  const ostyle = outfitLook(outfit);
  const hat = findItem(look.headwear);
  const face = findItem(look.face);
  const shoeItem = findItem(look.shoes);
  const main = fabricColor(outfit);
  // Behind everything: a cape down the back, long hair hanging behind the head.
  if (ostyle.cape) rect(g, 11, 15 + body, 2, 10, ostyle.cape);
  if (hairItem && HAIR_BACK[hairItem.style]) {
    const hb = blank();
    drawHair(hb, HAIR_BACK[hairItem.style], hairColor);
    if (hat && HAT_PRESSES_HAIR.has(hat.style)) pressHair(hb, HATS[hat.style]);
    for (let y = 0; y < N; y++) for (let x = 0; x <= 15; x++) if (hb[y][x]) put(g, x - 1, y + body, hb[y][x]);
  }
  // Legs: thigh along the seat, knee, shin down to the floor, the shoe pointing forward.
  const pants = ostyle.pants;
  rect(g, 13, 22, 8, 2, pants);
  rect(g, 13, 22, 8, 1, shade(pants, 0.12));
  rect(g, 19, 24, 2, 3, shade(pants, -0.08));
  if (shoeItem && SHOES[shoeItem.style]) drawShoe(g, shoeItem, 19, 27, false, 25, skin);
  else drawBoot(g, 19, 27, ostyle.boots, false);
  // Body: narrow from the side, the back a shade darker.
  rect(g, 13, 15 + body, 6, 8, main);
  rect(g, 13, 15 + body, 1, 8, shade(main, -0.16));
  if (ostyle.coat) rect(g, 13, 22, 6, 1, outfit.c1 ?? main);
  // Bend the actual near sleeve, watch and hand forward over the lap as the chair turns.
  const sleeve = blank();
  drawOutfit(sleeve, outfit, skin, ostyle, true);
  const hands = findItem(look.hands);
  if (hands && hands.style !== 'none') drawHands(sleeve, hands);
  for (const { r, c, col } of takeArm(sleeve, true)) {
    if (r <= 3) put(g, 16 - c, 16 + r + body, col);
    if (r >= 3) put(g, 13 + r, 20 + c + body, col);
  }
  // Head in profile.
  const hy = body + (R.head ?? 0);
  rect(g, 12, 6 + hy, 8, 1, shade(skin, 0.2));
  rect(g, 11, 7 + hy, 10, 7, skin);
  rect(g, 12, 14 + hy, 8, 1, skinDark);
  rect(g, 17, 11 + hy, 2, 1, tone(skin, '#cb5554', 0.27));
  put(g, 21, 10 + hy, skin);
  put(g, 21, 11 + hy, skinDark);
  // Neck.
  rect(g, 14, 15 + body, 3, 1, skinDark);
  // Ear.
  put(g, 14, 10 + hy, skinDark);
  put(g, 14, 11 + hy, skinDark);
  put(g, 15, 10 + hy, skin);
  // Eye (closed in a blink), brow, mouth.
  if (R.eyes === 'closed') rect(g, 18, 10 + hy, 2, 1, EYE);
  else {
    put(g, 18, 9 + hy, '#e1dfea');
    put(g, 18, 10 + hy, WHITE);
    rect(g, 19, 9 + hy, 1, 2, EYE);
  }
  put(g, 19, 13 + hy, shade(skin, -0.3));
  put(g, 20, 13 + hy, shade(skin, -0.3));
  // Hair: the front view's cap on top, kept only round the back of the head below the brow.
  if (hairItem && hairItem.style !== 'bald') {
    const hg = blank();
    drawHair(hg, HAIR[hairItem.style], hairColor, findItem(look.hairColor)?.c2);
    if (hat && HATS[hat.style] && HAT_PRESSES_HAIR.has(hat.style)) pressHair(hg, HATS[hat.style]);
    const short = hairItem.style === 'buzz';
    const fill = short ? shade(hairColor, -0.3) : hairColor;
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const c = hg[y][x];
        if (!c) continue;
        // Below the brow only the back of the head keeps its hair (the face is on the right).
        if (y >= 9 && x > 14) continue;
        put(g, x, y + hy, c);
      }
    const nape = short ? 11 : 13;
    for (let y = 7; y <= nape; y++) for (let x = 11; x <= 13; x++) if (!g[y + hy][x] || g[y + hy][x] === skin) put(g, x, y + hy, fill);
    put(g, 14, 7 + hy, fill);
    put(g, 14, 8 + hy, fill);
  }
  // Glasses: one lens and the arm back to the ear.
  if (face && GLASSES[face.style]) {
    const fc = face.c1 ?? '#1f2937';
    rect(g, 17, 9 + hy, 3, 1, fc);
    put(g, 17, 10 + hy, fc);
    put(g, 19, 10 + hy, fc);
    put(g, 15, 9 + hy, fc);
    put(g, 16, 9 + hy, fc);
  }
  if (hat && HATS[hat.style]) {
    const head = blank();
    sprite(head, 8, 0, HATS[hat.style], HAT_PAL(hat.c1 ?? '#2563eb', hat.c2 ?? shade(hat.c1 ?? '#2563eb', -0.3)));
    blit(g, head, 0, hy);
  }
  const top: Grid = Array.from({ length: pad }, () => Array<string | null>(N).fill(null));
  return pad ? [...top, ...g] : g;
}

/** Which eyes can close for a blink (stars, hearts, visors and so on stay as they are). */
const BLINKABLE = new Set(['open', 'round', 'squint', 'side', 'sparkle', 'puppy', 'half']);
export function canBlink(look: Partial<Character> | undefined, mood?: number, face?: string): boolean {
  const l = normalizeLook(look);
  if (l.face !== 'face-none') return false;
  const styleKey = findItem(l.expression)?.style ?? 'happy';
  const key = face && FACES[face] ? face : styleKey === 'mood' ? (mood ? MOOD_FACE[mood] : 'happy') : styleKey;
  const eyes = (FACES[key] ?? FACES.happy).eyes;
  return BLINKABLE.has(eyes[0]) && BLINKABLE.has(eyes[1]);
}

/**
 * One animation frame as outlined pixels (rows = y). Used by the animated character
 * (src/world/char/CharacterSprite.tsx), which draws each frame once and then just shows it.
 */
/**
 * Two extra rows on top (see compose's `pad`), so a head that bobs up keeps its top row and
 * outline. The returned grid is RIG_PAD + 32 rows tall; draw it RIG_PAD pixels higher.
 */
export const RIG_PAD = 2;
export function riggedPixels(look: Partial<Character> | undefined, mood: number | undefined, pose: Pose, rig: Rig): (string | null)[][] {
  return outlined(compose(normalizeLook(look), mood, 0, pose, { ...rig, noPet: true }, RIG_PAD));
}

function outlined(g: Grid): (string | null)[][] {
  const out: (string | null)[][] = g.map((row) => row.slice());
  for (let y = 0; y < g.length; y++)
    for (let x = 0; x < N; x++) {
      if (g[y][x]) continue;
      const near = (dx: number, dy: number) => !!g[y + dy]?.[x + dx];
      if (near(1, 0) || near(-1, 0) || near(0, 1) || near(0, -1)) out[y][x] = OUTLINE;
    }
  return out;
}

/** Adds the one-pixel dark outline around everything, then merges runs of the same colour into rects. */
function toRects(g: Grid): Array<[number, number, number, string]> {
  const out: Grid = g.map((row) => row.slice());
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      if (g[y][x]) continue;
      const near = (dx: number, dy: number) => !!g[y + dy]?.[x + dx];
      if (near(1, 0) || near(-1, 0) || near(0, 1) || near(0, -1)) out[y][x] = OUTLINE;
    }
  const rects: Array<[number, number, number, string]> = [];
  for (let y = 0; y < N; y++) {
    let x = 0;
    while (x < N) {
      const c = out[y][x];
      if (!c) {
        x++;
        continue;
      }
      let w = 1;
      while (x + w < N && out[y][x + w] === c) w++;
      rects.push([x, y, w, c]);
      x += w;
    }
  }
  return rects;
}

/** Inside a scene where the character walks: 0 standing, 1/2 the two walking frames. */
export const WalkStepContext = createContext(0);
/** Inside a room: sitting, sleeping, or a quick reaction face. */
export const PoseContext = createContext<Pose>({ pose: 'stand' });

export function PixelAvatar({
  look,
  size = 96,
  shape = 'rounded',
  className = '',
  title,
  mood,
  framing,
  bare = false,
  alive = false,
}: {
  look: Partial<Character> | undefined;
  /** Big, featured pictures (World, wardrobe, profile): the character blinks now and then. */
  alive?: boolean;
  /** No backdrop: just the character (standing in a World scene). */
  bare?: boolean;
  mood?: number;
  /**
   * "head" zooms in on the face (small pictures do this automatically), "full" shows the whole body
   * with room around it, "body" fills the picture with the whole body (Style tiles for clothes).
   */
  framing?: 'head' | 'bust' | 'full' | 'body' | 'feet';
  size?: number;
  shape?: 'rounded' | 'circle' | 'square';
  className?: string;
  title?: string;
}) {
  const id = useId().replace(/:/g, '');
  const todayMood = useTodayMood();
  const l = normalizeLook(look);
  const m = mood ?? todayMood;
  const step = useContext(WalkStepContext);
  const pose = useContext(PoseContext);
  const key = JSON.stringify([l, m, step, pose]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rects = useMemo(() => toRects(compose(l, m, step, pose)), [key]);
  // Small pictures (header, lists) zoom in on the head so the face stays readable.
  // "head": a close-up for square wardrobe tiles. Small round pictures (header, lists) get a looser
  // head-and-shoulders view so the face sits inside the circle with room around it.
  const mode = framing ?? (size < 64 ? 'bust' : 'full');
  const crop = mode !== 'full';
  // Full body: pixel rows 0–30 fill the middle 84% of the picture, centred on the body.
  // Head view: pixel area x7.5–24.5, y-0.5–16.5 (room for tall hats).
  // Bust view: pixel area x2.5–29.5, y-2–25 (head, shoulders, a bit of the chest and any hat).
  // Body view: pixel area x1–31, y1–31, feet standing at 96.5.
  // Feet view (Shoes tiles): legs and shoes up close, x7.7–24.3, soles standing at 80 (clear of the lock badge).
  const s = mode === 'head' ? 100 / 17 : mode === 'bust' ? 100 / 27 : mode === 'body' ? 100 / 30 : mode === 'feet' ? 6 : 2.8;
  const tx = mode === 'head' ? -7.5 * s : mode === 'bust' ? -2.5 * s : mode === 'body' ? -1 * s : mode === 'feet' ? 50 - 16 * s : 50 - 16 * s;
  const ty = mode === 'head' ? 0.5 * s : mode === 'bust' ? 2 * s : mode === 'body' ? -3.5 : mode === 'feet' ? 80 - 30 * s : 7;
  const clip = `${id}c`;
  // Blinking: only for wide-open eyes with nothing covering them (glasses, masks).
  const faceKey = findItem(l.expression)?.style ?? 'happy';
  const eyes = (FACES[faceKey === 'mood' ? (m ? MOOD_FACE[m] : 'happy') : faceKey] ?? FACES.happy).eyes;
  const canBlink = alive && pose.pose !== 'sleep' && !pose.back && !pose.side && !pose.face && eyes[0] === 'open' && eyes[1] === 'open' && (!l.face || l.face === 'face-none');
  const skin = findItem(l.skin)?.c1 ?? '#f6c9a0';
  // Each character blinks on its own rhythm, so two on screen never blink together.
  const blinkDelay = `${-((id.charCodeAt(id.length - 2) * 7) % 40) / 10}s`;
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={className} role="img" aria-label={title ?? 'Avatar'}>
      <defs>
        <clipPath id={clip}>{shape === 'circle' ? <circle cx="50" cy="50" r="50" /> : <rect width="100" height="100" rx={shape === 'rounded' ? 24 : 0} />}</clipPath>
      </defs>
      <g clipPath={`url(#${clip})`}>
        {!bare && <Backdrop item={findItem(l.backdrop)!} x={{ id }} ground={!crop} />}
        {!crop && <ellipse cx="50" cy="91.5" rx="19" ry="3" fill="#000" opacity=".3" />}
        <g transform={`translate(${tx} ${ty}) scale(${s})`} shapeRendering="crispEdges">
          {rects.map(([x, y, w, c], i) => (
            <rect key={i} x={x} y={y} width={w} height={1.02} fill={c} />
          ))}
          {canBlink && (
            <g className="px-blink" style={{ animationDelay: blinkDelay }} aria-hidden="true">
              <rect x={13} y={9} width={2} height={1.02} fill={shade(skin, -0.18)} />
              <rect x={17} y={9} width={2} height={1.02} fill={shade(skin, -0.18)} />
              <rect x={13} y={10} width={2} height={1.02} fill={EYE} />
              <rect x={17} y={10} width={2} height={1.02} fill={EYE} />
            </g>
          )}
        </g>
      </g>
    </svg>
  );
}

/**
 * The character as raw pixels (with its outline), for drawing straight into pixel scenes like the
 * garage, at the same pixel size as the vehicles. Rows are y (0 = top), null = see-through.
 */
export function avatarPixels(look: Partial<Character> | undefined, mood?: number): (string | null)[][] {
  return outlined(compose(normalizeLook(look), mood));
}

/** One pet on its own as outlined pixels (10×10), for pets roaming your home (2026-11-17). */
export function petPixels(itemId: string, step = 0): (string | null)[][] | null {
  const pet = findItem(itemId);
  if (!pet || !PETS[pet.style]) return null;
  const c = pet.c1 ?? (pet.style === 'robot' ? '#cbd5e1' : '#f1f5f9');
  const g: (string | null)[][] = Array.from({ length: 10 }, () => Array<string | null>(10).fill(null));
  (step ? petStep(PETS[pet.style], step) : PETS[pet.style]).forEach((row, j) => {
    const pal: Record<string, string | undefined> = { C: c, c: shade(c, 0.3), d: shade(c, -0.25), K: '#1b1512', W: WHITE, P: '#f9a8d4', Y: '#facc15', R: '#ef4444', O: '#f97316', B: '#38bdf8', S: '#cbd5e1', G: '#bef264' };
    for (let i = 0; i < row.length; i++) if (pal[row[i]]) g[j + 1][i + 1] = pal[row[i]]!;
  });
  const out = g.map((r) => r.slice());
  for (let y = 0; y < 10; y++)
    for (let x = 0; x < 10; x++) if (!g[y][x] && (g[y][x + 1] || g[y][x - 1] || g[y + 1]?.[x] || g[y - 1]?.[x])) out[y][x] = OUTLINE;
  return out;
}

/* -------------------------------------------------------- pet animation frames (2026-12-10) */

/**
 * Where each pet's eyes are, so it can blink, nap and smile: the sprite row, the eye colour
 * letter and the letter a shut eye turns into. Pets without real eyes (butterfly, flip phone)
 * just don't blink.
 */
const PET_EYES: Record<string, { row: number; eye: string; shut: string }> = {
  cat: { row: 4, eye: 'K', shut: 'd' },
  puppy: { row: 3, eye: 'K', shut: 'd' },
  bird: { row: 2, eye: 'K', shut: 'd' },
  robot: { row: 3, eye: 'B', shut: 'K' },
  slime: { row: 5, eye: 'K', shut: 'd' },
  dragon: { row: 3, eye: 'K', shut: 'd' },
  frog: { row: 2, eye: 'K', shut: 'C' },
  bunnypet: { row: 4, eye: 'K', shut: 'd' },
  penguin: { row: 3, eye: 'W', shut: 'K' },
  fox: { row: 4, eye: 'K', shut: 'd' },
  ghost: { row: 3, eye: 'K', shut: 'S' },
  phoenix: { row: 2, eye: 'K', shut: 'd' },
  pixelpet: { row: 3, eye: 'K', shut: 'd' },
  owl: { row: 3, eye: 'K', shut: 'C' },
  turtle: { row: 5, eye: 'K', shut: 'd' },
  sageowl: { row: 4, eye: 'K', shut: 'Y' },
};

/**
 * The poses a pet can be drawn in.
 * - stand / step1 / step2: standing, and the two trotting steps (feet shuffle).
 * - tall: breathing in, the body one pixel taller (the row just above the feet is doubled).
 * - blink: eyes shut for a moment.
 * - sleep / sleepTall: eyes shut and the head sunk one pixel (a nap), breathing slowly.
 * - happy: eyes squeezed shut and stretched up, for a hop of joy.
 */
export type PetPose = 'stand' | 'step1' | 'step2' | 'tall' | 'blink' | 'sleep' | 'sleepTall' | 'happy';

function petRows(rows: string[], pose: PetPose, style: string): string[] {
  const eyes = PET_EYES[style];
  const shut = (r: string[]) => (eyes ? r.map((row, j) => (j === eyes.row ? row.split(eyes.eye).join(eyes.shut) : row)) : r);
  // 8 rows in, 9 out: row 0 is spare headroom so a stretch never leaves the picture.
  const pad = (r: string[]) => ['.'.repeat(r[0].length), ...r];
  // Breathing in: everything above the feet moves up one pixel and the belly row is doubled.
  const tall = (r: string[]) => [...r.slice(0, 7), r[6], r[7]];
  // Napping: the head sinks one pixel onto the body (the belly row is tucked under it).
  const low = (r: string[]) => pad(pad([...r.slice(0, 6), r[7]]));
  switch (pose) {
    case 'step1':
    case 'step2':
      return pad(petStep(rows, pose === 'step1' ? 1 : 2));
    case 'tall':
      return tall(rows);
    case 'blink':
      return pad(shut(rows));
    case 'sleep':
      return low(shut(rows));
    case 'sleepTall':
      return pad(shut(rows));
    case 'happy':
      return tall(shut(rows));
    default:
      return pad(rows);
  }
}

/** True when this pet has eyes that can blink. */
export function petCanBlink(itemId: string): boolean {
  const pet = findItem(itemId);
  return !!pet && !!PET_EYES[pet.style];
}

/**
 * One pet in a pose as outlined pixels, 10 wide × 11 tall (one row more than `petPixels`, on
 * top, for breathing in and hopping for joy). Feet sit on the same row as in `petPixels`.
 */
export function petPosePixels(itemId: string, pose: PetPose = 'stand'): (string | null)[][] | null {
  const pet = findItem(itemId);
  if (!pet || !PETS[pet.style]) return null;
  const c = pet.c1 ?? (pet.style === 'robot' ? '#cbd5e1' : '#f1f5f9');
  const pal: Record<string, string | undefined> = { C: c, c: shade(c, 0.3), d: shade(c, -0.25), K: '#1b1512', W: WHITE, P: '#f9a8d4', Y: '#facc15', R: '#ef4444', O: '#f97316', B: '#38bdf8', S: '#cbd5e1', G: '#bef264' };
  const W = 10;
  const H = 11;
  const g: (string | null)[][] = Array.from({ length: H }, () => Array<string | null>(W).fill(null));
  petRows(PETS[pet.style], pose, pet.style).forEach((row, j) => {
    for (let i = 0; i < row.length; i++) if (pal[row[i]]) g[j + 1][i + 1] = pal[row[i]]!;
  });
  const out = g.map((r) => r.slice());
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) if (!g[y][x] && (g[y][x + 1] || g[y][x - 1] || g[y + 1]?.[x] || g[y - 1]?.[x])) out[y][x] = OUTLINE;
  return out;
}

function PetFrame({ px, className = '' }: { px: (string | null)[][]; className?: string }) {
  return (
    <svg viewBox="0 0 10 10" className={className} shapeRendering="crispEdges" aria-hidden="true">
      {px.flatMap((row, y) => row.map((c, x) => (c ? <rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill={c} /> : null)))}
    </svg>
  );
}

/** A pet on its own. With `walking`, it flips between two walking frames. */
export function PetSprite({ itemId, className = '', walking = false }: { itemId: string; className?: string; walking?: boolean }) {
  const frames = useMemo(() => [petPixels(itemId, 1), petPixels(itemId, 2)], [itemId]);
  const still = useMemo(() => petPixels(itemId), [itemId]);
  if (!still) return null;
  if (!walking || !frames[0] || !frames[1]) return <PetFrame px={still} className={className} />;
  return (
    <span className={`relative block ${className}`}>
      <PetFrame px={frames[0]} className="block w-full h-auto pet-frame-a" />
      <PetFrame px={frames[1]} className="absolute inset-0 block w-full h-auto pet-frame-b" />
    </span>
  );
}
