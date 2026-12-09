import type { AvatarSlot, Character } from '../lib/types';

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';

/** How an item is obtained. Chest items are the best ones: they can only be won. */
export type Unlock =
  | { kind: 'free' }
  /** `paid` is the old price: items bought before prices changed keep costing what was paid. */
  | { kind: 'shop'; cost: number; paid?: number }
  | { kind: 'level'; level: number }
  | { kind: 'streak'; days: number }
  | { kind: 'chest' }
  /** Only from the daily box, at a very small chance. */
  | { kind: 'box' }
  /** Only by inviting a friend who sticks around for 3 days (B6), or being invited. */
  | { kind: 'invite' }
  /** Only from Daily 5 quiz streaks (lib/quizRewards.ts): this many quiz days in a row. */
  | { kind: 'quiz'; days: number };

export interface AvatarItem {
  id: string;
  slot: AvatarSlot;
  name: string;
  rarity: Rarity;
  unlock: Unlock;
  /** Drawing style for the renderer (e.g. 'hoodie', 'crown'). */
  style: string;
  /** Main / accent colours used by the drawing. */
  c1?: string;
  c2?: string;
}

const free = { kind: 'free' } as const;
// Prices scale with rarity: common things are cheap, rare things take saving up for.
const shop = (cost: number, paid?: number) => ({ kind: 'shop', cost, paid }) as const;
const level = (l: number) => ({ kind: 'level', level: l }) as const;
const streak = (days: number) => ({ kind: 'streak', days }) as const;
const chest = { kind: 'chest' } as const;
const box = { kind: 'box' } as const;

export const AVATAR_ITEMS: AvatarItem[] = [
  // Skin
  { id: 'skin-1', slot: 'skin', name: 'Porcelain', rarity: 'common', unlock: free, style: 'skin', c1: '#fde2cc' },
  { id: 'skin-2', slot: 'skin', name: 'Peach', rarity: 'common', unlock: free, style: 'skin', c1: '#f6c9a0' },
  { id: 'skin-3', slot: 'skin', name: 'Honey', rarity: 'common', unlock: free, style: 'skin', c1: '#e3a873' },
  { id: 'skin-4', slot: 'skin', name: 'Caramel', rarity: 'common', unlock: free, style: 'skin', c1: '#c68652' },
  { id: 'skin-5', slot: 'skin', name: 'Mocha', rarity: 'common', unlock: free, style: 'skin', c1: '#94613a' },
  { id: 'skin-6', slot: 'skin', name: 'Espresso', rarity: 'common', unlock: free, style: 'skin', c1: '#5e3b24' },
  { id: 'skin-frost', slot: 'skin', name: 'Frost', rarity: 'rare', unlock: shop(560, 350), style: 'skin', c1: '#bfe3ff' },
  { id: 'skin-alien', slot: 'skin', name: 'Alien', rarity: 'epic', unlock: chest, style: 'skin', c1: '#9be59b' },
  { id: 'skin-gold', slot: 'skin', name: 'Golden', rarity: 'legendary', unlock: chest, style: 'skin', c1: '#f5c542' },
  { id: 'skin-lavender', slot: 'skin', name: 'Lavender', rarity: 'rare', unlock: shop(600), style: 'skin', c1: '#cdb9ef' },

  // Faces & expressions
  { id: 'exp-happy', slot: 'expression', name: 'Happy', rarity: 'common', unlock: free, style: 'happy' },
  { id: 'exp-mood', slot: 'expression', name: 'Match my mood', rarity: 'common', unlock: free, style: 'mood' },
  { id: 'exp-grin', slot: 'expression', name: 'Big grin', rarity: 'common', unlock: free, style: 'grin' },
  { id: 'exp-calm', slot: 'expression', name: 'Calm', rarity: 'common', unlock: free, style: 'calm' },
  { id: 'exp-sad', slot: 'expression', name: 'Sad', rarity: 'common', unlock: free, style: 'sad' },
  { id: 'exp-angry', slot: 'expression', name: 'Angry', rarity: 'common', unlock: free, style: 'angry' },
  { id: 'exp-surprised', slot: 'expression', name: 'Surprised', rarity: 'common', unlock: free, style: 'surprised' },
  { id: 'exp-sleepy', slot: 'expression', name: 'Sleepy', rarity: 'common', unlock: free, style: 'sleepy' },
  { id: 'exp-wink', slot: 'expression', name: 'Wink', rarity: 'common', unlock: free, style: 'wink' },
  { id: 'exp-laugh', slot: 'expression', name: 'Laughing', rarity: 'common', unlock: shop(60, 120), style: 'laugh' },
  { id: 'exp-smirk', slot: 'expression', name: 'Cool smirk', rarity: 'rare', unlock: shop(290, 180), style: 'smirk' },
  { id: 'exp-determined', slot: 'expression', name: 'Determined', rarity: 'rare', unlock: level(4), style: 'determined' },
  { id: 'exp-starstruck', slot: 'expression', name: 'Star-struck', rarity: 'rare', unlock: chest, style: 'starstruck' },
  { id: 'exp-love', slot: 'expression', name: 'Heart eyes', rarity: 'rare', unlock: chest, style: 'love' },
  { id: 'exp-dizzy', slot: 'expression', name: 'Dizzy', rarity: 'rare', unlock: chest, style: 'dizzy' },
  { id: 'exp-cat', slot: 'expression', name: 'Cat face', rarity: 'epic', unlock: chest, style: 'cat' },
  { id: 'exp-robot', slot: 'expression', name: 'Robot eyes', rarity: 'epic', unlock: chest, style: 'robot' },
  { id: 'exp-fire', slot: 'expression', name: 'Fire eyes', rarity: 'legendary', unlock: streak(21), style: 'fire' },
  { id: 'exp-sideeye', slot: 'expression', name: 'Side-eye', rarity: 'common', unlock: free, style: 'sideeye' },
  { id: 'exp-bruh', slot: 'expression', name: 'Bruh', rarity: 'common', unlock: free, style: 'bruh' },
  { id: 'exp-nerd', slot: 'expression', name: 'Nerd', rarity: 'common', unlock: shop(50, 100), style: 'nerd' },
  { id: 'exp-unbothered', slot: 'expression', name: 'Unbothered', rarity: 'common', unlock: shop(60, 120), style: 'unbothered' },
  { id: 'exp-sigma', slot: 'expression', name: 'Sigma', rarity: 'rare', unlock: shop(400, 250), style: 'sigma' },
  { id: 'exp-pleading', slot: 'expression', name: 'Pleading', rarity: 'rare', unlock: shop(350, 220), style: 'pleading' },
  { id: 'exp-rizz', slot: 'expression', name: 'Rizz', rarity: 'rare', unlock: chest, style: 'rizz' },
  { id: 'exp-crylaugh', slot: 'expression', name: 'Crying laughing', rarity: 'rare', unlock: chest, style: 'crylaugh' },
  { id: 'exp-dead', slot: 'expression', name: "I'm dead", rarity: 'epic', unlock: chest, style: 'dead' },
  { id: 'exp-main', slot: 'expression', name: 'Main character', rarity: 'epic', unlock: level(15), style: 'maincharacter' },
  { id: 'exp-silly', slot: 'expression', name: 'Silly', rarity: 'common', unlock: free, style: 'silly' },
  { id: 'exp-sparkle', slot: 'expression', name: 'Sparkle eyes', rarity: 'rare', unlock: shop(300, 200), style: 'sparkle' },
  { id: 'exp-lockedin', slot: 'expression', name: 'Locked in', rarity: 'rare', unlock: shop(300), style: 'lockedin' },

  // Hair styles
  { id: 'hair-twists', slot: 'hair', name: 'Twists', rarity: 'common', unlock: free, style: 'twists' },
  { id: 'hair-dreads', slot: 'hair', name: 'Dreadlocks', rarity: 'rare', unlock: shop(240), style: 'dreads' },
  { id: 'hair-longdreads', slot: 'hair', name: 'Long dreads', rarity: 'epic', unlock: chest, style: 'longdreads' },
  { id: 'hair-mullet', slot: 'hair', name: 'Mullet', rarity: 'rare', unlock: chest, style: 'mullet' },
  { id: 'hair-frosted', slot: 'hair', name: 'Frosted tips', rarity: 'rare', unlock: shop(320, 200), style: 'frosted' },
  { id: 'hair-spacebuns', slot: 'hair', name: 'Space buns', rarity: 'common', unlock: shop(60, 120), style: 'spacebuns' },
  { id: 'hair-curtains', slot: 'hair', name: 'Curtains', rarity: 'common', unlock: free, style: 'curtains' },
  { id: 'hair-wolfcut', slot: 'hair', name: 'Wolf cut', rarity: 'rare', unlock: shop(320), style: 'wolfcut' },
  { id: 'hair-clips', slot: 'hair', name: 'Butterfly clips', rarity: 'rare', unlock: shop(350, 220), style: 'clips' },
  { id: 'hair-short', slot: 'hair', name: 'Classic', rarity: 'common', unlock: free, style: 'short' },
  { id: 'hair-buzz', slot: 'hair', name: 'Buzz cut', rarity: 'common', unlock: free, style: 'buzz' },
  { id: 'hair-long', slot: 'hair', name: 'Long', rarity: 'common', unlock: free, style: 'long' },
  { id: 'hair-curly', slot: 'hair', name: 'Curls', rarity: 'common', unlock: free, style: 'curly' },
  { id: 'hair-ponytail', slot: 'hair', name: 'Ponytail', rarity: 'common', unlock: free, style: 'ponytail' },
  { id: 'hair-bald', slot: 'hair', name: 'Clean', rarity: 'common', unlock: free, style: 'bald' },
  { id: 'hair-bun', slot: 'hair', name: 'Top bun', rarity: 'common', unlock: shop(60, 120), style: 'bun' },
  { id: 'hair-spiky', slot: 'hair', name: 'Spiky', rarity: 'rare', unlock: shop(320, 200), style: 'spiky' },
  { id: 'hair-afro', slot: 'hair', name: 'Afro', rarity: 'rare', unlock: shop(320, 200), style: 'afro' },
  { id: 'hair-mohawk', slot: 'hair', name: 'Mohawk', rarity: 'epic', unlock: chest, style: 'mohawk' },
  { id: 'hair-quiff', slot: 'hair', name: 'Quiff', rarity: 'common', unlock: free, style: 'quiff' },
  { id: 'hair-bob', slot: 'hair', name: 'Bob', rarity: 'common', unlock: free, style: 'bob' },
  { id: 'hair-pigtails', slot: 'hair', name: 'Pigtails', rarity: 'common', unlock: shop(60, 120), style: 'pigtails' },
  { id: 'hair-braids', slot: 'hair', name: 'Braids', rarity: 'rare', unlock: shop(350, 220), style: 'braids' },
  { id: 'hair-messy', slot: 'hair', name: 'Messy', rarity: 'rare', unlock: chest, style: 'messy' },

  // Hair colours
  { id: 'hc-black', slot: 'hairColor', name: 'Black', rarity: 'common', unlock: free, style: 'color', c1: '#2a211c' },
  { id: 'hc-chrome', slot: 'hairColor', name: 'Chrome', rarity: 'rare', unlock: chest, style: 'color', c1: '#c7d2fe' },
  { id: 'hc-brown', slot: 'hairColor', name: 'Brown', rarity: 'common', unlock: free, style: 'color', c1: '#6b4429' },
  { id: 'hc-blonde', slot: 'hairColor', name: 'Blonde', rarity: 'common', unlock: free, style: 'color', c1: '#e6c27a' },
  { id: 'hc-ginger', slot: 'hairColor', name: 'Ginger', rarity: 'common', unlock: free, style: 'color', c1: '#c2552b' },
  { id: 'hc-silver', slot: 'hairColor', name: 'Silver', rarity: 'rare', unlock: shop(240, 150), style: 'color', c1: '#d6dbe3' },
  { id: 'hc-blue', slot: 'hairColor', name: 'Electric blue', rarity: 'rare', unlock: chest, style: 'color', c1: '#3b82f6' },
  { id: 'hc-pink', slot: 'hairColor', name: 'Bubblegum', rarity: 'rare', unlock: chest, style: 'color', c1: '#f472b6' },
  { id: 'hc-mint', slot: 'hairColor', name: 'Mint', rarity: 'epic', unlock: chest, style: 'color', c1: '#5eead4' },
  { id: 'hc-red', slot: 'hairColor', name: 'Cherry red', rarity: 'rare', unlock: shop(240, 150), style: 'color', c1: '#dc2626' },
  { id: 'hc-purple', slot: 'hairColor', name: 'Purple', rarity: 'rare', unlock: chest, style: 'color', c1: '#8b5cf6' },
  { id: 'hc-snow', slot: 'hairColor', name: 'Snow', rarity: 'epic', unlock: chest, style: 'color', c1: '#f8fafc' },
  { id: 'hc-streak', slot: 'hairColor', name: 'Electric streaks', rarity: 'epic', unlock: shop(900), style: 'color', c1: '#1f1b2e', c2: '#38bdf8' },

  // Outfits
  { id: 'out-smiley', slot: 'outfit', name: 'Smiley tee', rarity: 'common', unlock: free, style: 'graphic', c1: '#e8dcc6', c2: '#c9b99c' },
  { id: 'out-67', slot: 'outfit', name: '67 tee', rarity: 'rare', unlock: shop(167), style: 'num67', c1: '#f8fafc', c2: '#111827' },
  { id: 'out-67-gold', slot: 'outfit', name: 'Golden 67 jersey', rarity: 'legendary', unlock: chest, style: 'num67', c1: '#111827', c2: '#facc15' },
  { id: 'out-rasta', slot: 'outfit', name: 'Island stripes tee', rarity: 'rare', unlock: shop(220), style: 'rasta', c1: '#16a34a', c2: '#facc15' },
  { id: 'out-ducktee', slot: 'outfit', name: 'Rubber duck tee', rarity: 'common', unlock: shop(80), style: 'duck', c1: '#38bdf8', c2: '#facc15' },
  { id: 'out-pizza', slot: 'outfit', name: 'Pizza slice tee', rarity: 'rare', unlock: chest, style: 'pizza', c1: '#1f2937', c2: '#f59e0b' },
  { id: 'out-babytee', slot: 'outfit', name: 'Star baby tee', rarity: 'common', unlock: shop(60, 120), style: 'babytee', c1: '#f9a8d4', c2: '#ec4899' },
  { id: 'out-chromepuffer', slot: 'outfit', name: 'Chrome puffer', rarity: 'epic', unlock: chest, style: 'chromepuffer' },
  { id: 'out-meshjersey', slot: 'outfit', name: 'Mesh jersey', rarity: 'rare', unlock: shop(350, 220), style: 'meshjersey', c1: '#1d4ed8', c2: '#f8fafc' },
  { id: 'out-chaintee', slot: 'outfit', name: 'Chain tee', rarity: 'common', unlock: shop(75, 150), style: 'chaintee', c1: '#111827', c2: '#374151' },
  { id: 'out-tee', slot: 'outfit', name: 'White tee', rarity: 'common', unlock: free, style: 'tee', c1: '#f1f5f9', c2: '#cbd5e1' },
  { id: 'out-hoodie-gray', slot: 'outfit', name: 'Gray hoodie', rarity: 'common', unlock: free, style: 'hoodie', c1: '#64748b', c2: '#475569' },
  { id: 'out-hoodie-violet', slot: 'outfit', name: 'Violet hoodie', rarity: 'common', unlock: shop(50, 100), style: 'hoodie', c1: '#7c3aed', c2: '#5b21b6' },
  { id: 'out-bomber', slot: 'outfit', name: 'Bomber jacket', rarity: 'common', unlock: shop(75, 150), style: 'bomber', c1: '#3f6212', c2: '#f97316' },
  { id: 'out-track', slot: 'outfit', name: 'Tracksuit', rarity: 'rare', unlock: shop(350, 220), style: 'track', c1: '#dc2626', c2: '#ffffff' },
  { id: 'out-jersey', slot: 'outfit', name: 'Champion jersey', rarity: 'rare', unlock: level(5), style: 'jersey', c1: '#facc15', c2: '#1e3a8a' },
  { id: 'out-ninja', slot: 'outfit', name: 'Shadow gi', rarity: 'rare', unlock: chest, style: 'ninja', c1: '#1f2937', c2: '#b91c1c' },
  { id: 'out-suit', slot: 'outfit', name: 'Sharp suit', rarity: 'epic', unlock: shop(990, 450), style: 'suit', c1: '#1e293b', c2: '#e11d48' },
  { id: 'out-space', slot: 'outfit', name: 'Astronaut', rarity: 'epic', unlock: chest, style: 'space', c1: '#f8fafc', c2: '#94a3b8' },
  { id: 'out-armor', slot: 'outfit', name: 'Knight armor', rarity: 'epic', unlock: streak(14), style: 'armor', c1: '#cbd5e1', c2: '#64748b' },
  { id: 'out-flame', slot: 'outfit', name: 'Inferno hoodie', rarity: 'legendary', unlock: chest, style: 'flame', c1: '#ea580c', c2: '#7f1d1d' },
  { id: 'out-robe', slot: 'outfit', name: 'Royal robe', rarity: 'legendary', unlock: level(20), style: 'robe', c1: '#b91c1c', c2: '#facc15' },
  { id: 'out-denim', slot: 'outfit', name: 'Denim jacket', rarity: 'common', unlock: free, style: 'denim', c1: '#3b6ea8', c2: '#f1f5f9' },
  { id: 'out-stripes', slot: 'outfit', name: 'Striped sweater', rarity: 'common', unlock: free, style: 'stripes', c1: '#1e3a8a', c2: '#f8fafc' },
  { id: 'out-flannel', slot: 'outfit', name: 'Flannel shirt', rarity: 'common', unlock: shop(60, 120), style: 'flannel', c1: '#b91c1c', c2: '#1f2937' },
  { id: 'out-overalls', slot: 'outfit', name: 'Overalls', rarity: 'common', unlock: shop(70, 140), style: 'overalls', c1: '#2563eb', c2: '#facc15' },
  { id: 'out-chef', slot: 'outfit', name: 'Chef jacket', rarity: 'common', unlock: shop(70, 140), style: 'chef', c1: '#f8fafc', c2: '#dc2626' },
  { id: 'out-puffer', slot: 'outfit', name: 'Puffer jacket', rarity: 'rare', unlock: shop(380, 240), style: 'puffer', c1: '#0f766e', c2: '#134e4a' },
  { id: 'out-varsity', slot: 'outfit', name: 'Varsity jacket', rarity: 'rare', unlock: level(3), style: 'varsity', c1: '#7f1d1d', c2: '#f8fafc' },
  { id: 'out-leather', slot: 'outfit', name: 'Leather jacket', rarity: 'rare', unlock: shop(510, 320), style: 'leather', c1: '#18181b', c2: '#a1a1aa' },
  { id: 'out-lab', slot: 'outfit', name: 'Lab coat', rarity: 'rare', unlock: level(7), style: 'lab', c1: '#f8fafc', c2: '#60a5fa' },
  { id: 'out-hawaii', slot: 'outfit', name: 'Hawaiian shirt', rarity: 'rare', unlock: chest, style: 'hawaii', c1: '#0d9488', c2: '#fde047' },
  { id: 'out-hero', slot: 'outfit', name: 'Superhero suit', rarity: 'epic', unlock: chest, style: 'hero', c1: '#1d4ed8', c2: '#dc2626' },
  { id: 'out-pirate', slot: 'outfit', name: 'Pirate coat', rarity: 'epic', unlock: chest, style: 'pirate', c1: '#7f1d1d', c2: '#facc15' },
  { id: 'out-galaxy', slot: 'outfit', name: 'Galaxy hoodie', rarity: 'legendary', unlock: chest, style: 'galaxyhoodie', c1: '#312e81', c2: '#a855f7' },
  { id: 'out-dragon', slot: 'outfit', name: 'Dragon scale armor', rarity: 'legendary', unlock: streak(60), style: 'dragonarmor', c1: '#7f1d1d', c2: '#facc15' },

  // 2026-12-02 style drop: more outfits for every budget. Common = cheap basics, rare = saving up,
  // epic = a real goal, legendary = the long grind (only a few, and they look it).
  { id: 'out-tank-white', slot: 'outfit', name: 'White tank top', rarity: 'common', unlock: shop(60), style: 'tank', c1: '#f1f5f9', c2: '#cbd5e1' },
  { id: 'out-tank-black', slot: 'outfit', name: 'Gym tank', rarity: 'common', unlock: shop(70), style: 'tank', c1: '#1f2937', c2: '#ef4444' },
  { id: 'out-polo-navy', slot: 'outfit', name: 'Navy polo', rarity: 'common', unlock: shop(80), style: 'polo', c1: '#1e3a8a', c2: '#f8fafc' },
  { id: 'out-polo-mint', slot: 'outfit', name: 'Mint polo', rarity: 'common', unlock: shop(80), style: 'polo', c1: '#6ee7b7', c2: '#065f46' },
  { id: 'out-hoodie-black', slot: 'outfit', name: 'Black hoodie', rarity: 'common', unlock: shop(90), style: 'hoodie', c1: '#27272a', c2: '#18181b' },
  { id: 'out-hoodie-red', slot: 'outfit', name: 'Red hoodie', rarity: 'common', unlock: shop(90), style: 'hoodie', c1: '#dc2626', c2: '#991b1b' },
  { id: 'out-hoodie-sky', slot: 'outfit', name: 'Sky hoodie', rarity: 'common', unlock: shop(90), style: 'hoodie', c1: '#38bdf8', c2: '#0369a1' },
  { id: 'out-tee-black', slot: 'outfit', name: 'Black tee', rarity: 'common', unlock: shop(50), style: 'tee', c1: '#1f2937', c2: '#111827' },
  { id: 'out-tee-orange', slot: 'outfit', name: 'Orange tee', rarity: 'common', unlock: shop(50), style: 'tee', c1: '#f97316', c2: '#c2410c' },
  { id: 'out-raincoat', slot: 'outfit', name: 'Raincoat', rarity: 'common', unlock: shop(110), style: 'raincoat', c1: '#facc15', c2: '#a16207' },
  { id: 'out-cardigan', slot: 'outfit', name: 'Cozy cardigan', rarity: 'common', unlock: shop(100), style: 'cardigan', c1: '#a16207', c2: '#fde68a' },
  { id: 'out-bball', slot: 'outfit', name: 'Hoops jersey', rarity: 'rare', unlock: shop(300), style: 'bball', c1: '#7c3aed', c2: '#facc15' },
  { id: 'out-kit', slot: 'outfit', name: 'Football kit', rarity: 'rare', unlock: shop(320), style: 'kit', c1: '#16a34a', c2: '#f8fafc' },
  { id: 'out-camo', slot: 'outfit', name: 'Camo jacket', rarity: 'rare', unlock: shop(360), style: 'camo', c1: '#4d5d3a', c2: '#2f3a22' },
  { id: 'out-ski', slot: 'outfit', name: 'Ski jacket', rarity: 'rare', unlock: shop(420), style: 'ski', c1: '#e11d48', c2: '#1e293b' },
  { id: 'out-tux', slot: 'outfit', name: 'Tuxedo', rarity: 'rare', unlock: shop(480), style: 'tux', c1: '#111827', c2: '#dc2626' },
  { id: 'out-puffer-pink', slot: 'outfit', name: 'Candy puffer', rarity: 'rare', unlock: shop(400), style: 'puffer', c1: '#f472b6', c2: '#be185d' },
  { id: 'out-varsity-blue', slot: 'outfit', name: 'Blue varsity', rarity: 'rare', unlock: shop(380), style: 'varsity', c1: '#1d4ed8', c2: '#facc15' },
  { id: 'out-racer', slot: 'outfit', name: 'Racing suit', rarity: 'epic', unlock: shop(1100), style: 'racer', c1: '#0ea5e9', c2: '#f8fafc' },
  { id: 'out-samurai', slot: 'outfit', name: 'Samurai armor', rarity: 'epic', unlock: shop(1300), style: 'samurai', c1: '#991b1b', c2: '#1f2937' },
  { id: 'out-wizard', slot: 'outfit', name: 'Star wizard robe', rarity: 'epic', unlock: shop(1250), style: 'wizardrobe', c1: '#4c1d95', c2: '#facc15' },
  { id: 'out-neonjacket', slot: 'outfit', name: 'Neon night jacket', rarity: 'epic', unlock: chest, style: 'neonjacket', c1: '#0f172a', c2: '#22d3ee' },
  { id: 'out-mecha', slot: 'outfit', name: 'Mecha suit', rarity: 'legendary', unlock: shop(5000), style: 'mecha', c1: '#cbd5e1', c2: '#22d3ee' },
  { id: 'out-goldtux', slot: 'outfit', name: 'Golden tux', rarity: 'legendary', unlock: shop(4000), style: 'goldtux', c1: '#eab308', c2: '#111827' },
  { id: 'out-comet', slot: 'outfit', name: 'Comet cape', rarity: 'legendary', unlock: chest, style: 'comet', c1: '#4338ca', c2: '#38bdf8' },
  { id: 'out-trench', slot: 'outfit', name: 'Trench coat', rarity: 'epic', unlock: shop(1100), style: 'trench', c1: '#b08d57', c2: '#6b4f2a' },

  // Headwear
  { id: 'hw-none', slot: 'headwear', name: 'None', rarity: 'common', unlock: free, style: 'none' },
  { id: 'hw-trucker', slot: 'headwear', name: 'Trucker cap', rarity: 'common', unlock: shop(50, 100), style: 'trucker', c1: '#ec4899', c2: '#f9a8d4' },
  { id: 'hw-bandana', slot: 'headwear', name: 'Bandana', rarity: 'common', unlock: shop(45, 90), style: 'bandana', c1: '#1d4ed8' },
  { id: 'hw-butterflies', slot: 'headwear', name: 'Butterfly clips', rarity: 'rare', unlock: chest, style: 'butterflies' },
  { id: 'hw-sportvisor', slot: 'headwear', name: 'Sport visor', rarity: 'common', unlock: shop(40, 80), style: 'sportvisor', c1: '#f8fafc', c2: '#a855f7' },
  { id: 'hw-headband', slot: 'headwear', name: 'Sweatband', rarity: 'common', unlock: free, style: 'headband', c1: '#ef4444' },
  { id: 'hw-cap', slot: 'headwear', name: 'Cap', rarity: 'common', unlock: shop(40, 80), style: 'cap', c1: '#2563eb', c2: '#1e40af' },
  { id: 'hw-rasta', slot: 'headwear', name: 'Island tam', rarity: 'rare', unlock: shop(200), style: 'tam' },
  { id: 'hw-duck', slot: 'headwear', name: 'Rubber duck hat', rarity: 'epic', unlock: chest, style: 'duck' },
  { id: 'hw-beanie', slot: 'headwear', name: 'Beanie', rarity: 'common', unlock: shop(50, 100), style: 'beanie', c1: '#f59e0b', c2: '#b45309' },
  { id: 'hw-headphones', slot: 'headwear', name: 'Headphones', rarity: 'rare', unlock: shop(350, 220), style: 'headphones', c1: '#111827', c2: '#22d3ee' },
  { id: 'hw-flowers', slot: 'headwear', name: 'Flower crown', rarity: 'rare', unlock: shop(420, 260), style: 'flowers' },
  { id: 'hw-catears', slot: 'headwear', name: 'Cat ears', rarity: 'rare', unlock: chest, style: 'catears', c1: '#334155' },
  { id: 'hw-viking', slot: 'headwear', name: 'Viking helm', rarity: 'epic', unlock: level(10), style: 'viking' },
  { id: 'hw-wizard', slot: 'headwear', name: 'Wizard hat', rarity: 'epic', unlock: chest, style: 'wizard', c1: '#4c1d95', c2: '#fde047' },
  { id: 'hw-squadcap', slot: 'headwear', name: 'Squad cap', rarity: 'epic', unlock: { kind: 'invite' }, style: 'cap', c1: '#7c3aed', c2: '#facc15' },
  { id: 'hw-crown', slot: 'headwear', name: 'Crown', rarity: 'legendary', unlock: streak(30), style: 'crown' },
  { id: 'hw-halo', slot: 'headwear', name: 'Halo', rarity: 'legendary', unlock: chest, style: 'halo' },
  { id: 'hw-party', slot: 'headwear', name: 'Party hat', rarity: 'common', unlock: free, style: 'party', c1: '#ec4899', c2: '#facc15' },
  { id: 'hw-bucket', slot: 'headwear', name: 'Bucket hat', rarity: 'common', unlock: shop(45, 90), style: 'bucket', c1: '#a3e635', c2: '#65a30d' },
  { id: 'hw-beret', slot: 'headwear', name: 'Beret', rarity: 'common', unlock: shop(45, 90), style: 'beret', c1: '#be123c' },
  { id: 'hw-chef', slot: 'headwear', name: 'Chef hat', rarity: 'common', unlock: shop(50, 100), style: 'chefhat' },
  { id: 'hw-cowboy', slot: 'headwear', name: 'Cowboy hat', rarity: 'rare', unlock: shop(380, 240), style: 'cowboy', c1: '#a16207', c2: '#713f12' },
  { id: 'hw-tophat', slot: 'headwear', name: 'Top hat', rarity: 'rare', unlock: level(6), style: 'tophat', c1: '#111827', c2: '#dc2626' },
  { id: 'hw-propeller', slot: 'headwear', name: 'Propeller cap', rarity: 'rare', unlock: chest, style: 'propeller' },
  { id: 'hw-bunny', slot: 'headwear', name: 'Bunny ears', rarity: 'rare', unlock: chest, style: 'bunny', c1: '#f8fafc' },
  { id: 'hw-pirate', slot: 'headwear', name: 'Pirate hat', rarity: 'epic', unlock: chest, style: 'piratehat' },
  { id: 'hw-devil', slot: 'headwear', name: 'Devil horns', rarity: 'epic', unlock: chest, style: 'devil' },

  { id: 'hw-snapback', slot: 'headwear', name: 'Backwards cap', rarity: 'common', unlock: shop(50), style: 'snapback', c1: '#111827', c2: '#ef4444' },
  { id: 'hw-hardhat', slot: 'headwear', name: 'Hard hat', rarity: 'common', unlock: shop(60), style: 'hardhat', c1: '#facc15', c2: '#ca8a04' },
  { id: 'hw-beanie-pink', slot: 'headwear', name: 'Pink beanie', rarity: 'common', unlock: shop(50), style: 'beanie', c1: '#f472b6', c2: '#be185d' },
  { id: 'hw-beanie-navy', slot: 'headwear', name: 'Navy beanie', rarity: 'common', unlock: shop(50), style: 'beanie', c1: '#1e3a8a', c2: '#172554' },
  { id: 'hw-cap-red', slot: 'headwear', name: 'Red cap', rarity: 'common', unlock: shop(40), style: 'cap', c1: '#dc2626', c2: '#991b1b' },
  { id: 'hw-earmuffs', slot: 'headwear', name: 'Earmuffs', rarity: 'common', unlock: shop(70), style: 'earmuffs', c1: '#f8fafc', c2: '#94a3b8' },
  { id: 'hw-gradcap', slot: 'headwear', name: 'Graduation cap', rarity: 'rare', unlock: shop(350), style: 'gradcap' },
  { id: 'hw-antennae', slot: 'headwear', name: 'Alien antennae', rarity: 'rare', unlock: shop(300), style: 'antennae' },
  { id: 'hw-kabuto', slot: 'headwear', name: 'Samurai helmet', rarity: 'epic', unlock: shop(1200), style: 'kabuto', c1: '#991b1b', c2: '#1f2937' },
  { id: 'hw-suncrown', slot: 'headwear', name: 'Sun crown', rarity: 'legendary', unlock: shop(4500), style: 'suncrown' },
  { id: 'hw-aviator', slot: 'headwear', name: 'Pilot cap', rarity: 'rare', unlock: shop(380), style: 'aviator', c1: '#7c4a2d', c2: '#4a2c1a' },
  { id: 'hw-laurel', slot: 'headwear', name: 'Golden laurel', rarity: 'epic', unlock: level(30), style: 'laurel' },

  // Eyewear
  // Hands: gloves, watches and wristbands
  { id: 'hands-none', slot: 'hands', name: 'None', rarity: 'common', unlock: free, style: 'none' },
  { id: 'hands-sweatband', slot: 'hands', name: 'Sweatbands', rarity: 'common', unlock: shop(40), style: 'bands', c1: '#f8fafc', c2: '#ef4444' },
  { id: 'hands-bracelet', slot: 'hands', name: 'Bead bracelet', rarity: 'common', unlock: shop(50), style: 'bracelet', c1: '#f472b6', c2: '#38bdf8' },
  { id: 'hands-watch', slot: 'hands', name: 'Sport watch', rarity: 'common', unlock: shop(70), style: 'watch', c1: '#111827', c2: '#22d3ee' },
  { id: 'hands-goldwatch', slot: 'hands', name: 'Gold watch', rarity: 'epic', unlock: chest, style: 'watch', c1: '#facc15', c2: '#fff7d6' },
  { id: 'hands-smartwatch', slot: 'hands', name: 'Smartwatch', rarity: 'rare', unlock: shop(260), style: 'watch', c1: '#334155', c2: '#a3e635' },
  { id: 'hands-gloves', slot: 'hands', name: 'Winter gloves', rarity: 'common', unlock: shop(60), style: 'gloves', c1: '#dc2626', c2: '#f8fafc' },
  { id: 'hands-boxing', slot: 'hands', name: 'Boxing gloves', rarity: 'rare', unlock: chest, style: 'boxing', c1: '#dc2626', c2: '#fef2f2' },
  { id: 'hands-goalie', slot: 'hands', name: 'Goalie gloves', rarity: 'rare', unlock: shop(240), style: 'gloves', c1: '#a3e635', c2: '#111827' },
  { id: 'hands-gaming', slot: 'hands', name: 'Gaming gloves', rarity: 'epic', unlock: chest, style: 'gloves', c1: '#111827', c2: '#a855f7' },
  { id: 'hands-gloves-navy', slot: 'hands', name: 'Navy gloves', rarity: 'common', unlock: shop(60), style: 'gloves', c1: '#1e3a8a', c2: '#93c5fd' },
  { id: 'hands-gloves-pink', slot: 'hands', name: 'Bubblegum gloves', rarity: 'common', unlock: shop(70), style: 'gloves', c1: '#ec4899', c2: '#fce7f3' },
  { id: 'hands-gloves-mint', slot: 'hands', name: 'Mint gloves', rarity: 'common', unlock: shop(70), style: 'gloves', c1: '#34d399', c2: '#ecfdf5' },
  { id: 'hands-gloves-orange', slot: 'hands', name: 'Safety orange gloves', rarity: 'common', unlock: shop(80), style: 'gloves', c1: '#f97316', c2: '#1f2937' },
  { id: 'hands-gloves-white', slot: 'hands', name: 'Clean white gloves', rarity: 'rare', unlock: shop(180), style: 'gloves', c1: '#f8fafc', c2: '#94a3b8' },
  { id: 'hands-gloves-camo', slot: 'hands', name: 'Camo gloves', rarity: 'rare', unlock: shop(220), style: 'gloves', c1: '#4d5d3a', c2: '#a3a36a' },
  { id: 'hands-gloves-racing', slot: 'hands', name: 'Racing gloves', rarity: 'rare', unlock: shop(300), style: 'gloves', c1: '#111827', c2: '#ef4444' },
  { id: 'hands-gloves-gold', slot: 'hands', name: 'Golden gloves', rarity: 'epic', unlock: chest, style: 'gloves', c1: '#eab308', c2: '#fef9c3' },
  { id: 'hands-boxing-blue', slot: 'hands', name: 'Blue boxing gloves', rarity: 'rare', unlock: shop(280), style: 'boxing', c1: '#2563eb', c2: '#eff6ff' },
  { id: 'hands-boxing-black', slot: 'hands', name: 'Black boxing gloves', rarity: 'epic', unlock: chest, style: 'boxing', c1: '#1f2937', c2: '#facc15' },
  { id: 'hands-watch-red', slot: 'hands', name: 'Red sport watch', rarity: 'common', unlock: shop(80), style: 'watch', c1: '#b91c1c', c2: '#fde68a' },
  { id: 'hands-watch-white', slot: 'hands', name: 'White diver watch', rarity: 'rare', unlock: shop(200), style: 'watch', c1: '#e5e7eb', c2: '#38bdf8' },
  { id: 'hands-diamond', slot: 'hands', name: 'Iced-out watch', rarity: 'legendary', unlock: chest, style: 'watch', c1: '#e0f2fe', c2: '#ffffff' },
  { id: 'hands-gauntlet', slot: 'hands', name: 'Power gauntlet', rarity: 'legendary', unlock: chest, style: 'boxing', c1: '#facc15', c2: '#a855f7' },
  { id: 'hands-wraps', slot: 'hands', name: 'Training wraps', rarity: 'rare', unlock: shop(220), style: 'wraps', c1: '#1e293b', c2: '#ef4444' },

  // Shoes (2026-12-03). "Outfit's own" keeps the boots each outfit comes with, so old looks don't change.
  { id: 'shoes-none', slot: 'shoes', name: "Outfit's own", rarity: 'common', unlock: free, style: 'none' },
  { id: 'shoes-white', slot: 'shoes', name: 'White sneakers', rarity: 'common', unlock: shop(50), style: 'sneaker', c1: '#f1f5f9', c2: '#94a3b8' },
  { id: 'shoes-black', slot: 'shoes', name: 'Black sneakers', rarity: 'common', unlock: shop(50), style: 'sneaker', c1: '#1f2937', c2: '#f8fafc' },
  { id: 'shoes-red', slot: 'shoes', name: 'Red sneakers', rarity: 'common', unlock: shop(60), style: 'sneaker', c1: '#dc2626', c2: '#f8fafc' },
  { id: 'shoes-slides', slot: 'shoes', name: 'Pool slides', rarity: 'common', unlock: shop(40), style: 'slides', c1: '#2563eb', c2: '#f8fafc' },
  { id: 'shoes-checker', slot: 'shoes', name: 'Checker slip-ons', rarity: 'common', unlock: shop(70), style: 'checker', c1: '#111827', c2: '#f8fafc' },
  { id: 'shoes-pink', slot: 'shoes', name: 'Pink runners', rarity: 'common', unlock: shop(80), style: 'runner', c1: '#f472b6', c2: '#fde047' },
  { id: 'shoes-rain', slot: 'shoes', name: 'Rain boots', rarity: 'common', unlock: shop(80), style: 'rain', c1: '#facc15', c2: '#a16207' },
  { id: 'shoes-work', slot: 'shoes', name: 'Work boots', rarity: 'common', unlock: shop(90), style: 'boot', c1: '#a16207', c2: '#fde68a' },
  { id: 'shoes-loafers', slot: 'shoes', name: 'Brown loafers', rarity: 'common', unlock: shop(100), style: 'loafer', c1: '#78350f', c2: '#fbbf24' },
  { id: 'shoes-hightop', slot: 'shoes', name: 'Red high-tops', rarity: 'rare', unlock: shop(260), style: 'hightop', c1: '#dc2626', c2: '#f8fafc' },
  { id: 'shoes-hightop-blue', slot: 'shoes', name: 'Blue high-tops', rarity: 'rare', unlock: shop(280), style: 'hightop', c1: '#1d4ed8', c2: '#facc15' },
  { id: 'shoes-chelsea', slot: 'shoes', name: 'Chelsea boots', rarity: 'rare', unlock: shop(300), style: 'chelsea', c1: '#3f2a1d', c2: '#18181b' },
  { id: 'shoes-neonrun', slot: 'shoes', name: 'Neon runners', rarity: 'rare', unlock: shop(320), style: 'runner', c1: '#22d3ee', c2: '#a3e635' },
  { id: 'shoes-dress', slot: 'shoes', name: 'Shiny dress shoes', rarity: 'rare', unlock: shop(360), style: 'loafer', c1: '#111827', c2: '#e5e7eb' },
  { id: 'shoes-snow', slot: 'shoes', name: 'Snow boots', rarity: 'rare', unlock: shop(420), style: 'snow', c1: '#0ea5e9', c2: '#f8fafc' },
  { id: 'shoes-camo', slot: 'shoes', name: 'Camo high-tops', rarity: 'rare', unlock: chest, style: 'hightop', c1: '#4d5d3a', c2: '#d9d9a3' },
  { id: 'shoes-glow', slot: 'shoes', name: 'Glow soles', rarity: 'epic', unlock: shop(1050), style: 'glow', c1: '#0f172a', c2: '#22d3ee' },
  { id: 'shoes-moon', slot: 'shoes', name: 'Moon boots', rarity: 'epic', unlock: shop(1200), style: 'moon', c1: '#e2e8f0', c2: '#818cf8' },
  { id: 'shoes-goldhi', slot: 'shoes', name: 'Gold high-tops', rarity: 'epic', unlock: chest, style: 'hightop', c1: '#eab308', c2: '#111827' },
  { id: 'shoes-lava', slot: 'shoes', name: 'Lava stompers', rarity: 'epic', unlock: chest, style: 'lava', c1: '#1c1917', c2: '#f97316' },
  { id: 'shoes-wings', slot: 'shoes', name: 'Winged sneakers', rarity: 'legendary', unlock: shop(4500), style: 'wings', c1: '#f8fafc', c2: '#facc15' },
  { id: 'shoes-galaxy', slot: 'shoes', name: 'Galaxy kicks', rarity: 'legendary', unlock: shop(3800), style: 'galaxy', c1: '#312e81', c2: '#c084fc' },
  { id: 'shoes-flame', slot: 'shoes', name: 'Flame walkers', rarity: 'legendary', unlock: chest, style: 'flame', c1: '#18181b', c2: '#f97316' },
  { id: 'shoes-cleats', slot: 'shoes', name: 'Match cleats', rarity: 'rare', unlock: shop(280), style: 'cleats', c1: '#f8fafc', c2: '#16a34a' },
  { id: 'shoes-hover', slot: 'shoes', name: 'Hover boots', rarity: 'legendary', unlock: shop(4200), style: 'hover', c1: '#e2e8f0', c2: '#22d3ee' },

  { id: 'face-none', slot: 'face', name: 'None', rarity: 'common', unlock: free, style: 'none' },
  { id: 'face-oval', slot: 'face', name: 'Tiny tinted shades', rarity: 'common', unlock: shop(60, 120), style: 'oval', c1: '#f472b6' },
  { id: 'face-oval-blue', slot: 'face', name: 'Ice tint shades', rarity: 'common', unlock: shop(60, 120), style: 'oval', c1: '#38bdf8' },
  { id: 'face-wrap', slot: 'face', name: 'Chrome wraparounds', rarity: 'epic', unlock: chest, style: 'wrap' },
  { id: 'face-round', slot: 'face', name: 'Round glasses', rarity: 'common', unlock: free, style: 'round', c1: '#1f2937' },
  { id: 'face-shades', slot: 'face', name: 'Aviators', rarity: 'common', unlock: shop(60, 120), style: 'shades' },
  { id: 'face-stars', slot: 'face', name: 'Star glasses', rarity: 'rare', unlock: chest, style: 'stars' },
  { id: 'face-monocle', slot: 'face', name: 'Monocle', rarity: 'epic', unlock: level(15), style: 'monocle' },
  { id: 'face-pixel', slot: 'face', name: 'Pixel shades', rarity: 'epic', unlock: shop(880, 400), style: 'pixel' },
  { id: 'face-visor', slot: 'face', name: 'Cyber visor', rarity: 'legendary', unlock: chest, style: 'visor' },
  { id: 'face-nerd', slot: 'face', name: 'Thick frames', rarity: 'common', unlock: free, style: 'nerd' },
  { id: 'face-3d', slot: 'face', name: '3D glasses', rarity: 'common', unlock: shop(45, 90), style: '3d' },
  { id: 'face-goggles', slot: 'face', name: 'Ski goggles', rarity: 'rare', unlock: shop(350, 220), style: 'goggles' },
  { id: 'face-hearts', slot: 'face', name: 'Heart glasses', rarity: 'rare', unlock: chest, style: 'hearts' },
  { id: 'face-patch', slot: 'face', name: 'Eye patch', rarity: 'rare', unlock: chest, style: 'patch' },

  { id: 'face-cateye', slot: 'face', name: 'Cat-eye glasses', rarity: 'common', unlock: shop(60), style: 'cateye', c1: '#f472b6' },
  { id: 'face-sport', slot: 'face', name: 'Sport shades', rarity: 'rare', unlock: shop(300), style: 'sport', c1: '#f97316' },
  { id: 'face-laser', slot: 'face', name: 'Laser visor', rarity: 'epic', unlock: shop(1000), style: 'laser' },
  { id: 'face-diamond', slot: 'face', name: 'Diamond shades', rarity: 'legendary', unlock: shop(3500), style: 'diamond' },
  { id: 'face-vr', slot: 'face', name: 'VR headset', rarity: 'epic', unlock: shop(950), style: 'vr', c1: '#334155', c2: '#94a3b8' },

  // Backdrops
  { id: 'bg-midnight', slot: 'backdrop', name: 'Midnight', rarity: 'common', unlock: free, style: 'gradient', c1: '#334155', c2: '#0f172a' },
  { id: 'bg-y2k', slot: 'backdrop', name: 'Y2K dream', rarity: 'common', unlock: free, style: 'y2k' },
  { id: 'bg-comic', slot: 'backdrop', name: 'Comic pop', rarity: 'rare', unlock: shop(350, 220), style: 'comic' },
  { id: 'bg-bubbles', slot: 'backdrop', name: 'Bubbles', rarity: 'common', unlock: shop(50, 100), style: 'bubbles' },
  { id: 'bg-desktop', slot: 'backdrop', name: 'Retro desktop', rarity: 'rare', unlock: chest, style: 'desktop' },
  { id: 'bg-sunset', slot: 'backdrop', name: 'Sunset', rarity: 'common', unlock: shop(50, 100), style: 'sunset' },
  { id: 'bg-ocean', slot: 'backdrop', name: 'Ocean', rarity: 'common', unlock: shop(50, 100), style: 'ocean' },
  { id: 'bg-forest', slot: 'backdrop', name: 'Forest', rarity: 'common', unlock: shop(50, 100), style: 'forest' },
  { id: 'bg-sakura', slot: 'backdrop', name: 'Sakura', rarity: 'rare', unlock: chest, style: 'sakura' },
  { id: 'bg-galaxy', slot: 'backdrop', name: 'Galaxy', rarity: 'epic', unlock: level(8), style: 'galaxy' },
  { id: 'bg-neon', slot: 'backdrop', name: 'Neon grid', rarity: 'epic', unlock: chest, style: 'neon' },
  { id: 'bg-gold', slot: 'backdrop', name: 'Hall of fame', rarity: 'legendary', unlock: level(25), style: 'gold' },
  { id: 'bg-sky', slot: 'backdrop', name: 'Blue sky', rarity: 'common', unlock: free, style: 'sky' },
  { id: 'bg-beach', slot: 'backdrop', name: 'Beach', rarity: 'common', unlock: shop(50, 100), style: 'beach' },
  { id: 'bg-mountains', slot: 'backdrop', name: 'Mountains', rarity: 'common', unlock: shop(50, 100), style: 'mountains' },
  { id: 'bg-city', slot: 'backdrop', name: 'City lights', rarity: 'rare', unlock: shop(350, 220), style: 'city' },
  { id: 'bg-lava', slot: 'backdrop', name: 'Lava', rarity: 'epic', unlock: level(18), style: 'lava' },
  { id: 'bg-aurora', slot: 'backdrop', name: 'Aurora', rarity: 'legendary', unlock: chest, style: 'aurora' },

  { id: 'bg-park', slot: 'backdrop', name: 'Park', rarity: 'common', unlock: shop(60), style: 'park' },
  { id: 'bg-gym', slot: 'backdrop', name: 'Gym', rarity: 'common', unlock: shop(70), style: 'gym' },
  { id: 'bg-desert', slot: 'backdrop', name: 'Desert', rarity: 'common', unlock: shop(60), style: 'desert' },
  { id: 'bg-snow', slot: 'backdrop', name: 'Snow day', rarity: 'rare', unlock: shop(300), style: 'snow' },
  { id: 'bg-underwater', slot: 'backdrop', name: 'Under the sea', rarity: 'rare', unlock: shop(350), style: 'underwater' },
  { id: 'bg-arcade', slot: 'backdrop', name: 'Arcade', rarity: 'rare', unlock: shop(380), style: 'arcade' },
  { id: 'bg-rooftop', slot: 'backdrop', name: 'Rooftop sunset', rarity: 'epic', unlock: shop(1000), style: 'rooftop' },
  { id: 'bg-moon', slot: 'backdrop', name: 'On the Moon', rarity: 'epic', unlock: shop(1200), style: 'moon' },
  { id: 'bg-castle', slot: 'backdrop', name: 'Castle hall', rarity: 'epic', unlock: chest, style: 'castle' },
  { id: 'bg-clouds', slot: 'backdrop', name: 'Cloud kingdom', rarity: 'legendary', unlock: shop(4000), style: 'clouds' },
  { id: 'bg-crystal', slot: 'backdrop', name: 'Crystal cave', rarity: 'legendary', unlock: chest, style: 'crystal' },
  { id: 'bg-library', slot: 'backdrop', name: 'Grand library', rarity: 'epic', unlock: shop(1100), style: 'library' },

  // Pets (sit on your shoulder)
  { id: 'pet-none', slot: 'pet', name: 'None', rarity: 'common', unlock: free, style: 'none' },
  { id: 'pet-butterfly', slot: 'pet', name: 'Butterfly', rarity: 'common', unlock: shop(90, 200), style: 'butterfly', c1: '#f472b6' },
  { id: 'pet-pixelpet', slot: 'pet', name: 'Pocket pet', rarity: 'epic', unlock: chest, style: 'pixelpet', c1: '#c4b5fd' },
  { id: 'pet-flipphone', slot: 'pet', name: 'Flip phone', rarity: 'rare', unlock: shop(420, 260), style: 'flipphone', c1: '#f472b6' },
  { id: 'pet-cat', slot: 'pet', name: 'Ginger cat', rarity: 'rare', unlock: shop(480, 300), style: 'cat', c1: '#f59e0b' },
  { id: 'pet-puppy', slot: 'pet', name: 'Puppy', rarity: 'rare', unlock: shop(480, 300), style: 'puppy', c1: '#d6a16b' },
  { id: 'pet-bird', slot: 'pet', name: 'Bluebird', rarity: 'rare', unlock: chest, style: 'bird', c1: '#38bdf8' },
  { id: 'pet-robot', slot: 'pet', name: 'Robo buddy', rarity: 'epic', unlock: level(12), style: 'robot' },
  { id: 'pet-slime', slot: 'pet', name: 'Slime', rarity: 'epic', unlock: chest, style: 'slime', c1: '#4ade80' },
  { id: 'pet-dragon', slot: 'pet', name: 'Baby dragon', rarity: 'legendary', unlock: chest, style: 'dragon', c1: '#8b5cf6' },
  { id: 'pet-frog', slot: 'pet', name: 'Frog', rarity: 'common', unlock: shop(90, 200), style: 'frog', c1: '#4ade80' },
  { id: 'pet-bunny', slot: 'pet', name: 'Bunny', rarity: 'rare', unlock: shop(480, 300), style: 'bunnypet', c1: '#f1f5f9' },
  { id: 'pet-penguin', slot: 'pet', name: 'Penguin', rarity: 'rare', unlock: shop(480, 300), style: 'penguin' },
  { id: 'pet-fox', slot: 'pet', name: 'Fox', rarity: 'rare', unlock: chest, style: 'fox', c1: '#f97316' },
  { id: 'pet-ghost', slot: 'pet', name: 'Ghost', rarity: 'epic', unlock: chest, style: 'ghost' },
  { id: 'pet-phoenix', slot: 'pet', name: 'Phoenix', rarity: 'legendary', unlock: chest, style: 'phoenix', c1: '#f97316' },
  { id: 'pet-owl', slot: 'pet', name: 'Owl', rarity: 'rare', unlock: shop(480), style: 'owl', c1: '#8b5e34' },
  { id: 'pet-turtle', slot: 'pet', name: 'Turtle', rarity: 'rare', unlock: shop(480), style: 'turtle', c1: '#4d7c0f' },

  // Mythic: daily-box exclusives
  { id: 'out-holo', slot: 'outfit', name: 'Holo hoodie', rarity: 'mythic', unlock: box, style: 'holo' },
  { id: 'hw-crystal', slot: 'headwear', name: 'Crystal crown', rarity: 'mythic', unlock: box, style: 'crystalcrown' },
  { id: 'bg-blackhole', slot: 'backdrop', name: 'Black hole', rarity: 'mythic', unlock: box, style: 'blackhole' },
  { id: 'pet-goldphoenix', slot: 'pet', name: 'Golden phoenix', rarity: 'mythic', unlock: box, style: 'phoenix', c1: '#facc15' },
  { id: 'exp-cosmic', slot: 'expression', name: 'Cosmic eyes', rarity: 'mythic', unlock: box, style: 'cosmic' },
  { id: 'skin-prism', slot: 'skin', name: 'Prism', rarity: 'mythic', unlock: box, style: 'skin', c1: '#d8b4fe' },

  // Daily 5 quiz streak exclusives (2026-12-09): never in the shop, chests or the box.
  { id: 'face-thinker', slot: 'face', name: 'Thinker specs', rarity: 'rare', unlock: { kind: 'quiz', days: 14 }, style: 'thinker', c1: '#facc15', c2: '#7c3aed' },
  { id: 'hw-scholar', slot: 'headwear', name: 'Scholar cap', rarity: 'epic', unlock: { kind: 'quiz', days: 30 }, style: 'scholar', c1: '#5b21b6', c2: '#3b0764' },
  { id: 'pet-sageowl', slot: 'pet', name: 'Sage owl', rarity: 'legendary', unlock: { kind: 'quiz', days: 60 }, style: 'sageowl', c1: '#8b6cf0' },
  { id: 'hw-goldscholar', slot: 'headwear', name: 'Golden scholar cap', rarity: 'mythic', unlock: { kind: 'quiz', days: 100 }, style: 'scholar', c1: '#facc15', c2: '#a16207' },
];

export const AVATAR_SLOTS: Array<{ id: AvatarSlot; label: string; icon: string }> = [
  { id: 'outfit', label: 'Outfit', icon: '👕' },
  { id: 'expression', label: 'Face', icon: '😊' },
  { id: 'hair', label: 'Hair', icon: '✂' },
  { id: 'hairColor', label: 'Color', icon: '🎨' },
  { id: 'headwear', label: 'Hats', icon: '👑' },
  { id: 'face', label: 'Eyewear', icon: '🕶' },
  { id: 'hands', label: 'Hands', icon: '⌚' },
  { id: 'shoes', label: 'Shoes', icon: '👟' },
  { id: 'pet', label: 'Pets', icon: '🐶' },
  { id: 'backdrop', label: 'Scene', icon: '🌅' },
  { id: 'skin', label: 'Skin', icon: '🙌' },
];

export const DEFAULT_LOOK: Character = {
  skin: 'skin-2',
  expression: 'exp-happy',
  hair: 'hair-twists',
  hairColor: 'hc-brown',
  outfit: 'out-smiley',
  headwear: 'hw-none',
  face: 'face-none',
  hands: 'hands-none',
  shoes: 'shoes-none',
  backdrop: 'bg-y2k',
  pet: 'pet-none',
};

export const RARITY: Record<Rarity, { label: string; text: string; border: string; glow: string; bg: string; hex: string; weight: number }> = {
  common: { label: 'Common', text: 'text-slate-300', border: 'border-slate-500/40', glow: '', bg: 'bg-slate-500/10', hex: '#94a3b8', weight: 50 },
  rare: { label: 'Rare', text: 'text-sky-300', border: 'border-sky-400/60', glow: 'shadow-[0_0_18px_-4px_rgba(56,189,248,0.6)]', bg: 'bg-sky-500/10', hex: '#38bdf8', weight: 30 },
  epic: { label: 'Epic', text: 'text-violet-300', border: 'border-violet-400/70', glow: 'shadow-[0_0_20px_-4px_rgba(167,139,250,0.7)]', bg: 'bg-violet-500/10', hex: '#a78bfa', weight: 15 },
  mythic: { label: 'Mythic', text: 'text-fuchsia-300', border: 'border-fuchsia-400/80', glow: 'shadow-[0_0_28px_-4px_rgba(232,121,249,0.85)]', bg: 'bg-fuchsia-500/10', hex: '#e879f9', weight: 0 },
  legendary: { label: 'Legendary', text: 'text-yellow-300', border: 'border-yellow-400/80', glow: 'shadow-[0_0_24px_-4px_rgba(251,191,36,0.8)]', bg: 'bg-yellow-500/10', hex: '#fbbf24', weight: 5 },
};

const BY_ID = new Map(AVATAR_ITEMS.map((i) => [i.id, i]));

export function findItem(id: string | undefined): AvatarItem | undefined {
  return id ? BY_ID.get(id) : undefined;
}

export function itemCost(item: AvatarItem | undefined): number {
  return item?.unlock.kind === 'shop' ? item.unlock.cost : 0;
}

/** What an owned item cost when it was bought (old purchases keep their old price). */
export function paidFor(item: AvatarItem | undefined, recorded: number | undefined): number {
  if (!item || item.unlock.kind !== 'shop') return 0;
  return recorded ?? item.unlock.paid ?? item.unlock.cost;
}

/**
 * A look saved as text by someone else (a friend's profile, the leaderboard). Never throws: bad or
 * broken text, wrong types or unknown items all fall back to the default look.
 */
export function parseLook(raw: unknown): Character {
  if (typeof raw !== 'string' || !raw || raw.length > 4000) return normalizeLook(undefined);
  try {
    const v: unknown = JSON.parse(raw);
    return normalizeLook(v && typeof v === 'object' && !Array.isArray(v) ? (v as Partial<Character>) : undefined);
  } catch {
    return normalizeLook(undefined);
  }
}

/** Fills any missing or unknown slot (e.g. a save from the old character system) with the default. */
export function normalizeLook(look: Partial<Character> | undefined | null): Character {
  const out = { ...DEFAULT_LOOK };
  if (!look || typeof look !== 'object') return out;
  for (const slot of Object.keys(DEFAULT_LOOK) as Array<keyof Character>) {
    const id = look[slot];
    const item = typeof id === 'string' ? findItem(id) : undefined;
    if (item && item.slot === slot) out[slot] = item.id;
  }
  return out;
}

export interface OwnershipContext {
  bought: string[];
  won: string[];
  level: number;
  longestStreak: number;
}

export function isOwned(item: AvatarItem, ctx: OwnershipContext): boolean {
  switch (item.unlock.kind) {
    case 'free':
      return true;
    case 'level':
      return ctx.level >= item.unlock.level || ctx.won.includes(item.id);
    case 'streak':
      return ctx.longestStreak >= item.unlock.days || ctx.won.includes(item.id);
    default:
      return ctx.bought.includes(item.id) || ctx.won.includes(item.id);
  }
}

/** Items a chest can drop: anything you'd otherwise have to buy or win that you don't own yet. */
export function chestPool(ctx: OwnershipContext): AvatarItem[] {
  return AVATAR_ITEMS.filter((i) => (i.unlock.kind === 'shop' || i.unlock.kind === 'chest') && !isOwned(i, ctx));
}

/** Weighted random pick by rarity; returns null when everything has been collected. */
/** Chance of each rarity from a chest (out of 100). The better the item, the rarer the drop. */
export const CHEST_ODDS: Array<[Rarity, number]> = [
  ['common', 62],
  ['rare', 26],
  ['epic', 9.5],
  ['legendary', 2.5],
];
/** Your very first chest is a lucky one: always epic or better. */
export const FIRST_CHEST_ODDS: Array<[Rarity, number]> = [
  ['epic', 75],
  ['legendary', 25],
];

/**
 * Rolls a chest: first the rarity (by the odds above, so having many common items in the game
 * doesn't change your chances), then an item of that rarity you don't own yet. If none is left
 * at that rarity it steps down, then up, so a chest is never wasted while items remain.
 */
export function rollChest(ctx: OwnershipContext, rand: () => number = Math.random, first = false): AvatarItem | null {
  const pool = chestPool(ctx);
  if (pool.length === 0) return null;
  const odds = first ? FIRST_CHEST_ODDS : CHEST_ODDS;
  const total = odds.reduce((a, [, w]) => a + w, 0);
  let r = rand() * total;
  let rarity: Rarity = odds[odds.length - 1][0];
  for (const [k, w] of odds) {
    r -= w;
    if (r <= 0) {
      rarity = k;
      break;
    }
  }
  const order: Rarity[] = ['common', 'rare', 'epic', 'legendary'];
  const start = order.indexOf(rarity);
  const tryOrder = [...order.slice(0, start + 1).reverse(), ...order.slice(start + 1)];
  for (const k of tryOrder) {
    const options = pool.filter((i) => i.rarity === k);
    if (options.length) return options[Math.floor(rand() * options.length)];
  }
  return pool[Math.floor(rand() * pool.length)];
}

export const CHEST_DUPLICATE_SHARDS = 150;

/** Daily-box exclusives the player doesn't own yet. */
export function boxPool(ctx: OwnershipContext): AvatarItem[] {
  return AVATAR_ITEMS.filter((i) => i.unlock.kind === 'box' && !isOwned(i, ctx));
}
