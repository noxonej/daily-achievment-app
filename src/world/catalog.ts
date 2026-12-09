import type { AppState, CarMods, DecorSlot, DerivedStats, NumericStat, WorldState } from '../lib/types';
import { activeEvent } from '../lib/events';
import { RIM_FINISH, SHAPES } from './px/cars';
import { tl } from '../lib/i18n';
import { effortPrice } from '../lib/effortPrice';

export type { DecorSlot, WorldState };

/**
 * Everything you can own in your World: homes, things for your home, vehicles, paint and garage
 * spots. Each one unlocks with a level, a coin price and sometimes a real-life milestone, so effort
 * always shows and coins alone never buy the top.
 */
export interface Milestone {
  stat: NumericStat;
  target: number;
  /** Shown as a requirement, e.g. "Reach a 7-day streak". */
  label: string;
}

export interface Unlock {
  level: number;
  coins: number;
  milestone?: Milestone;
  /** Can't be bought: only drops from reward chests. */
  chest?: boolean;
  /** Legendary: only from a 0.3% chest drop or a legendary milestone pick. */
  legendary?: boolean;
  /** Limited: only while this seasonal event runs (lib/events.ts). Kept forever once owned. */
  event?: string;
}

export type View = 'city' | 'park' | 'skyline' | 'garden' | 'hills' | 'sea' | 'cliffs' | 'forest' | 'snow' | 'beach' | 'space' | 'jungle';

export interface Property {
  id: string;
  name: string;
  blurb: string;
  unlock: Unlock;
  /** What you see through the window. */
  view: View;
  /** Wall and floor the place comes with. */
  wall: string;
  floor: string;
  /** 1–7: bigger windows, higher ceilings, nicer light. */
  tier: number;
}


export interface DecorItem {
  id: string;
  slot: DecorSlot;
  name: string;
  /** Which drawing (src/world/room/*): each model has its own shape, not just a colour. */
  model: string;
  /** Main material colour. */
  color?: string;
  /** Accent: legs, stitching, LEDs, trim. */
  accent?: string;
  unlock: Unlock;
  /** One line for the shop card. */
  blurb?: string;
}

export type VehicleClass = 'bicycle' | 'escooter' | 'motorcycle' | 'car' | 'special' | 'legendary';

/** Which pixel drawing a vehicle uses (src/world/px). */
export type VehicleArtRef = { type: 'car'; shape: string } | { type: 'two'; model: string };

export interface Vehicle {
  id: string;
  name: string;
  /** Fictional maker or series line, shown small under the name. */
  maker: string;
  cls: VehicleClass;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  blurb: string;
  unlock: Unlock;
  /** Paint it comes in: a paint id or a factory colour (hex). */
  paint: string;
  art: VehicleArtRef;
  /** Showroom numbers (made up, for fun). */
  stats?: { hp: number; zeroTo100: number; top: number };
  /** Legendary only: permanent account-wide XP bonus in percent (see legendaryBonus). */
  xpBonus?: number;
}

export interface Paint {
  id: string;
  name: string;
  hex: string;
  unlock: Unlock;
  /** Colour family, for the grouped paint picker (2026-12-09). */
  family?: PaintFamily;
  /** A special paint that comes with its own finish (chrome, flake...). A chosen finish still wins. */
  finish?: string;
}

export type PaintFamily = 'dark' | 'light' | 'red' | 'warm' | 'green' | 'blue' | 'purple' | 'special';
export const PAINT_FAMILIES: Array<{ id: PaintFamily; label: string; lt: string }> = [
  { id: 'dark', label: 'Black & grey', lt: 'Juoda ir pilka' },
  { id: 'light', label: 'White & silver', lt: 'Balta ir sidabrinė' },
  { id: 'red', label: 'Red & pink', lt: 'Raudona ir rožinė' },
  { id: 'warm', label: 'Orange, gold & bronze', lt: 'Oranžinė, auksinė ir bronzinė' },
  { id: 'green', label: 'Green', lt: 'Žalia' },
  { id: 'blue', label: 'Blue', lt: 'Mėlyna' },
  { id: 'purple', label: 'Purple', lt: 'Violetinė' },
  { id: 'special', label: 'Special paints', lt: 'Ypatingi dažai' },
];

const free: Unlock = { level: 1, coins: 0 };
/** Chest-only: a rare drop from reward chests, never in the shop. */
const chest: Unlock = { level: 1, coins: 0, chest: true };
const at = (level: number, coins: number, milestone?: Milestone): Unlock => ({ level, coins, milestone });
/** Christmas-only item (seasonal event). */
const xmas = (coins: number): Unlock => ({ level: 1, coins, event: 'xmas' });
const streak = (days: number): Milestone => ({ stat: 'longestStreak', target: days, label: `Reach a ${days}-day streak` });
const quests = (n: number): Milestone => ({ stat: 'totalQuestsCompleted', target: n, label: `Finish ${n} quests` });
const goals = (n: number): Milestone => ({ stat: 'goalsCompleted', target: n, label: n === 1 ? 'Finish a long-term goal' : `Finish ${n} long-term goals` });
const perfect = (n: number): Milestone => ({ stat: 'totalPerfectDays', target: n, label: `Have ${n} perfect days` });
const km = (n: number): Milestone => ({ stat: 'kmRun', target: n, label: `Run ${n} km in total` });
/**
 * Days you did at least one quest, in total (2026-12-08). Long unbroken streaks (100, 250 days)
 * punished the normal missed day for months; research on habits found one missed day doesn't hurt
 * forming a habit. So the long gates count days, not days in a row.
 */
const active = (n: number): Milestone => ({ stat: 'daysActive', target: n, label: `Be active on ${n} days` });
const saved = (n: number): Milestone => ({ stat: 'savingsReached', target: n, label: n === 1 ? 'Reach a savings goal' : `Reach ${n} savings goals` });
/** Free-content milestones (2026-12-01): things you find and learn, not buy. */
const curios = (n: number): Milestone => ({ stat: 'curiosFound', target: n, label: `Find ${n} curios in your home` });
const cards = (n: number): Milestone => ({ stat: 'cardsRead', target: n, label: `Read ${n} knowledge cards` });
const lessons = (n: number): Milestone => ({ stat: 'lessonsLearned', target: n, label: `Pass ${n} Discover lessons` });
const focus = (min: number): Milestone => ({ stat: 'focusTotal', target: min, label: `Focus for ${Math.round(min / 60)} hours in total` });

export const PROPERTIES: Property[] = [
  { id: 'room', name: 'The Launchpad', blurb: 'A small rented room in Old Town. Everyone starts somewhere.', unlock: free, view: 'city', wall: 'wall-cream', floor: 'floor-oak', tier: 1 },
  { id: 'attic', name: 'Cozy Attic', blurb: 'Slanted ceilings, creaky floor, all yours. Small but cozy.', unlock: at(3, 250), view: 'city', wall: 'wall-cream', floor: 'floor-oak', tier: 1 },
  { id: 'studio', name: 'Parkside Studio', blurb: 'Your own front door, with the park right outside.', unlock: at(5, 600), view: 'park', wall: 'wall-sage', floor: 'floor-oak', tier: 2 },
  { id: 'city', name: 'Skyline Apartment', blurb: 'Twelve floors up. At night the city lights are yours.', unlock: at(10, 1500, streak(7)), view: 'skyline', wall: 'wall-stone', floor: 'floor-walnut', tier: 3 },
  { id: 'cabin', name: 'Pine Cabin', blurb: 'Logs, a fire and a forest outside. No wifi, no excuses.', unlock: at(12, 2000, quests(150)), view: 'forest', wall: 'wall-panels', floor: 'floor-walnut', tier: 3 },
  { id: 'beachhut', name: 'Beach Hut', blurb: 'Sand on the floor, waves at the door.', unlock: at(15, 2500, streak(14)), view: 'beach', wall: 'wall-ocean', floor: 'floor-oak', tier: 3 },
  { id: 'loft', name: 'Brickworks Loft', blurb: 'Old factory brick, tall windows and room to think.', unlock: at(18, 3000, quests(250)), view: 'skyline', wall: 'wall-brick', floor: 'floor-concrete', tier: 4 },
  { id: 'lighthouse', name: 'Lighthouse Loft', blurb: 'The keeper’s room at the top of an old lighthouse. Sea on every side, a brass porthole and a ship’s wheel.', unlock: at(28, 5800, quests(500)), view: 'sea', wall: 'wall-subway', floor: 'floor-checker', tier: 5 },
  { id: 'house', name: 'Willow Lane House', blurb: 'A garden of your own, and quiet mornings.', unlock: at(25, 5000, streak(30)), view: 'garden', wall: 'wall-cream', floor: 'floor-walnut', tier: 5 },
  { id: 'chalet', name: 'Snowpeak Chalet', blurb: 'Snowy mountains and hot chocolate after training.', unlock: at(32, 6500, active(45)), view: 'snow', wall: 'wall-panels', floor: 'floor-oak', tier: 5 },
  { id: 'treehouse', name: 'Jungle Treehouse', blurb: 'High up in the trees. The parrots are your alarm clock.', unlock: at(36, 7500, quests(800)), view: 'jungle', wall: 'wall-forest', floor: 'floor-oak', tier: 5 },
  { id: 'villa', name: 'Hillcrest Villa', blurb: 'Glass walls, open hills, pure calm.', unlock: at(40, 9000, goals(3)), view: 'hills', wall: 'wall-white', floor: 'floor-marble', tier: 6 },
  { id: 'mansion', name: 'Seacliff Estate', blurb: 'The ocean from every room. You built this.', unlock: at(60, 16000, active(100)), view: 'sea', wall: 'wall-white', floor: 'floor-marble', tier: 7 },
  { id: 'moonbase', name: 'Moon Base', blurb: 'Earth in the window. You really went far.', unlock: at(75, 22000, active(200)), view: 'space', wall: 'wall-concrete', floor: 'floor-concrete', tier: 6 },
  { id: 'penthouse', name: 'Rooftop Penthouse', blurb: 'A glass wall over the whole city. Only the most consistent get here.', unlock: at(90, 30000, active(250)), view: 'skyline', wall: 'wall-night', floor: 'floor-marble', tier: 7 },
];

const d = (id: string, slot: DecorSlot, name: string, model: string, color: string | undefined, unlock: Unlock, accent?: string, blurb?: string): DecorItem => ({ id, slot, name, model, color, accent, unlock, blurb });

/**
 * Every item has its own model (shape). Colour variants exist only where the same object really comes
 * in different finishes, and there are never more of those than different models in a category.
 * Old ids from before 2026-11-14 are kept (people own them), they now point at proper models.
 */
export const DECOR: DecorItem[] = [
  // walls
  d('wall-cream', 'wall', 'Cream', 'paint', '#e9dcc9', free),
  d('wall-sage', 'wall', 'Sage', 'paint', '#b9c4a7', free),
  d('wall-stone', 'wall', 'Stone grey', 'paint', '#a9a39b', free),
  d('wall-white', 'wall', 'Gallery white', 'paint', '#f1eee9', at(3, 100)),
  d('wall-ocean', 'wall', 'Squzo blue', 'paint', '#7fa6c4', at(5, 300)),
  d('wall-terracotta', 'wall', 'Terracotta', 'paint', '#c9805d', at(6, 250)),
  d('wall-blush', 'wall', 'Blush pink', 'paint', '#e2b3ad', at(7, 350)),
  d('wall-midnight', 'wall', 'Midnight blue', 'paint', '#2d3a55', at(9, 400)),
  d('wall-forest', 'wall', 'Forest green', 'paint', '#3f5e4a', at(11, 600)),
  d('wall-brick', 'wall', 'Red brick', 'brick', '#9a5a44', at(14, 800)),
  d('wall-concrete', 'wall', 'Raw concrete', 'concrete', '#9a9a96', at(16, 1100)),
  d('wall-panels', 'wall', 'Wood panels', 'panels', '#8b6446', at(20, 1500, focus(600))),
  d('wall-acoustic', 'wall', 'Studio foam panels', 'acoustic', '#2b2f38', at(18, 1400)),
  d('wall-night', 'wall', 'Night navy', 'paint', '#16213e', chest),
  d('wall-whitebrick', 'wall', 'White brick', 'brick', '#d9d4cc', chest),
  d('wall-subway', 'wall', 'Subway tiles', 'subway', '#eef1f4', at(13, 900), undefined, 'Small white tiles, like a cafe kitchen.'),
  // floors
  d('floor-oak', 'floor', 'Light oak', 'planks', '#c9a479', free),
  d('floor-walnut', 'floor', 'Walnut', 'planks', '#7a5236', at(4, 200)),
  d('floor-ash', 'floor', 'Grey ash', 'planks', '#a39b92', at(6, 300)),
  d('floor-concrete', 'floor', 'Polished concrete', 'flat', '#8f8b86', at(8, 400)),
  d('floor-herring', 'floor', 'Herringbone oak', 'herring', '#b88b5e', at(12, 900)),
  d('floor-cherry', 'floor', 'Cherry wood', 'planks', '#8e3f2c', at(13, 750)),
  d('floor-carpet', 'floor', 'Soft grey carpet', 'carpet', '#7d8189', at(9, 500)),
  d('floor-blacktile', 'floor', 'Black tiles', 'tiles', '#2c2f36', chest),
  d('floor-marble', 'floor', 'White marble', 'tiles', '#e7e3dc', at(22, 1800, perfect(30))),
  // window
  d('win-plain', 'window', 'Bare window', 'plain', undefined, free),
  d('win-curtains', 'window', 'Linen curtains', 'curtains', '#d8cbb6', at(3, 150)),
  d('win-curtains-navy', 'window', 'Navy curtains', 'curtains', '#2c3e66', at(7, 300)),
  d('win-blinds', 'window', 'Wooden blinds', 'blinds', '#b98d5f', at(6, 280)),
  d('win-sheer', 'window', 'Sheer drapes', 'sheer', '#ffffff', at(10, 450)),
  d('win-velvet', 'window', 'Velvet drapes', 'velvet', '#6b1f2e', at(24, 2000, streak(21)), '#d4a63a'),
  d('win-shutters', 'window', 'Garden shutters', 'shutters', '#5b8a72', at(8, 500), undefined, 'Wooden shutters and a window box of flowers.'),
  // ceiling light
  d('light-bulb', 'light', 'Bare bulb', 'bulb', undefined, free),
  d('light-pendant', 'light', 'Dome pendant', 'pendant', '#2f3a3a', at(5, 300)),
  d('light-fairy', 'light', 'Fairy lights', 'fairy', '#ffd27a', at(7, 380)),
  d('light-led', 'light', 'LED strip (warm)', 'led', '#ffb36b', at(9, 550)),
  d('light-led-blue', 'light', 'LED strip (ice)', 'led', '#7cc7ff', chest),
  d('light-track', 'light', 'Track spotlights', 'track', '#1f2228', at(15, 1100)),
  d('light-chandelier', 'light', 'Crystal chandelier', 'chandelier', '#d4a63a', at(32, 4200, goals(2))),
  d('light-mirrorball', 'light', 'Mirror ball', 'mirrorball', '#cbd5e1', at(15, 1600), undefined, 'Throws little lights all over the room at night.'),
  // posters (above the bed)
  d('poster-none', 'poster', 'Nothing', 'none', undefined, free),
  d('poster-mountain', 'poster', 'Mountain print', 'mountain', '#f08a4b', free),
  d('poster-quote', 'poster', '"You vs. you" poster', 'quote', '#2563eb', at(2, 80)),
  d('poster-space', 'poster', 'Space mission poster', 'space', undefined, at(4, 220)),
  d('poster-game', 'poster', 'Pixel hero poster', 'game', undefined, at(5, 260)),
  d('poster-city', 'poster', 'City at night print', 'city', '#4c5a8a', at(7, 380)),
  d('poster-car', 'poster', 'Supercar poster', 'car', undefined, at(9, 500)),
  d('poster-vinyl', 'poster', 'Framed vinyl', 'vinyl', undefined, at(12, 800)),
  d('poster-trio', 'poster', 'Gallery trio', 'trio', '#c86b4e', at(16, 1200)),
  d('poster-cat', 'poster', 'Cool cat in shades', 'funny-cat', undefined, at(2, 120), undefined, 'Too cool for Mondays.'),
  d('poster-potato', 'poster', 'Gym potato', 'funny-potato', undefined, at(4, 200), undefined, 'Not a couch potato any more.'),
  d('poster-ufo', 'poster', 'Cow abduction', 'funny-ufo', undefined, at(8, 450), undefined, 'They only wanted milk.'),
  d('poster-toast', 'poster', 'Toast of the town', 'funny-toast', undefined, at(6, 300)),
  d('poster-periodic', 'poster', 'Periodic table print', 'periodic', undefined, at(1, 0, cards(10)), undefined, 'Free for curious minds.'),
  // wall art (between window and desk)
  d('art-none', 'art', 'Nothing', 'none', undefined, free),
  d('art-poster', 'art', 'Mountain poster', 'poster', '#f08a4b', free),
  d('art-wave', 'art', 'Ocean print', 'poster', '#3b82f6', at(6, 400)),
  d('poster-sunrise', 'poster', 'Day One', 'sunrise', '#f97316', at(5, 300), undefined, 'Every streak starts with day one.'),
  d('art-abstract', 'art', 'Abstract canvas', 'abstract', '#c86b4e', at(4, 300)),
  d('art-sunset', 'art', 'Sunset canvas', 'abstract', '#e0703c', at(12, 900)),
  d('art-clock', 'art', 'Wall clock', 'clock', '#1f2937', at(5, 320)),
  d('art-map', 'art', 'World map', 'map', '#4a7c6a', at(8, 520)),
  d('art-guitar', 'art', 'Wall-mounted guitar', 'guitar', '#b91c1c', at(14, 1100)),
  d('art-neon', 'art', 'Squzo neon sign', 'neon', '#7cc7ff', at(10, 900, streak(14))),
  d('art-neon-pink', 'art', 'Pink neon sign', 'neon', '#f9a8d4', chest),
  d('art-neon-lime', 'art', 'Lime neon sign', 'neon', '#bef264', chest),
  d('art-duck', 'art', 'Duck royalty', 'funny-duck', undefined, at(3, 150), undefined, 'A rubber duck who rules the bath.'),
  d('art-pizza', 'art', 'Happy slice', 'funny-pizza', undefined, at(5, 250)),
  d('art-cat', 'art', 'Cool cat (small)', 'funny-cat', undefined, at(7, 300)),
  d('art-banana', 'art', 'Taped banana', 'banana', undefined, at(9, 999), undefined, 'Very serious, very expensive art.'),
  d('art-ufo', 'art', 'Cow abduction mini', 'funny-ufo', undefined, chest),
  d('art-gold', 'art', 'Gold-frame portrait', 'gold', '#d4a63a', at(30, 3500, goals(2))),
  d('art-starchart', 'art', 'Star chart', 'starchart', undefined, at(1, 0, curios(30)), undefined, 'Rare. Only for patient explorers.'),
  // shelf above the desk
  d('shelf-none', 'shelf', 'No shelf', 'none', undefined, free),
  d('shelf-trophy', 'shelf', 'Trophy shelf', 'trophy', '#7a5236', free),
  d('shelf-dark', 'shelf', 'Dark oak shelf', 'trophy', '#3b2a1d', at(8, 500)),
  d('shelf-floating', 'shelf', 'Floating shelves', 'floating', '#c9a479', at(6, 400)),
  d('shelf-pegboard', 'shelf', 'Creator pegboard', 'pegboard', '#e7dccb', at(11, 750)),
  d('shelf-sneakers', 'shelf', 'Sneaker wall', 'sneakers', '#e5e7eb', at(17, 1500)),
  d('shelf-glass', 'shelf', 'Lit glass cabinet', 'glass', '#d9e7ee', at(26, 2600, streak(30))),
  d('shelf-glass-gold', 'shelf', 'Golden glass cabinet', 'glass', '#d4a63a', chest),
  d('shelf-curio', 'shelf', 'Curio cabinet', 'curio', '#6b4a32', at(1, 0, curios(7)), undefined, 'Shows off what you found.'),
  d('shelf-cubby', 'shelf', 'Cube shelf', 'cubby', '#e7dccb', at(7, 550), undefined, 'Six cubbies for books, trophies and a box of cables.'),
  // bed
  d('bed-mattress', 'bed', 'Floor mattress', 'mattress', '#8fa3c0', free, undefined, 'Everyone starts somewhere.'),
  d('bed-single', 'bed', 'Metal single bed', 'single', '#5b7fa8', at(3, 250)),
  d('bed-platform', 'bed', 'Oak platform bed', 'platform', '#d6c3a5', at(6, 600), '#b88b5e'),
  d('bed-bunk', 'bed', 'Bunk bed', 'bunk', '#c0443c', at(8, 700), '#8b6446'),
  d('bed-captain', 'bed', 'Storage bed', 'captain', '#6f8f7a', at(11, 1100), '#e8e2d8'),
  d('bed-platform-dark', 'bed', 'Walnut platform bed', 'platform', '#3d4a5c', at(14, 1400), '#5a3a24'),
  d('bed-canopy', 'bed', 'Canopy bed', 'canopy', '#c9b8a6', at(22, 2600, perfect(14)), '#3b2a1d'),
  d('bed-royal', 'bed', 'Tufted king bed', 'royal', '#3f4a6b', at(34, 4800, active(60)), '#2a2a2e'),
  d('bed-royal-ivory', 'bed', 'Ivory king bed', 'royal', '#e8e0d2', chest, '#d4a63a'),
  d('bed-daybed', 'bed', 'Garden daybed', 'daybed', '#6d9b8a', at(10, 900), '#2f3a36', 'A metal daybed with throw pillows. Nap anywhere.'),
  // floor lamp
  d('lamp-none', 'lamp', 'No lamp', 'none', undefined, free),
  d('lamp-floor', 'lamp', 'Floor lamp', 'floor', '#e8d9c2', free),
  d('floor-checker', 'floor', 'Checkerboard', 'checker', '#efe9df', at(10, 700), '#2b2d33', 'Black and white tiles, diner style.'),
  d('lamp-lantern', 'lamp', 'Paper lantern', 'lantern', undefined, at(4, 220)),
  d('lamp-tripod', 'lamp', 'Tripod lamp', 'tripod', '#8b6446', at(7, 450)),
  d('lamp-mushroom', 'lamp', 'Mushroom lamp', 'mushroom', '#e07a3c', at(8, 520)),
  d('lamp-arc', 'lamp', 'Brass arc lamp', 'arc', '#c9a24a', at(9, 600)),
  d('lamp-arc-black', 'lamp', 'Black arc lamp', 'arc', '#2a2a2e', at(12, 800)),
  d('lamp-neon', 'lamp', 'Light tube (rose)', 'tube', '#f9a8d4', at(15, 1100)),
  d('lamp-neon-blue', 'lamp', 'Light tube (ice)', 'tube', '#7cc7ff', chest),
  // seating
  d('seat-beanbag', 'seat', 'Bean bag', 'beanbag', '#7c8aa5', free),
  d('seat-beanbag-red', 'seat', 'Red bean bag', 'beanbag', '#c0443c', at(3, 150)),
  d('seat-sofa', 'seat', 'Linen sofa', 'sofa', '#cfc3b2', at(5, 500), '#5a3a24'),
  d('seat-navy', 'seat', 'Navy sofa', 'sofa', '#2c3e66', at(9, 900), '#2a2a2e'),
  d('seat-velvet', 'seat', 'Mid-century loveseat', 'loveseat', '#2f6b5f', at(12, 1300), '#c9a24a'),
  d('seat-gamer', 'seat', 'Gaming sofa', 'gamer', '#23252b', at(14, 1600), '#7cc7ff'),
  d('seat-sectional', 'seat', 'Corner sectional', 'sectional', '#8d8f94', at(18, 2200)),
  d('seat-cloud', 'seat', 'Cloud sofa', 'cloud', '#ebe5db', at(24, 3000, perfect(20))),
  d('seat-royal', 'seat', 'Royal velvet cloud', 'cloud', '#5b3fd6', chest),
  d('seat-leather', 'seat', 'Leather chesterfield', 'chesterfield', '#6b3a22', at(28, 3200, saved(1)), '#c9a24a'),
  d('seat-white-leather', 'seat', 'White chesterfield', 'chesterfield', '#ece7df', chest, '#c9a24a'),
  d('seat-futon', 'seat', 'Low futon', 'futon', '#4f6d8f', at(8, 700), '#a77b52', 'Folds out for friends who stay over.'),
  // coffee table
  d('table-none', 'table', 'No table', 'none', undefined, free),
  d('table-crate', 'table', 'Wooden crate', 'crate', '#b88b5e', free),
  d('table-round', 'table', 'Round coffee table', 'round', '#a0714a', at(6, 350)),
  d('table-glass', 'table', 'Glass coffee table', 'glass', '#bcd7e6', at(10, 700)),
  d('table-slab', 'table', 'Live-edge slab', 'slab', '#8b5a34', at(16, 1300)),
  d('table-marble', 'table', 'Marble drum table', 'marble', '#efebe5', at(26, 2800, quests(400))),
  d('table-chess', 'table', 'Chess table', 'chess', '#6b4a32', at(9, 650), undefined, 'A game in progress. Your move.'),
  // desk
  d('desk-none', 'desk', 'No desk', 'none', undefined, free),
  d('desk-simple', 'desk', 'Simple desk', 'simple', '#c9a479', free),
  d('desk-trestle', 'desk', 'Trestle desk', 'trestle', '#d8c3a2', at(4, 300), '#2d2f35'),
  d('desk-gaming', 'desk', 'Gaming desk', 'gaming', '#22252c', at(7, 700), '#7cc7ff'),
  d('desk-gaming-white', 'desk', 'White gaming desk', 'gaming', '#e5e7eb', chest, '#f9a8d4'),
  d('desk-standing', 'desk', 'Standing desk', 'standing', '#efe9e1', at(10, 1000)),
  d('desk-lshape', 'desk', 'L-shaped corner desk', 'lshape', '#3b3f47', at(13, 1300), '#c9a479'),
  d('desk-studio', 'desk', 'Creator studio desk', 'studio', '#efe9e1', at(16, 1800, focus(1200))),
  d('desk-glass', 'desk', 'Glass desk', 'glass', '#bcd7e6', at(20, 2200)),
  d('desk-exec', 'desk', 'Executive desk', 'exec', '#5a3a24', at(35, 4500, goals(3)), '#d4a63a'),
  d('desk-workbench', 'desk', 'Maker workbench', 'workbench', '#c8955c', at(12, 900), '#3b4048', 'Butcher-block top and drawers for every cable.'),
  // computer setup
  d('tech-none', 'tech', 'Nothing', 'none', undefined, free),
  d('tech-laptop', 'tech', 'Laptop + coffee', 'laptop', '#b8bec8', free),
  d('tech-single', 'tech', 'Monitor + PC tower', 'single', '#1f2228', at(5, 450), '#7cc7ff'),
  d('tech-retro', 'tech', 'Retro TV + console', 'retro', '#d8d1c4', at(8, 700)),
  d('tech-dual', 'tech', 'Dual monitors', 'dual', '#1f2228', at(11, 1200), '#a78bfa'),
  d('tech-ultrawide', 'tech', 'Curved ultrawide', 'ultrawide', '#1f2228', at(15, 1900), '#7cc7ff'),
  d('tech-streamer', 'tech', 'Streamer setup', 'streamer', '#1f2228', at(19, 2600, focus(900)), '#f9a8d4'),
  d('tech-triple', 'tech', 'Triple-screen rig', 'triple', '#1f2228', at(27, 3800), '#86efac'),
  d('tech-tablet', 'tech', 'Creator pen display', 'tablet', '#1f2937', at(13, 1500), '#f472b6', 'A screen you draw on, a big monitor and a macro pad.'),
  // chair
  d('chair-stool', 'chair', 'Wooden stool', 'stool', '#b88b5e', free),
  d('chair-office', 'chair', 'Office chair', 'office', '#3c4250', at(3, 200)),
  d('chair-windsor', 'chair', 'Library chair', 'windsor', '#8b5a34', at(6, 420)),
  d('chair-racer', 'chair', 'Racing gaming chair', 'racer', '#c0262d', at(8, 800), '#f5f5f5'),
  d('chair-racer-blue', 'chair', 'Racing chair (blue)', 'racer', '#1f4fa3', at(10, 950), '#e5e7eb'),
  d('chair-ergo', 'chair', 'Ergonomic pro chair', 'ergo', '#3a3d45', at(13, 1300), '#7cc7ff'),
  d('chair-egg', 'chair', 'Egg pod chair', 'egg', '#e8e2d8', at(17, 1700), '#2a2a2e'),
  d('chair-throne', 'chair', 'Gaming throne', 'throne', '#24262c', at(23, 2600, streak(30)), '#d4a63a'),
  d('chair-throne-white', 'chair', 'White gaming throne', 'throne', '#ece9e3', chest, '#7cc7ff'),
  d('chair-mesh', 'chair', 'Mesh pro chair', 'mesh', '#3f4652', at(17, 1500), '#38bdf8', 'Breathable mesh, a headrest and real lumbar support.'),
  // plants
  d('plant-none', 'plant', 'No plant', 'none', undefined, free),
  d('plant-small', 'plant', 'Little succulent', 'small', undefined, free),
  d('plant-cactus', 'plant', 'Flowering cactus', 'cactus', undefined, at(3, 140)),
  d('plant-snake', 'plant', 'Snake plant', 'snake', undefined, at(5, 260)),
  d('plant-monstera', 'plant', 'Monstera', 'monstera', undefined, at(6, 350)),
  d('plant-bonsai', 'plant', 'Bonsai on a stand', 'bonsai', undefined, at(12, 900)),
  d('plant-fiddle', 'plant', 'Fiddle-leaf fig', 'fiddle', undefined, at(15, 1200)),
  d('plant-olive', 'plant', 'Olive tree', 'olive', undefined, at(20, 1600, perfect(14))),
  // Christmas (seasonal event, overhaul 2026-11-30): buy them while Christmas runs, or open them
  // in the Christmas calendar. Kept forever.
  d('plant-xmastree', 'plant', 'Christmas tree', 'xmastree', undefined, xmas(450), undefined, 'Lights up at night. Christmas only.'),
  d('plant-paradise', 'plant', 'Bird of paradise', 'paradise', '#3f7a4a', at(10, 800), undefined, 'Big paddle leaves and one bright orange flower.'),
  d('art-wreath', 'art', 'Christmas wreath', 'wreath', undefined, xmas(300), undefined, 'Christmas only.'),
  d('art-moss', 'art', 'Moss frame', 'moss', '#4d7c0f', at(11, 700), undefined, 'Living moss in an oak frame. No watering needed.'),
  d('lamp-xmascandles', 'lamp', 'Candle arch', 'candles', undefined, xmas(350), undefined, 'Warm candlelight. Christmas only.'),
  d('lamp-lava', 'lamp', 'Lava lamp', 'lava', '#f43f5e', at(6, 420), undefined, 'Slow blobs rise and fall. Very calming.'),
  d('col-snowglobe', 'collectible', 'Snow globe', 'snowglobe', undefined, xmas(400), undefined, 'Christmas only.'),
  d('rug-xmas', 'rug', 'Knitted Christmas rug', 'xmas', '#9b2c2c', xmas(500), undefined, 'Christmas only.'),
  // rugs
  d('rug-none', 'rug', 'No rug', 'none', undefined, free),
  d('rug-round', 'rug', 'Round rug', 'round', '#b98a6a', free),
  d('rug-round-blue', 'rug', 'Blue round rug', 'round', '#4a77a8', at(5, 250)),
  d('rug-stripe', 'rug', 'Striped rug', 'stripe', '#3f5a73', at(8, 450)),
  d('rug-stripe-red', 'rug', 'Red striped rug', 'stripe', '#9b3b3b', at(10, 550)),
  d('rug-checker', 'rug', 'Checkerboard rug', 'checker', '#d9a066', at(9, 520)),
  d('rug-gamer', 'rug', 'Gamer rug', 'gamer', '#7cc7ff', at(11, 700)),
  d('rug-shag', 'rug', 'Shaggy cloud rug', 'shag', '#e8e2d8', at(14, 1000)),
  d('rug-persian', 'rug', 'Persian rug', 'persian', '#8a2f2f', at(24, 2200, quests(500))),
  d('rug-persian-navy', 'rug', 'Navy Persian rug', 'persian', '#23395d', chest),
  d('rug-sunburst', 'rug', 'Sunburst rug', 'sunburst', '#e0a63a', at(11, 800), undefined, 'A round rug like a sunrise on the floor.'),
  // collectibles (right corner)
  d('col-none', 'collectible', 'Nothing', 'none', undefined, free),
  d('col-guitar', 'collectible', 'Acoustic guitar', 'guitar', '#c98a4b', at(6, 500)),
  d('col-telescope', 'collectible', 'Telescope', 'telescope', '#e5e7eb', at(9, 800)),
  d('col-turntable', 'collectible', 'Record player', 'turntable', '#8b5a34', at(11, 1100)),
  d('col-cat', 'collectible', 'Cat tree (with cat)', 'cat', '#e39a4f', at(13, 1300, streak(10))),
  d('col-aquarium', 'collectible', 'Aquarium', 'aquarium', undefined, at(17, 1900)),
  d('col-kicks', 'collectible', 'Sneaker tower', 'kicks', '#f97316', at(21, 2500)),
  d('col-arcade', 'collectible', 'Arcade cabinet', 'arcade', '#1e3a8a', at(26, 3400, quests(300))),
  d('col-plinth', 'collectible', 'Champion trophy', 'plinth', '#d4a63a', at(40, 6000, goals(5))),
  d('col-cat-black', 'collectible', 'Cat tree (black cat)', 'cat', '#2b2b30', chest),
  d('col-globe', 'collectible', 'Explorer\'s globe', 'globe', '#7a5236', at(1, 0, lessons(10)), undefined, 'Free for passing 10 lessons.'),
  d('col-rocket', 'collectible', 'Model rocket', 'rocket', '#dc2626', at(14, 1200), undefined, 'A scale model of a moon rocket. Aim high.'),
];

/** Spots in the room: label, icon and where it is (room coordinates, for tap targets and the camera). */
export const DECOR_SLOTS: Array<{ id: DecorSlot; label: string; icon: string; rect: [number, number, number, number] }> = [
  { id: 'bed', get label() { return tl('slot.bed'); }, icon: '🛏', rect: [30, 250, 310, 215] },
  { id: 'seat', get label() { return tl('slot.seat'); }, icon: '🛋', rect: [400, 320, 340, 150] },
  { id: 'chair', get label() { return tl('slot.chair'); }, icon: '🪑', rect: [925, 355, 150, 165] },
  { id: 'desk', get label() { return tl('slot.desk'); }, icon: '🗄', rect: [860, 330, 260, 130] },
  { id: 'tech', get label() { return tl('slot.tech'); }, icon: '💻', rect: [880, 240, 220, 110] },
  { id: 'poster', get label() { return tl('slot.poster'); }, icon: '🖼', rect: [100, 100, 180, 170] },
  { id: 'art', get label() { return tl('slot.art'); }, icon: '🎨', rect: [736, 92, 112, 160] },
  { id: 'shelf', get label() { return tl('slot.shelf'); }, icon: '🏆', rect: [880, 92, 220, 120] },
  { id: 'collectible', get label() { return tl('slot.collectible'); }, icon: '🎸', rect: [1105, 270, 95, 195] },
  { id: 'lamp', get label() { return tl('slot.lamp'); }, icon: '🕯', rect: [340, 240, 72, 210] },
  { id: 'plant', get label() { return tl('slot.plant'); }, icon: '🪴', rect: [722, 240, 86, 220] },
  { id: 'table', get label() { return tl('slot.table'); }, icon: '☕', rect: [490, 440, 160, 75] },
  { id: 'rug', get label() { return tl('slot.rug'); }, icon: '🟫', rect: [400, 460, 400, 85] },
  { id: 'window', get label() { return tl('slot.window'); }, icon: '🪟', rect: [400, 40, 340, 270] },
  { id: 'light', get label() { return tl('slot.light'); }, icon: '💡', rect: [300, 20, 600, 120] },
  { id: 'wall', get label() { return tl('slot.wall'); }, icon: '🎨', rect: [0, 0, 1200, 400] },
  { id: 'floor', get label() { return tl('slot.floor'); }, icon: '🧱', rect: [0, 400, 1200, 160] },
];

/** How many extra shelves/collectibles you can place around the room. */
export const MAX_EXTRAS = 6;

/** Where an extra item may go: shelves hang on the wall, collectibles stand on the floor. Returns the top-left. */
export function extraSpot(slot: 'shelf' | 'collectible', x: number, y: number): { x: number; y: number } {
  const r = DECOR_SLOTS.find((s) => s.id === slot)!.rect;
  const [, , w, h] = r;
  const cx = Math.min(1200 - 40 - w / 2, Math.max(40 + w / 2, x));
  if (slot === 'shelf') return { x: cx - w / 2, y: Math.min(260, Math.max(36, y - h / 2)) };
  // collectibles: their feet land on the floor (y 420–545)
  const feet = Math.min(545, Math.max(420, y));
  return { x: cx - w / 2, y: feet - h };
}

export const DEFAULT_DECOR: Record<DecorSlot, string> = {
  wall: 'wall-cream',
  floor: 'floor-oak',
  window: 'win-plain',
  light: 'light-bulb',
  poster: 'poster-mountain',
  art: 'art-none',
  shelf: 'shelf-trophy',
  bed: 'bed-mattress',
  lamp: 'lamp-floor',
  seat: 'seat-beanbag',
  table: 'table-crate',
  rug: 'rug-round',
  plant: 'plant-small',
  desk: 'desk-simple',
  tech: 'tech-laptop',
  chair: 'chair-stool',
  collectible: 'col-none',
};

/* ---------------------------------------------------------------- vehicles */

const legendary: Unlock = { level: 1, coins: 0, legendary: true };
const car = (shape: string): VehicleArtRef => ({ type: 'car', shape });
const two = (model: string): VehicleArtRef => ({ type: 'two', model });

/**
 * The collection (rebuilt 2026-11-16): fewer, better vehicles, every one pixel art at the same
 * scale. Makers are fictional. Legendary designs are original, only *inspired* by film and
 * motorsport icons. Ids of older vehicles are kept so saves keep working.
 */
export const VEHICLES: Vehicle[] = [
  // bicycles
  { id: 'v-bike', name: 'Dutchie', maker: 'City bike', cls: 'bicycle', rarity: 'common', blurb: 'Free, healthy, and always parks right outside.', unlock: free, paint: 'p-mint', art: two('citybike') },
  // garage expansion (2026-12-09): a bike for every kind of rider
  { id: 'bk-bmx', name: 'Hop 20', maker: 'BMX', cls: 'bicycle', rarity: 'common', blurb: 'Small wheels, big jumps. Pegs for tricks.', unlock: at(3, 300), paint: 'p-candyred', art: two('bmxbike') },
  { id: 'bk-beach', name: 'Boardwalk', maker: 'Beach cruiser', cls: 'bicycle', rarity: 'common', blurb: 'Balloon tyres, wide bars, no hurry at all.', unlock: at(5, 500), paint: 'p-ice', art: two('beachbike') },
  { id: 'bk-mtb', name: 'Ridge Trail', maker: 'Full-suspension mountain bike', cls: 'bicycle', rarity: 'rare', blurb: 'Soaks up roots and rocks. Earned on the trail: run 40 km.', unlock: at(9, 1200, km(40)), paint: 'p-ocean', art: two('mtbbike') },
  { id: 'bk-fat', name: 'Snowpaw', maker: 'Fat bike', cls: 'bicycle', rarity: 'rare', blurb: 'Tyres as wide as your hand. Snow, sand, anything.', unlock: at(12, 1600), paint: 'p-burnt', art: two('fatbike') },
  { id: 'bk-tt', name: 'Chrono TT', maker: 'Time-trial racer', cls: 'bicycle', rarity: 'epic', blurb: 'Disc wheel, tri-bars, every gram counted. Run 200 km to earn it.', unlock: at(22, 4200, km(200)), paint: 'p-arctic', art: two('ttbike') },
  { id: 'bk-high', name: 'Ordinary 1885', maker: 'High-wheeler', cls: 'bicycle', rarity: 'epic', blurb: 'A giant front wheel and a saddle up in the sky. Brave riders only: 400 quests.', unlock: at(30, 5000, quests(400)), paint: 'p-champagne', art: two('highbike') },
  { id: 'v-racebike', name: 'Carbon Arrow', maker: 'Road racer', cls: 'bicycle', rarity: 'rare', blurb: 'Earned with your own legs: 100 km of running.', unlock: at(8, 1000, km(100)), paint: 'p-flame', art: two('racebike') },
  // e-scooters
  { id: 'sc-commute', name: 'Glide Lite', maker: 'Second-hand e-scooter', cls: 'escooter', rarity: 'common', blurb: 'A scratched deck and a full battery. Gets you to school.', unlock: at(2, effortPrice('easy', 0.5)), paint: 'p-mint', art: two('escooter') },
  { id: 'v-scooter', name: 'Glide One', maker: 'Commuter e-scooter', cls: 'escooter', rarity: 'common', blurb: 'Zip through the city in silence.', unlock: at(4, 400), paint: 'p-white', art: two('escooter') },
  { id: 'sc-glide-pro', name: 'Glide Pro', maker: 'Dual-motor e-scooter', cls: 'escooter', rarity: 'rare', blurb: 'Suspension, two motors and a light bar.', unlock: at(14, 1600, streak(14)), paint: 'p-black', art: two('escooterpro') },
  // motorcycles
  { id: 'v-moto', name: 'Stryker 700', maker: 'Naked street bike', cls: 'motorcycle', rarity: 'rare', blurb: 'Two wheels, a lot of fun.', unlock: at(12, 1800, streak(14)), paint: 'p-black', art: two('naked') },
  { id: 'mc-cafe', name: 'Brass Café 500', maker: 'Café racer', cls: 'motorcycle', rarity: 'rare', blurb: 'Hand-built look, wire wheels, megaphone pipe.', unlock: at(16, 2400, quests(150)), paint: 'p-forest', art: two('cafe') },
  { id: 'mc-adv', name: 'Ridgeline 690', maker: 'Adventure bike', cls: 'motorcycle', rarity: 'epic', blurb: 'Goes where the road ends.', unlock: at(24, 4200, km(50)), paint: 'p-orange', art: two('adventure') },
  { id: 'mc-sport', name: 'Veloce RR', maker: 'Superbike', cls: 'motorcycle', rarity: 'epic', blurb: 'Tucked in, chin on the tank.', unlock: at(32, 6500, streak(30)), paint: 'p-red', art: two('sport') },
  // garage expansion (2026-12-09)
  { id: 'mc-mx', name: 'Dirt Kid 250', maker: 'Motocross', cls: 'motorcycle', rarity: 'rare', blurb: 'Light, loud and made for jumps. Run 30 km to earn it.', unlock: at(14, 2000, km(30)), paint: 'p-yellow', art: two('mx') },
  { id: 'mc-scrambler', name: 'Dune 400', maker: 'Scrambler', cls: 'motorcycle', rarity: 'rare', blurb: 'Block tyres, a high pipe and a flat bench. Road or dirt, who cares.', unlock: at(18, 2800, km(25)), paint: 'p-sand', art: two('scrambler') },
  { id: 'mc-bobber', name: 'Iron Bob', maker: 'Bobber', cls: 'motorcycle', rarity: 'rare', blurb: 'Stripped to the bone: fat tyres, a solo seat and a springer fork. 200 quests.', unlock: at(22, 3600, quests(200)), paint: 'p-oxblood', art: two('bobber') },
  { id: 'mc-tourer', name: 'Atlas GT', maker: 'Touring bike', cls: 'motorcycle', rarity: 'epic', blurb: 'Tall screen, side cases, a seat with a backrest. Rides across countries. 90 active days.', unlock: at(36, 9000, active(90)), paint: 'p-graphite', art: two('tourer') },
  { id: 'mc-hyper', name: 'Furia 1000R', maker: 'Hyper superbike', cls: 'motorcycle', rarity: 'epic', blurb: 'Winglets, gold forged wheels, 220 hp. A long-term goal: 60 perfect days.', unlock: at(46, 16000, perfect(60)), paint: 'p-electric', art: two('hyper') },
  { id: 'mc-arc', name: 'Neon Arc 88', maker: 'Light cycle', cls: 'motorcycle', rarity: 'legendary', blurb: 'One smooth shell over two hubless wheels that glow. Looks like it rode out of a video game. The rarest bike to save for.', unlock: at(35, 90000), paint: '#101219', art: two('arc') },
  { id: 'v-nightrider', name: 'Night Rider', maker: 'Cruiser', cls: 'motorcycle', rarity: 'epic', blurb: 'A chest-only chopper in deep galaxy purple.', unlock: chest, paint: 'p-galaxy', art: two('cruiser') },
  // cars
  // First cars for everyone (2026-12-08): the cheapest car was 3,000 coins at level 16. These are
  // priced in days of effort (lib/effortPrice.ts) and reuse existing pixel bodies in other paints.
  { id: 'car-used-kei', name: 'Bento Classic', maker: 'Used kei car', cls: 'car', rarity: 'common', blurb: 'High mileage, one dent, runs forever. Your first set of keys.', unlock: at(6, effortPrice('medium', 0)), paint: 'p-cream', art: car('kei'), stats: { hp: 52, zeroTo100: 16.8, top: 125 } },
  { id: 'car-used-hatch', name: 'Pip (used)', maker: 'Used hatchback', cls: 'car', rarity: 'common', blurb: 'Someone loved it before you. Now it’s yours.', unlock: at(9, effortPrice('medium', 1)), paint: 'p-steel', art: car('hatch'), stats: { hp: 90, zeroTo100: 12.6, top: 170 } },
  { id: 'car-used-wagon', name: 'Fjord (used)', maker: 'Old family wagon', cls: 'car', rarity: 'rare', blurb: 'Fits a bike, a dog and three friends. Earned with 100 finished quests.', unlock: at(12, effortPrice('hard', 0), quests(100)), paint: 'p-sand', art: car('wagon'), stats: { hp: 140, zeroTo100: 10.9, top: 195 } },
  { id: 'car-micro', name: 'Pebble EV', maker: 'Micro electric car', cls: 'car', rarity: 'common', blurb: 'Two seats, big windows, plugs into any socket. The cheapest new car in town.', unlock: at(7, effortPrice('medium', 0.5)), paint: 'p-lilac', art: car('micro'), stats: { hp: 45, zeroTo100: 15.5, top: 110 } },
  { id: 'v-hatch', name: 'Pip', maker: 'City hatchback', cls: 'car', rarity: 'rare', blurb: 'Your first car. Paid with a savings goal you reached.', unlock: at(18, 3500, saved(1)), paint: 'p-sky', art: car('hatch'), stats: { hp: 110, zeroTo100: 9.8, top: 185 } },
  { id: 'car-kei', name: 'Bento', maker: 'Kei city car', cls: 'car', rarity: 'rare', blurb: 'Tiny, cheerful, parks anywhere.', unlock: at(16, 3000), paint: 'p-mint', art: car('kei'), stats: { hp: 64, zeroTo100: 13.5, top: 140 } },
  { id: 'car-van', name: 'Wanderer', maker: 'Camper van', cls: 'car', rarity: 'rare', blurb: 'Sleep anywhere. Earned with 30 perfect days.', unlock: at(21, 4400, perfect(30)), paint: 'p-sand', art: car('van'), stats: { hp: 150, zeroTo100: 12.4, top: 160 } },
  { id: 'car-sedan', name: 'Hush E', maker: 'Electric saloon', cls: 'car', rarity: 'epic', blurb: 'Silent, smooth and very quick. Save for 2 money goals.', unlock: at(30, 7500, saved(2)), paint: 'p-white', art: car('sedan'), stats: { hp: 420, zeroTo100: 4.1, top: 230 } },
  { id: 'car-drift', name: 'Sideways S', maker: 'Drift coupe', cls: 'special', rarity: 'epic', blurb: 'Wide arches, gold mesh wheels, smoke everywhere.', unlock: at(38, 10000, active(60)), paint: 'p-sky', art: car('drift'), stats: { hp: 380, zeroTo100: 4.9, top: 250 } },
  { id: 'car-lowrider', name: 'Bajito', maker: 'Lowrider', cls: 'special', rarity: 'epic', blurb: 'Slammed, pinstriped, wire wheels. Pure style.', unlock: at(34, 8500, quests(600)), paint: 'p-teal', art: car('lowrider'), stats: { hp: 230, zeroTo100: 8.8, top: 190 } },
  { id: 'car-wagon', name: 'Fjord Estate', maker: 'Family wagon', cls: 'car', rarity: 'rare', blurb: 'Room for bikes, dogs and road trips.', unlock: at(20, 4000), paint: 'p-forest', art: car('wagon'), stats: { hp: 190, zeroTo100: 7.9, top: 220 } },
  { id: 'car-pickup', name: 'Ridgeback', maker: 'Pickup truck', cls: 'car', rarity: 'rare', blurb: 'Hauls anything. Earned with 250 finished quests.', unlock: at(22, 4800, quests(250)), paint: 'p-white', art: car('pickup'), stats: { hp: 300, zeroTo100: 7.4, top: 190 } },
  { id: 'car-offroad', name: 'Trailhound 4x4', maker: 'Off-roader', cls: 'car', rarity: 'epic', blurb: 'Snorkel, spare wheel, beadlocks. Run 100 km to earn it.', unlock: at(28, 6500, km(100)), paint: 'p-sand', art: car('offroad'), stats: { hp: 280, zeroTo100: 8.1, top: 175 } },
  { id: 'v-coupe', name: 'Vela Coupe', maker: 'Sports coupe', cls: 'car', rarity: 'epic', blurb: 'Low, fast and gleaming.', unlock: at(30, 7000, streak(30)), paint: 'p-red', art: car('coupe'), stats: { hp: 340, zeroTo100: 5.1, top: 260 } },
  { id: 'car-tuner', name: 'Kaze R', maker: 'Street tuner', cls: 'car', rarity: 'epic', blurb: 'Big wing, mesh wheels, built in a garage at night.', unlock: at(34, 8500, perfect(30)), paint: 'p-yellow', art: car('tuner'), stats: { hp: 320, zeroTo100: 4.9, top: 255 } },
  { id: 'car-muscle', name: 'Thunder 68', maker: 'Muscle car', cls: 'car', rarity: 'epic', blurb: 'Long hood, loud heart. 500 quests to earn it.', unlock: at(38, 9500, quests(500)), paint: 'p-navy', art: car('muscle'), stats: { hp: 425, zeroTo100: 5.4, top: 240 } },
  // garage expansion (2026-12-09)
  { id: 'car-targa', name: 'Corsa Targa', maker: 'Targa sports car', cls: 'car', rarity: 'epic', blurb: 'Lift the roof panel off and drive in the sun. 21-day streak.', unlock: at(26, 6000, streak(21)), paint: 'p-papaya', art: car('targa'), stats: { hp: 310, zeroTo100: 5.2, top: 255 } },
  { id: 'car-suv', name: 'Summit Reserve', maker: 'Luxury SUV', cls: 'car', rarity: 'epic', blurb: 'Big, quiet and very comfy. For people who reached 2 savings goals.', unlock: at(36, 9500, saved(2)), paint: 'p-obsidian', art: car('suv'), stats: { hp: 550, zeroTo100: 4.6, top: 250 } },
  { id: 'car-gullwing', name: 'Ala 300', maker: 'Gullwing classic', cls: 'car', rarity: 'epic', blurb: 'A 1950s racer whose doors open upwards like wings. 60 perfect days.', unlock: at(44, 12000, perfect(60)), paint: 'p-silver', art: car('gullwing'), stats: { hp: 215, zeroTo100: 8.8, top: 260 } },
  { id: 'car-limo', name: 'Sovereign L', maker: 'Limousine', cls: 'car', rarity: 'epic', blurb: 'Four doors on each side, a driver up front. Finish 4 big goals.', unlock: at(48, 15000, goals(4)), paint: 'p-midnight', art: car('limo'), stats: { hp: 400, zeroTo100: 6.9, top: 230 } },
  { id: 'car-vortex', name: 'Vortex X', maker: 'Wedge supercar', cls: 'car', rarity: 'epic', blurb: 'Lower and sharper than anything on the road. 120 active days.', unlock: at(65, 26000, active(120)), paint: 'p-royal', art: car('vortex'), stats: { hp: 830, zeroTo100: 2.7, top: 350 } },
  { id: 'v-classic', name: 'Riviera Spider', maker: 'Classic convertible', cls: 'car', rarity: 'epic', blurb: 'Chrome, whitewalls and summer drives.', unlock: at(45, 10000, goals(5)), paint: 'p-cream', art: car('classic'), stats: { hp: 180, zeroTo100: 8.9, top: 200 } },
  { id: 'car-gt', name: 'Aurora GT', maker: 'Grand tourer', cls: 'car', rarity: 'epic', blurb: 'Crosses a continent in one go.', unlock: at(50, 14000, active(60)), paint: 'p-steel', art: car('gt'), stats: { hp: 560, zeroTo100: 3.9, top: 305 } },
  { id: 'v-super', name: 'Apex V12', maker: 'Supercar', cls: 'car', rarity: 'epic', blurb: 'For people who never gave up: 100 active days.', unlock: at(60, 18000, active(100)), paint: 'p-gold', art: car('super'), stats: { hp: 780, zeroTo100: 2.9, top: 340 } },
  // special: rally, racing, performance
  { id: 'car-rally', name: 'Gravel Hawk', maker: 'Rally special', cls: 'special', rarity: 'epic', blurb: 'Mud flaps, light pod, sideways everywhere. Run 200 km.', unlock: at(42, 11000, km(200)), paint: 'p-white', art: car('rally'), stats: { hp: 300, zeroTo100: 3.8, top: 220 } },
  { id: 'car-touring', name: 'Sprint Tourer', maker: 'Touring race car', cls: 'special', rarity: 'epic', blurb: 'A race saloon with a widebody and a GT wing.', unlock: at(55, 16000, perfect(100)), paint: 'p-teal', art: car('touring'), stats: { hp: 480, zeroTo100: 3.6, top: 285 } },
  { id: 'car-proto', name: 'Volta LMP', maker: 'Endurance prototype', cls: 'special', rarity: 'epic', blurb: 'Built for 24 hours flat out. 150 active days.', unlock: at(70, 24000, active(150)), paint: 'p-black', art: car('proto'), stats: { hp: 680, zeroTo100: 2.8, top: 345 } },
  { id: 'v-retro', name: 'Retro Roadster', maker: 'Chest exclusive', cls: 'special', rarity: 'epic', blurb: 'A chest-only roadster. Turn heads everywhere.', unlock: chest, paint: 'p-chrome', art: car('roadster'), stats: { hp: 150, zeroTo100: 8.2, top: 195 } },
  // legendary: original designs, the rarest things in Squzo
  // Dream cars (2026-12-07): the most expensive things in the shop, bought with coins only, no chest needed.
  { id: 'car-aurelia', name: 'Aurelia Grand', maker: 'Grand luxury coupe', cls: 'car', rarity: 'legendary', blurb: 'Hand-stitched leather, a bonnet that goes on forever and a V12 that only whispers. A car you save up for.', unlock: at(25, 60000), paint: '#1f3a33', art: car('grand'), stats: { hp: 720, zeroTo100: 3.4, top: 330 } },
  { id: 'car-zenith', name: 'Zenith E-1', maker: 'Electric hypercar', cls: 'car', rarity: 'legendary', blurb: 'Four motors, 1,900 hp and no sound at all. Light bars front and back, a glow underneath. The top of the shop.', unlock: at(40, 120000), paint: '#e9eef5', art: car('zenith'), stats: { hp: 1900, zeroTo100: 1.9, top: 412 } },
  { id: 'car-monolith', name: 'Monolith', maker: 'Long-tail dream car', cls: 'car', rarity: 'legendary', blurb: 'Almost one solid piece, a tail that goes on and on, a violet glow underneath. The biggest goal in Squzo.', unlock: at(55, 250000), paint: '#0e0f13', art: car('monolith'), stats: { hp: 2000, zeroTo100: 1.8, top: 440 } },
  { id: 'lg-nocturne', name: 'Nocturne', maker: 'Legendary · night cruiser', cls: 'legendary', rarity: 'legendary', blurb: 'Armoured, silent, with a jet turbine and a tail fin. Rules the city after dark.', unlock: legendary, paint: '#1c1d23', art: car('nocturne'), stats: { hp: 900, zeroTo100: 2.6, top: 330 }, xpBonus: 1 },
  { id: 'lg-quarter', name: 'Quarter King', maker: 'Legendary · drag muscle', cls: 'legendary', rarity: 'legendary', blurb: 'A supercharger through the hood and a wheelie bar. Ten seconds or less.', unlock: legendary, paint: '#121318', art: car('quarter'), stats: { hp: 900, zeroTo100: 2.4, top: 290 }, xpBonus: 1 },
  { id: 'lg-kaze', name: 'Midnight Kaze', maker: 'Legendary · street racer', cls: 'legendary', rarity: 'legendary', blurb: 'Widebody, underglow and a wild vinyl. Born on the night highway.', unlock: legendary, paint: '#2c3e8f', art: car('kaze'), stats: { hp: 650, zeroTo100: 3.1, top: 315 }, xpBonus: 1 },
  { id: 'lg-sidewinder', name: 'Sidewinder B', maker: 'Legendary · rally monster', cls: 'legendary', rarity: 'legendary', blurb: 'A wedge from rally’s wildest era: giant wing, light pod, no fear.', unlock: legendary, paint: '#f4f1ea', art: car('sidewinder'), stats: { hp: 560, zeroTo100: 2.9, top: 250 }, xpBonus: 1 },
  // 2026-12-04, Jonas's wishes: original homages to a famous ghost-hunting car and a famous street racer.
  { id: 'lg-spectra', name: 'Spectra 59', maker: 'Legendary · ghost-hunter wagon', cls: 'legendary', rarity: 'legendary', blurb: 'A vintage wagon with beacons, a ghost-sniffer dish and a mint stripe. Something in the back is still glowing.', unlock: legendary, paint: '#f1eee4', art: car('spectra'), stats: { hp: 320, zeroTo100: 9.5, top: 190 }, xpBonus: 1 },
  { id: 'lg-ronin', name: 'Ronin RS', maker: 'Legendary · street-racing icon', cls: 'legendary', rarity: 'legendary', blurb: 'Boxy, twin-turbo and tuned in a tiny garage. Crimson slash, bronze wheels, cyan underglow. Owns the night street.', unlock: legendary, paint: '#e9ecef', art: car('ronin'), stats: { hp: 700, zeroTo100: 3.2, top: 320 }, xpBonus: 1 },
  { id: 'lg-phantom', name: 'Phantom LM', maker: 'Legendary · endurance hypercar', cls: 'legendary', rarity: 'legendary', blurb: 'Shark fin, light bars, built to win the long race.', unlock: legendary, paint: '#b3121f', art: car('phantom'), stats: { hp: 1000, zeroTo100: 2.3, top: 360 }, xpBonus: 1 },
];

export const isCar = (v: Vehicle) => v.art.type === 'car';

export const CLASS_LABEL: Record<VehicleClass, string> = {
  bicycle: 'Bicycles',
  escooter: 'E-scooters',
  motorcycle: 'Motorcycles',
  car: 'Cars',
  special: 'Special',
  legendary: 'Legendary',
};

/* ---------------------------------------------------------------- legendary */

/** XP bonus per legendary owned, and the cap (5 legendaries = +5%, never more). */
export const LEGENDARY_BONUS_CAP = 5;
/** Chance one reward chest holds a legendary vehicle. */
export const LEGENDARY_CHEST_CHANCE = 0.003;

export function legendaryBonus(world: WorldState): number {
  const sum = VEHICLES.filter((v) => v.cls === 'legendary' && owns(world, v.id)).reduce((n, v) => n + (v.xpBonus ?? 0), 0);
  return Math.min(LEGENDARY_BONUS_CAP, sum);
}

/** Huge milestones that let you pick one legendary of your choice (each once). */
export const LEGENDARY_PICKS: Array<{ id: string; label: string; stat: NumericStat; target: number }> = [
  { id: 'pick-level-100', label: 'Reach level 100', stat: 'level', target: 100 },
  { id: 'pick-streak-365', label: 'Reach a 365-day streak', stat: 'longestStreak', target: 365 },
  { id: 'pick-quests-2000', label: 'Finish 2,000 quests', stat: 'totalQuestsCompleted', target: 2000 },
];

export function legendaryPicksReady(world: WorldState, stats: DerivedStats): Array<(typeof LEGENDARY_PICKS)[number]> {
  return LEGENDARY_PICKS.filter((p) => !(world.picks ?? []).includes(p.id) && stats[p.stat] >= p.target);
}

/* ---------------------------------------------------------------- car parts */

export interface Part {
  id: string;
  kind: keyof CarMods;
  /** Value passed to the car drawer (rim style, rim colour, spoiler, kit, stance, livery). */
  value: string;
  name: string;
  unlock: Unlock;
  /** Exclusive: made for these vehicles only (2026-12-09). */
  only?: string[];
  /** One line about it (exclusives and special parts). */
  blurb?: string;
}

const part = (kind: keyof CarMods, value: string, name: string, unlock: Unlock, extra: Partial<Pick<Part, 'only' | 'blurb'>> = {}): Part => ({ id: `part-${kind}-${value}`, kind, value, name, unlock, ...extra });
/** An exclusive part: only one vehicle can wear it, and you need to own that vehicle first. */
const only = (vehicle: string, blurb: string) => ({ only: [vehicle], blurb });

/** Swap-on parts. A car's own factory parts are always free for that car. */
export const PARTS: Part[] = [
  part('rim', 'five', 'Five spoke', free),
  part('rim', 'hubcap', 'Steel + hubcap', free),
  part('rim', 'split', 'Split spoke', at(6, 250)),
  part('rim', 'multi', 'Multi spoke', at(9, 400)),
  part('rim', 'offroad', 'Trail', at(10, 450)),
  part('rim', 'mesh', 'Mesh', at(12, 600)),
  part('rim', 'dish', 'Stepped dish', at(14, 700)),
  part('rim', 'rays', 'Six ray', at(16, 800)),
  part('rim', 'beadlock', 'Beadlock', at(20, 1100, km(50))),
  part('rim', 'wire', 'Wire', at(24, 1300)),
  part('rim', 'turbine', 'Turbine', at(30, 1800, streak(21))),
  part('rim', 'aero', 'Aero disc', at(36, 2400)),
  // Rims, garage expansion (2026-12-09): each one a different shape, not a recolour.
  part('rim', 'deep', 'Big-lip deep dish', at(18, 1000)),
  part('rim', 'race5', 'Five-spoke racing', at(20, 1200)),
  part('rim', 'forged', 'Forged twist', at(24, 1500)),
  part('rim', 'track', 'Track Y-spoke', at(28, 2000, streak(14))),
  part('rim', 'lux', 'Chrome lace', at(32, 2600)),
  part('rim', 'hex', 'Hex disc', at(34, 2600)),
  part('rim', 'blade', 'Blade', at(38, 3000)),
  part('rim', 'halo', 'Halo ring', chest, { blurb: 'A glowing ring inside the lip. Only from chests.' }),
  part('rim', 'crown', 'Crown', at(50, 8000, goals(3)), { blurb: 'Gold inner ring and a jewel cap. For people who finish big goals.' }),
  part('rim', 'dollar', 'Dollar', at(60, 15000, saved(3)), { blurb: 'A $ on every wheel. Only for people who reached 3 real savings goals.' }),
  part('rim', 'disc', 'Disc wheel', at(20, 1100)),
  part('rim', 'tri', 'Tri-spoke', at(26, 1700)),
  part('rimColor', 'silver', 'Silver', free),
  part('rimColor', 'black', 'Gloss black', at(10, 300)),
  part('rimColor', 'white', 'Rally white', at(14, 500)),
  part('rimColor', 'bronze', 'Bronze', at(18, 800)),
  part('rimColor', 'gold', 'Gold', at(26, 1400, perfect(20))),
  part('rimColor', 'gunmetal', 'Gunmetal', at(8, 400)),
  part('rimColor', 'matte', 'Matte black', at(10, 500)),
  part('rimColor', 'chrome', 'Chrome', at(12, 700)),
  part('rimColor', 'polished', 'Polished silver', at(14, 800)),
  part('rimColor', 'brushed', 'Brushed metal', at(16, 900)),
  part('rimColor', 'candy', 'Candy red', at(22, 1400)),
  part('rimColor', 'cobalt', 'Anodised blue', at(22, 1400)),
  part('rimColor', 'rose', 'Rose gold', chest),
  part('spoiler', 'none', 'Clean', free),
  part('spoiler', 'lip', 'Lip spoiler', at(8, 300)),
  part('spoiler', 'duck', 'Ducktail', at(15, 800)),
  part('spoiler', 'wing', 'Swan wing', at(26, 1600)),
  part('spoiler', 'gt', 'GT wing', at(40, 3000, streak(30))),
  part('kit', 'stock', 'Factory body', free),
  part('kit', 'sport', 'Sport kit', at(16, 1000)),
  part('kit', 'rally', 'Rally kit', at(30, 2000, km(50))),
  part('kit', 'wide', 'Widebody', at(34, 2600, quests(300))),
  part('stance', 'stock', 'Factory height', free),
  part('stance', 'low', 'Lowered', at(12, 600)),
  part('stance', 'lifted', 'Lifted', at(12, 600)),
  part('stance', 'slammed', 'Slammed', at(18, 1200)),
  part('tint', 'none', 'Clear glass', free),
  part('tint', 'light', 'Light tint', at(5, 150)),
  part('tint', 'dark', 'Dark tint', at(10, 400)),
  part('tint', 'ice', 'Ice blue', at(16, 800)),
  part('tint', 'limo', 'Limo black', at(22, 1200)),
  part('tint', 'mirror', 'Mirror chrome', at(30, 2000, streak(21))),
  part('glow', 'none', 'No glow', free),
  part('glow', 'teal', 'Teal glow', at(8, 400)),
  part('glow', 'pink', 'Pink glow', at(12, 600)),
  part('glow', 'lime', 'Lime glow', at(16, 800)),
  part('glow', 'violet', 'Violet glow', at(20, 1100)),
  part('glow', 'gold', 'Gold glow', at(32, 2400, perfect(30))),
  part('livery', 'none', 'Clean paint', free),
  part('livery', 'pinline', 'Pinstripe', at(6, 200)),
  part('livery', 'stripe', 'Twin stripes', at(8, 350)),
  part('livery', 'twotone', 'Two-tone', at(12, 600)),
  part('livery', 'racing', 'Race number', at(20, 1200)),
  part('livery', 'check', 'Checker band', at(24, 1500, streak(21))),
  part('livery', 'flames', 'Flames', at(28, 1800)),
  part('livery', 'rally', 'Rally colours', at(36, 2600, km(100))),
  part('livery', 'vinyl', 'Night vinyl', at(44, 3400, perfect(50))),
  // Wraps, garage expansion (2026-12-09)
  part('livery', 'geo', 'Geometric', at(14, 800)),
  part('livery', 'street', 'Street splash', at(16, 1000)),
  part('livery', 'carbon', 'Carbon bonnet', at(18, 1100)),
  part('livery', 'camo', 'Digital camo', at(20, 1300)),
  part('livery', 'retro', 'Retro stripes', at(22, 1500)),
  part('livery', 'shark', 'Shark mouth', at(26, 1900)),
  part('livery', 'lux', 'Gold coachline', at(30, 2400)),
  part('livery', 'holo', 'Holographic', chest, { blurb: 'A limited wrap that shifts through every colour. Only from chests.' }),
  // Exclusive wraps: made for one car each.
  part('livery', 'aurora', 'Aurora', at(40, 6000), only('car-zenith', 'Northern lights along the flank, made for the Zenith E-1.')),
  part('livery', 'coach', 'Coachbuilt', at(25, 4000), only('car-aurelia', 'A hand-painted two-tone with a gold crest, made for the Aurelia Grand.')),
  part('livery', 'apexline', 'Apex gold line', at(60, 5000), only('v-super', 'Gold chevrons on black, made for the Apex V12.')),
  part('livery', 'endurance', 'Endurance 24', at(70, 6000), only('car-proto', 'The 24-hour race look, made for the Volta LMP.')),
  part('livery', 'strike', 'Lightning strike', at(65, 6500), only('car-vortex', 'A yellow lightning bolt down the whole flank, made for the Vortex X.')),
  part('livery', 'void', 'Void lines', at(55, 12000), only('car-monolith', 'Deep black with cyan light lines, made for the Monolith.')),
  part('livery', 'stealth', 'Stealth plates', at(1, 2500), only('lg-nocturne', 'Faceted charcoal armour for the Nocturne.')),
  // Paint finishes: the same colour, a different surface.
  part('finish', 'gloss', 'Gloss', free),
  part('finish', 'satin', 'Satin', at(8, 350)),
  part('finish', 'metallic', 'Metallic', at(10, 500)),
  part('finish', 'matte', 'Matte', at(14, 800)),
  part('finish', 'pearl', 'Pearl', at(20, 1300)),
  part('finish', 'candy', 'Candy', at(26, 1900)),
  part('finish', 'chrome', 'Chrome', at(36, 3200, streak(30))),
  part('finish', 'shift', 'Colour shift', at(44, 4200, perfect(40))),
  part('finish', 'flake', 'Gold flake', chest, { blurb: 'Big gold flakes under the clear coat. Only from chests.' }),
  // Motorcycles (2026-12-09)
  part('exhaust', 'stock', 'Factory exhaust', free),
  part('exhaust', 'short', 'Short stubby', at(12, 500)),
  part('exhaust', 'megaphone', 'Megaphone', at(14, 700)),
  part('exhaust', 'twin', 'Twin upswept', at(16, 900)),
  part('exhaust', 'fishtail', 'Fishtail', at(18, 1000)),
  part('exhaust', 'carbon', 'Carbon can', at(22, 1500)),
  part('exhaust', 'titanium', 'Titanium', at(26, 1800)),
  part('bars', 'stock', 'Factory bars', free),
  part('bars', 'flat', 'Flat bar', at(8, 300)),
  part('bars', 'riser', 'Riser bar', at(8, 300)),
  part('bars', 'cruiser', 'Swept-back bar', at(6, 250)),
  part('bars', 'drop', 'Drop bar', at(10, 400)),
  part('bars', 'clip', 'Clip-ons', at(14, 600)),
  part('bars', 'bullhorn', 'Bullhorns', at(14, 600)),
  part('bars', 'tracker', 'Tracker bar', at(16, 800)),
  part('bars', 'ape', 'Ape hangers', at(20, 1200)),
  part('seat', 'stock', 'Factory seat', free),
  part('seat', 'gel', 'Gel saddle', at(4, 150)),
  part('seat', 'leather', 'Leather saddle', at(6, 250)),
  part('seat', 'tan', 'Tan leather', at(10, 400)),
  part('seat', 'racesaddle', 'Race saddle', at(10, 450)),
  part('seat', 'white', 'White leather', at(12, 500)),
  part('seat', 'sprung', 'Sprung saddle', at(12, 500)),
  part('seat', 'oxblood', 'Oxblood', at(14, 600)),
  part('seat', 'racing', 'Racing seat', at(18, 900)),
  part('seat', 'quilted', 'Diamond quilted', at(20, 1100)),
  part('mirrors', 'none', 'No mirrors', free),
  part('mirrors', 'barend', 'Bar-end mirrors', at(10, 350)),
  part('mirrors', 'round', 'Round chrome', at(12, 450)),
  part('mirrors', 'square', 'Square mirrors', at(16, 700)),
  part('fairing', 'none', 'Naked', free),
  part('fairing', 'bikini', 'Bikini cowl', at(14, 800)),
  part('fairing', 'half', 'Half fairing', at(22, 1600)),
  part('screen', 'none', 'No screen', free),
  part('screen', 'fly', 'Flyscreen', at(10, 400)),
  part('screen', 'smoke', 'Smoked screen', at(16, 900)),
  part('screen', 'tour', 'Touring screen', at(20, 1200)),
  part('decal', 'none', 'Clean paint', free),
  part('decal', 'stripe', 'Twin stripes', at(8, 300)),
  part('decal', 'pin', 'Gold pinstripe', at(12, 500)),
  part('decal', 'number', 'Race number', at(14, 600)),
  part('decal', 'race', 'Race band', at(16, 800)),
  part('decal', 'checker', 'Checker', at(18, 900)),
  part('decal', 'flame', 'Flames', at(22, 1300)),
  part('decal', 'arc', 'Arc circuit', at(35, 7000), only('mc-arc', 'Glowing circuit lines that light up the shell, made for the Neon Arc 88.')),
  part('decal', 'corsa', 'Corsa gold', at(32, 3000), only('mc-sport', 'Gold band and the number 1, made for the Veloce RR.')),
  part('decal', 'bands', 'Frame bands', at(6, 250)),
  part('decal', 'team', 'Team colours', at(10, 450)),
  part('decal', 'fade', 'Pink fade', at(12, 500)),
  part('decal', 'weave', 'Raw carbon', at(18, 1000)),
  part('decal', 'rainbow', 'Champion bands', at(30, 2400, km(100)), { blurb: 'Five colour bands, earned by running 100 km.' }),
  part('tyre', 'stock', 'Black tyres', free),
  part('tyre', 'gum', 'Gum walls', at(6, 200)),
  part('tyre', 'knobby', 'Knobby', at(8, 300)),
  part('tyre', 'white', 'White walls', at(10, 400)),
  part('tyre', 'neon', 'Neon tread', at(16, 800)),
];

/** Rim finish name → colour (materials live in px/cars.ts RIM_FINISH). */
export const RIM_COLORS: Record<string, string> = Object.fromEntries(Object.entries(RIM_FINISH).map(([k, v]) => [k, v.hex]));

export const GLOW_COLORS: Record<string, string> = { teal: '#22d3ee', pink: '#f472b6', lime: '#a3e635', violet: '#a855f7', gold: '#f5c542' };

/**
 * Tuning for every vehicle (2026-12-04, much bigger on 2026-12-09). Cars take every car part.
 * Motorcycles and bicycles are not small cars: they get their own parts (exhaust, bars, seat,
 * screen, fairing, mirrors and tank decals for motorcycles; bars, saddle, tyres and frame decals
 * for bicycles), and only the ones that make sense for that kind of bike. Works from the vehicle's
 * drawing, so new models only need a line in TWO_FAMILY.
 */
type TwoFamily = 'street' | 'faired' | 'cruiser' | 'offroad' | 'touring' | 'mx' | 'light' | 'scooter' | 'city' | 'road' | 'mtb' | 'bmx' | 'odd';

/** What kind of rider each two-wheeler drawing is. */
const TWO_FAMILY: Record<string, TwoFamily> = {
  citybike: 'city',
  racebike: 'road',
  escooter: 'scooter',
  escooterpro: 'scooter',
  naked: 'street',
  cafe: 'street',
  sport: 'faired',
  adventure: 'offroad',
  cruiser: 'cruiser',
  // garage expansion (2026-12-09)
  hyper: 'faired',
  tourer: 'touring',
  scrambler: 'offroad',
  bobber: 'cruiser',
  mx: 'mx',
  arc: 'light',
  mtbbike: 'mtb',
  fatbike: 'mtb',
  bmxbike: 'bmx',
  ttbike: 'road',
  beachbike: 'city',
  highbike: 'odd',
};

const MOTO_RIMS = ['five', 'split', 'multi', 'rays', 'mesh', 'wire', 'turbine', 'aero', 'deep', 'race5', 'forged', 'track', 'hex', 'blade', 'halo', 'crown', 'dollar'];
const TWO_RIMS: Record<'motorcycle' | 'escooter' | 'bicycle', string[]> = {
  motorcycle: MOTO_RIMS,
  escooter: ['five', 'split', 'multi', 'rays', 'turbine', 'aero', 'race5', 'hex', 'blade', 'halo'],
  bicycle: ['wire', 'aero', 'rays', 'five', 'deep', 'disc', 'tri'],
};
/** Wheels only a bicycle can wear. */
const BIKE_ONLY_RIMS = new Set(['disc', 'tri']);

/** Allowed values per part kind for each family (unlisted kind = not offered). */
const FAMILY_PARTS: Record<TwoFamily, Partial<Record<keyof CarMods, string[]>>> = {
  street: {
    exhaust: ['stock', 'short', 'megaphone', 'twin', 'fishtail', 'carbon', 'titanium'],
    bars: ['stock', 'clip', 'flat', 'tracker', 'riser'],
    seat: ['stock', 'tan', 'oxblood', 'quilted', 'racing', 'white'],
    mirrors: ['none', 'barend', 'round', 'square'],
    fairing: ['none', 'bikini', 'half'],
    screen: ['none', 'fly', 'smoke'],
    decal: ['none', 'stripe', 'pin', 'number', 'race', 'checker', 'flame'],
  },
  faired: {
    exhaust: ['stock', 'short', 'twin', 'carbon', 'titanium'],
    seat: ['stock', 'racing', 'quilted', 'white'],
    decal: ['none', 'stripe', 'pin', 'number', 'race', 'checker', 'flame'],
  },
  cruiser: {
    exhaust: ['stock', 'fishtail', 'megaphone', 'twin', 'short'],
    bars: ['stock', 'ape', 'flat', 'riser'],
    seat: ['stock', 'tan', 'oxblood', 'quilted', 'white'],
    mirrors: ['none', 'round', 'square', 'barend'],
    fairing: ['none', 'bikini'],
    screen: ['none', 'fly', 'smoke', 'tour'],
    decal: ['none', 'stripe', 'pin', 'flame', 'checker'],
  },
  offroad: {
    exhaust: ['stock', 'short', 'twin', 'carbon', 'titanium'],
    bars: ['stock', 'tracker', 'flat', 'riser'],
    seat: ['stock', 'racing', 'tan', 'white'],
    mirrors: ['none', 'barend', 'square'],
    fairing: ['none', 'bikini'],
    screen: ['none', 'fly', 'smoke', 'tour'],
    decal: ['none', 'stripe', 'number', 'race', 'checker'],
  },
  touring: {
    exhaust: ['stock', 'short', 'twin', 'carbon', 'titanium'],
    seat: ['stock', 'tan', 'oxblood', 'quilted', 'white'],
    mirrors: ['none', 'round', 'square'],
    decal: ['none', 'stripe', 'pin', 'race', 'checker'],
  },
  mx: {
    exhaust: ['stock', 'short', 'carbon', 'titanium'],
    bars: ['stock', 'tracker', 'flat'],
    seat: ['stock', 'racing', 'white'],
    decal: ['none', 'number', 'race', 'stripe', 'checker'],
  },
  // The light cycle has hubless glowing wheels: no rims to swap, the glow colours its lines.
  light: {
    decal: ['none', 'stripe', 'race'],
  },
  scooter: {},
  city: {
    bars: ['stock', 'cruiser', 'riser', 'flat'],
    seat: ['stock', 'leather', 'gel', 'sprung'],
    tyre: ['stock', 'gum', 'white', 'knobby', 'neon'],
    decal: ['none', 'bands', 'team', 'fade'],
  },
  road: {
    bars: ['stock', 'drop', 'bullhorn', 'flat'],
    seat: ['stock', 'racesaddle', 'leather', 'gel'],
    tyre: ['stock', 'gum', 'white', 'neon'],
    decal: ['none', 'bands', 'team', 'fade', 'weave', 'rainbow'],
  },
  mtb: {
    bars: ['stock', 'riser', 'flat'],
    seat: ['stock', 'racesaddle', 'gel'],
    tyre: ['stock', 'gum', 'knobby', 'neon'],
    decal: ['none', 'bands', 'team', 'fade', 'weave'],
  },
  bmx: {
    bars: ['stock', 'riser'],
    seat: ['stock', 'gel', 'racesaddle'],
    tyre: ['stock', 'gum', 'white', 'knobby', 'neon'],
    decal: ['none', 'bands', 'team', 'fade'],
  },
  odd: {
    seat: ['stock', 'leather', 'sprung'],
    tyre: ['stock', 'white', 'gum'],
    decal: ['none', 'bands', 'fade'],
  },
};

/** Parts a model already has from the factory (offering them again would change nothing). */
const TWO_ALREADY: Record<string, Partial<Record<keyof CarMods, string[]>>> = {
  cafe: { exhaust: ['megaphone'], bars: ['clip'] },
  cruiser: { exhaust: ['fishtail'] },
  mtbbike: { tyre: ['knobby'] },
};

/** Shared kinds a family can't take (the light cycle has no rims). */
const FAMILY_SKIP: Partial<Record<TwoFamily, Array<keyof CarMods>>> = {
  light: ['rim', 'rimColor'],
};

/** Which kind of rider a two-wheeler is, from its drawing. */
function twoKind(v: Vehicle): 'motorcycle' | 'escooter' | 'bicycle' {
  if (v.art.type !== 'two') return 'motorcycle';
  const m = v.art.model;
  if (m.startsWith('escooter')) return 'escooter';
  if (m.endsWith('bike') && !/moto/.test(m)) return 'bicycle';
  return 'motorcycle';
}

function twoFamily(v: Vehicle): TwoFamily {
  if (v.art.type !== 'two') return 'street';
  const kind = twoKind(v);
  return TWO_FAMILY[v.art.model] ?? (kind === 'escooter' ? 'scooter' : kind === 'bicycle' ? 'city' : 'street');
}

/** The order of tabs follows how people think: colour first, then wheels, then parts, then lights. */
const CAR_KINDS: Array<keyof CarMods> = ['finish', 'livery', 'rim', 'rimColor', 'tint', 'spoiler', 'kit', 'stance', 'glow'];
const MOTO_KINDS: Array<keyof CarMods> = ['finish', 'decal', 'rim', 'rimColor', 'exhaust', 'bars', 'seat', 'fairing', 'screen', 'mirrors', 'stance', 'glow'];
const BIKE_KINDS: Array<keyof CarMods> = ['finish', 'decal', 'rim', 'rimColor', 'tyre', 'bars', 'seat', 'glow'];
const SCOOTER_KINDS: Array<keyof CarMods> = ['finish', 'rim', 'rimColor', 'stance', 'glow'];
const SHARED_KINDS = new Set<keyof CarMods>(['finish', 'rim', 'rimColor', 'stance', 'glow']);

export function partKinds(v: Vehicle): Array<keyof CarMods> {
  if (isCar(v)) return CAR_KINDS;
  const kind = twoKind(v);
  const fam = FAMILY_PARTS[twoFamily(v)];
  const base = kind === 'bicycle' ? BIKE_KINDS : kind === 'escooter' ? SCOOTER_KINDS : MOTO_KINDS;
  const skip = FAMILY_SKIP[twoFamily(v)] ?? [];
  return base.filter((k) => !skip.includes(k) && (SHARED_KINDS.has(k) || (fam[k]?.length ?? 0) > 1));
}

/** Does this part make sense on this vehicle at all (bought or not)? */
export function fitsPart(v: Vehicle, p: Part): boolean {
  if (p.only && !p.only.includes(v.id)) return false;
  if (!partKinds(v).includes(p.kind)) return false;
  if (isCar(v)) return !(p.kind === 'rim' && BIKE_ONLY_RIMS.has(p.value));
  if (p.kind === 'rim') return TWO_RIMS[twoKind(v)].includes(p.value);
  if (p.kind === 'stance') return p.value !== 'lifted';
  if (SHARED_KINDS.has(p.kind)) return true;
  const allowed = FAMILY_PARTS[twoFamily(v)][p.kind] ?? [];
  if (v.art.type === 'two' && TWO_ALREADY[v.art.model]?.[p.kind]?.includes(p.value)) return false;
  // Exclusive parts are checked above; they still need to be a kind this bike takes.
  return allowed.includes(p.value) || !!p.only;
}

/**
 * Parts the daily box can give (2026-12-09): ones you don't own yet that fit a vehicle you own.
 * Never an exclusive or a legendary-priced part: those stay special.
 */
export function boxParts(world: WorldState): Part[] {
  const mine = ownedVehicles(world);
  return PARTS.filter((p) => !owns(world, p.id) && p.unlock.coins > 0 && !p.only && partRarity(p) !== 'legendary' && mine.some((v) => fitsPart(v, p)));
}

/** How rare a part is, for its colour in the shop (exclusives are legendary). */
export function partRarity(p: Part): Vehicle['rarity'] {
  if (p.only || p.unlock.coins >= 8000) return 'legendary';
  if (p.unlock.chest || p.unlock.coins >= 2400) return 'epic';
  if (p.unlock.coins >= 900 || p.unlock.milestone) return 'rare';
  return 'common';
}

/** Wheels and rim finish each two-wheeler is drawn with. New models need an entry here. */
const TWO_FACTORY: Record<string, { rim: string; rimColor: string }> = {
  citybike: { rim: 'wire', rimColor: 'silver' },
  racebike: { rim: 'aero', rimColor: 'black' },
  escooter: { rim: 'aero', rimColor: 'black' },
  escooterpro: { rim: 'rays', rimColor: 'black' },
  naked: { rim: 'rays', rimColor: 'black' },
  cafe: { rim: 'wire', rimColor: 'silver' },
  sport: { rim: 'split', rimColor: 'black' },
  adventure: { rim: 'wire', rimColor: 'black' },
  cruiser: { rim: 'turbine', rimColor: 'silver' },
  hyper: { rim: 'forged', rimColor: 'gold' },
  tourer: { rim: 'five', rimColor: 'black' },
  scrambler: { rim: 'wire', rimColor: 'black' },
  bobber: { rim: 'multi', rimColor: 'black' },
  mx: { rim: 'wire', rimColor: 'black' },
  arc: { rim: 'hubless', rimColor: 'glow' },
  mtbbike: { rim: 'wire', rimColor: 'black' },
  bmxbike: { rim: 'wire', rimColor: 'silver' },
  ttbike: { rim: 'disc', rimColor: 'black' },
  fatbike: { rim: 'wire', rimColor: 'silver' },
  highbike: { rim: 'wire', rimColor: 'black' },
  beachbike: { rim: 'wire', rimColor: 'silver' },
};

/** Factory parts of a vehicle (from its drawing). */
/** Stock values of the parts added in 2026-12-09 (nothing fitted). */
const STOCK_EXTRA = { finish: 'gloss', exhaust: 'stock', screen: 'none', seat: 'stock', bars: 'stock', mirrors: 'none', decal: 'none', fairing: 'none', tyre: 'stock' } as const;

export function factoryParts(v: Vehicle): Required<CarMods> {
  if (v.art.type === 'two') {
    const f = TWO_FACTORY[v.art.model] ?? { rim: 'factory', rimColor: 'factory' };
    return { rim: f.rim, rimColor: f.rimColor, spoiler: 'none', kit: 'stock', stance: 'stock', livery: 'none', tint: 'none', glow: 'none', ...STOCK_EXTRA };
  }
  const s = v.art.type === 'car' ? SHAPES[v.art.shape] : undefined;
  const rc = s?.rimColor ? Object.entries(RIM_COLORS).find(([, hex]) => hex === s.rimColor)?.[0] ?? 'factory' : 'silver';
  const glow = !s?.extras?.includes('underglow') ? 'none' : (Object.entries(GLOW_COLORS).find(([, hex]) => hex === (s.glow ?? '#a855f7'))?.[0] ?? 'factory');
  return { rim: s?.rim ?? 'five', spoiler: s?.spoiler ?? 'none', kit: s?.kit ?? 'stock', stance: 'stock', livery: s?.livery ?? 'none', rimColor: rc, tint: 'none', glow, ...STOCK_EXTRA };
}

export function partsOf(world: WorldState, v: Vehicle): Required<CarMods> {
  const f = factoryParts(v);
  const m = world.mods?.[v.id] ?? {};
  return {
    rim: m.rim ?? f.rim,
    spoiler: m.spoiler ?? f.spoiler,
    kit: m.kit ?? f.kit,
    stance: m.stance ?? f.stance,
    livery: m.livery ?? f.livery,
    rimColor: m.rimColor ?? f.rimColor,
    tint: m.tint ?? f.tint,
    glow: m.glow ?? f.glow,
    // A special paint (chrome, flake...) brings its own finish until you pick one yourself.
    finish: m.finish ?? paintOf(world, v)?.finish ?? f.finish,
    exhaust: m.exhaust ?? f.exhaust,
    screen: m.screen ?? f.screen,
    seat: m.seat ?? f.seat,
    bars: m.bars ?? f.bars,
    mirrors: m.mirrors ?? f.mirrors,
    decal: m.decal ?? f.decal,
    fairing: m.fairing ?? f.fairing,
    tyre: m.tyre ?? f.tyre,
  };
}

/** The paint a vehicle wears now (chosen, else its factory paint), if it's a shop paint. */
export function paintOf(world: WorldState, v: Vehicle): Paint | undefined {
  return PAINTS.find((p) => p.id === (world.paints?.[v.id] ?? v.paint));
}

/** Can this vehicle wear this part? Its factory parts always; others once bought. */
export function canFit(world: WorldState, v: Vehicle, p: Part): boolean {
  if (!fitsPart(v, p)) return false;
  if (factoryParts(v)[p.kind] === p.value) return true;
  // A special paint's own finish comes with the paint.
  if (p.kind === 'finish' && paintOf(world, v)?.finish === p.value) return true;
  return owns(world, p.id);
}

export const PAINTS: Paint[] = [
  { id: 'p-mint', name: 'Mint', hex: '#5fd3a8', unlock: free, family: 'green' },
  { id: 'p-white', name: 'Pearl white', hex: '#f1eee9', unlock: free, family: 'light' },
  { id: 'p-black', name: 'Gloss black', hex: '#1d1e22', unlock: free, family: 'dark' },
  { id: 'p-sky', name: 'Sky blue', hex: '#5aa9e6', unlock: free, family: 'blue' },
  { id: 'p-red', name: 'Racing red', hex: '#d7263d', unlock: at(6, 300), family: 'red' },
  { id: 'p-flame', name: 'Flame orange', hex: '#ff7a2e', unlock: at(10, 500), family: 'warm' },
  { id: 'p-cream', name: 'Vintage cream', hex: '#efe3c8', unlock: at(14, 700), family: 'light' },
  { id: 'p-teal', name: 'Squzo teal', hex: '#2aa7bd', unlock: at(20, 1200, streak(21)), family: 'blue' },
  { id: 'p-violet', name: 'Midnight violet', hex: '#5b3fd6', unlock: at(25, 1500), family: 'purple' },
  { id: 'p-forest', name: 'Forest green', hex: '#2f6b4f', unlock: at(8, 400), family: 'green' },
  { id: 'p-orange', name: 'Sunset orange', hex: '#f08a24', unlock: at(16, 900), family: 'warm' },
  { id: 'p-chrome', name: 'Chrome', hex: '#c8d0d9', unlock: chest, family: 'special', finish: 'chrome' },
  { id: 'p-rose', name: 'Rose pink', hex: '#f472b6', unlock: chest, family: 'red', finish: 'pearl' },
  { id: 'p-galaxy', name: 'Galaxy purple', hex: '#3b1d8f', unlock: chest, family: 'special', finish: 'flake' },
  { id: 'p-gold', name: 'Liquid gold', hex: '#d4a63a', unlock: at(40, 4000, perfect(50)), family: 'special', finish: 'chrome' },
  { id: 'p-navy', name: 'Deep navy', hex: '#26386e', unlock: at(9, 450), family: 'blue' },
  { id: 'p-sand', name: 'Desert sand', hex: '#c9a46a', unlock: at(10, 450), family: 'warm' },
  { id: 'p-yellow', name: 'Sunburst yellow', hex: '#f0b429', unlock: at(12, 600), family: 'warm' },
  { id: 'p-steel', name: 'Gunmetal', hex: '#5b616e', unlock: at(18, 800), family: 'dark' },
  { id: 'p-matte', name: 'Matte black', hex: '#2a2b30', unlock: at(22, 1000, streak(14)), family: 'dark', finish: 'matte' },
  // A wider palette (2026-12-09). Colours only: the finish (matte, pearl...) is its own choice.
  { id: 'p-arctic', name: 'Arctic white', hex: '#f6f7f9', unlock: at(6, 300), family: 'light' },
  { id: 'p-graphite', name: 'Graphite', hex: '#3d4048', unlock: at(10, 500), family: 'dark' },
  { id: 'p-ceramic', name: 'Ceramic grey', hex: '#b6b9bc', unlock: at(12, 650), family: 'light' },
  { id: 'p-ocean', name: 'Ocean blue', hex: '#1d4e89', unlock: at(12, 650), family: 'blue' },
  { id: 'p-obsidian', name: 'Obsidian', hex: '#16181d', unlock: at(14, 800), family: 'dark' },
  { id: 'p-ice', name: 'Ice blue', hex: '#a8d8f0', unlock: at(14, 750), family: 'blue' },
  { id: 'p-burnt', name: 'Burnt orange', hex: '#c2541b', unlock: at(14, 800), family: 'warm' },
  { id: 'p-crimson', name: 'Crimson', hex: '#9b1b30', unlock: at(15, 850), family: 'red' },
  { id: 'p-silver', name: 'Liquid silver', hex: '#aeb4bd', unlock: at(16, 900), family: 'light' },
  { id: 'p-lilac', name: 'Lilac', hex: '#b9a3e3', unlock: at(16, 900), family: 'purple' },
  { id: 'p-racing', name: 'Racing green', hex: '#1e4d37', unlock: at(18, 1000), family: 'green' },
  { id: 'p-papaya', name: 'Papaya', hex: '#ff8a1e', unlock: at(18, 1050), family: 'warm' },
  { id: 'p-electric', name: 'Electric blue', hex: '#1f6fff', unlock: at(20, 1200), family: 'blue' },
  { id: 'p-royal', name: 'Royal purple', hex: '#4c2a85', unlock: at(20, 1150), family: 'purple' },
  { id: 'p-acid', name: 'Acid lime', hex: '#a3e635', unlock: at(22, 1300), family: 'green' },
  { id: 'p-champagne', name: 'Champagne', hex: '#d8c49a', unlock: at(22, 1300), family: 'warm' },
  { id: 'p-emerald', name: 'Emerald', hex: '#0f8a5f', unlock: at(24, 1400), family: 'green' },
  { id: 'p-bronze', name: 'Bronze', hex: '#8c6239', unlock: at(24, 1450), family: 'warm' },
  { id: 'p-candyred', name: 'Candy apple', hex: '#c40d1e', unlock: at(26, 1600), family: 'red' },
  { id: 'p-copper', name: 'Copper', hex: '#b5652d', unlock: at(26, 1600), family: 'warm' },
  { id: 'p-midnight', name: 'Midnight blue', hex: '#121a3a', unlock: at(28, 1900), family: 'blue' },
  { id: 'p-rosegold', name: 'Rose gold', hex: '#d89a8a', unlock: at(30, 2200, perfect(20)), family: 'red' },
  { id: 'p-oxblood', name: 'Oxblood', hex: '#4a1218', unlock: at(32, 2400), family: 'red' },
  // Special paints that come with their own finish.
  { id: 'p-pearlwhite', name: 'Opal pearl', hex: '#eef0f4', unlock: chest, family: 'special', finish: 'pearl' },
  { id: 'p-oilslick', name: 'Oil slick', hex: '#3a2a6e', unlock: chest, family: 'special', finish: 'shift' },
  { id: 'p-goldflake', name: 'Gold flake', hex: '#6b4a1a', unlock: chest, family: 'special', finish: 'flake' },
  { id: 'p-mirror', name: 'Mirror chrome', hex: '#c9d1dc', unlock: at(45, 6000, streak(60)), family: 'special', finish: 'chrome' },
  { id: 'p-blackchrome', name: 'Black chrome', hex: '#2b2f38', unlock: at(55, 9000, active(120)), family: 'special', finish: 'chrome' },
];

/** Extra garage spots: you can own one vehicle per spot. */
export const GARAGE_SPOTS: Array<{ id: string; unlock: Unlock; label?: string }> = [
  { id: 'g-spot-3', unlock: at(10, 900) },
  { id: 'g-spot-4', unlock: at(22, 2500) },
  { id: 'g-spot-5', unlock: at(38, 6000, quests(750)) },
  { id: 'g-row-2', unlock: at(26, 3500), label: 'Second row (+3 spots)' },
  { id: 'g-row-3', unlock: at(42, 7000, streak(30)), label: 'Third row (+5 spots)' },
  { id: 'g-hall', unlock: at(55, 12000, goals(3)), label: 'Collector hall (no limit)' },
];
const SPOT_SIZE: Record<string, number> = { 'g-row-2': 3, 'g-row-3': 5 };

export const RARITY_COLOR: Record<Vehicle['rarity'], string> = {
  common: '#a59a8f',
  rare: '#5aa9e6',
  epic: '#a78bfa',
  legendary: '#f0b93a',
};

/* ---------------------------------------------------------------- state helpers */

export const DEFAULT_WORLD: WorldState = { property: 'room', decor: {}, paid: {} };

export function worldOf(state: AppState): WorldState {
  return state.world ?? DEFAULT_WORLD;
}

export function unlockOf(id: string): Unlock | undefined {
  return (
    PROPERTIES.find((p) => p.id === id)?.unlock ??
    DECOR.find((d) => d.id === id)?.unlock ??
    VEHICLES.find((v) => v.id === id)?.unlock ??
    PAINTS.find((p) => p.id === id)?.unlock ??
    GARAGE_SPOTS.find((g) => g.id === id)?.unlock ??
    PARTS.find((p) => p.id === id)?.unlock ??
    GARAGE_ENVS.find((g) => g.id === id)?.unlock ??
    GARAGE_UPGRADES.find((g) => g.id === id)?.unlock
  );
}

/** Free things are owned from the start; everything else once paid for. */
export function owns(world: WorldState, id: string): boolean {
  const u = unlockOf(id);
  if (!u) return false;
  if (id in world.paid) return true;
  if (!(u.coins === 0 && u.level <= 1 && !u.milestone && !u.chest && !u.legendary)) return false;
  // A free starter you gave away stays gone until you take it again (world/sell.ts, 2026-12-06).
  return !(world.sales ?? []).some((s) => s.id === id && s.gift);
}

export type Gate = { ok: true } | { ok: false; reason: 'level' | 'milestone' | 'coins' | 'space' | 'chest'; text: string };

/** Can this be bought right now? Level and milestone first, then coins. */
export function canUnlock(unlock: Unlock, stats: DerivedStats): Gate {
  if (unlock.event && activeEvent()?.id !== unlock.event) return { ok: false, reason: 'chest', text: 'Limited: comes back next season' };
  if (unlock.legendary) return { ok: false, reason: 'chest', text: 'Legendary: 0.3% chest drop or a legendary pick' };
  if (unlock.chest) return { ok: false, reason: 'chest', text: 'Only from chests' };
  if (stats.level < unlock.level) return { ok: false, reason: 'level', text: `Reach level ${unlock.level}` };
  if (unlock.milestone && stats[unlock.milestone.stat] < unlock.milestone.target) {
    return { ok: false, reason: 'milestone', text: unlock.milestone.label };
  }
  if (stats.availableShards < unlock.coins) return { ok: false, reason: 'coins', text: `${unlock.coins - stats.availableShards} more coins` };
  return { ok: true };
}

/** Coins spent in the World. Items that no longer exist (the retired 300-car collection) cost nothing, so they are refunded. */
export function worldSpent(state: AppState): number {
  const owned = Object.entries(state.world?.paid ?? {}).reduce((a, [id, n]) => a + (Number.isFinite(n) && unlockOf(id) ? n : 0), 0);
  return owned + salesNet(state.world);
}

/** Net coins the shop kept across all vehicle sales (paid − coins back; negative for free ones). See world/sell.ts. */
export function salesNet(world: Pick<WorldState, 'sales'> | undefined): number {
  return (world?.sales ?? []).reduce((n, s) => n + ((Number(s.paid) || 0) - (Number(s.coins) || 0)), 0);
}

/** Retired vehicles someone had bought, with the coins they got back. */
export function refundedVehicles(world: WorldState): Array<{ id: string; coins: number }> {
  return Object.entries(world.paid)
    .filter(([id]) => /^(car-|v-)/.test(id) && !unlockOf(id))
    .map(([id, coins]) => ({ id, coins: Number(coins) || 0 }));
}

export function garageSpots(world: WorldState): number {
  // Two spots to start (the free bike takes one), more as you build.
  if ('g-hall' in world.paid) return Infinity;
  return 2 + GARAGE_SPOTS.filter((g) => g.id in world.paid).reduce((n, g) => n + (SPOT_SIZE[g.id] ?? 1), 0);
}

export function ownedVehicles(world: WorldState): Vehicle[] {
  return VEHICLES.filter((v) => owns(world, v.id));
}

/** Garage spots in use. Legendaries stand on their own plinth and never take a spot. */
export function garageUsed(world: WorldState): number {
  return ownedVehicles(world).filter((v) => v.cls !== 'legendary').length;
}

export function decorFor(world: WorldState, slot: DecorSlot): DecorItem {
  const property = PROPERTIES.find((p) => p.id === world.property) ?? PROPERTIES[0];
  const fallback = slot === 'wall' ? property.wall : slot === 'floor' ? property.floor : DEFAULT_DECOR[slot];
  const id = world.decor[slot] ?? fallback;
  const item = DECOR.find((d) => d.id === id && d.slot === slot) ?? DECOR.find((d) => d.id === DEFAULT_DECOR[slot])!;
  const tint = slot === 'wall' || slot === 'floor' ? world.tints?.[slot] : undefined;
  return tint ? { ...item, color: tint } : item;
}

/** Owning a home means you can always use its own wall and floor. */
export function ownsDecor(world: WorldState, item: DecorItem): boolean {
  if (owns(world, item.id)) return true;
  return PROPERTIES.some((p) => (p.wall === item.id || p.floor === item.id) && owns(world, p.id));
}

/* ---------------------------------------------------------------- chest drops */

export interface WorldDrop {
  id: string;
  name: string;
  kind: 'decor' | 'vehicle' | 'paint';
  /** For decor: which spot it goes in. */
  slot?: DecorSlot;
  color?: string;
  rarity: 'rare' | 'epic' | 'legendary';
}

/** Chest-only World items you don't own yet. */
export function worldChestPool(world: WorldState): WorldDrop[] {
  const out: WorldDrop[] = [];
  for (const d of DECOR) if (d.unlock.chest && !owns(world, d.id)) out.push({ id: d.id, name: d.name, kind: 'decor', slot: d.slot, color: d.color, rarity: 'rare' });
  for (const p of PAINTS) if (p.unlock.chest && !owns(world, p.id)) out.push({ id: p.id, name: `${p.name} paint`, kind: 'paint', color: p.hex, rarity: 'rare' });
  for (const v of VEHICLES) if (v.unlock.chest && !owns(world, v.id)) out.push({ id: v.id, name: v.name, kind: 'vehicle', color: v.paint.startsWith('#') ? v.paint : undefined, rarity: 'epic' });
  return out;
}

/** Chance a chest gives a World item instead of clothes (while chest-only World items are left). */
export const WORLD_DROP_CHANCE = 0.2;

/** Legendary vehicles you don't own yet (for the 0.3% chest roll and milestone picks). */
export function legendaryPool(world: WorldState): Vehicle[] {
  return VEHICLES.filter((v) => v.cls === 'legendary' && !owns(world, v.id));
}

/** The 0.3% legendary roll a chest makes before anything else. */
export function rollLegendary(world: WorldState, rand: () => number = Math.random): WorldDrop | null {
  const pool = legendaryPool(world);
  if (!pool.length || rand() >= LEGENDARY_CHEST_CHANCE) return null;
  const v = pool[Math.floor(rand() * pool.length)];
  return { id: v.id, name: v.name, kind: 'vehicle', rarity: 'legendary' };
}

export function rollWorldDrop(world: WorldState, rand: () => number = Math.random): WorldDrop | null {
  const pool = worldChestPool(world);
  if (!pool.length) return null;
  // Vehicles are the jackpot: much rarer than decor and paint.
  const weighted = pool.flatMap((d) => Array(d.kind === 'vehicle' ? (d.rarity === 'legendary' ? 1 : 2) : 6).fill(d) as WorldDrop[]);
  return weighted[Math.floor(rand() * weighted.length)];
}

/** The colour a vehicle wears right now (chosen paint, else its factory colour). */
export function vehicleHex(world: WorldState, v: Vehicle): string {
  const chosen = world.paints?.[v.id];
  const p = PAINTS.find((x) => x.id === (chosen ?? v.paint));
  return p?.hex ?? (v.paint.startsWith('#') ? v.paint : '#888888');
}

/* ---------------------------------------------------------------- garage places */

/** Where your vehicles live. Better places unlock as you grow, then you pick one. */
export interface GarageEnv {
  id: string;
  name: string;
  blurb: string;
  unlock: Unlock;
}

export const GARAGE_ENVS: GarageEnv[] = [
  { id: 'gx-lockup', name: 'Lock-up garage', blurb: 'A roller door, a work light and big plans.', unlock: free },
  { id: 'gx-workshop', name: 'Tuning workshop', blurb: 'Tool wall, lift and a parts shelf.', unlock: at(15, 1500, quests(100)) },
  { id: 'gx-showroom', name: 'Glass showroom', blurb: 'Spotlights, a turntable and the city outside.', unlock: at(30, 5000, streak(30)) },
  { id: 'gx-rooftop', name: 'Rooftop at night', blurb: 'Your own spot above the city lights.', unlock: at(50, 9000) },
  { id: 'gx-pitlane', name: 'Pit lane', blurb: 'Pit board, tyre stacks and a grandstand. For 100-day legends, missed days and all.', unlock: at(40, 8000, active(100)) },
  // garage expansion (2026-12-09): from starter to pro to luxury
  { id: 'gx-pro', name: 'Pro race workshop', blurb: 'A race team’s bay: team-stripe wall, epoxy floor, a lift and a telemetry screen. 400 quests.', unlock: at(35, 7000, quests(400)) },
  { id: 'gx-luxury', name: 'Private gallery', blurb: 'Dark walnut, gold trim, warm lights and marble. For collectors who reached 2 savings goals.', unlock: at(45, 12000, saved(2)) },
];

export function garageEnvOf(world: WorldState): GarageEnv {
  const id = world.garage && owns(world, world.garage) ? world.garage : 'gx-lockup';
  return GARAGE_ENVS.find((g) => g.id === id) ?? GARAGE_ENVS[0];
}

/**
 * Trophies you earn by living, not buying: each real milestone hangs something in your garage
 * automatically (shown in the garage scene and the milestone road).
 */
export interface Trophy {
  id: string;
  name: string;
  stat: NumericStat;
  target: number;
  label: string;
}

export const TROPHIES: Trophy[] = [
  { id: 't-flag', name: 'Checkered flag', stat: 'totalQuestsCompleted', target: 100, label: 'Finish 100 quests' },
  { id: 't-tyres', name: 'Tyre stack', stat: 'kmRun', target: 25, label: 'Run 25 km in total' },
  { id: 't-banner', name: 'Champion banner', stat: 'totalPerfectDays', target: 30, label: 'Have 30 perfect days' },
  { id: 't-sign', name: 'Squzo light sign', stat: 'longestStreak', target: 30, label: 'Reach a 30-day streak' },
  { id: 't-cup', name: 'Gold cup', stat: 'level', target: 25, label: 'Reach level 25' },
  { id: 't-plaque', name: 'Legend plaque', stat: 'level', target: 50, label: 'Reach level 50' },
];

export function trophiesEarned(stats: DerivedStats): Set<string> {
  return new Set(TROPHIES.filter((t) => stats[t.stat] >= t.target).map((t) => t.id));
}

/* ---------------------------------------------------------------- garage upgrades */

/**
 * Garage upgrades (2026-11-27): things you build into your garage. Each one is drawn into the
 * garage picture itself (in every garage place you move to), so the space grows with you.
 */
/**
 * Garage decorations (rebuilt 2026-12-09). Every decoration has a slot, a fixed spot in the
 * garage picture made for it, so things can never overlap, float or sit on the car again. One
 * item shows per slot; you pick which. Not every place has every slot: a rooftop has no ceiling.
 */
export type GarageSlot = 'ceiling' | 'wall' | 'wallC' | 'wallR' | 'corner' | 'floor' | 'stage' | 'neon';

export const GARAGE_SLOTS: Array<{ id: GarageSlot; name: string; lt: string }> = [
  { id: 'stage', name: 'Stage', lt: 'Scena' },
  { id: 'wallC', name: 'Main wall', lt: 'Pagrindinė siena' },
  { id: 'wallR', name: 'Side wall', lt: 'Šoninė siena' },
  { id: 'corner', name: 'Corner', lt: 'Kampas' },
  { id: 'ceiling', name: 'Lighting', lt: 'Apšvietimas' },
  { id: 'neon', name: 'Neon', lt: 'Neonas' },
  { id: 'floor', name: 'Floor', lt: 'Grindys' },
  { id: 'wall', name: 'Walls', lt: 'Sienos' },
];

/** Which slots each place has (indoor places have them all). */
export const ENV_SLOTS: Record<string, GarageSlot[]> = {
  'gx-lockup': ['ceiling', 'wall', 'wallC', 'wallR', 'corner', 'floor', 'stage', 'neon'],
  'gx-workshop': ['ceiling', 'wall', 'wallC', 'wallR', 'corner', 'floor', 'stage', 'neon'],
  'gx-pro': ['ceiling', 'wall', 'wallC', 'wallR', 'corner', 'floor', 'stage', 'neon'],
  'gx-luxury': ['ceiling', 'wall', 'wallC', 'wallR', 'corner', 'floor', 'stage', 'neon'],
  // big windows: nothing hangs on them, and the glossy floor is the showroom's own
  'gx-showroom': ['ceiling', 'corner', 'stage', 'neon'],
  // open air: no ceiling, no walls, a parking deck
  'gx-rooftop': ['corner', 'stage', 'neon'],
  'gx-pitlane': ['corner', 'stage', 'neon'],
};

export interface GarageUpgrade {
  id: string;
  name: string;
  blurb: string;
  unlock: Unlock;
  slot: GarageSlot;
}

export const GARAGE_UPGRADES: GarageUpgrade[] = [
  // lighting
  { id: 'gu-lights', slot: 'ceiling', name: 'LED ceiling', blurb: 'Bright strip lights over your ride.', unlock: at(6, 500) },
  { id: 'gu-spots', slot: 'ceiling', name: 'Track spotlights', blurb: 'Warm spots that point right at your ride.', unlock: at(10, 900) },
  { id: 'gu-chandelier', slot: 'ceiling', name: 'Crystal chandelier', blurb: 'A garage that feels like a hotel lobby. For people who reached a savings goal.', unlock: at(40, 6000, saved(1)) },
  // main wall
  { id: 'gu-toolwall', slot: 'wallC', name: 'Tool wall', blurb: 'Spanners, a drill and a clock on the wall.', unlock: at(8, 700) },
  { id: 'gu-posters', slot: 'wallC', name: 'Race posters', blurb: 'Two framed posters from races that never happened.', unlock: at(9, 700) },
  { id: 'gu-neonsign', slot: 'wallC', name: 'Neon sign', blurb: 'A buzzing lightning bolt in pink and blue.', unlock: at(20, 2000) },
  { id: 'gu-screen', slot: 'wallC', name: 'Telemetry screen', blurb: 'A big screen with laps, speed and a track map.', unlock: at(26, 2600) },
  // side wall
  { id: 'gu-shelves', slot: 'wallR', name: 'Storage shelves', blurb: 'Boxes, oil cans and spare parts, all in order.', unlock: at(8, 600) },
  { id: 'gu-helmets', slot: 'wallR', name: 'Helmet shelf', blurb: 'Three helmets in three colours, ready to ride.', unlock: at(18, 1600) },
  { id: 'gu-trophycase', slot: 'wallR', name: 'Trophy cabinet', blurb: 'A glass cabinet with gold cups. 40 perfect days.', unlock: at(35, 4000, perfect(40)) },
  // corner
  { id: 'gu-lounge', slot: 'corner', name: 'Lounge corner', blurb: 'A small sofa, a lamp and a coffee machine.', unlock: at(18, 1600) },
  { id: 'gu-toolcab', slot: 'corner', name: 'Tool cabinet', blurb: 'A tall rolling cabinet, every drawer labelled.', unlock: at(10, 900) },
  { id: 'gu-bench', slot: 'corner', name: 'Workbench', blurb: 'A solid bench with a vice and a lamp.', unlock: at(14, 1200) },
  // floor
  { id: 'gu-floor', slot: 'floor', name: 'Gloss floor', blurb: 'A shiny floor your car reflects in.', unlock: at(12, 1200) },
  { id: 'gu-checker', slot: 'floor', name: 'Checker floor', blurb: 'Black and white tiles, like a finish line.', unlock: at(16, 1500) },
  { id: 'gu-epoxy', slot: 'floor', name: 'Epoxy floor', blurb: 'Smooth grey floor with yellow work lines.', unlock: at(20, 1800) },
  // walls
  { id: 'gu-brick', slot: 'wall', name: 'Brick walls', blurb: 'Warm old brick, like a loft.', unlock: at(7, 600) },
  { id: 'gu-wood', slot: 'wall', name: 'Wood panels', blurb: 'Light wood slats on every wall.', unlock: at(12, 1000) },
  { id: 'gu-concrete', slot: 'wall', name: 'Polished concrete', blurb: 'Clean grey walls with neat panel lines.', unlock: at(16, 1300) },
  { id: 'gu-carbonwall', slot: 'wall', name: 'Carbon walls', blurb: 'Dark carbon-fibre weave with a red line.', unlock: at(30, 3000) },
  // stage
  { id: 'gu-plinth', slot: 'stage', name: 'Display stage', blurb: 'Your spotlight ride stands on a lit stage.', unlock: at(28, 3500, streak(14)) },
  { id: 'gu-lift', slot: 'stage', name: 'Two-post lift', blurb: 'Yellow lift posts on both sides of your ride.', unlock: at(16, 1600) },
  { id: 'gu-turntable', slot: 'stage', name: 'Turntable', blurb: 'A round stage with a lit edge, like at a car show. 30-day streak.', unlock: at(38, 5000, streak(30)) },
  // neon
  { id: 'gu-neon', slot: 'neon', name: 'Neon strip', blurb: 'A pink glowing line along the wall and on the floor.', unlock: at(22, 2200) },
  { id: 'gu-neonice', slot: 'neon', name: 'Ice neon', blurb: 'The same strip in cool ice blue.', unlock: at(24, 2400) },
];

export function garageUpgradesOf(world: WorldState): Set<string> {
  return new Set(GARAGE_UPGRADES.filter((g) => g.id in world.paid).map((g) => g.id));
}

export const upgradeOf = (id: string) => GARAGE_UPGRADES.find((u) => u.id === id);

/** Does this decoration have a spot in this place? */
export function fitsGarage(env: string, id: string): boolean {
  const u = upgradeOf(id);
  return !!u && (ENV_SLOTS[env] ?? ENV_SLOTS['gx-lockup']).includes(u.slot);
}

/**
 * The decorations showing in a place: one per slot. Your pick for the slot when you made one
 * ('none' = keep it empty), otherwise the most valuable one you own, so saves from before slots
 * keep every upgrade they bought (none of the old six shared a slot).
 */
export function garageDecorOf(world: WorldState, env = garageEnvOf(world).id, preview?: string): Set<string> {
  const owned = garageUpgradesOf(world);
  const on = new Set<string>();
  const pv = preview ? upgradeOf(preview) : undefined;
  for (const slot of ENV_SLOTS[env] ?? ENV_SLOTS['gx-lockup']) {
    if (pv?.slot === slot) {
      on.add(pv.id);
      continue;
    }
    const pick = world.garageDecor?.[slot];
    if (pick === 'none') continue;
    if (pick && owned.has(pick) && upgradeOf(pick)?.slot === slot) {
      on.add(pick);
      continue;
    }
    const best = GARAGE_UPGRADES.filter((u) => u.slot === slot && owned.has(u.id)).sort((a, b) => b.unlock.coins - a.unlock.coins)[0];
    if (best) on.add(best.id);
  }
  return on;
}

/**
 * What the fitted parts do to a car's numbers. Small, believable changes: a body kit adds power,
 * a wing helps it launch, lowering it makes it a little faster at the top.
 */
export function tunedStats(v: Vehicle, parts: Partial<CarMods>): { hp: number; zeroTo100: number; top: number } | null {
  if (!v.stats) return null;
  const kit = { stock: 0, sport: 0.06, rally: 0.08, wide: 0.12 }[parts.kit ?? 'stock'] ?? 0;
  const wing = { none: 0, lip: 0.01, duck: 0.02, wing: 0.035, gt: 0.05 }[parts.spoiler ?? 'none'] ?? 0;
  const stance = { stock: 0, low: 0.02, slammed: 0.03, lifted: -0.03 }[parts.stance ?? 'stock'] ?? 0;
  const aero = parts.rim === 'aero' || parts.rim === 'turbine' ? 0.015 : 0;
  const hp = Math.round(v.stats.hp * (1 + kit));
  const zeroTo100 = Math.max(1.9, Math.round(v.stats.zeroTo100 * (1 - kit * 0.6 - wing) * 10) / 10);
  const top = Math.round(v.stats.top * (1 + kit * 0.3 + stance + aero - wing * 0.2));
  return { hp, zeroTo100, top };
}

/* ---------------------------------------------------------------- collection counts (overhaul stage 5) */

export interface CollectionCount {
  id: 'homes' | 'vehicles' | 'decor' | 'collectibles' | 'event';
  label: string;
  owned: number;
  total: number;
}

/**
 * What you own out of everything there is, for the World summary.
 * Decor counts real objects only (paints and floors come with homes, "nothing" options aren't items).
 * Limited event items are counted on their own line, and only while the event runs or once you own one.
 */
export function collectionCounts(world: WorldState, d?: Date): CollectionCount[] {
  const ev = activeEvent(d);
  const objects = DECOR.filter((i) => i.model !== 'none' && i.slot !== 'wall' && i.slot !== 'floor');
  const regular = objects.filter((i) => !i.unlock.event && i.slot !== 'collectible');
  const collectibles = objects.filter((i) => !i.unlock.event && i.slot === 'collectible');
  const limited = objects.filter((i) => i.unlock.event);
  const out: CollectionCount[] = [
    { id: 'homes', label: 'Homes', owned: PROPERTIES.filter((p) => owns(world, p.id)).length, total: PROPERTIES.length },
    { id: 'vehicles', label: 'Vehicles', owned: ownedVehicles(world).length, total: VEHICLES.length },
    { id: 'decor', label: 'Decor', owned: regular.filter((i) => ownsDecor(world, i)).length, total: regular.length },
    { id: 'collectibles', label: 'Collectibles', owned: collectibles.filter((i) => ownsDecor(world, i)).length, total: collectibles.length },
  ];
  const evItems = ev ? limited.filter((i) => i.unlock.event === ev.id) : limited;
  const evOwned = evItems.filter((i) => owns(world, i.id)).length;
  if (ev || evOwned > 0) out.push({ id: 'event', label: ev ? ev.name : 'Limited', owned: evOwned, total: evItems.length });
  return out;
}
