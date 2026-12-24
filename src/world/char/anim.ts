import type { ArmPose, Rig } from '../../components/PixelAvatar';

/**
 * The character's animation system (2026-11-27 overhaul).
 *
 * One state machine decides what the character is doing. There is always a *base* loop
 * (idle, walk, run, sit, sleep) and at most one *clip* on top of it (a jump, a wave, a
 * celebration...). Clips can't stack, a stronger clip can cut in, and moving cancels a gesture,
 * so two animations never fight over the sprite. Every frame has a fixed length in ms and the
 * time comes from one clock, so the timing is the same on a fast or slow phone.
 *
 * Poses stay on the pixel grid. The renderer moves the torso and the jump arc in screen pixels.
 */

/** 'desk' (2026-12-06): sitting at the desk, seen from behind, typing away at the computer. */
export type Base = 'idle' | 'walk' | 'run' | 'sit' | 'desk' | 'sleep';
export type ClipName = 'jump' | 'celebrate' | 'cheer' | 'wave' | 'look' | 'stretch' | 'yawn' | 'nod' | 'hop' | 'reach' | 'dance' | 'flex' | 'bow' | 'clap' | 'think' | 'shrug' | 'salute' | 'deskStretch' | 'deskScratch' | 'deskLook' | 'deskNod' | 'none';

const D: [ArmPose, ArmPose] = ['down', 'down'];

/**
 * A pose plus how the body is placed (2026-12-06). `seat` says sitting or standing and `view`
 * front or back; leave them out and the base decides (sitting for sit/desk, from behind at the
 * desk). Getting into and out of a seat sets them per frame, so the body turns and lowers itself
 * instead of popping from one picture to the other.
 */
export type Frame = Rig;

const BK = { view: 'back', seat: true } as const;
const TY: [ArmPose, ArmPose] = ['type', 'type'];

/** Every pose the character can hold. */
export const FRAMES = {
  stand: {},
  inhale: { body: -1 },
  settle: { body: 1, arms: ['fwd', 'fwd'] },
  // Walk: contact (front foot down, back heel up), passing (swinging boot lifted, body up).
  walk1: { legs: [{ dx: -1 }, { dx: 1, lift: 1 }], arms: ['fwd', 'back'] },
  walkPushL: { legs: [{ dx: -1 }, { lift: 2 }], arms: ['fwd', 'down'] },
  walkPassL: { legs: [{}, { dx: 1, lift: 1 }], arms: ['down', 'fwd'] },
  walk2: { legs: [{}, { lift: 2 }], arms: D },
  walk3: { legs: [{ dx: -1, lift: 1 }, { dx: 1 }], arms: ['back', 'fwd'] },
  walkPushR: { legs: [{ lift: 2 }, { dx: 1 }], arms: ['down', 'fwd'] },
  walkPassR: { legs: [{ dx: -1, lift: 1 }, {}], arms: ['fwd', 'down'] },
  walk4: { legs: [{ lift: 2 }, {}], arms: D },
  // Run: longer strides, bent arms, the head leans forward, a moment with both feet off the floor.
  run1: { headX: 1, legs: [{ dx: -1 }, { dx: 2, lift: 2 }], arms: ['bentF', 'bentB'] },
  runPushL: { headX: 1, legs: [{ dx: -1 }, { dx: 1, lift: 3 }], arms: ['bentF', 'back'] },
  run2: { headX: 1, legs: [{ lift: 1 }, { lift: 3 }], arms: ['fwd', 'fwd'] },
  runPassL: { headX: 1, legs: [{ dx: -1, lift: 2 }, { dx: 1, lift: 1 }], arms: ['back', 'bentF'] },
  run3: { headX: 1, legs: [{ dx: -2, lift: 2 }, { dx: 1 }], arms: ['bentB', 'bentF'] },
  runPushR: { headX: 1, legs: [{ dx: -1, lift: 3 }, { dx: 1 }], arms: ['back', 'bentF'] },
  run4: { headX: 1, legs: [{ lift: 3 }, { lift: 1 }], arms: ['fwd', 'fwd'] },
  runPassR: { headX: 1, legs: [{ dx: -1, lift: 1 }, { dx: 1, lift: 2 }], arms: ['bentF', 'back'] },
  // Jumps
  crouch: { body: 1, arms: ['back', 'back'] },
  crouch2: { body: 2, arms: ['back', 'back'] },
  launch: { arms: ['up', 'up'] },
  air: { legs: [{ lift: 2 }, { lift: 1 }], arms: ['up', 'up'] },
  tuck: { legs: [{ dx: -1, lift: 3 }, { dx: 1, lift: 2 }], arms: ['up', 'up'] },
  airOut: { legs: [{ dx: -1, lift: 2 }, { dx: 1, lift: 1 }], arms: ['out', 'out'] },
  brace: { legs: [{ dx: -1 }, { dx: 1 }], arms: ['out', 'out'] },
  land: { body: 2, arms: ['out', 'out'] },
  land1: { body: 1, arms: ['fwd', 'fwd'] },
  // Gestures
  armsUp: { body: -1, arms: ['up', 'up'] },
  armsWave: { body: -1, arms: ['wave', 'up'] },
  armsWave2: { body: -1, arms: ['up', 'wave'] },
  pump: { arms: ['down', 'up'] },
  pumpLow: { body: 1, arms: ['down', 'fwd'] },
  wave1: { arms: ['down', 'up'] },
  wave2: { arms: ['down', 'wave'] },
  lookR: { headX: 1, eyes: 'side' },
  lookL: { headX: -1, eyes: 'side' },
  stretch: { body: -1, legs: [{ dx: -1 }, { dx: 1 }], arms: ['up', 'up'] },
  yawn: { body: -1, arms: ['down', 'up'] },
  nod: { head: 1 },
  reach: { headX: 1, arms: ['down', 'out'] },
  // Emotes you can pick (2026-12-02)
  dance1: { headX: -1, legs: [{ dx: -1 }, { dx: 1, lift: 1 }], arms: ['out', 'up'] },
  dance2: { body: 1, arms: ['bentF', 'bentF'] },
  dance3: { headX: 1, legs: [{ dx: -1, lift: 1 }, { dx: 1 }], arms: ['up', 'out'] },
  dance4: { body: 1, arms: ['bentB', 'bentB'] },
  flex1: { body: 1, arms: ['bentF', 'bentF'] },
  flex2: { body: -1, legs: [{ dx: -1 }, { dx: 1 }], arms: ['up', 'up'] },
  bow1: { body: 1, head: 1, arms: ['fwd', 'fwd'] },
  bow2: { body: 2, head: 2, arms: ['fwd', 'fwd'] },
  clap1: { arms: ['bentF', 'bentF'] },
  clap2: { arms: ['clap', 'clap'] },
  think: { headX: 1, eyes: 'side', arms: ['down', 'bentF'] },
  shrug: { body: -1, arms: ['out', 'out'] },
  salute: { body: -1, arms: ['down', 'wave'] },
  // In-betweens (2026-12-03): an arm passes through these on its way up or down, so a raise is a
  // movement instead of a pop from the side straight to over the head.
  raiseR: { arms: ['down', 'out'] },
  raiseBoth: { body: -1, arms: ['out', 'out'] },
  liftR: { arms: ['down', 'fwd'] },
  // Getting going: weight forward before the first stride, and one calmer step when stopping.
  lean: { legs: [{}, { lift: 1 }], arms: ['fwd', 'back'] },
  // Sitting down on a couch or chair, and getting up again (2026-12-06): knees bend, the body
  // drops into the seat with a small squash, and on the way up it leans forward first.
  sitBend: { seat: false, view: 'front', body: 1, arms: ['fwd', 'fwd'] },
  sitLow: { seat: false, view: 'front', body: 2, arms: ['fwd', 'fwd'] },
  sitLand: { seat: true, view: 'front', body: 1, arms: ['fwd', 'fwd'] },
  sitDone: { seat: true, view: 'front' },
  riseLean: { seat: true, view: 'front', body: 1, head: 1, arms: ['fwd', 'fwd'] },
  standFront: { seat: false, view: 'front' },
  // At the desk, seen from behind: turn to the desk, lower onto the chair, scoot in, type.
  turnDesk: { seat: false, view: 'front', headX: 1, eyes: 'side' },
  backStand: { seat: false, view: 'back' },
  backBend: { seat: false, view: 'back', body: 1 },
  backLow: { seat: false, view: 'back', body: 2 },
  backLand: { ...BK, body: 1 },
  backSit: { ...BK },
  backBreath: { ...BK, body: -1 },
  // Typing: hands on the keys (elbows out), one elbow lifts a pixel on each key press.
  type1: { ...BK, arms: ['type', 'typeUp'] },
  type2: { ...BK, arms: ['typeUp', 'type'] },
  typeRest: { ...BK, arms: TY },
  typeRead: { ...BK, arms: TY, head: 1 },
  typePeer: { ...BK, arms: TY, headX: 1 },
  deskReach: { ...BK, body: 1, arms: TY },
  deskArmsOut: { ...BK, arms: ['out', 'out'] },
  deskStretch: { ...BK, body: -1, arms: ['up', 'up'] },
  deskScratch: { ...BK, arms: ['type', 'scratch'] },
  deskScratch2: { ...BK, headX: -1, arms: ['type', 'scratch'] },
  deskTurn: { ...BK, headX: -1 },
  // Turning round on a swivel chair (2026-12-06 PC rework): one view per part of the turn, picked
  // from the chair's angle (see viewAt), so the body always faces the way the seat faces.
  swFront: { seat: true, view: 'front' },
  swFront3q: { seat: true, view: 'front', headX: 1, eyes: 'side' },
  swSide: { seat: true, view: 'side' },
  swBack3q: { seat: true, view: 'back', headX: 1 },
  swBack: { seat: true, view: 'back' },
  // Sitting facing out, a look over the shoulder at the computer before turning to it.
  glance: { seat: true, view: 'front', headX: 1, eyes: 'side', arms: ['fwd', 'fwd'] },
  // Swivelled round on the chair to face you.
  faceTurn: { seat: true, view: 'front', headX: 1, eyes: 'side' },
  faceSit: { seat: true, view: 'front' },
  faceWave1: { seat: true, view: 'front', arms: ['down', 'up'] },
  faceWave2: { seat: true, view: 'front', arms: ['down', 'wave'] },
} satisfies Record<string, Frame>;

export type FrameId = keyof typeof FRAMES;

export interface Step {
  /** The pose, or 'turn': the view that matches the chair's angle at that moment. */
  f: FrameId | 'turn';
  ms: number;
  /**
   * Where the seat is at the END of this step (2026-12-06): a = chair angle (0 faces you, 180 the
   * desk), g = how far from the floor spot into the seat (0–1), s = how far scooted in to the
   * desk (0–1). Left out = stays as it is. In between they ease, so body, chair and position move
   * as one.
   */
  a?: number;
  g?: number;
  s?: number;
  /** Mirror the sprite for this step (looking the other way). */
  flip?: boolean;
  /** A face for this step only. */
  face?: string;
}

interface Clip {
  steps: Step[];
  /** Arcs that lift the whole sprite: start (ms from clip start), length, height in pixels. */
  air?: Array<[number, number, number]>;
  /** Torso keyframes [time in ms, height in cells] replace the rig's whole-row body offsets.
   * Positive lifts the shoulders, negative bends the knees. Both feet stay on their stride. */
  weight?: Array<[number, number]>;
  /** Face for the whole clip (a step's own face wins). */
  face?: string;
  /** Higher can cut into lower. */
  priority: number;
  /** Plays while sitting (arms and head only). */
  seated?: boolean;
  /** Its steps turn the swivel chair (Step.a / s), and 'turn' steps pick the view from the angle. */
  turns?: boolean;
}

/** Base loops. Walk/run cadence matches the walking speed in the room (see Room.tsx). */
export const LOOPS: Record<Base, Step[]> = {
  // 2026-12-03: slower, calmer breathing (was 1.3 s / 1.1 s, which read as a twitch).
  idle: [
    { f: 'stand', ms: 1700 },
    { f: 'inhale', ms: 1300 },
  ],
  walk: [
    { f: 'walk1', ms: 65 },
    { f: 'walkPushL', ms: 65 },
    { f: 'walk2', ms: 65 },
    { f: 'walkPassL', ms: 65 },
    { f: 'walk3', ms: 65 },
    { f: 'walkPushR', ms: 65 },
    { f: 'walk4', ms: 65 },
    { f: 'walkPassR', ms: 65 },
  ],
  run: [
    { f: 'run1', ms: 45 },
    { f: 'runPushL', ms: 45 },
    { f: 'run2', ms: 45 },
    { f: 'runPassL', ms: 45 },
    { f: 'run3', ms: 45 },
    { f: 'runPushR', ms: 45 },
    { f: 'run4', ms: 45 },
    { f: 'runPassR', ms: 45 },
  ],
  sit: [
    { f: 'stand', ms: 1500 },
    { f: 'inhale', ms: 1200 },
  ],
  // At the desk (2026-12-06): typing in bursts like a real person, with pauses to read the screen.
  desk: [
    { f: 'type1', ms: 120 },
    { f: 'type2', ms: 110 },
    { f: 'type1', ms: 130 },
    { f: 'type2', ms: 110 },
    { f: 'type1', ms: 120 },
    { f: 'typeRest', ms: 480 },
    { f: 'type2', ms: 120 },
    { f: 'type1', ms: 110 },
    { f: 'type2', ms: 130 },
    { f: 'typeRest', ms: 300 },
    { f: 'typeRead', ms: 1100 },
    { f: 'typeRest', ms: 260 },
    { f: 'type1', ms: 110 },
    { f: 'type2', ms: 120 },
    { f: 'type1', ms: 110 },
    { f: 'type2', ms: 120 },
    { f: 'type1', ms: 110 },
    { f: 'type2', ms: 120 },
    { f: 'typeRest', ms: 700 },
    { f: 'backBreath', ms: 900 },
    { f: 'typePeer', ms: 800 },
    { f: 'typeRest', ms: 300 },
  ],
  sleep: [
    { f: 'stand', ms: 1800 },
    { f: 'inhale', ms: 1800 },
  ],
};

/**
 * Getting into and out of a seat (2026-12-06, PC rework later that day). These play once when the
 * base changes. Each step says where the seat is at its end (see Step), and the room moves the
 * character and turns the chair from the same numbers, so there is one clock for all of it.
 *
 * The desk: sit down facing out, glance at the computer, then the chair and the body swivel round
 * together (ease in, ease out, a little settle past the end like a real chair), scoot in, hands on
 * the keys. Getting up is the same backwards.
 */
export const BRIDGES = {
  sitIn: [
    { f: 'sitBend', ms: 100, g: 0.35 },
    { f: 'sitLow', ms: 120, g: 0.8 },
    { f: 'sitLand', ms: 120, g: 1 },
    { f: 'sitDone', ms: 80 },
  ],
  sitOut: [
    { f: 'riseLean', ms: 110 },
    { f: 'sitLow', ms: 100, g: 0.55 },
    { f: 'sitBend', ms: 100, g: 0.15 },
    { f: 'standFront', ms: 70, g: 0 },
  ],
  deskIn: [
    { f: 'sitBend', ms: 110, g: 0.35, a: 0, s: 0 },
    { f: 'sitLow', ms: 130, g: 0.8 },
    { f: 'sitLand', ms: 120, g: 1 },
    { f: 'sitDone', ms: 120 },
    { f: 'glance', ms: 200 },
    { f: 'turn', ms: 980, a: 180 },
    { f: 'backSit', ms: 90 },
    { f: 'deskReach', ms: 280, s: 1 },
    { f: 'typeRest', ms: 200 },
  ],
  deskOut: [
    { f: 'typeRest', ms: 90 },
    { f: 'backSit', ms: 260, s: 0, g: 1 },
    { f: 'turn', ms: 900, a: 0 },
    { f: 'sitDone', ms: 110 },
    { f: 'riseLean', ms: 120 },
    { f: 'sitLow', ms: 110, g: 0.55 },
    { f: 'sitBend', ms: 110, g: 0.15 },
    { f: 'standFront', ms: 80, g: 0 },
  ],
} satisfies Record<string, Step[]>;

/** How long sitting down at the desk takes, up to the hands on the keys. */
export const DESK_IN_MS = BRIDGES.deskIn.reduce((n, s) => n + s.ms, 0);
/** How long getting up takes; the room waits this long before walking off. */
export const getUpMs = (from: Base) => total(from === 'desk' ? BRIDGES.deskOut : BRIDGES.sitOut);
/** @deprecated use getUpMs: the longest way up. */
export const GET_UP_MS = Math.max(...[BRIDGES.sitOut, BRIDGES.deskOut].map((b) => b.reduce((n, s) => n + s.ms, 0)));

/** The swivel chair and how far into the seat the body is, at one moment. */
export interface Seat {
  /** Chair angle in degrees: 0 faces you, 90 faces right, 180 faces the desk. */
  a: number;
  /** 0 = standing on the floor spot, 1 = in the seat. */
  g: number;
  /** 0 = at the chair's spot, 1 = scooted in to the desk. */
  s: number;
}

/** Which way the body looks for a chair angle: front, three-quarter, side, three-quarter back, back. */
export function viewAt(angle: number): FrameId {
  const a = ((angle % 360) + 360) % 360;
  const d = a > 180 ? 360 - a : a;
  if (d < 24) return 'swFront';
  if (d < 66) return 'swFront3q';
  if (d < 114) return 'swSide';
  if (d < 156) return 'swBack3q';
  return 'swBack';
}

const easeInOut = (u: number) => (u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2);
/**
 * A chair turning (2026-12-06): pushes off slowly, turns, slows down, swings a few degrees past
 * where it stops and settles back, like a real swivel chair. 0 → 1 at the ends.
 */
export function swivelEase(u: number): number {
  const x = Math.min(1, Math.max(0, u));
  const base = x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
  const over = x > 0.62 ? 0.035 * Math.sin((Math.PI * (x - 0.62)) / 0.38) : 0;
  return base + over;
}

/**
 * The pose for a step at a chair angle: 'turn' follows the angle, and a pose drawn for the other
 * way round (typing from behind while the chair still faces you, say after getting up half-way
 * through the turn) gives way to the view the chair really has, so body and chair never disagree.
 */
function fitView(f: FrameId | 'turn', a: number): FrameId {
  if (f === 'turn') return viewAt(a);
  const v = (FRAMES[f] as Frame).view;
  const want = viewAt(a);
  if (v === 'back' && want !== 'swBack') return want;
  if ((FRAMES[f] as Frame).seat && v === 'front' && want !== 'swFront' && want !== 'swFront3q') return want;
  return f;
}

/** Where the seat is `t` ms into these steps, starting from `from`. Pure, for the sprite and the room. */
export function seatAt(steps: Step[], t: number, from: Seat): { seat: Seat; frame: FrameId } {
  let acc = 0;
  let cur = { ...from };
  for (const st of steps) {
    const end = acc + st.ms;
    const next: Seat = { a: st.a ?? cur.a, g: st.g ?? cur.g, s: st.s ?? cur.s };
    if (t < end) {
      const u = Math.max(0, (t - acc) / st.ms);
      const e = easeInOut(u);
      const seat: Seat = {
        a: cur.a + (next.a - cur.a) * (st.a != null && st.a !== cur.a ? swivelEase(u) : e),
        g: cur.g + (next.g - cur.g) * e,
        s: cur.s + (next.s - cur.s) * e,
      };
      return { seat, frame: fitView(st.f, seat.a) };
    }
    cur = next;
    acc = end;
  }
  const last = steps[steps.length - 1];
  return { seat: cur, frame: fitView(last.f, cur.a) };
}

/** The seat while just sitting there (no bridge playing). */
export function restingSeat(base: Base): Seat {
  if (base === 'desk') return { a: 180, g: 1, s: 1 };
  if (base === 'sit') return { a: 0, g: 1, s: 0 };
  return { a: 0, g: 0, s: 0 };
}

const rep = (n: number, steps: Step[]) => Array.from({ length: n }, () => steps).flat();

export const CLIPS: Record<ClipName, Clip> = {
  // Wind up, push off, hang in the air, land with a squash and stand back up.
  jump: {
    priority: 3,
    steps: [
      { f: 'crouch', ms: 65 },
      { f: 'raiseBoth', ms: 45 },
      { f: 'launch', ms: 60 },
      { f: 'air', ms: 80 },
      { f: 'tuck', ms: 120 },
      { f: 'airOut', ms: 90 },
      { f: 'brace', ms: 60 },
      { f: 'land', ms: 65 },
      { f: 'land1', ms: 75 },
      { f: 'stand', ms: 60 },
    ],
    // Load the legs, extend into the rise, then open out before touching down at 520 ms.
    air: [[100, 420, 6]],
    weight: [[65, -1.35], [130, .75], [285, 0], [465, .25], [520, 0], [580, -1.55], [680, .12]],
  },
  // Finished something big (level up, a reward): one jump with both arms up, a fist pump, done.
  // 2026-12-02: calmer than before (no waving loop, lower jump), so it feels proud rather than silly.
  celebrate: {
    priority: 5,
    face: 'grin',
    steps: [
      { f: 'crouch', ms: 90 },
      { f: 'crouch2', ms: 70 },
      { f: 'launch', ms: 90 },
      { f: 'armsUp', ms: 260 },
      { f: 'airOut', ms: 90 },
      { f: 'land', ms: 90 },
      { f: 'land1', ms: 100 },
      { f: 'pumpLow', ms: 130 },
      { f: 'pump', ms: 420, face: 'starstruck' },
      { f: 'settle', ms: 140 },
    ],
    air: [[160, 440, 6]],
    weight: [[115, -1.6], [195, .85], [370, .35], [600, 0], [665, -1.5], [860, -.45], [970, .5], [1260, .15], [1390, -.45]],
  },
  // A quest done: one small hop with both arms up.
  cheer: {
    priority: 4,
    face: 'grin',
    steps: [
      { f: 'crouch', ms: 90 },
      { f: 'raiseBoth', ms: 70 },
      { f: 'armsUp', ms: 280 },
      { f: 'land1', ms: 90 },
      { f: 'pumpLow', ms: 110 },
      { f: 'pump', ms: 360 },
      { f: 'settle', ms: 120 },
    ],
    air: [[90, 350, 3]],
    weight: [[65, -.95], [160, .6], [440, 0], [500, -.85], [670, .3], [925, 0], [1040, -.35]],
  },
  hop: {
    priority: 2,
    steps: [
      { f: 'crouch', ms: 70 },
      { f: 'airOut', ms: 260 },
      { f: 'land', ms: 70 },
      { f: 'land1', ms: 70 },
    ],
    air: [[70, 260, 2]],
    weight: [[45, -.7], [110, .45], [330, 0], [380, -.7]],
  },
  wave: {
    priority: 1,
    seated: true,
    weight: [[140, .48], [330, .18], [545, .5], [795, .15], [1050, .42], [1280, -.18]],
    steps: [{ f: 'raiseR', ms: 80 }, { f: 'wave1', ms: 120 }, ...rep(3, [{ f: 'wave2', ms: 170 }, { f: 'wave1', ms: 170 }]), { f: 'raiseR', ms: 90 }, { f: 'stand', ms: 120 }],
  },
  look: {
    priority: 1,
    seated: true,
    steps: [
      { f: 'lookR', ms: 650 },
      { f: 'stand', ms: 220 },
      { f: 'lookR', ms: 650, flip: true },
      { f: 'stand', ms: 300 },
    ],
  },
  stretch: {
    priority: 1,
    face: 'calm',
    weight: [[140, .3], [415, 1], [955, .76], [1340, -.62]],
    steps: [
      { f: 'inhale', ms: 160 },
      { f: 'raiseBoth', ms: 110 },
      { f: 'stretch', ms: 900 },
      { f: 'raiseBoth', ms: 120 },
      { f: 'settle', ms: 160 },
      { f: 'stand', ms: 200 },
    ],
  },
  yawn: {
    priority: 1,
    seated: true,
    face: 'sleepy',
    weight: [[195, .45], [480, .8], [1180, .35], [1520, -.52]],
    steps: [
      { f: 'inhale', ms: 200 },
      { f: 'raiseR', ms: 110 },
      { f: 'yawn', ms: 1100 },
      { f: 'raiseR', ms: 110 },
      { f: 'settle', ms: 160 },
      { f: 'stand', ms: 200 },
    ],
  },
  nod: {
    priority: 1,
    seated: true,
    steps: rep(3, [
      { f: 'nod', ms: 160 },
      { f: 'stand', ms: 180 },
    ]),
  },
  reach: {
    priority: 2,
    face: 'grin',
    weight: [[70, -.45], [270, .4], [750, .15], [890, -.35]],
    steps: [
      { f: 'settle', ms: 90 },
      { f: 'reach', ms: 700 },
      { f: 'settle', ms: 110 },
      { f: 'stand', ms: 150 },
    ],
  },
  // Emotes you can pick in the room (2026-12-02). Slower holds and a settle frame at the end, so
  // each one reads as a gesture instead of a twitch.
  dance: {
    priority: 2,
    face: 'grin',
    weight: [[100, .55], [275, -.8], [460, .55], [635, -.8], [820, .55], [995, -.8], [1180, .55], [1355, -.8]],
    steps: [...rep(2, [
      { f: 'dance1', ms: 190 },
      { f: 'dance2', ms: 170 },
      { f: 'dance3', ms: 190 },
      { f: 'dance4', ms: 170 },
    ]), { f: 'settle', ms: 140 }],
  },
  flex: {
    priority: 2,
    face: 'grin',
    weight: [[190, -.85], [500, 1], [1030, .7], [1310, -.55]],
    steps: [
      { f: 'settle', ms: 100 },
      { f: 'flex1', ms: 240 },
      { f: 'raiseBoth', ms: 90 },
      { f: 'flex2', ms: 700 },
      { f: 'raiseBoth', ms: 100 },
      { f: 'settle', ms: 150 },
      { f: 'stand', ms: 120 },
    ],
  },
  bow: {
    priority: 1,
    face: 'calm',
    weight: [[280, -1.75], [670, -1.6], [990, .2]],
    steps: [
      { f: 'bow1', ms: 170 },
      { f: 'bow2', ms: 600 },
      { f: 'bow1', ms: 170 },
      { f: 'stand', ms: 160 },
    ],
  },
  clap: {
    priority: 1,
    seated: true,
    face: 'grin',
    weight: [[120, .25], [185, -.35], [370, .25], [445, -.35], [620, .25], [705, -.35], [880, .25], [965, -.35]],
    steps: [...rep(4, [
      { f: 'clap1', ms: 130 },
      { f: 'clap2', ms: 130 },
    ]), { f: 'stand', ms: 140 }],
  },
  think: {
    priority: 1,
    seated: true,
    steps: [
      { f: 'liftR', ms: 100 },
      { f: 'think', ms: 1500 },
      { f: 'liftR', ms: 110 },
      { f: 'stand', ms: 160 },
    ],
  },
  shrug: {
    priority: 1,
    seated: true,
    face: 'calm',
    weight: [[195, .9], [770, .65], [965, -.36]],
    steps: [
      { f: 'inhale', ms: 120 },
      { f: 'shrug', ms: 750 },
      { f: 'settle', ms: 140 },
      { f: 'stand', ms: 120 },
    ],
  },
  salute: {
    priority: 1,
    seated: true,
    face: 'calm',
    weight: [[185, .67], [960, .47], [1180, -.12]],
    steps: [
      { f: 'raiseR', ms: 90 },
      { f: 'salute', ms: 1000 },
      { f: 'raiseR', ms: 100 },
      { f: 'stand', ms: 160 },
    ],
  },
  // At the desk (2026-12-06): small things people do at a computer.
  deskStretch: {
    priority: 1,
    seated: true,
    face: 'calm',
    weight: [[440, .88], [1090, .65], [1510, -.42]],
    steps: [
      { f: 'typeRest', ms: 120 },
      { f: 'deskArmsOut', ms: 120 },
      { f: 'deskStretch', ms: 1000 },
      { f: 'deskArmsOut', ms: 140 },
      { f: 'backBreath', ms: 240 },
      { f: 'typeRest', ms: 200 },
    ],
  },
  deskScratch: {
    priority: 1,
    seated: true,
    steps: [
      { f: 'typeRest', ms: 120 },
      ...rep(3, [
        { f: 'deskScratch', ms: 170 },
        { f: 'deskScratch2', ms: 170 },
      ]),
      { f: 'deskScratch', ms: 300 },
      { f: 'typeRead', ms: 500 },
    ],
  },
  // Pushes back from the desk a little, swivels round with the chair to look at you and waves,
  // then turns back and scoots in again (2026-12-06: the chair turns too, it used to stay put).
  deskLook: {
    priority: 1,
    seated: true,
    turns: true,
    face: 'grin',
    steps: [
      { f: 'typeRest', ms: 80 },
      { f: 'backSit', ms: 220, s: 0.35 },
      { f: 'turn', ms: 720, a: 12 },
      { f: 'faceSit', ms: 120 },
      { f: 'faceWave1', ms: 130 },
      ...rep(2, [
        { f: 'faceWave2' as const, ms: 170 },
        { f: 'faceWave1' as const, ms: 170 },
      ]),
      { f: 'faceSit', ms: 280 },
      { f: 'turn', ms: 720, a: 180 },
      { f: 'backSit', ms: 120 },
      { f: 'deskReach', ms: 200, s: 1 },
      { f: 'typeRest', ms: 120 },
    ],
  },
  // Nodding along to music.
  deskNod: {
    priority: 1,
    seated: true,
    steps: [...rep(5, [
      { f: 'typeRead', ms: 230 },
      { f: 'typeRest', ms: 230 },
    ])],
  },
  none: { priority: 0, seated: true, steps: [{ f: 'stand', ms: 1200 }] },
};

/** The emotes you can pick in the room, in the order the picker shows them. */
/** Emote menu entries. Their pixel icons live in world/room/EmoteIcons.tsx (no emoji, 2026-12-02). */
export const EMOTES: Array<{ id: ClipName; name: string; lt: string }> = [
  { id: 'wave', name: 'Wave', lt: 'Mojuoti' },
  { id: 'nod', name: 'Nod', lt: 'Linktelėti' },
  { id: 'clap', name: 'Clap', lt: 'Ploti' },
  { id: 'bow', name: 'Bow', lt: 'Nusilenkti' },
  { id: 'flex', name: 'Flex', lt: 'Raumenys' },
  { id: 'dance', name: 'Dance', lt: 'Šokis' },
  { id: 'think', name: 'Think', lt: 'Galvoti' },
  { id: 'shrug', name: 'Shrug', lt: 'Gūžtelėti' },
  { id: 'salute', name: 'Salute', lt: 'Saliutas' },
  { id: 'stretch', name: 'Stretch', lt: 'Pasitempti' },
];

export const isEmote = (id: unknown): id is ClipName => EMOTES.some((e) => e.id === id);

export interface Sample {
  frame: FrameId;
  /** While moving, the legs stay on the walk cycle and only the upper pose comes from the jump. */
  armsFrom?: FrameId;
  /** Sprite pixels the whole sprite is lifted (jumps). Fractional: drawn at screen-pixel steps. */
  lift: number;
  flip: boolean;
  face?: string;
  /** The clip playing now, if any. */
  clip: ClipName | null;
  /** Swivel chair angle and how far into the seat (2026-12-06). */
  seat: Seat;
}

/** Combine a moving jumper's arms and stride without changing the shared frames.
 * Smooth breathing and weight shifts are drawn in screen pixels by CharacterSprite.
 * Keep the original integer offsets only for clips without a weight curve and the duvet. */
export function rigFor(sample: Sample, base: Base): Frame {
  const rig: Frame = FRAMES[sample.frame];
  if (sample.armsFrom) return { ...rig, arms: (FRAMES[sample.armsFrom] as Frame).arms };
  const smoothBody = sample.clip ? CLIPS[sample.clip].weight
    : sample.frame === 'settle' || (sample.frame === 'inhale' && base !== 'sleep');
  return smoothBody && rig.body ? { ...rig, body: 0 } : rig;
}

/**
 * Height of a jump at u (0 = take-off, 1 = landing), from 0 up to 1 and back (2026-12-03).
 * A real throw is a parabola; this one leaves the floor a touch faster and hangs a moment at the
 * top, which reads as springy rather than floaty. The value is NOT rounded to whole sprite pixels
 * any more: the sprite draws it at screen-pixel steps, so the arc glides instead of jumping
 * 2–3 big pixels at a time.
 */
export function arc(u: number): number {
  const p = 4 * u * (1 - u);
  return p * (1.15 - 0.15 * p);
}

const total = (steps: Step[]) => steps.reduce((n, s) => n + s.ms, 0);

/** Zero velocity at each change of direction, independent of how often the screen refreshes. */
function blend(from: number, to: number, at: number) {
  const u = Math.max(0, Math.min(1, at));
  return from + (to - from) * u * u * (3 - 2 * u);
}

function at(steps: Step[], t: number): Step {
  let acc = 0;
  for (const s of steps) {
    acc += s.ms;
    if (t < acc) return s;
  }
  return steps[steps.length - 1];
}

/** The state machine. Pure (no timers): the caller passes the time, so it is easy to test. */
export class Animator {
  base: Base = 'idle';
  private baseT0 = 0;
  private settleUntil = 0;
  private leanUntil = 0;
  private transferFrom = 0;
  /** Sitting down or getting up: plays before the base loop (see BRIDGES). */
  private bridge: { steps: Step[]; t0: number; length: number; from: Seat } | null = null;
  /** Where the seat was at the last sample, so a new bridge starts from there (no snapping). */
  private seatNow: Seat = { a: 0, g: 0, s: 0 };
  private clip: { name: ClipName; t0: number; length: number; from: number } | null = null;
  private lastKey = -Infinity;
  /** With reduced motion: no bobbing, bouncing or arcs, only faces and arm poses. */
  reduced: boolean;
  /** Called once when a clip finishes on its own (not when it's cut off). */
  onEnd?: (name: ClipName) => void;

  constructor(now = 0, reduced = false) {
    this.baseT0 = now;
    this.reduced = reduced;
  }

  get playing(): ClipName | null {
    return this.clip?.name ?? null;
  }

  get moving(): boolean {
    return this.base === 'walk' || this.base === 'run';
  }

  /** A preference change while playing must also stop the chair, even if the base stays 'desk'. */
  setReduced(reduced: boolean) {
    if (reduced === this.reduced) return;
    this.reduced = reduced;
    this.leanUntil = this.settleUntil = 0;
    this.bridge = this.clip = null;
    this.seatNow = restingSeat(this.base);
  }

  /** Vertical travel above the waist, leaving planted feet on their own grid.
   * One breath per idle loop, two weight transfers per full stride. */
  torsoLift(now: number): number {
    if (this.reduced || this.bridge) return 0;
    if (this.clip) {
      const { name, t0, length, from } = this.clip;
      const curve = CLIPS[name].weight;
      if (!curve) return 0;
      const t = now - t0;
      let start = 0, value = from;
      for (const [end, target] of curve) {
        if (t <= end) return blend(value, target, (t - start) / (end - start));
        start = end;
        value = target;
      }
      // Join the live stride at the end, even if the player changed speed midair.
      return blend(value, this.moving ? this.loopLift(now) : 0, (t - start) / (length - start));
    }
    if (now < this.settleUntil) {
      const u = (now - this.baseT0) / (this.settleUntil - this.baseT0);
      return u < .4 ? blend(this.transferFrom, -.75, u / .4) : blend(-.75, 0, (u - .4) / .6);
    }
    if (now < this.leanUntil) return blend(this.transferFrom, 0, 1 - (this.leanUntil - now) / 90);
    return this.loopLift(now);
  }

  private loopLift(now: number) {
    if (now < this.baseT0 || (!this.moving && this.base !== 'idle' && this.base !== 'sit')) return 0;
    const period = total(LOOPS[this.base]) / (this.moving ? 2 : 1);
    const phase = ((now - this.baseT0) % period) / period;
    const height = this.base === 'run' ? 1 : this.moving ? .76 : .58;
    return height * .5 * (1 - Math.cos(phase * 2 * Math.PI));
  }

  setBase(next: Base, now: number) {
    if (next === this.base) return;
    const prev = this.base;
    const loops = (b: Base) => b === 'walk' || b === 'run';
    if (loops(prev) !== loops(next)) this.transferFrom = this.torsoLift(now);
    if (loops(prev) && loops(next)) {
      // Walk ↔ run: carry on from the same point of the stride so the feet don't jump.
      const phase = (Math.max(0, now - this.baseT0) % total(LOOPS[prev])) / total(LOOPS[prev]);
      this.baseT0 = now - phase * total(LOOPS[next]);
    } else {
      this.baseT0 = now;
    }
    // Stopping: one frame where the weight settles, instead of snapping to a stand.
    // 2026-12-03: a little longer (was 80 / 120 ms) so stopping eases out instead of snapping.
    if (loops(prev) && next === 'idle' && !this.clip) this.settleUntil = now + (prev === 'run' ? 180 : 130);
    else this.settleUntil = 0;
    // Starting from a stand: lean into the first step for a moment instead of jumping straight
    // into a full stride.
    if (!loops(next) || this.reduced) this.leanUntil = 0;
    else if (!loops(prev)) this.leanUntil = now + 90;
    else if (now >= this.leanUntil) this.leanUntil = 0;
    // ...and the stride itself starts once the lean is done, on its first frame.
    if (this.leanUntil) this.baseT0 = this.leanUntil;
    // Sitting down / getting up (2026-12-06): a few in-between frames instead of a pop.
    const seated = (b: Base) => b === 'sit' || b === 'desk';
    let bridge: Step[] | null = null;
    if (!this.reduced) {
      if (seated(next) && !seated(prev) && prev !== 'sleep') bridge = next === 'desk' ? BRIDGES.deskIn : BRIDGES.sitIn;
      else if (seated(prev) && next === 'idle') bridge = prev === 'desk' ? BRIDGES.deskOut : BRIDGES.sitOut;
    }
    // A bridge starts from wherever the seat is now: getting up half-way through sitting down
    // turns back from the angle the chair has reached instead of jumping (2026-12-06).
    const from: Seat = bridge ? { ...this.seatNow, ...(seated(prev) || this.bridge ? {} : { a: 0, g: 0, s: 0 }) } : this.seatNow;
    this.bridge = bridge ? { steps: bridge, t0: now, length: total(bridge), from } : null;
    if (!bridge) this.seatNow = restingSeat(next);
    if (bridge) {
      this.baseT0 = now + total(bridge);
      this.settleUntil = 0;
    }
    // Starting to move (or lying down) cuts off a gesture; a jump can carry on into a walk.
    if (this.clip && (next === 'sleep' || prev === 'desk' || (loops(next) && this.clip.name !== 'jump') || (seated(next) && !CLIPS[this.clip.name].seated))) this.clip = null;
    this.base = next;
  }

  /** Starts a clip. Returns false if it can't play now (moving, sitting, or a stronger clip is on). */
  play(name: ClipName, now: number, key?: number): boolean {
    // The room offers the newest of several events. When an emote expires an older jump
    // can surface again. Consume each timestamp/counter once, including rejected inputs.
    if (key !== undefined) {
      if (key <= this.lastKey) return false;
      this.lastKey = key;
    }
    const c = CLIPS[name];
    if (name.startsWith('desk') && this.base !== 'desk') return false;
    if (this.base === 'sleep' && name !== 'none') return false;
    if ((this.base === 'sit' || this.base === 'desk') && !c.seated) return false;
    if (this.moving && name !== 'jump') return false;
    if (this.clip && now - this.clip.t0 < this.clip.length) {
      const current = CLIPS[this.clip.name];
      // Repeated taps must not teleport a jumper to the floor or snap a turning chair back.
      if (current.priority > c.priority || current.turns || (current.air && name === this.clip.name)) return false;
    }
    // A gesture requested while getting up must still be visible after the chair finishes.
    const t0 = this.bridge ? Math.max(now, this.bridge.t0 + this.bridge.length) : now;
    this.clip = { name, t0, length: total(c.steps), from: this.torsoLift(now) };
    this.settleUntil = 0;
    return true;
  }

  stop() {
    if (this.clip && CLIPS[this.clip.name].turns && !this.bridge) this.seatNow = restingSeat(this.base);
    this.clip = null;
  }

  /** True while sitting down or getting up. */
  get bridging(): boolean {
    return !!this.bridge;
  }

  sample(now: number): Sample {
    const br = this.bridge;
    if (br) {
      const t = now - br.t0;
      if (t < br.length) {
        const { seat, frame } = seatAt(br.steps, Math.max(0, t), br.from);
        this.seatNow = seat;
        return { frame, lift: 0, flip: false, clip: null, seat };
      }
      this.bridge = null;
      this.seatNow = restingSeat(this.base);
    }
    const clip = this.clip;
    if (clip) {
      const t = now - clip.t0;
      if (t >= clip.length) {
        this.stop();
        // Anchor to the exact end, even across a skipped frame or a hidden tab.
        if (!this.moving) this.baseT0 = clip.t0 + clip.length;
        this.onEnd?.(clip.name);
      } else {
        const def = CLIPS[clip.name];
        // While walking a jump keeps the stride; only the arc and arms come from the clip.
        const s = at(def.steps, t);
        let lift = 0;
        if (!this.reduced)
          for (const [start, len, h] of def.air ?? []) {
            const u = (t - start) / len;
            if (u > 0 && u < 1) lift = Math.max(lift, arc(u) * h);
          }
        let frame: FrameId = this.reduced && s.f !== 'lookR' ? 'stand' : s.f === 'turn' ? viewAt(this.seatNow.a) : s.f;
        const armsFrom = this.moving && !this.reduced && frame !== 'stand' ? frame : undefined;
        if (this.moving) {
          const lf = at(LOOPS[this.base], (now - this.baseT0) % total(LOOPS[this.base])).f;
          frame = lf === 'turn' ? viewAt(this.seatNow.a) : lf;
        }
        let seat = this.seatNow;
        if (def.turns && !this.reduced) {
          // A clip that turns the chair (deskLook): the same timeline as getting in and out.
          const r = seatAt(def.steps, t, restingSeat(this.base));
          seat = r.seat;
          if (!this.reduced) frame = r.frame;
        }
        this.seatNow = seat;
        return { frame, armsFrom, lift, flip: !this.reduced && !!s.flip, face: s.face ?? def.face, clip: clip.name, seat };
      }
    }
    const seat = this.seatNow;
    if (now < this.settleUntil && !this.reduced) return { frame: 'settle', lift: 0, flip: false, clip: null, seat };
    if (now < this.leanUntil && this.moving) return { frame: 'lean', lift: 0, flip: false, clip: null, seat };
    if (this.reduced && !this.moving) return { frame: this.base === 'desk' ? 'typeRest' : 'stand', lift: 0, flip: false, clip: null, seat };
    const loop = LOOPS[this.base];
    const t = (now - this.baseT0) % total(loop);
    const f = at(loop, t < 0 ? 0 : t).f;
    return { frame: f === 'turn' ? viewAt(seat.a) : f, lift: 0, flip: false, clip: null, seat };
  }
}

/** Which way the pet's feet are while it trots along (0 still, 1 / 2 the two steps). */
export function petStepFor(frame: FrameId): 0 | 1 | 2 {
  if (frame.endsWith('PushL') || frame.endsWith('PassL')) return 1;
  if (frame.endsWith('PushR') || frame.endsWith('PassR')) return 2;
  if (frame === 'walk1' || frame === 'run1' || frame === 'walk2' || frame === 'run2') return 1;
  if (frame === 'walk3' || frame === 'run3' || frame === 'walk4' || frame === 'run4') return 2;
  return 0;
}
