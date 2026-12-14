import { Mask, Px, luma, mixHex, ramp, type Pt } from './raster';
import { fromHsl, hasReflection, shade } from './finish';

/**
 * Pixel-art cars, side view, facing right (2026-11-16).
 * One canvas size and one pixel size for every car, so a hatchback, a pickup and a hypercar
 * stand at their true sizes next to each other. Wheels are big on purpose (arcade-racer look).
 *
 * Shapes are written as [x, height above the ground] points; the drawer turns them into pixels,
 * cuts the wheel arches, shades the paint (light from the top left), adds glass, lights, trim,
 * the chosen parts and livery, then outlines the whole sprite.
 */

export const CAR_W = 128;
export const CAR_H = 50;
/** The ground row (height 0). */
export const GY = 46;

export type Extra =
  | 'scoop'
  | 'blower'
  | 'vents'
  | 'roofrack'
  | 'exhaust'
  | 'lightpod'
  | 'snorkel'
  | 'fin'
  | 'batfins'
  | 'sidepipes'
  | 'louvers'
  | 'bed'
  | 'softtop'
  | 'underglow'
  | 'turbine'
  | 'wheelie'
  | 'pins'
  | 'number'
  | 'spare'
  | 'ghostgear'
  | 'tailfins';

export interface CarShape {
  /** Upper outline from the rear end to the front end. */
  top: Pt[];
  /** Lower outline from the front end back to the rear end. */
  bottom: Pt[];
  glass: Pt[];
  pillars?: number[];
  belt: number;
  wheels: [number, number];
  r: number;
  /** Rear wheel radius when different (pro-street muscle). */
  rr?: number;
  head: Pt[];
  tail: Pt[];
  doors?: number[];
  handle?: number;
  mirror?: [number, number];
  intake?: Pt[][];
  extras?: Extra[];
  /** Factory parts. */
  rim: string;
  spoiler: string;
  kit?: string;
  livery?: string;
  rimColor?: string;
  /** Tyre wall in pixels (default 3). */
  tyre?: number;
  /** Underglow colour (default purple). */
  glow?: string;
}

/* ------------------------------------------------------------------ shapes */

export const SHAPES: Record<string, CarShape> = {
  /** Small, upright city hatchback: short nose, tall glasshouse, cheeky round lights. */
  hatch: {
    top: [[22, 13], [21, 22], [22, 28], [26, 33], [30, 34], [62, 34], [66, 33], [78, 24], [94, 22], [101, 20], [104, 17], [105, 12]],
    bottom: [[104, 7], [101, 4], [26, 4], [22, 7]],
    glass: [[25, 25], [27, 31], [30, 32.5], [61, 32.5], [64, 31.5], [74, 25]],
    pillars: [44, 31],
    belt: 24,
    wheels: [34, 91],
    r: 9,
    head: [[98, 20], [102, 19], [103, 16], [99, 16]],
    tail: [[22, 23], [24, 23], [24, 17], [21.5, 17]],
    doors: [47, 73],
    handle: 50,
    mirror: [74, 25],
    intake: [[[101, 11], [105, 11], [104, 7], [101, 7]]],
    rim: 'five',
    spoiler: 'lip',
  },
  /** Long, low estate with a roof rack. */
  wagon: {
    top: [[12, 13], [12, 22], [14, 29], [17, 32], [62, 32], [67, 31], [80, 24], [100, 21], [109, 19], [113, 15], [113, 11]],
    bottom: [[112, 7], [108, 4], [16, 4], [12, 7]],
    glass: [[16, 24], [18, 30], [20, 31], [61, 31], [65, 30], [77, 24]],
    pillars: [32, 50],
    belt: 23,
    wheels: [29, 97],
    r: 9,
    head: [[106, 19], [111, 18], [112, 15], [106, 16]],
    tail: [[12, 22], [15, 22], [15, 16], [12, 16]],
    doors: [52, 76],
    handle: 55,
    mirror: [78, 24],
    intake: [[[109, 11], [113, 11], [112, 7], [109, 7]]],
    extras: ['roofrack'],
    rim: 'multi',
    spoiler: 'none',
  },
  /** Pickup truck: tall cab, open bed, chunky tyres. */
  pickup: {
    top: [[10, 16], [10, 25], [46, 25], [46, 26], [49, 37], [53, 39], [71, 39], [75, 37], [84, 29], [104, 28], [113, 26], [116, 22], [116, 14]],
    bottom: [[116, 9], [112, 7], [14, 7], [10, 10]],
    glass: [[50, 29], [53, 37], [55, 37.5], [70, 37.5], [73, 36], [81, 29]],
    pillars: [62],
    belt: 28,
    wheels: [27, 98],
    r: 11,
    head: [[110, 27], [115, 26], [115, 22], [110, 23]],
    tail: [[10, 24], [12, 24], [12, 18], [10, 18]],
    doors: [47, 80],
    handle: 51,
    mirror: [82, 30],
    intake: [[[110, 21], [116, 21], [116, 15], [110, 15]]],
    extras: ['bed'],
    rim: 'offroad',
    spoiler: 'none',
    tyre: 4,
  },
  /** Boxy off-roader with a snorkel and a spare wheel on the back. */
  offroad: {
    top: [[14, 15], [14, 37], [16, 40], [70, 40], [73, 38], [80, 30], [100, 29], [108, 28], [110, 24], [110, 14]],
    bottom: [[110, 9], [106, 8], [18, 8], [14, 11]],
    glass: [[18, 30], [18, 37.5], [69, 37.5], [72, 36], [78, 30]],
    pillars: [36, 54],
    belt: 29,
    wheels: [31, 93],
    r: 11,
    head: [[105, 27], [109, 27], [109, 23], [105, 23]],
    tail: [[14, 28], [16, 28], [16, 22], [14, 22]],
    doors: [37, 56, 77],
    handle: 59,
    mirror: [79, 31],
    intake: [[[104, 21], [110, 21], [110, 14], [104, 14]]],
    extras: ['snorkel', 'spare', 'roofrack'],
    rim: 'beadlock',
    spoiler: 'none',
    tyre: 4,
  },
  /** Mid-size sports coupe: long hood, fastback roof. */
  coupe: {
    top: [[14, 12], [14, 19], [17, 22], [28, 23], [38, 25], [50, 31], [57, 32.5], [68, 32.5], [75, 30], [86, 23], [104, 21], [111, 19], [114, 15], [114, 11]],
    bottom: [[113, 6], [108, 4], [20, 4], [15, 6]],
    glass: [[41, 24.5], [50, 30], [57, 31.5], [67, 31.5], [74, 29], [84, 24]],
    pillars: [55],
    belt: 23,
    wheels: [31, 97],
    r: 9,
    head: [[106, 20], [112, 18], [113, 16], [107, 17]],
    tail: [[14, 19], [17, 21], [17, 17], [14, 16]],
    doors: [55, 83],
    handle: 59,
    mirror: [84, 24],
    intake: [[[108, 9], [114, 10], [113, 6], [108, 6]]],
    rim: 'split',
    spoiler: 'duck',
  },
  /** Street tuner: wedge nose, pop-up-light hood, hatch with a big wing. */
  tuner: {
    top: [[14, 12], [14, 20], [17, 24], [30, 26], [42, 29], [52, 31], [66, 31], [74, 28], [86, 22], [104, 19], [111, 17], [114, 13], [114, 10]],
    bottom: [[113, 6], [108, 4], [20, 4], [15, 6]],
    glass: [[33, 25.5], [44, 28.5], [52, 30], [65, 30], [72, 27], [83, 22.5]],
    pillars: [50],
    belt: 22,
    wheels: [31, 97],
    r: 9,
    head: [[105, 18], [112, 16], [112, 14], [105, 15]],
    tail: [[14, 20], [18, 21], [18, 17], [14, 16]],
    doors: [52, 82],
    handle: 56,
    mirror: [83, 23],
    intake: [[[106, 9], [114, 9], [113, 6], [106, 6]]],
    extras: ['vents'],
    rim: 'mesh',
    spoiler: 'wing',
    kit: 'sport',
    livery: 'stripe',
  },
  /** Late-60s muscle: long flat hood, short deck, hood scoop. */
  muscle: {
    top: [[10, 14], [10, 23], [13, 25], [28, 25], [34, 27], [44, 33], [50, 34], [64, 34], [70, 32], [78, 26], [110, 25], [116, 23], [117, 19], [117, 13]],
    bottom: [[117, 8], [113, 5], [16, 5], [10, 8]],
    glass: [[38, 27], [45, 32.5], [50, 33], [63, 33], [68, 31.5], [76, 26]],
    pillars: [56],
    belt: 25,
    wheels: [29, 99],
    r: 10,
    head: [[113, 23], [116, 23], [116, 20], [113, 20]],
    tail: [[10, 22], [13, 22], [13, 18], [10, 18]],
    doors: [55, 77],
    handle: 59,
    mirror: [77, 27],
    intake: [[[111, 18], [117, 18], [117, 13], [111, 13]]],
    extras: ['scoop', 'pins'],
    rim: 'dish',
    spoiler: 'duck',
    livery: 'racing',
  },
  /** 60s open roadster with chrome and whitewalls. */
  classic: {
    top: [[12, 13], [12, 20], [16, 23], [32, 24], [40, 25], [44, 29], [46, 25], [74, 25], [80, 31], [82, 31], [84, 25], [96, 24], [108, 22], [114, 19], [116, 15], [116, 11]],
    bottom: [[115, 7], [110, 5], [18, 5], [12, 8]],
    glass: [[76, 25], [80, 30.5], [82, 30.5], [80, 25]],
    belt: 22,
    wheels: [30, 98],
    r: 9,
    head: [[110, 21], [115, 19], [115, 16], [110, 17]],
    tail: [[12, 19], [15, 21], [15, 17], [12, 16]],
    doors: [54, 78],
    handle: 58,
    intake: [[[110, 12], [116, 12], [115, 8], [110, 8]]],
    extras: ['softtop'],
    rim: 'wire',
    spoiler: 'none',
    livery: 'pinline',
    rimColor: '#e8edf2',
  },
  /** Grand tourer: very long hood, cab set back, smooth tail. */
  gt: {
    top: [[12, 12], [12, 19], [16, 23], [26, 24], [36, 26], [46, 31], [54, 32.5], [64, 32.5], [71, 30], [82, 23], [106, 21], [113, 18], [116, 14], [116, 10]],
    bottom: [[115, 6], [110, 4], [18, 4], [13, 6]],
    glass: [[39, 25.5], [47, 30.5], [54, 31.5], [63, 31.5], [70, 29], [80, 23.5]],
    pillars: [52],
    belt: 23,
    wheels: [29, 99],
    r: 9.5,
    head: [[108, 20], [114, 17], [114, 15], [108, 17]],
    tail: [[12, 19], [16, 21], [16, 17], [12, 16]],
    doors: [52, 80],
    handle: 56,
    mirror: [80, 24],
    intake: [[[109, 8], [116, 9], [115, 5], [109, 5]]],
    extras: ['vents', 'exhaust'],
    rim: 'turbine',
    spoiler: 'lip',
  },
  /** Grand luxury coupe (2026-12-07): very long bonnet, cabin set far back, sloping fastback. */
  grand: {
    top: [[10, 13], [10, 22], [13, 26], [28, 27], [36, 33], [44, 35], [60, 35.5], [67, 34], [76, 27], [100, 24], [112, 22], [117, 18], [118, 12]],
    bottom: [[117, 6], [112, 4], [16, 4], [11, 7]],
    glass: [[38, 31], [45, 34], [60, 34.4], [66, 33], [74, 27.2]],
    pillars: [58],
    belt: 24,
    wheels: [28, 100],
    r: 10,
    head: [[110, 21.5], [116, 19], [116, 17], [110, 19]],
    tail: [[10, 21], [15, 23], [15, 19], [10, 18]],
    doors: [50, 76],
    handle: 54,
    mirror: [75, 26],
    intake: [[[111, 10], [118, 10], [117, 6], [111, 6]], [[84, 18], [92, 18], [92, 16], [84, 16]]],
    extras: ['vents', 'exhaust'],
    rim: 'wire',
    spoiler: 'none',
    livery: 'pinline',
    rimColor: '#d6c38f',
  },
  /** Electric hypercar (2026-12-07): flat and wide, light bars front and back, glowing underside. */
  zenith: {
    top: [[8, 9], [8, 17], [12, 19], [28, 20], [42, 24], [52, 28.5], [62, 29], [70, 27], [78, 21], [98, 16], [110, 13], [116, 10], [117, 7]],
    bottom: [[116, 4], [110, 2], [14, 2], [9, 5]],
    glass: [[50, 25], [56, 27.8], [62, 28], [68, 26], [76, 21]],
    belt: 17,
    wheels: [28, 100],
    r: 9.5,
    head: [[100, 15.5], [113, 11.8], [113, 10.8], [100, 14]],
    tail: [[8, 16], [26, 18], [26, 17], [8, 15]],
    doors: [78],
    extras: ['underglow'],
    rim: 'aero',
    spoiler: 'wing',
    rimColor: '#1f2937',
    glow: '#22d3ee',
  },
  /** Mid-engine supercar: cab forward, side intake, low wedge. */
  super: {
    top: [[14, 11], [14, 19], [18, 21], [32, 22], [46, 27], [56, 30], [66, 30], [74, 27], [86, 20], [104, 17], [111, 15], [115, 12], [115, 9]],
    bottom: [[114, 5], [108, 3], [20, 3], [15, 5]],
    glass: [[48, 26], [56, 29], [66, 29], [73, 26], [84, 20]],
    belt: 19,
    wheels: [30, 98],
    r: 9.5,
    head: [[105, 16], [112, 14], [112, 13], [106, 14]],
    tail: [[14, 18], [19, 19], [19, 16], [14, 15]],
    doors: [80],
    intake: [[[36, 17], [46, 19], [44, 11], [36, 11]], [[108, 7], [115, 8], [114, 4], [108, 4]]],
    extras: ['louvers', 'exhaust'],
    rim: 'split',
    spoiler: 'wing',
    rimColor: '#2a2c33',
  },
  /** Rally hatch: raised, mud flaps, light pod, roof scoop. */
  rally: {
    top: [[20, 15], [19, 24], [21, 30], [25, 35], [29, 36], [60, 36], [64, 35], [76, 26], [93, 24], [101, 22], [104, 19], [105, 14]],
    bottom: [[104, 9], [101, 6], [25, 6], [20, 9]],
    glass: [[24, 27], [26, 33], [29, 34.5], [59, 34.5], [62, 33.5], [72, 27]],
    pillars: [44],
    belt: 26,
    wheels: [33, 91],
    r: 9.5,
    head: [[98, 22], [102, 21], [103, 18], [99, 18]],
    tail: [[20, 25], [22, 25], [22, 19], [20, 19]],
    doors: [46, 71],
    handle: 49,
    mirror: [72, 27],
    intake: [[[100, 13], [105, 13], [104, 9], [100, 9]]],
    extras: ['lightpod', 'number'],
    rim: 'offroad',
    spoiler: 'wing',
    kit: 'rally',
    livery: 'rally',
    rimColor: '#f1f1ec',
  },
  /** Touring race car: saloon with a splitter, wing and race number. */
  touring: {
    top: [[12, 12], [12, 21], [15, 23], [28, 24], [36, 27], [44, 32], [50, 33], [68, 33], [74, 31], [86, 24], [104, 22], [111, 20], [114, 16], [114, 10]],
    bottom: [[114, 5], [109, 3], [18, 3], [12, 6]],
    glass: [[38, 27], [45, 31.5], [50, 32], [67, 32], [72, 30], [83, 24.5]],
    pillars: [58],
    belt: 23,
    wheels: [30, 97],
    r: 9.5,
    head: [[106, 21], [112, 19], [113, 17], [107, 18]],
    tail: [[12, 21], [15, 22], [15, 17], [12, 17]],
    doors: [58, 82],
    mirror: [83, 25],
    intake: [[[107, 9], [114, 10], [114, 5], [107, 5]]],
    extras: ['number', 'exhaust'],
    rim: 'multi',
    spoiler: 'gt',
    kit: 'wide',
    livery: 'racing',
    rimColor: '#e9e3d0',
  },
  /** Tiny boxy city car: all cabin, no nose. */
  kei: {
    top: [[30, 10], [30, 31], [32, 36], [36, 38], [78, 38], [82, 36], [90, 25], [96, 23], [98, 19], [98, 10]],
    bottom: [[98, 6], [95, 4], [33, 4], [30, 6]],
    glass: [[33, 29], [34, 35], [37, 36.5], [77, 36.5], [80, 35], [87, 26]],
    pillars: [56],
    belt: 27,
    wheels: [43, 86],
    r: 8,
    head: [[93, 22], [97, 21], [97, 17], [93, 17]],
    tail: [[30, 27], [32, 27], [32, 20], [30, 20]],
    doors: [58],
    handle: 60,
    mirror: [86, 27],
    rim: 'hubcap',
    spoiler: 'none',
  },
  /** Camper van: tall roof, big side window, sliding door. */
  van: {
    top: [[12, 10], [12, 38], [14, 41], [18, 42], [86, 42], [92, 40], [100, 28], [108, 25], [113, 21], [114, 12]],
    bottom: [[113, 6], [109, 4], [16, 4], [12, 7]],
    glass: [[16, 30], [16, 38], [18, 39], [84, 39], [88, 37.5], [96, 29]],
    pillars: [40, 62, 82],
    belt: 28,
    wheels: [28, 97],
    r: 9,
    head: [[106, 24], [112, 22], [113, 18], [107, 18]],
    tail: [[12, 30], [14, 30], [14, 20], [12, 20]],
    doors: [62, 84],
    handle: 66,
    mirror: [96, 30],
    extras: ['roofrack'],
    rim: 'dish',
    spoiler: 'none',
  },
  /** Smooth electric saloon: long glass roof, flush everything. */
  sedan: {
    top: [[12, 13], [12, 20], [16, 23], [32, 25], [40, 30], [48, 33], [72, 33], [80, 29], [90, 23], [106, 21], [113, 18], [115, 13]],
    bottom: [[114, 6], [110, 4], [16, 4], [12, 7]],
    glass: [[38, 26.5], [46, 31.5], [50, 32], [71, 32], [78, 28.5], [86, 23.5]],
    pillars: [62],
    belt: 23,
    wheels: [31, 97],
    r: 9.5,
    head: [[104, 20], [113, 17], [113, 16], [104, 18]],
    tail: [[12, 19], [16, 20], [16, 18], [12, 17]],
    doors: [60, 84],
    handle: 64,
    mirror: [86, 24],
    rim: 'aero',
    spoiler: 'lip',
    rimColor: '#2a2c33',
  },
  /** Drift coupe: long nose, pop-up-era wedge, wide fenders. */
  drift: {
    top: [[14, 13], [14, 21], [18, 24], [34, 26], [42, 31], [50, 33], [66, 33], [72, 30], [84, 23], [104, 20], [112, 17], [114, 12]],
    bottom: [[113, 6], [109, 3], [18, 3], [14, 6]],
    glass: [[40, 27.5], [48, 32], [52, 32], [65, 32], [70, 29.5], [80, 24]],
    pillars: [58],
    belt: 23,
    wheels: [30, 96],
    r: 9.5,
    head: [[104, 19], [111, 17], [112, 15], [105, 16]],
    tail: [[14, 21], [18, 22], [18, 17], [14, 17]],
    doors: [58, 80],
    mirror: [80, 24.5],
    intake: [[[106, 10], [113, 10], [113, 6], [106, 6]]],
    extras: ['exhaust'],
    rim: 'mesh',
    spoiler: 'duck',
    kit: 'wide',
    livery: 'vinyl',
    rimColor: '#c9a227',
  },
  /** Lowrider: long, slammed classic with wire wheels. */
  lowrider: {
    top: [[8, 12], [8, 19], [12, 21], [30, 22], [38, 29], [44, 31], [70, 31], [78, 27], [84, 22], [110, 20], [118, 17], [119, 12]],
    bottom: [[118, 6], [114, 4], [12, 4], [8, 7]],
    glass: [[39, 28], [45, 30], [69, 30], [75, 27], [80, 22.5]],
    pillars: [58],
    belt: 21,
    wheels: [28, 99],
    r: 8.5,
    head: [[112, 19], [118, 17], [118, 14], [112, 15]],
    tail: [[8, 18], [11, 19], [11, 14], [8, 14]],
    doors: [56, 80],
    handle: 60,
    mirror: [80, 23],
    extras: ['pins'],
    rim: 'wire',
    spoiler: 'none',
    livery: 'pinline',
    rimColor: '#e9e3d0',
  },
  /** Endurance prototype: long tail, fin, bubble cockpit. */
  proto: {
    top: [[8, 10], [8, 21], [12, 22], [30, 21], [44, 22], [52, 27], [58, 29], [66, 29], [72, 26], [80, 19], [100, 15], [112, 12], [118, 9], [118, 6]],
    bottom: [[118, 4], [112, 2], [12, 2], [8, 5]],
    glass: [[54, 25], [59, 28], [66, 28], [70, 25.5], [76, 20.5]],
    belt: 17,
    wheels: [27, 101],
    r: 9.5,
    head: [[104, 14], [112, 12], [112, 11], [104, 12]],
    tail: [[8, 18], [11, 19], [11, 16], [8, 15]],
    intake: [[[36, 15], [48, 17], [46, 10], [36, 10]]],
    extras: ['fin', 'number'],
    rim: 'aero',
    spoiler: 'gt',
    livery: 'racing',
    rimColor: '#2a2c33',
  },
  /** Retro roadster: rounded wings, separate headlight pods. */
  roadster: {
    top: [[16, 13], [16, 20], [20, 24], [34, 25], [40, 25], [44, 28], [47, 25], [70, 25], [75, 30], [77, 30], [80, 25], [90, 25], [96, 27], [102, 26], [108, 22], [112, 17], [112, 12]],
    bottom: [[111, 7], [106, 5], [22, 5], [16, 8]],
    glass: [[72, 25], [75.5, 29.5], [77, 29.5], [75, 25]],
    belt: 22,
    wheels: [33, 96],
    r: 9,
    head: [[100, 25], [104, 25], [104, 22], [100, 22]],
    tail: [[16, 19], [19, 21], [19, 17], [16, 16]],
    doors: [52, 72],
    handle: 56,
    intake: [[[107, 13], [112, 13], [111, 8], [107, 8]]],
    rim: 'wire',
    spoiler: 'none',
    livery: 'pinline',
    rimColor: '#e8edf2',
  },
  /* ------------------------------- garage expansion (2026-12-09): new silhouettes */
  /** Micro EV: a tiny upright bubble, shorter than the kei car, big glass, small wheels. */
  micro: {
    top: [[36, 10], [35, 26], [37, 33], [42, 37], [70, 37], [77, 34.5], [85, 27], [91, 21], [93, 15], [93, 10]],
    bottom: [[93, 6], [90, 4], [39, 4], [36, 6]],
    glass: [[39, 27], [41, 33], [44, 35.4], [69, 35.4], [75, 33], [82, 27]],
    pillars: [58],
    belt: 26,
    wheels: [47, 82],
    r: 7.5,
    head: [[87, 21], [92, 19], [92, 16], [88, 17]],
    tail: [[36, 25], [38, 25], [38, 19], [36, 19]],
    doors: [61],
    handle: 63,
    mirror: [82, 27],
    rim: 'aero',
    spoiler: 'none',
    rimColor: '#dfe5ee',
  },
  /** Luxury SUV: tall and long, upright grille, big wheels, rich chrome. */
  suv: {
    top: [[10, 14], [10, 30], [12, 37], [16, 40], [72, 40], [77, 38], [88, 30], [106, 28], [114, 26.5], [117, 22], [117, 13]],
    bottom: [[116, 8], [112, 6], [15, 6], [10, 9]],
    glass: [[14, 31], [16, 37], [18, 38.4], [71, 38.4], [75, 36.8], [85, 30]],
    pillars: [36, 57],
    belt: 30,
    wheels: [29, 98],
    r: 10.5,
    head: [[108, 27.5], [116, 25.5], [116, 24], [109, 25]],
    tail: [[10, 29], [14, 29], [14, 23], [10, 23]],
    doors: [55, 82],
    handle: 59,
    mirror: [86, 31],
    intake: [[[110, 21], [117, 21], [117, 13], [110, 13]]],
    extras: ['exhaust'],
    rim: 'lux',
    spoiler: 'none',
    rimColor: '#dfe5ee',
    tyre: 4,
  },
  /** Targa sports car: short front-engine roadster with a roll bar and a removable roof. */
  targa: {
    top: [[14, 12], [14, 20], [17, 24], [34, 25], [44, 28], [49, 31], [56, 31.5], [60, 31], [64, 29], [72, 25], [96, 22], [108, 20], [114, 16], [115, 11]],
    bottom: [[114, 6], [109, 4], [19, 4], [14, 7]],
    glass: [[57, 28], [60, 30.4], [63, 28.4], [70, 25]],
    pillars: [],
    belt: 22,
    wheels: [31, 97],
    r: 9.5,
    head: [[106, 21], [112, 18.5], [112, 16.5], [106, 18.5]],
    tail: [[14, 20], [17, 22], [17, 17], [14, 16]],
    doors: [44, 72],
    handle: 48,
    mirror: [70, 25.5],
    intake: [[[108, 9], [115, 9], [114, 5], [108, 5]]],
    extras: ['louvers'],
    rim: 'race5',
    spoiler: 'duck',
  },
  /** Stretch limousine: very long, low roof, four doors and a chrome waistline. */
  limo: {
    top: [[5, 13], [5, 21], [8, 24], [19, 25], [25, 30], [30, 31], [87, 31], [93, 29], [101, 24], [115, 22], [121, 19], [123, 14], [123, 10]],
    bottom: [[122, 6], [118, 4], [9, 4], [5, 7]],
    glass: [[22, 25], [27, 29.5], [30, 30], [86, 30], [91, 28.5], [98, 24]],
    pillars: [40, 56, 72],
    belt: 23,
    wheels: [21, 107],
    r: 9,
    head: [[116, 21], [122, 18.5], [122, 16.5], [116, 18.5]],
    tail: [[5, 20], [8, 21], [8, 16], [5, 16]],
    doors: [42, 58, 74, 97],
    handle: 78,
    mirror: [99, 24],
    intake: [[[117, 13], [123, 13], [122, 7], [117, 7]]],
    rim: 'lux',
    spoiler: 'none',
    rimColor: '#dfe5ee',
  },
  /** Vortex: extreme wedge supercar, lower and sharper than anything else, with a centre fin. */
  vortex: {
    top: [[10, 10], [10, 18], [14, 20], [30, 20], [44, 24], [54, 28], [62, 28.5], [70, 26], [82, 19], [100, 14], [112, 10], [118, 7]],
    bottom: [[118, 4], [112, 2], [16, 2], [11, 4]],
    glass: [[47, 24], [55, 27.4], [62, 27.7], [68, 25.5], [79, 19.6]],
    belt: 17,
    wheels: [29, 99],
    r: 9.5,
    head: [[102, 13.5], [113, 10], [113, 9.2], [102, 12.4]],
    tail: [[10, 17], [15, 18], [15, 15], [10, 14]],
    doors: [78],
    intake: [[[32, 16], [44, 18], [42, 9], [32, 9]], [[110, 6], [117, 6], [117, 3], [110, 3]]],
    extras: ['fin', 'louvers', 'exhaust'],
    rim: 'blade',
    spoiler: 'wing',
    rimColor: '#2a2c33',
  },
  /** Gullwing classic: 1950s racing coupe, rounded wings, small cabin, long bonnet. */
  gullwing: {
    top: [[14, 12], [14, 19], [18, 24], [30, 26], [38, 30], [46, 33], [60, 33.5], [66, 31], [74, 25], [96, 23], [106, 21], [112, 17], [113, 11]],
    bottom: [[112, 6], [106, 4], [20, 4], [14, 7]],
    glass: [[41, 29.5], [47, 32.2], [59, 32.5], [64, 30.2], [71, 25.4]],
    pillars: [53],
    belt: 22,
    wheels: [32, 96],
    r: 9.5,
    head: [[105, 21.5], [111, 19.5], [111, 17], [106, 18]],
    tail: [[14, 18], [18, 21], [18, 16], [14, 15]],
    doors: [42, 70],
    handle: 46,
    mirror: [72, 25.5],
    intake: [[[107, 10], [113, 10], [112, 6], [107, 6]]],
    extras: ['vents'],
    rim: 'wire',
    spoiler: 'none',
    livery: 'pinline',
    rimColor: '#c3c8d0',
  },
  /** Monolith: the dream car. A long-tail hypercar, almost all one piece, glowing underneath. */
  monolith: {
    top: [[2, 9], [2, 16], [8, 20], [24, 21], [40, 23], [50, 28], [58, 30], [66, 30], [72, 27], [82, 20], [100, 16], [114, 12], [122, 8], [123, 6]],
    bottom: [[122, 3], [116, 2], [8, 2], [3, 4]],
    glass: [[52, 26], [58, 29], [66, 29], [70, 26.2], [79, 20.6]],
    belt: 18,
    wheels: [31, 104],
    r: 10,
    head: [[106, 15], [118, 11.2], [118, 10.2], [106, 13.6]],
    tail: [[2, 15], [8, 17], [8, 16], [2, 14]],
    intake: [[[36, 16], [48, 19], [46, 10], [36, 10]]],
    extras: ['fin', 'underglow', 'exhaust'],
    rim: 'forged',
    spoiler: 'none',
    rimColor: '#2a2c33',
    glow: '#a855f7',
  },
  /* ------------------------------------------ legendary (original designs) */
  /** Nocturne: armoured night cruiser with twin tail fins and a jet turbine (bat-inspired, original). */
  nocturne: {
    top: [[4, 10], [4, 21], [5, 33], [7, 33], [13, 25], [20, 21], [34, 22], [46, 27], [54, 30], [64, 30], [72, 26], [84, 21], [104, 19], [116, 16], [122, 12], [123, 8]],
    bottom: [[122, 5], [116, 3], [10, 3], [4, 6]],
    glass: [[50, 26], [56, 29], [63, 29], [70, 25.5], [80, 21]],
    belt: 19,
    wheels: [28, 102],
    r: 10,
    head: [[110, 18], [120, 15], [120, 14], [110, 16]],
    tail: [[4, 17], [8, 18], [8, 14], [4, 13]],
    intake: [[[34, 17], [46, 19], [46, 12], [34, 12]], [[113, 9], [122, 10], [121, 6], [113, 6]]],
    extras: ['turbine', 'louvers'],
    rim: 'turbine',
    spoiler: 'none',
    livery: 'none',
    rimColor: '#24262c',
    tyre: 4,
  },
  /** Quarter King: pro-street muscle with a supercharger through the hood and a wheelie bar. */
  quarter: {
    top: [[12, 16], [12, 25], [15, 27], [28, 27], [34, 29], [44, 35], [50, 36], [64, 36], [70, 34], [78, 28], [110, 27], [116, 25], [117, 21], [117, 15]],
    bottom: [[117, 9], [113, 6], [18, 6], [12, 9]],
    glass: [[38, 29], [45, 34.5], [50, 35], [63, 35], [68, 33.5], [76, 28]],
    pillars: [56],
    belt: 27,
    wheels: [30, 100],
    r: 9,
    rr: 12,
    head: [[112, 25], [116, 25], [116, 21], [112, 21]],
    tail: [[12, 24], [15, 24], [15, 20], [12, 20]],
    doors: [55, 77],
    handle: 59,
    mirror: [77, 29],
    intake: [[[111, 20], [117, 20], [117, 15], [111, 15]]],
    extras: ['blower', 'wheelie', 'sidepipes'],
    rim: 'dish',
    spoiler: 'duck',
    livery: 'stripe',
    rimColor: '#dfe4ea',
    tyre: 4,
  },
  /** Midnight Kaze: widebody street racer with underglow and a wild vinyl (street-racing-inspired, original). */
  kaze: {
    top: [[12, 11], [12, 20], [15, 24], [28, 26], [40, 29], [50, 31], [65, 31], [73, 28], [86, 21], [104, 18], [112, 16], [115, 12], [115, 9]],
    bottom: [[114, 4], [108, 2], [18, 2], [13, 4]],
    glass: [[31, 25.5], [42, 28.5], [50, 30], [64, 30], [71, 27], [83, 21.5]],
    pillars: [49],
    belt: 21,
    wheels: [30, 98],
    r: 9.5,
    head: [[105, 17], [113, 15], [113, 13], [105, 14]],
    tail: [[12, 19], [17, 20], [17, 16], [12, 15]],
    doors: [52, 82],
    mirror: [83, 22],
    intake: [[[105, 8], [115, 8], [114, 4], [105, 4]]],
    extras: ['underglow', 'vents', 'exhaust'],
    rim: 'multi',
    spoiler: 'gt',
    kit: 'wide',
    livery: 'vinyl',
    rimColor: '#c9cdd4',
  },
  /** Sidewinder B: 80s rally monster, boxy wedge, giant wing and light pod. */
  sidewinder: {
    top: [[16, 15], [16, 27], [20, 31], [26, 35], [58, 35], [62, 34], [74, 26], [96, 23], [104, 21], [108, 18], [108, 13]],
    bottom: [[108, 8], [104, 6], [22, 6], [16, 9]],
    glass: [[27, 27], [28, 33.5], [57, 33.5], [60, 32.5], [70, 27]],
    pillars: [44],
    belt: 26,
    wheels: [32, 93],
    r: 10,
    head: [[101, 21], [106, 20], [107, 17], [101, 18]],
    tail: [[16, 26], [19, 26], [19, 20], [16, 20]],
    doors: [45, 70],
    handle: 48,
    mirror: [70, 27],
    intake: [[[20, 22], [26, 22], [26, 16], [20, 16]], [[102, 12], [108, 12], [107, 8], [102, 8]]],
    extras: ['lightpod', 'number', 'louvers'],
    rim: 'offroad',
    spoiler: 'gt',
    kit: 'rally',
    livery: 'rally',
    rimColor: '#f1f1ec',
  },
  /** Spectra 59: vintage ghost-hunter wagon with roof gear and little tail fins (original homage, 2026-12-04). */
  spectra: {
    top: [[4, 12], [4, 22], [6, 30], [10, 34], [66, 34], [70, 33], [80, 25], [100, 23], [116, 21], [122, 18], [123, 12]],
    bottom: [[123, 7], [119, 4], [8, 4], [4, 7]],
    glass: [[10, 26], [12, 32], [14, 33], [65, 33], [68, 32], [77, 25.5]],
    pillars: [30, 48, 62],
    belt: 24,
    wheels: [26, 102],
    r: 9.5,
    head: [[117, 21], [122, 19], [122, 16], [117, 17]],
    tail: [[4, 22], [7, 22], [7, 15], [4, 15]],
    doors: [48, 76],
    handle: 51,
    mirror: [78, 25],
    intake: [[[117, 13], [123, 13], [123, 8], [117, 8]]],
    extras: ['ghostgear', 'tailfins', 'exhaust'],
    rim: 'hubcap',
    spoiler: 'none',
    livery: 'spectra',
    rimColor: '#d9dde3',
  },
  /** Ronin RS: boxy night-street coupe, crimson slash, bronze wheels, cyan underglow (original homage, 2026-12-04). */
  ronin: {
    top: [[12, 12], [12, 21], [15, 25], [30, 26], [40, 28], [48, 32], [66, 32], [72, 30], [84, 22], [106, 20], [113, 18], [115, 14], [115, 9]],
    bottom: [[115, 5], [110, 3], [16, 3], [12, 5]],
    glass: [[38, 26.5], [48, 30.5], [66, 30.5], [71, 28.5], [82, 22.5]],
    pillars: [56],
    belt: 21,
    wheels: [30, 97],
    r: 9.5,
    head: [[106, 19], [113, 17], [113, 15], [106, 16]],
    tail: [[12, 20], [16, 20], [16, 16], [12, 16]],
    doors: [48, 80],
    handle: 52,
    mirror: [81, 23],
    intake: [[[104, 10], [115, 10], [114, 5], [104, 5]]],
    extras: ['underglow', 'vents', 'exhaust'],
    rim: 'split',
    spoiler: 'gt',
    kit: 'sport',
    livery: 'katana',
    rimColor: '#b08d57',
    glow: '#22d3ee',
  },
  /** Phantom LM: endurance hypercar with shark fin and glowing light bars. */
  phantom: {
    top: [[6, 9], [6, 22], [10, 23], [28, 22], [44, 23], [52, 28], [58, 30], [67, 30], [73, 27], [82, 19], [102, 15], [114, 12], [120, 8], [120, 5]],
    bottom: [[120, 3], [114, 1.5], [10, 1.5], [6, 4]],
    glass: [[54, 26], [59, 29], [67, 29], [71, 26.5], [78, 20.5]],
    belt: 17,
    wheels: [26, 102],
    r: 10,
    head: [[106, 14], [116, 11], [116, 10], [106, 12]],
    tail: [[6, 19], [10, 20], [10, 18], [6, 17]],
    intake: [[[34, 15], [48, 17], [46, 9], [34, 9]]],
    extras: ['fin', 'number', 'louvers'],
    rim: 'aero',
    spoiler: 'gt',
    livery: 'racing',
    rimColor: '#1f2127',
  },
};

/* ------------------------------------------------------------------ parts */

export interface CarLook {
  paint: string;
  rim?: string;
  rimColor?: string;
  spoiler?: string;
  kit?: string;
  stance?: string;
  livery?: string;
  /** Window tint: none, light, dark, ice, limo, mirror (2026-12-04). */
  tint?: string;
  /** Underglow colour as hex, or 'none' (2026-12-04). Unset = the car's own (if it has one). */
  glow?: string;
  /** Livery colour (defaults to a contrasting white or ink). */
  accent?: string;
  /** Headlights and underglow on (night garage). */
  lights?: boolean;
  /** Paint finish (px/finish.ts). Unset = gloss. */
  finish?: string;
  /** Rim material (RIM_FINISH). Unset = painted. */
  rimMetal?: Metal;
}

export const RIM_STYLES = [
  'five', 'split', 'multi', 'mesh', 'dish', 'hubcap', 'offroad', 'beadlock', 'wire', 'turbine', 'aero', 'rays',
  // garage expansion (2026-12-09)
  'deep', 'race5', 'forged', 'lux', 'track', 'blade', 'hex', 'crown', 'halo', 'dollar',
] as const;

/** Rim materials: how light sits on the metal, not only its colour. */
export type Metal = 'paint' | 'chrome' | 'matte' | 'brushed' | 'polished';

/**
 * Rim finishes by name (garage expansion 2026-12-09). The first five are the original ones and
 * look as before; the rest bring real materials: a mirror, a dead-flat black, brushed lines.
 */
export const RIM_FINISH: Record<string, { hex: string; metal: Metal }> = {
  silver: { hex: '#c3c8d0', metal: 'paint' },
  black: { hex: '#2a2c33', metal: 'paint' },
  white: { hex: '#eceae4', metal: 'paint' },
  bronze: { hex: '#a8784a', metal: 'paint' },
  gold: { hex: '#d4a63a', metal: 'polished' },
  chrome: { hex: '#dfe5ee', metal: 'chrome' },
  matte: { hex: '#2e3036', metal: 'matte' },
  brushed: { hex: '#a9afb8', metal: 'brushed' },
  polished: { hex: '#e2e5ea', metal: 'polished' },
  gunmetal: { hex: '#4d525d', metal: 'paint' },
  candy: { hex: '#c8102e', metal: 'polished' },
  cobalt: { hex: '#2f62d6', metal: 'polished' },
  rose: { hex: '#c98d7e', metal: 'polished' },
};

/** Rims that come with low-profile tyres (a thinner tyre wall, so more rim shows). */
const LOW_PROFILE = new Set(['deep', 'race5', 'forged', 'lux', 'track', 'blade', 'hex', 'crown', 'halo', 'dollar']);
export const lowProfile = (style: string) => LOW_PROFILE.has(style);

const TYRE = ['#111216', '#1b1c21', '#26272e', '#34363e'];
const TRIM = '#16171c';
const OUTLINE = '#0b0c10';

function rimShade(base: string, metal: Metal = 'paint') {
  const r = ramp(base);
  switch (metal) {
    case 'chrome':
      return { hi: '#ffffff', lt: '#f1f5fb', mid: '#6d7a91', dk: '#2f3644', deep: '#14171d' };
    case 'matte':
      return { hi: r[4], lt: r[4], mid: r[3], dk: r[2], deep: r[1] };
    case 'polished':
      return { hi: mixHex(r[6], '#ffffff', 0.6), lt: r[5], mid: r[3], dk: r[1], deep: r[0] };
    case 'brushed':
      return { hi: r[5], lt: r[4], mid: r[3], dk: r[2], deep: r[0] };
    default:
      return { hi: r[6], lt: r[5], mid: r[3], dk: r[1], deep: r[0] };
  }
}

/** A tiny "$" for the dollar rim, 5 wide and 7 tall. */
const DOLLAR = ['..#..', '.####', '#.#..', '.###.', '..#.#', '####.', '..#..'];

/** One wheel: tyre, sidewall light, rim pattern, brake and caliper. */
export type WheelOpts = { tyre?: number; caliper?: string; whitewall?: boolean; metal?: Metal };
/** One drawWheel call, as recorded by spyWheels. */
export interface WheelCall {
  cx: number;
  cy: number;
  r: number;
  style: string;
  rimColor: string;
  opts: WheelOpts;
}
let wheelSpy: WheelCall[] | null = null;
/**
 * Run a drawing and record every wheel it draws (2026-12-13). The tuning cards use this to show
 * the exact wheel the vehicle wears (same size, rim, finish), so the card always matches the car.
 */
export function spyWheels(draw: () => unknown): WheelCall[] {
  const calls: WheelCall[] = [];
  wheelSpy = calls;
  try {
    draw();
  } finally {
    wheelSpy = null;
  }
  return calls;
}

/** Tyre thickness on a car wheel. Small wheels get a thin tyre so the rim keeps enough pixels to read. */
export function carTyre(shape: CarShape, r: number, rim: string): number {
  return shape.tyre ?? (r >= 11 ? 4 : lowProfile(rim) || r < 9 ? 2 : 3);
}

export function drawWheel(px: Px, cx: number, cy: number, r: number, style: string, rimColor: string, opts: WheelOpts = {}) {
  wheelSpy?.push({ cx, cy, r, style, rimColor, opts });
  const t = opts.tyre ?? 2.5;
  const rr = r - t;
  const metal = opts.metal ?? 'paint';
  const c = rimShade(rimColor, metal);
  const gold = rimShade('#d4a63a', 'polished');
  for (let y = Math.floor(cy - r - 1); y <= Math.ceil(cy + r + 1); y++)
    for (let x = Math.floor(cx - r - 1); x <= Math.ceil(cx + r + 1); x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const d = Math.hypot(dx, dy);
      if (d > r) continue;
      const a = Math.atan2(dy, dx); // 0 = right, +pi/2 = down
      const lightFace = -dx - dy; // >0 = top-left
      if (d > rr) {
        // tyre: tread edge darkest, sidewall catches a little light top-left
        let col = d > r - 0.8 ? TYRE[0] : lightFace > r * 0.6 ? TYRE[3] : lightFace > 0 ? TYRE[2] : TYRE[1];
        if (opts.whitewall && d > rr + 0.6 && d < rr + 1.8) col = '#e9e6dd';
        px.set(x, y, col);
        continue;
      }
      // rim lip: deep-dish and luxury rims get a wide polished lip whatever the finish
      const wideLip = style === 'deep' || style === 'lux';
      if (wideLip && d > rr - 2.2) {
        const p = rimShade('#e2e5ea', 'polished');
        px.set(x, y, d > rr - 1 ? (lightFace > 0 ? p.hi : p.lt) : lightFace > 0 ? p.lt : p.dk);
        continue;
      }
      if (d > rr - 1) {
        let col = lightFace > 0 ? c.hi : lightFace > -rr * 0.6 ? c.lt : c.mid;
        if (metal === 'chrome') col = dy < 0 ? c.hi : dy < 1.5 ? c.dk : c.mid;
        if (style === 'track' && a > 0.6 && a < 1.6) col = '#d7263d'; // a red stripe on the lip
        if (style === 'halo') col = lightFace > 0 ? c.lt : c.mid;
        px.set(x, y, col);
        continue;
      }
      // brake disc behind the spokes
      let col = d < rr * 0.5 ? '#23252c' : '#2e3139';
      if (opts.caliper && a > -1.5 && a < -0.5 && d > rr * 0.45 && d < rr - 1) col = opts.caliper;
      const spoke = rimSpoke(style, d, a, rr, dx, dy);
      const shadeOf = (lit: boolean, s: typeof c) => (lit ? s.lt : s.mid);
      if (spoke === 2) col = shadeOf(lightFace > 0, c);
      else if (spoke === 1) col = lightFace > 0 ? c.mid : c.dk;
      else if (spoke === 3) col = c.deep;
      else if (spoke === 4) col = shadeOf(lightFace > 0, gold);
      else if (spoke === 5) col = '#67e8f9';
      else if (spoke === 6) col = '#f4f1ea';
      if (spoke && spoke !== 5) {
        // materials: a chrome horizon line, brushed streaks, matte stays flat
        // chrome mirrors the world: bright sky above the axle, a dark horizon, darker ground below
        if (metal === 'chrome' && spoke !== 4) col = Math.abs(dy) < 0.7 ? c.dk : dy < 0 ? (lightFace > 0 ? c.hi : c.lt) : spoke === 2 ? c.mid : c.dk;
        // brushed: fine machined rings
        if (metal === 'brushed' && spoke !== 4) col = Math.round(d * 1.6) % 2 === 0 ? (lightFace > 0 ? c.hi : c.lt) : c.mid;
        if (metal === 'polished' && spoke === 2 && lightFace > rr * 0.5) col = c.hi;
      }
      px.set(x, y, col);
    }
  // centre: a $ sign, a centre-lock nut or a plain cap
  if (style === 'dollar') {
    const ink = metal === 'matte' || luma(rimColor) < 0.4 ? '#f3c94b' : '#1a1d24';
    const x0 = Math.round(cx - 2.5);
    const y0 = Math.round(cy - 3.5);
    DOLLAR.forEach((row, j) => [...row].forEach((ch, i) => ch === '#' && px.set(x0 + i, y0 + j, ink)));
    return;
  }
  if (style === 'race5' || style === 'track') {
    px.rect(Math.floor(cx) - 1, Math.floor(cy) - 1, 2, 2, style === 'track' ? '#d7263d' : '#c9a227');
    px.set(Math.floor(cx) - 1, Math.floor(cy) - 1, '#ffffff');
    return;
  }
  px.set(Math.floor(cx), Math.floor(cy), style === 'crown' ? '#7c3aed' : c.deep);
  px.set(Math.floor(cx) - 1, Math.floor(cy) - 1, style === 'crown' ? '#f5d76e' : c.hi);
}

/** 0 = gap, 1 = spoke in shade, 2 = spoke in light, 3 = dark detail, 4 = gold accent, 5 = light, 6 = white mark. */
function rimSpoke(style: string, d: number, a: number, rr: number, dx: number, dy: number): number {
  const spokes = (n: number, w: number, off = 0) => {
    for (let k = 0; k < n; k++) {
      const th = off + (k * Math.PI * 2) / n;
      const along = Math.cos(a - th) * d;
      const across = Math.abs(Math.sin(a - th) * d);
      if (along > 0 && across < w) return true;
    }
    return false;
  };
  const hub = d < rr * 0.34;
  switch (style) {
    case 'five':
      return hub ? 2 : spokes(5, 1.1, -Math.PI / 2) ? 2 : 0;
    case 'split':
      return hub ? 2 : spokes(5, 0.55, -Math.PI / 2 - 0.22) || spokes(5, 0.55, -Math.PI / 2 + 0.22) ? 2 : 0;
    case 'multi':
      return hub ? 2 : spokes(10, 0.55, -Math.PI / 2) ? 2 : 0;
    case 'rays':
      return hub ? 2 : spokes(6, 0.75, -Math.PI / 2) ? 2 : 0;
    case 'mesh': {
      if (hub) return 2;
      const x = Math.round(dx);
      const y = Math.round(dy);
      return (x + y) % 2 === 0 || (x - y) % 3 === 0 ? 2 : 1;
    }
    case 'dish':
      if (d > rr * 0.62) return d > rr * 0.72 ? 2 : 3;
      return hub ? 2 : spokes(5, 0.9, -Math.PI / 2) ? 2 : 0;
    case 'hubcap':
      if (d > rr * 0.86) return 1;
      return d > rr * 0.5 && spokes(8, 0.5) ? 1 : 2;
    case 'offroad':
      return hub ? 2 : spokes(6, 1.5, -Math.PI / 2) ? 2 : 0;
    case 'beadlock': {
      if (d > rr * 0.7) {
        const bolt = Math.abs(((a / (Math.PI * 2)) * 12) % 1) < 0.18;
        return bolt ? 2 : 3;
      }
      return hub ? 2 : spokes(5, 1.4, -Math.PI / 2) ? 1 : 0;
    }
    case 'wire':
      return hub ? 2 : spokes(14, 0.38, (d / rr) * 0.6) ? 2 : 3;
    case 'turbine': {
      if (hub) return 2;
      return spokes(7, 0.8, -Math.PI / 2 + d * 0.18) ? 2 : 0;
    }
    case 'aero':
      if (d < rr * 0.3) return 3;
      return d > rr * 0.55 && d < rr * 0.75 && spokes(4, 0.9, Math.PI / 4) ? 3 : 2;
    // ---- garage expansion (2026-12-09)
    case 'deep':
      // the face sits far back inside the wide lip: small, dark, eight thin spokes
      if (d > rr * 0.5) return 3;
      return d < rr * 0.18 ? 2 : spokes(8, 0.45, -Math.PI / 2) ? 1 : 3;
    case 'race5':
      // five slim twin spokes reaching right out to the lip, a centre-lock nut
      if (d < rr * 0.28) return 1;
      return spokes(5, 0.42, -Math.PI / 2 - 0.16) || spokes(5, 0.42, -Math.PI / 2 + 0.16) ? 2 : 0;
    case 'forged':
      // ten thin directional spokes with a strong twist
      if (hub) return 2;
      return spokes(10, 0.42, -Math.PI / 2 + (d / rr) * 0.9) ? 2 : 0;
    case 'lux':
      // twenty fine spokes inside the wide lip, a polished cap
      if (d < rr * 0.24) return 2;
      return spokes(20, 0.3, -Math.PI / 2) ? 2 : 3;
    case 'track':
      // six forked Y spokes, aggressive and open
      if (hub) return 1;
      if (d < rr * 0.55) return spokes(6, 0.6, -Math.PI / 2) ? 2 : 0;
      return spokes(6, 0.36, -Math.PI / 2 - 0.3) || spokes(6, 0.36, -Math.PI / 2 + 0.3) ? 2 : 0;
    case 'blade':
      // three wide curved blades, like a jet fan
      if (d < rr * 0.22) return 3;
      return spokes(3, 1.6, -Math.PI / 2 + (d / rr) * 1.6) ? 2 : spokes(3, 2.2, -Math.PI / 2 + (d / rr) * 1.6) ? 1 : 3;
    case 'hex': {
      // a solid disc with a hexagon centre and six round holes
      if (d < rr * 0.32) return Math.abs(dx) + Math.abs(dy) * 0.6 < rr * 0.28 ? 2 : 1;
      for (let k = 0; k < 6; k++) {
        const th = -Math.PI / 2 + (k * Math.PI) / 3;
        if (Math.hypot(dx - Math.cos(th) * rr * 0.6, dy - Math.sin(th) * rr * 0.6) < rr * 0.2) return 3;
      }
      return 2;
    }
    case 'crown':
      // seven spokes with a gold inner ring and a jewel cap: a collector's wheel
      if (d < rr * 0.2) return 4;
      if (d > rr * 0.38 && d < rr * 0.52) return 4;
      return spokes(7, 0.8, -Math.PI / 2) ? 2 : 0;
    case 'halo':
      // thin spokes and a glowing ring just inside the lip
      if (d > rr * 0.72 && d < rr * 0.9) return 5;
      return hub ? 2 : spokes(5, 0.5, -Math.PI / 2) ? 2 : 3;
    case 'dollar':
      // a solid face; the $ goes on top in drawWheel
      return d > rr * 0.86 ? 1 : 2;
    default:
      return hub ? 2 : spokes(5, 1.1, -Math.PI / 2) ? 2 : 0;
  }
}

/* ------------------------------------------------------------------ drawing */

export function drawCar(shape: CarShape, look: CarLook, opts: { w?: number; h?: number; gy?: number; ox?: number } = {}): Px {
  const W = opts.w ?? CAR_W;
  const H = opts.h ?? CAR_H;
  const gy = opts.gy ?? GY;
  const ox = opts.ox ?? 0;
  const px = new Px(W, H);
  const pr = ramp(look.paint);
  const rim = look.rim ?? shape.rim;
  const rimColor = look.rimColor ?? shape.rimColor ?? '#c3c8d0';
  const spoiler = look.spoiler ?? shape.spoiler;
  const kit = look.kit ?? shape.kit ?? 'stock';
  const livery = look.livery ?? shape.livery ?? 'none';
  const stance = look.stance ?? 'stock';
  const lift = stance === 'low' ? -1.5 : stance === 'slammed' ? -3 : stance === 'lifted' ? 3 : 0;
  const extras = new Set(shape.extras ?? []);
  const accent = look.accent ?? (luma(look.paint) > 0.62 ? '#1d1f26' : '#f4f1ea');
  const Y = (h: number) => gy - h - lift;
  const X = (x: number) => x + ox;
  const pt = ([x, h]: Pt): Pt => [X(x), Y(h)];
  const r = shape.r + (stance === 'lifted' ? 0.5 : 0);
  const rrRear = (shape.rr ?? shape.r) + (stance === 'lifted' ? 0.5 : 0);
  const wy = (rad: number) => gy - rad;
  const wheels: Array<{ x: number; r: number }> = [
    { x: X(shape.wheels[0]), r: rrRear },
    { x: X(shape.wheels[1]), r },
  ];

  const x0 = X(shape.top[0][0]);
  const x1 = X(shape.top[shape.top.length - 1][0]);

  // body mask
  const body = new Mask(W, H);
  body.poly([...shape.top.map(pt), ...shape.bottom.map(pt)]);

  // body kits that change the silhouette
  if (kit === 'wide' || extras.has('turbine')) {
    // fender flares bulge out over each wheel
    for (const w of wheels) {
      const cy = wy(w.r);
      for (let y = Math.floor(cy - w.r - 4); y <= cy; y++)
        for (let x = Math.floor(w.x - w.r - 4); x <= w.x + w.r + 4; x++) {
          const d = Math.hypot(x + 0.5 - w.x, y + 0.5 - cy);
          if (d <= w.r + 3.6 && d > w.r && y >= body.top(x) - 1) body.put(x, y);
        }
    }
  }
  if (kit === 'sport' || kit === 'wide') {
    // side skirt down to the ground line between the wheels
    for (let x = Math.round(wheels[0].x + wheels[0].r + 2); x <= wheels[1].x - r - 2; x++) body.put(x, body.bottom(x) + 1);
  }

  // wheel arches: cut out around each wheel
  const inner = new Mask(W, H);
  for (const w of wheels) {
    const cy = wy(w.r);
    for (let y = Math.floor(cy - w.r - 3); y <= Math.ceil(cy + w.r + 1); y++)
      for (let x = Math.floor(w.x - w.r - 3); x <= Math.ceil(w.x + w.r + 3); x++) {
        const d = Math.hypot(x + 0.5 - w.x, y + 0.5 - cy);
        if (d <= w.r + 1.6 && body.on(x, y)) {
          body.put(x, y, 0);
          inner.put(x, y);
        }
      }
  }

  // paint shading
  const yBelt = Math.round(Y(shape.belt));
  const tops: number[] = [];
  for (let x = 0; x < W; x++) tops[x] = body.top(x);
  for (let x = 0; x < W; x++) {
    const top = tops[x];
    if (top < 0) continue;
    const bot = body.bottom(x);
    const flat = Math.abs((tops[x + 1] ?? top) - (tops[x - 1] ?? top)) <= 1 && tops[x + 1] >= 0 && tops[x - 1] >= 0;
    for (let y = top; y <= bot; y++) {
      if (!body.on(x, y)) continue;
      const dTop = y - top;
      let i: number;
      if (dTop === 0) i = flat ? 6 : 5;
      else if (dTop === 1 && flat && y < yBelt) i = 5;
      else if (y < yBelt) i = 4;
      else if (y === yBelt) i = 6;
      else if (y === yBelt + 1) i = 2;
      else {
        const t = (y - yBelt) / Math.max(1, bot - yBelt);
        i = t < 0.42 ? 3 : t < 0.72 ? 2 : t < 0.92 ? 1 : 0;
        // glossy reflection band along the flank
        if (hasReflection(look.finish) && t >= 0.5 && t < 0.58 && x > wheels[0].x + 4 && x < wheels[1].x - 4) i = 3;
      }
      // round off the very front and rear
      if (!body.on(x + 1, y) || !body.on(x - 1, y)) i = Math.max(0, i - 1);
      px.set(x, y, look.finish && look.finish !== 'gloss' ? shade(look.finish, look.paint, i, x, y, (y - top) / Math.max(1, bot - top)) : pr[i]);
    }
  }

  // livery (on the paint, under glass and trim)
  applyLivery(px, body, livery, accent, look.paint, { yBelt, wheels, x0, x1, Y, X });

  // arch lips and wheel wells
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (inner.on(x, y)) px.set(x, y, '#08090c');
      else if (body.on(x, y) && (inner.on(x + 1, y) || inner.on(x - 1, y) || inner.on(x, y + 1) || inner.on(x, y - 1))) px.set(x, y, pr[0]);
    }
  if (kit === 'wide') {
    // flare edge highlight
    for (const w of wheels) {
      const cy = wy(w.r);
      for (let k = 0; k < 40; k++) {
        const a = Math.PI + (k / 39) * Math.PI;
        const x = Math.round(w.x + Math.cos(a) * (w.r + 3));
        const y = Math.round(cy + Math.sin(a) * (w.r + 3));
        if (body.on(x, y) && !body.on(x, y - 1)) continue;
        if (body.on(x, y)) px.set(x, y, pr[5]);
      }
    }
  }

  // glass
  const glass = new Mask(W, H);
  glass.poly(shape.glass.map(pt));
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (!glass.on(x, y)) continue;
      const edge = !glass.on(x, y - 1) || !glass.on(x - 1, y) || !glass.on(x + 1, y) || !glass.on(x, y + 1);
      const g = GLASS[look.tint ?? 'none'] ?? GLASS.none;
      let col = y - glass.top(x) < 2 ? g[0] : g[1];
      const streak = (x - y * 1.1) % 13;
      if (streak >= 0 && streak < 1.6) col = g[2];
      else if (streak >= 1.6 && streak < 2.6) col = g[3];
      if (edge) col = TRIM;
      px.set(x, y, col);
    }
  for (const p of shape.pillars ?? []) {
    for (let y = 0; y < H; y++) if (glass.on(X(p), y) || glass.on(X(p) + 1, y)) {
      px.set(X(p), y, TRIM);
      px.set(X(p) + 1, y, TRIM);
    }
  }

  // door cuts, handle, mirror
  for (const d of shape.doors ?? []) {
    const x = X(d);
    for (let y = yBelt + 1; y < body.bottom(x) - 1; y++) if (body.on(x, y)) px.set(x, y, pr[0]);
  }
  if (shape.handle !== undefined) {
    const x = X(shape.handle);
    px.set(x, yBelt + 2, pr[6]);
    px.set(x + 1, yBelt + 2, pr[6]);
    px.set(x + 2, yBelt + 2, pr[5]);
    px.set(x, yBelt + 3, pr[0]);
    px.set(x + 1, yBelt + 3, pr[0]);
  }
  if (shape.mirror) {
    const [mx, mh] = pt(shape.mirror);
    px.rect(mx - 1, mh - 1, 3, 2, pr[3]);
    px.set(mx - 1, mh - 1, pr[5]);
    px.set(mx, mh + 1, TRIM);
  }

  // intakes and grilles
  for (const poly of shape.intake ?? []) {
    const m = new Mask(W, H);
    m.poly(poly.map(pt));
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) if (m.on(x, y) && (body.on(x, y) || px.has(x, y))) px.set(x, y, y % 2 === 0 ? '#121318' : '#262830');
  }

  // lights
  lamp(px, shape.head.map(pt), ['#fffdf2', '#f3efe0', '#c6cbd3'], look.lights);
  lamp(px, shape.tail.map(pt), ['#ff7b8b', '#d4213d', '#8f1228']);
  if (look.lights) {
    // headlight beam
    const [hx, hy] = pt(shape.head[1]);
    for (let k = 1; k < 10; k++) for (let j = -Math.floor(k / 3); j <= Math.floor(k / 3); j++) px.set(hx + k, hy + j + 1, '#fff7d6', 0.22 - k * 0.018);
  }

  // extras
  const topAt = (x: number) => body.top(Math.round(x));
  if (extras.has('scoop')) {
    const x = X(shape.wheels[1] - 22);
    const t = topAt(x);
    px.rect(x, t - 2, 8, 2, pr[3]);
    px.rect(x, t - 2, 8, 1, pr[5]);
    px.rect(x + 6, t - 2, 2, 2, '#121318');
  }
  if (extras.has('blower')) {
    const x = X(shape.wheels[1] - 30);
    const t = topAt(x + 4);
    px.rect(x, t - 6, 10, 6, '#b9bfc8');
    for (let i = 0; i < 10; i += 2) px.rect(x + i, t - 6, 1, 6, '#7d838d');
    px.rect(x - 1, t - 9, 12, 3, '#2a2c33');
    px.rect(x - 1, t - 9, 12, 1, '#4a4d57');
    px.rect(x + 2, t - 11, 6, 2, '#c8a64a');
  }
  if (extras.has('pins')) {
    const x = X(shape.wheels[1] + 8);
    px.set(x, topAt(x), '#d9dde3');
    px.set(x + 4, topAt(x + 4), '#d9dde3');
  }
  if (extras.has('vents')) {
    const x = X(shape.wheels[1] - 13);
    for (let i = 0; i < 3; i++) {
      px.set(x + i * 2, yBelt + 3 + i, '#121318');
      px.set(x + i * 2 + 1, yBelt + 3 + i, '#121318');
    }
  }
  if (extras.has('louvers')) {
    const x = X(shape.wheels[0] + 4);
    for (let i = 0; i < 4; i++) {
      const t = topAt(x + i * 3);
      px.set(x + i * 3, t + 1, '#121318');
      px.set(x + i * 3 + 1, t + 1, pr[1]);
    }
  }
  if (extras.has('roofrack')) {
    const g = shape.glass;
    const a = X(g[1][0]) + 1;
    const b = X(g[g.length - 2][0]) - 1;
    const t = Math.min(topAt(a), topAt(b));
    px.rect(a, t - 2, b - a, 1, '#2a2c33');
    for (let x = a + 1; x < b; x += Math.max(4, Math.floor((b - a) / 4))) px.rect(x, t - 1, 1, 1, '#2a2c33');
  }
  if (extras.has('snorkel')) {
    const x = X(shape.glass[shape.glass.length - 1][0]);
    const t = Y(shape.belt);
    px.rect(x, t - 12, 2, 12, '#202228');
    px.rect(x - 2, t - 13, 4, 2, '#202228');
  }
  if (extras.has('spare')) {
    const x = X(shape.top[0][0]) - 3;
    const cy = Y(shape.belt) + 2;
    drawWheel(px, x, cy, 6, 'offroad', '#4a4d57', { tyre: 3 });
  }
  if (extras.has('bed')) {
    // open load bed: inner wall shade and tailgate line
    const a = X(shape.top[0][0]) + 2;
    const b = X(46) - 1;
    const t = Y(25);
    px.rect(a, t + 1, b - a, 1, pr[1]);
    px.rect(a, t + 2, b - a, 1, pr[2]);
    px.rect(X(shape.top[0][0]) + 1, t + 3, 1, 6, pr[0]);
  }
  if (extras.has('softtop')) {
    // folded hood behind the seats
    const x = X(shape.top[2][0]) + 12;
    const t = topAt(x);
    px.rect(x, t - 3, 12, 3, '#2a2522');
    px.rect(x + 1, t - 4, 10, 1, '#3a3330');
    // seat back
    px.rect(X(shape.glass[0][0]) - 16, Y(shape.belt) - 4, 3, 4, '#5a2b22');
  }
  if (extras.has('lightpod')) {
    const x = X(shape.wheels[1] - 2);
    const t = topAt(x + 4);
    for (let i = 0; i < 3; i++) {
      px.rect(x + i * 3, t - 3, 3, 3, '#16171c');
      px.set(x + i * 3 + 1, t - 2, '#fff6cf');
      px.set(x + i * 3 + 2, t - 2, '#ffe28a');
    }
  }
  if (extras.has('number') && livery !== 'racing' && livery !== 'endurance') {
    const cx = X(Math.round((shape.wheels[0] + shape.wheels[1]) / 2));
    const cy = yBelt + 4;
    px.disc(cx, cy, 3.2, '#f4f1ea');
    // a pixel "7"
    px.rect(cx - 1, cy - 2, 3, 1, '#16171c');
    px.set(cx + 1, cy - 1, '#16171c');
    px.set(cx, cy, '#16171c');
    px.set(cx, cy + 1, '#16171c');
  }
  if (extras.has('fin')) {
    const a = X(shape.top[0][0]) + 2;
    const b = X(shape.glass[0][0]);
    const t = Y(shape.belt) + 1;
    for (let x = a; x < b; x++) {
      const h = Math.round(((x - a) / (b - a)) * 7);
      for (let y = 0; y < h; y++) if (!body.on(x, t - 1 - y - 3)) px.set(x, topAt(x) - 1 - y + 1, y === h - 1 ? pr[5] : pr[2]);
    }
  }
  if (extras.has('batfins')) {
    // two swept tail fins rising from the rear
    const a = X(shape.top[0][0]);
    for (let i = 0; i < 18; i++) {
      const x = a + i;
      const h = i < 4 ? 10 + i : Math.max(0, 14 - (i - 4) * 0.9);
      const t = topAt(x);
      for (let y = 0; y < h; y++) px.set(x, t - y, y > h - 2 ? pr[4] : pr[1]);
    }
  }
  if (extras.has('turbine')) {
    // jet exhaust at the tail
    const x = X(shape.top[0][0]) - 2;
    const cy = Y(12);
    px.disc(x + 2, cy, 3.5, '#2a2c33');
    px.disc(x + 2, cy, 2.2, '#ff9a3c');
    px.disc(x + 2, cy, 1.2, '#fff1c2');
    for (let k = 1; k < 7; k++) px.set(x - k, cy, '#ff9a3c', 0.6 - k * 0.08);
  }
  if (extras.has('ghostgear')) {
    // roof rack with two beacons, a sniffer dish, a canister and an aerial
    const g = shape.glass;
    const a = X(g[1][0]) + 2;
    const b = X(g[g.length - 2][0]) - 2;
    const t = Math.min(topAt(a), topAt(b));
    px.rect(a, t - 2, b - a, 1, '#2a2c33');
    for (let x = a + 1; x < b; x += 6) px.set(x, t - 1, '#2a2c33');
    // beacons: mint at the back, amber at the front
    px.rect(a + 1, t - 5, 4, 3, '#0f766e');
    px.rect(a + 2, t - 5, 2, 2, '#5eead4');
    px.set(a + 2, t - 5, '#ecfeff');
    px.rect(b - 5, t - 5, 4, 3, '#b45309');
    px.rect(b - 4, t - 5, 2, 2, '#fcd34d');
    px.set(b - 4, t - 5, '#fffbe6');
    // canister in the middle
    const m = Math.round((a + b) / 2);
    px.rect(m - 6, t - 5, 9, 3, '#9aa1ab');
    px.rect(m - 6, t - 5, 9, 1, '#c8ced6');
    px.rect(m - 6, t - 3, 9, 1, '#6b717b');
    px.set(m - 7, t - 4, '#2a2c33');
    px.set(m + 3, t - 4, '#2a2c33');
    // little dish on a post
    px.rect(m + 7, t - 5, 1, 3, '#2a2c33');
    px.line(m + 5, t - 8, m + 9, t - 6, '#d9dde3');
    px.line(m + 5, t - 7, m + 8, t - 5, '#9aa1ab');
    // aerial
    px.rect(a + 8, t - 9, 1, 7, '#2a2c33');
    px.set(a + 8, t - 10, '#5eead4');
  }
  if (extras.has('tailfins')) {
    // small 50s fins rising at the rear
    const a = X(shape.top[0][0]);
    for (let i = 0; i < 14; i++) {
      const x = a + i;
      const h = Math.max(0, Math.round(5 - i * 0.4));
      const t = topAt(x);
      for (let y = 1; y <= h; y++) px.set(x, t - y, y === h ? pr[5] : pr[3]);
    }
    px.rect(a, Y(shape.belt) - 3, 2, 2, '#e11d48');
  }
  if (extras.has('exhaust')) {
    const x = X(shape.top[0][0]);
    const y = Y(shape.bottom[shape.bottom.length - 1][1]) - 1;
    px.rect(x - 1, y, 2, 2, '#b9bfc8');
    px.set(x - 1, y + 1, '#2a2c33');
  }
  if (extras.has('sidepipes')) {
    const a = Math.round(wheels[0].x + wheels[0].r + 2);
    const b = Math.round(wheels[1].x - r - 2);
    const y = Math.round(Y(shape.bottom[1][1])) - 1;
    px.rect(a, y, b - a, 2, '#c3c8d0');
    px.rect(a, y + 1, b - a, 1, '#7d838d');
  }

  // spoilers
  drawSpoiler(px, spoiler, { x0, topAt, pr, gy, Y });

  // body kit details on the ground line
  if (kit === 'sport' || kit === 'wide') {
    const yb = Math.round(Y(shape.bottom[0][1])) + 1;
    px.rect(x1 - 6, yb, 8, 1, '#16171c');
    px.rect(x0 - 1, Math.round(Y(shape.bottom[shape.bottom.length - 1][1])), 5, 1, '#16171c');
    for (let x = Math.round(wheels[0].x + wheels[0].r + 3); x < wheels[1].x - r - 2; x++) if (body.on(x, body.bottom(x))) px.set(x, body.bottom(x), '#16171c');
  }
  if (kit === 'rally') {
    for (const w of wheels) {
      const x = Math.round(w.x - w.r - 3);
      const y = wy(w.r);
      px.rect(x, y + 2, 2, Math.round(w.r) - 3, '#c8102e');
      px.rect(x, y + 2, 1, Math.round(w.r) - 3, '#8f0c22');
    }
  }
  if (extras.has('wheelie')) {
    const yb = gy - 3;
    px.rect(x0 - 12, yb, 12, 1, '#b9bfc8');
    px.line(x0, Y(10), x0 - 12, yb, '#b9bfc8');
    px.disc(x0 - 12, gy - 1.5, 1.5, '#16171c');
  }

  // wheels on top
  for (const w of wheels)
    drawWheel(px, w.x, wy(w.r), w.r, rim, rimColor, {
      tyre: carTyre(shape, w.r, rim),
      caliper: kit === 'stock' && rim !== 'hubcap' && rim !== 'wire' ? undefined : '#d7263d',
      whitewall: rim === 'wire' && shape.rimColor === '#e8edf2',
      metal: look.rimMetal,
    });

  px.outline(OUTLINE);

  // shadow on the ground (soft, two steps), drawn after the outline so it stays soft
  for (let x = x0 - 3; x <= x1 + 3; x++) {
    if (!px.has(x, gy + 1)) px.set(x, gy + 1, '#000000', x < x0 || x > x1 ? 0.14 : 0.3);
    if (x > x0 + 6 && x < x1 - 6 && !px.has(x, gy + 2)) px.set(x, gy + 2, '#000000', 0.13);
  }
  const glow = look.glow === 'none' ? null : look.glow ?? (extras.has('underglow') ? shape.glow ?? '#a855f7' : null);
  if (glow) underglow(px, x0 + 4, x1 - 4, gy, glow);
  return px;
}

/** Neon light on the ground under a vehicle: bright line, softer glow below and at the ends. */
export function underglow(px: Px, a: number, b: number, gy: number, hex: string) {
  for (let x = a; x <= b; x++) {
    const end = x - a < 2 || b - x < 2;
    px.set(x, gy + 1, hex, end ? 0.6 : 1);
    px.set(x, gy + 2, hex, end ? 0.25 : 0.55);
    px.set(x, gy + 3, hex, end ? 0.08 : 0.22);
  }
}

/** Glass colours per tint: top band, body, bright streak, soft streak. */
const GLASS: Record<string, [string, string, string, string]> = {
  none: ['#1f2633', '#2f3a4c', '#8ea2bd', '#5d708c'],
  light: ['#1a1f29', '#262e3c', '#6f8098', '#4a5870'],
  dark: ['#121419', '#1a1d24', '#4a5262', '#30353f'],
  ice: ['#14304a', '#1f4f73', '#9fd8f5', '#5aa6d1'],
  limo: ['#08090b', '#0e0f12', '#2c3038', '#1b1d22'],
  mirror: ['#6b7380', '#a9b1bd', '#f2f5f9', '#d3d9e2'],
};

function lamp(px: Px, pts: Pt[], cols: [string, string, string], on = false) {
  const m = new Mask(px.w, px.h);
  m.poly(pts);
  for (let y = 0; y < px.h; y++)
    for (let x = 0; x < px.w; x++) {
      if (!m.on(x, y)) continue;
      const topEdge = !m.on(x, y - 1);
      const botEdge = !m.on(x, y + 1);
      px.set(x, y, topEdge ? cols[0] : botEdge ? cols[2] : cols[1]);
      if (on) px.set(x, y, '#fffbe6');
    }
}

function drawSpoiler(px: Px, kind: string, g: { x0: number; topAt: (x: number) => number; pr: string[]; gy: number; Y: (h: number) => number }) {
  const { x0, topAt, pr } = g;
  if (kind === 'lip') {
    const t = topAt(x0 + 3);
    px.rect(x0 + 1, t - 1, 5, 1, pr[2]);
    px.set(x0 + 1, t - 1, pr[1]);
  } else if (kind === 'duck') {
    const t = topAt(x0 + 4);
    px.rect(x0 + 1, t - 2, 7, 1, pr[4]);
    px.rect(x0 + 2, t - 1, 8, 1, pr[2]);
  } else if (kind === 'wing') {
    const t = topAt(x0 + 6);
    const top = t - 5;
    px.rect(x0 + 5, top + 1, 1, 4, '#22242a');
    px.rect(x0 + 11, top + 1, 1, 4, '#22242a');
    px.rect(x0 + 1, top, 15, 1, pr[5]);
    px.rect(x0 + 1, top + 1, 15, 1, pr[2]);
  } else if (kind === 'gt') {
    const t = topAt(x0 + 7);
    const top = t - 8;
    px.rect(x0 + 6, top + 2, 1, 6, '#22242a');
    px.rect(x0 + 13, top + 2, 1, 6, '#22242a');
    px.rect(x0, top, 19, 1, '#3a3d46');
    px.rect(x0, top + 1, 19, 1, '#1d1f25');
    px.rect(x0, top - 2, 2, 5, '#16171c');
    px.rect(x0 + 18, top - 1, 1, 3, '#16171c');
  }
}

function applyLivery(
  px: Px,
  body: Mask,
  kind: string,
  accent: string,
  paint: string,
  g: { yBelt: number; wheels: Array<{ x: number; r: number }>; x0: number; x1: number; Y: (h: number) => number; X: (x: number) => number },
) {
  if (kind === 'none') return;
  const ar = ramp(accent);
  const put = (x: number, y: number, i: number) => {
    if (body.on(x, y)) px.set(x, y, ar[i]);
  };
  const { yBelt, x0, x1, wheels } = g;
  const mid = (wheels[0].x + wheels[1].x) / 2;
  switch (kind) {
    case 'stripe':
      // twin pinstripes along the flank
      for (let x = x0; x <= x1; x++) {
        put(x, yBelt + 3, 4);
        put(x, yBelt + 4, 3);
        put(x, yBelt + 6, 3);
      }
      break;
    case 'pinline':
      for (let x = x0; x <= x1; x++) put(x, yBelt + 2, 4);
      break;
    case 'racing': {
      // wide band low on the doors + roundel
      for (let x = x0; x <= x1; x++) for (let y = yBelt + 2; y <= yBelt + 3; y++) put(x, y, 3);
      const cy = yBelt + 6;
      const cx = Math.round(mid);
      for (let y = cy - 4; y <= cy + 4; y++) for (let x = cx - 4; x <= cx + 4; x++) if (Math.hypot(x - cx, y - cy) < 3.7) put(x, y, 6);
      const ink = luma(accent) > 0.5 ? '#16171c' : '#f4f1ea';
      [[-1, -2], [0, -2], [1, -2], [1, -1], [0, 0], [0, 1], [0, 2]].forEach(([dx, dy]) => body.on(cx + dx, cy + dy) && px.set(cx + dx, cy + dy, ink));
      break;
    }
    case 'twotone':
      for (let x = x0; x <= x1; x++) for (let y = yBelt + 5; y < px.h; y++) if (body.on(x, y)) px.set(x, y, ramp(mixHex(accent, paint, 0.15))[y > yBelt + 9 ? 1 : 2]);
      break;
    case 'check':
      for (let x = x0; x <= x1; x++) for (let y = yBelt + 3; y <= yBelt + 6; y++) if (((x >> 1) + (y >> 1)) % 2 === 0) put(x, y, 4);
      break;
    case 'flames': {
      const fl = ['#ffd23f', '#ff9a3c', '#e8481c'];
      for (let x = x1 - 40; x <= x1; x++) {
        const k = (x1 - x) / 40;
        const wave = Math.sin(x * 0.55) * 2.2 * k;
        const reach = 1 + (1 - k) * 6 + wave;
        for (let y = yBelt + 1; y < yBelt + 1 + reach; y++) if (body.on(x, y)) px.set(x, y, fl[Math.min(2, Math.floor(((y - yBelt) / reach) * 3))]);
      }
      break;
    }
    case 'rally': {
      // bold diagonal blocks
      const cols = ['#f4f1ea', '#1d4ed8', '#e11d48'];
      for (let x = x0; x <= x1; x++)
        for (let y = 0; y < px.h; y++) {
          if (!body.on(x, y) || y < yBelt - 1) continue;
          const band = Math.floor((x + y * 0.9) / 9) % 5;
          if (band === 1) px.set(x, y, cols[0]);
          if (band === 2) px.set(x, y, cols[1]);
          if (band === 3 && y > yBelt + 4) px.set(x, y, cols[2]);
        }
      break;
    }
    case 'spectra': {
      // mint rocker stripe with a thin dark pinline, and a made-up emblem on the rear door:
      // a little lime ghost on a dark shield (an original badge, not any film logo)
      for (let x = x0 + 2; x <= x1 - 2; x++) {
        if (body.on(x, yBelt + 1)) px.set(x, yBelt + 1, '#1d1f26');
        for (let y = yBelt + 7; y <= yBelt + 9; y++) if (body.on(x, y)) px.set(x, y, y === yBelt + 7 ? '#5eead4' : '#14b8a6');
      }
      const cx = Math.round(g.X(41));
      const cy = yBelt + 4;
      const shield = ['.#####.', '#######', '#######', '#######', '.#####.', '..###..'];
      const ghost = ['.....', '.###.', '#.#.#', '#####', '#.#.#', '.....'];
      shield.forEach((r, j) => [...r].forEach((c, i) => c === '#' && body.on(cx - 3 + i, cy - 2 + j) && px.set(cx - 3 + i, cy - 2 + j, '#1d1f26')));
      ghost.forEach((r, j) => [...r].forEach((c, i) => c === '#' && px.set(cx - 2 + i, cy - 2 + j, '#a3e635')));
      break;
    }
    case 'katana': {
      // one long crimson slash rising from the rear wheel to the front fender, edged in black
      for (let x = x0; x <= x1; x++)
        for (let y = yBelt; y < px.h; y++) {
          if (!body.on(x, y)) continue;
          const u = (x - x0) / (x1 - x0);
          const line = yBelt + 9 - u * 7;
          const w = 0.6 + Math.sin(u * Math.PI) * 1.6;
          const d = y - line;
          if (Math.abs(d) < w) px.set(x, y, u > 0.15 && u < 0.92 ? '#dc2626' : '#991b1b');
          else if (Math.abs(d) < w + 1 && u > 0.1 && u < 0.95) px.set(x, y, '#16171c');
        }
      break;
    }
    case 'vinyl': {
      // street-racer graphic: sweeping blades from the front wheel back
      const cols = ['#22d3ee', '#a855f7', '#f4f1ea'];
      for (let x = x0; x <= x1; x++)
        for (let y = yBelt; y < px.h; y++) {
          if (!body.on(x, y)) continue;
          const u = (x - x0) / (x1 - x0);
          const curve = yBelt + 2 + Math.sin(u * 6 + 1) * 2 + (1 - u) * 5;
          if (Math.abs(y - curve) < 1) px.set(x, y, cols[0]);
          else if (Math.abs(y - curve - 2.5) < 0.8 && u > 0.2) px.set(x, y, cols[1]);
          else if (Math.abs(y - curve + 2) < 0.6 && u > 0.45) px.set(x, y, cols[2]);
        }
      break;
    }
    /* ---- wraps, garage expansion (2026-12-09) ---- */
    case 'carbon': {
      // carbon-fibre bonnet and sills: a 2x2 twill weave with a soft sheen
      const front = wheels[1].x - 16;
      for (let x = x0; x <= x1; x++) {
        const top = body.top(x);
        const bot = body.bottom(x);
        for (let y = top; y <= bot; y++) {
          if (!body.on(x, y)) continue;
          const hood = x >= front && y <= top + 3 && y < yBelt;
          const sill = y >= bot - 3 && x > wheels[0].x + wheels[0].r && x < wheels[1].x - wheels[1].r;
          const tail = x <= x0 + 7 && y <= top + 3;
          if (!hood && !sill && !tail) continue;
          const weave = ((x >> 1) + (y >> 1)) % 2 === 0;
          px.set(x, y, (x + y) % 5 === 0 ? '#4a4e58' : weave ? '#24262d' : '#15161b');
        }
      }
      break;
    }
    case 'geo': {
      // a lattice of triangles fading out toward the front
      const light = mixHex(ramp(paint)[5], accent, 0.35);
      const halfway = ramp(paint)[1];
      for (let x = x0; x <= x1; x++)
        for (let y = yBelt + 1; y < px.h; y++) {
          if (!body.on(x, y)) continue;
          const u = (x - x0) / (x1 - x0);
          if (u > 0.72) continue;
          const k = y - yBelt;
          const a = Math.floor((x + k) / 6);
          const b = Math.floor((x - k) / 6);
          const cell = (a + b * 2) % 3;
          if (cell === 0) px.set(x, y, light);
          else if (cell === 1 && u < 0.5) px.set(x, y, halfway);
        }
      break;
    }
    case 'retro': {
      // three 70s stripes that sweep up over the rear wheel
      const cols = ['#f59e0b', '#ea580c', '#7c2d12'];
      for (let x = x0; x <= x1; x++) {
        const kick = Math.max(0, wheels[0].x + 10 - x) * 0.45;
        cols.forEach((c, j) => {
          const yy = Math.round(yBelt + 3 + j * 2 - kick);
          if (body.on(x, yy)) px.set(x, yy, c);
          if (body.on(x, yy + 1) && j < 2) px.set(x, yy + 1, c);
        });
      }
      break;
    }
    case 'lux': {
      // minimal luxury: a double gold coachline and a tiny crest on the front fender
      for (let x = x0 + 3; x <= x1 - 3; x++) {
        if (body.on(x, yBelt + 2)) px.set(x, yBelt + 2, '#e3b94f');
        if (body.on(x, yBelt + 4) && x > x0 + 8 && x < x1 - 8) px.set(x, yBelt + 4, '#a8852f');
      }
      const cx = Math.round(wheels[1].x - wheels[1].r - 5);
      const cy = yBelt + 7;
      [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [1, 2]].forEach(([i, j]) => body.on(cx + i, cy + j) && px.set(cx + i, cy + j, j === 0 ? '#f6d77a' : '#c99a2e'));
      break;
    }
    case 'shark': {
      // shark mouth on the nose: a dark grin with white teeth, and an eye
      // on the nose, above and ahead of the front wheel
      const a = Math.round(wheels[1].x - 6);
      const span = x1 - a;
      for (let x = a; x <= x1; x++) {
        const u = (x - a) / span;
        const top = yBelt + 1 + Math.round(u * 1);
        const bot = yBelt + 6 - Math.round(u * 2);
        for (let y = top; y <= bot; y++) {
          if (!body.on(x, y)) continue;
          const tooth = (x % 3 === 0 && (y === top || y === top + 1)) || ((x + 1) % 3 === 0 && (y === bot || y === bot - 1));
          px.set(x, y, tooth ? '#f4f1ea' : y === top || y === bot ? '#7f1d1d' : '#1a0b0b');
        }
      }
      const ex = a - 6;
      const ey = yBelt - 1;
      if (body.on(ex, ey + 1)) {
        px.rect(ex, ey, 4, 3, '#f4f1ea');
        px.rect(ex + 1, ey + 1, 2, 2, '#16171c');
        px.set(ex - 1, ey - 1, '#16171c');
        px.set(ex + 4, ey - 1, '#16171c');
      }
      break;
    }
    case 'street': {
      // street splash: two neon colours sprayed from the back, fading out
      for (let x = x0; x <= x1; x++)
        for (let y = yBelt; y < px.h; y++) {
          if (!body.on(x, y)) continue;
          const u = (x - x0) / (x1 - x0);
          const n = ((x * 73856093) ^ (y * 19349663)) >>> 0;
          const blob = Math.sin(x * 0.45) + Math.cos(y * 0.9 + x * 0.12);
          if (u < 0.6 && blob > 1.1 - u * 1.2) px.set(x, y, n % 3 ? '#a3e635' : '#22d3ee');
          else if (u < 0.75 && n % 17 === 0) px.set(x, y, '#a3e635');
        }
      break;
    }
    case 'camo': {
      // digital camo in tones of the paint
      const tones = [mixHex(paint, '#1f2a1c', 0.55), mixHex(paint, '#6b705c', 0.5), mixHex(paint, '#c2b280', 0.4)];
      for (let x = x0; x <= x1; x++)
        for (let y = 0; y < px.h; y++) {
          if (!body.on(x, y)) continue;
          const n = ((Math.floor(x / 3) * 92837111) ^ (Math.floor(y / 3) * 689287499)) >>> 0;
          const k = n % 5;
          if (k < 3) px.set(x, y, tones[k]);
        }
      break;
    }
    case 'holo': {
      // limited holographic wrap: rainbow bands sliding over the whole body
      for (let x = x0; x <= x1; x++)
        for (let y = 0; y < px.h; y++) {
          if (!body.on(x, y) || y < body.top(x) + 1) continue;
          const h = (x * 5 + y * 11) % 360;
          px.set(x, y, fromHsl(h, 0.75, 0.68), 0.5);
        }
      break;
    }
    /* ---- exclusive wraps: each made for one car ---- */
    case 'aurora': {
      // Zenith E-1: northern lights flowing along the flank, a thin light line on top
      for (let x = x0; x <= x1; x++)
        for (let y = yBelt; y < px.h; y++) {
          if (!body.on(x, y)) continue;
          const u = (x - x0) / (x1 - x0);
          const wave = yBelt + 5 + Math.sin(u * 9) * 2.4;
          const d = y - wave;
          if (Math.abs(d) < 3) px.set(x, y, fromHsl(150 + u * 140 + d * 12, 0.85, 0.55 + (1 - Math.abs(d) / 3) * 0.15));
        }
      for (let x = x0 + 4; x <= x1 - 4; x++) if (body.on(x, yBelt)) px.set(x, yBelt, '#e0fbff');
      break;
    }
    case 'coach': {
      // Aurelia Grand: a hand-painted two-tone, dark lower body under a gold coachline, and a crest
      const dark = mixHex(paint, '#0d0906', 0.62);
      for (let x = x0; x <= x1; x++)
        for (let y = yBelt + 4; y < px.h; y++) if (body.on(x, y)) px.set(x, y, ramp(dark)[y > yBelt + 8 ? 2 : 3]);
      for (let x = x0 + 2; x <= x1 - 2; x++) if (body.on(x, yBelt + 3)) px.set(x, yBelt + 3, '#e8c25a');
      const cx = Math.round(wheels[0].x + wheels[0].r + 4);
      const crest = ['.###.', '#####', '##.##', '.###.', '..#..'];
      crest.forEach((row, j) => [...row].forEach((ch, i) => ch === '#' && body.on(cx + i, yBelt - 4 + j + 6) && px.set(cx + i, yBelt + 2 + j, j === 0 ? '#fbe7a1' : '#d4a63a')));
      break;
    }
    case 'apexline': {
      // Apex V12: a black band with gold chevrons pointing forward
      for (let x = x0; x <= x1; x++)
        for (let y = yBelt + 2; y <= yBelt + 6; y++) {
          if (!body.on(x, y)) continue;
          const k = Math.abs(y - (yBelt + 4));
          const chevron = (x - k * 2 + 400) % 10 < 3;
          px.set(x, y, chevron ? (y === yBelt + 4 ? '#ffe08a' : '#d4a63a') : '#121318');
        }
      break;
    }
    case 'void': {
      // Monolith: deep black body with cyan light lines and a row of glowing dots
      for (let x = x0; x <= x1; x++)
        for (let y = 0; y < px.h; y++) {
          if (!body.on(x, y)) continue;
          const top = body.top(x);
          px.set(x, y, y === top ? '#3a4150' : y - top < 2 ? '#1a1d26' : '#0b0d12');
        }
      for (let x = x0 + 3; x <= x1 - 3; x++) {
        if (body.on(x, yBelt) && (x - x0) % 14 < 11) px.set(x, yBelt, '#5eead4');
        const ry = body.bottom(x) - 2;
        if (body.on(x, ry) && x > wheels[0].x + wheels[0].r && x < wheels[1].x - wheels[1].r) px.set(x, ry, '#22d3ee');
      }
      for (let x = Math.round(mid) - 8; x <= mid + 8; x += 4) if (body.on(x, yBelt + 4)) px.set(x, yBelt + 4, '#a5f3fc');
      break;
    }
    case 'strike': {
      // Vortex: a yellow lightning bolt down the whole flank, edged in black
      const pts: Array<[number, number]> = [[x1 - 6, yBelt + 1], [mid + 14, yBelt + 5], [mid + 6, yBelt + 3], [x0 + 18, yBelt + 9]];
      for (let x = x0; x <= x1; x++)
        for (let y = yBelt; y < px.h; y++) {
          if (!body.on(x, y)) continue;
          let best = 99;
          for (let i = 0; i + 1 < pts.length; i++) {
            const [ax, ay] = pts[i];
            const [bx, by] = pts[i + 1];
            if ((x - ax) * (x - bx) > 0) continue;
            const line = ay + ((by - ay) * (x - ax)) / (bx - ax || 1);
            best = Math.min(best, Math.abs(y - line));
          }
          if (best < 1.2) px.set(x, y, '#facc15');
          else if (best < 2.1) px.set(x, y, '#111214');
        }
      break;
    }
    case 'endurance': {
      // Volta LMP: front half white, a red split line, and the number 24 on a roundel
      for (let x = x0; x <= x1; x++)
        for (let y = 0; y < px.h; y++) {
          if (!body.on(x, y)) continue;
          const split = mid + (y - yBelt) * 1.4;
          if (x > split + 1) px.set(x, y, ramp('#f4f1ea')[y < yBelt ? 4 : 3]);
          else if (x > split - 1) px.set(x, y, '#e11d48');
        }
      const cx = Math.round(mid + 14);
      const cy = yBelt + 4;
      for (let y = cy - 4; y <= cy + 4; y++) for (let x = cx - 5; x <= cx + 5; x++) if (Math.hypot((x - cx) * 0.85, y - cy) < 4 && body.on(x, y)) px.set(x, y, '#16171c');
      digits(px, '24', cx - 3, cy - 2, '#f4f1ea');
      break;
    }
    case 'stealth': {
      // Nocturne: matte charcoal plates with faceted panel lines
      for (let x = x0; x <= x1; x++)
        for (let y = 0; y < px.h; y++) {
          if (!body.on(x, y)) continue;
          const facet = (x + y * 2) % 19 === 0 || (x - y * 3 + 300) % 23 === 0;
          px.set(x, y, facet ? '#4a4f5a' : y < yBelt ? '#2c2f36' : '#24262c');
        }
      break;
    }
  }
}

/** A 3×5 pixel font for numbers on wraps and decals. */
const DIGITS: Record<string, string[]> = {
  '0': ['###', '#.#', '#.#', '#.#', '###'],
  '1': ['.#.', '##.', '.#.', '.#.', '###'],
  '2': ['###', '..#', '###', '#..', '###'],
  '3': ['###', '..#', '.##', '..#', '###'],
  '4': ['#.#', '#.#', '###', '..#', '..#'],
  '5': ['###', '#..', '###', '..#', '###'],
  '7': ['###', '..#', '.#.', '.#.', '.#.'],
  '8': ['###', '#.#', '###', '#.#', '###'],
  '9': ['###', '#.#', '###', '..#', '###'],
};
export function digits(px: Px, text: string, x: number, y: number, c: string) {
  [...text].forEach((ch, k) => (DIGITS[ch] ?? []).forEach((row, j) => [...row].forEach((b, i) => b === '#' && px.set(x + k * 4 + i, y + j, c))));
}
