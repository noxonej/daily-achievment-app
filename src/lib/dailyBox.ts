import type { AvatarItem } from '../data/avatar';
import { L, Lf } from './lang';
import type { Tier } from './tiers';

/** What the daily box can give. Rolled when opened; the reducer re-checks it's allowed. */
export type BoxReward =
  | { kind: 'shards'; amount: number }
  | { kind: 'xpBoost'; multiplier: number }
  | { kind: 'swap' }
  | { kind: 'shield' }
  | { kind: 'skip' }
  | { kind: 'chest' }
  /** A garage part or chest paint you don't own yet (2026-12-09). */
  | { kind: 'part'; partId: string; name?: string }
  | { kind: 'cosmetic'; itemId: string };

interface Entry {
  weight: number;
  reward: BoxReward;
}

/**
 * Odds out of 100 (rebalanced 2026-12-09). Shields were too common (8%, and people stacked them),
 * Quest Swaps too rare for how useful they are. Now: shields 4%, swaps 17%, and a new 7% chance of
 * a garage part. Coin prizes are less often but bigger, so the average box pays more coins than
 * before (24 vs 22.75); XP boosts, skips, chests and the mythic cosmetic keep their odds.
 */
export const BOX_TABLE: Entry[] = [
  { weight: 22, reward: { kind: 'shards', amount: 30 } },
  { weight: 15, reward: { kind: 'shards', amount: 60 } },
  { weight: 7, reward: { kind: 'shards', amount: 120 } },
  { weight: 14, reward: { kind: 'xpBoost', multiplier: 1.5 } },
  { weight: 5, reward: { kind: 'xpBoost', multiplier: 2 } },
  { weight: 17, reward: { kind: 'swap' } },
  { weight: 4, reward: { kind: 'shield' } },
  { weight: 3, reward: { kind: 'skip' } },
  { weight: 4, reward: { kind: 'chest' } },
  { weight: 7, reward: { kind: 'part', partId: '' } },
  { weight: 2, reward: { kind: 'cosmetic', itemId: '' } },
];

/** Shields you can hold before the box gives a Quest Swap instead (same cap as the shop). */
export const BOX_SHIELD_CAP = 2;

export interface RollContext {
  /** Parts the box may give (catalog boxParts), with their names. */
  parts?: Array<{ id: string; name: string }>;
  /** Shields held right now. */
  shields?: number;
}

export function rollBox(pool: AvatarItem[], rand: () => number = Math.random, ctx: RollContext = {}): BoxReward {
  const total = BOX_TABLE.reduce((s, e) => s + e.weight, 0);
  let r = rand() * total;
  for (const e of BOX_TABLE) {
    r -= e.weight;
    if (r <= 0) {
      if (e.reward.kind === 'cosmetic') {
        // Everything already collected: fall back to a big coin prize.
        if (pool.length === 0) return { kind: 'shards', amount: 150 };
        return { kind: 'cosmetic', itemId: pool[Math.floor(rand() * pool.length)].id };
      }
      if (e.reward.kind === 'part') {
        const parts = ctx.parts ?? [];
        // Every part already in the garage: coins instead.
        if (parts.length === 0) return { kind: 'shards', amount: 150 };
        const p = parts[Math.floor(rand() * parts.length)];
        return { kind: 'part', partId: p.id, name: p.name };
      }
      // A full shield belt: a swap is more use than a shield you can't hold.
      if (e.reward.kind === 'shield' && (ctx.shields ?? 0) >= BOX_SHIELD_CAP) return { kind: 'swap' };
      return e.reward;
    }
  }
  return { kind: 'shards', amount: 25 };
}

export function rewardInfo(r: BoxReward): { title: string; text: string; icon: string; tone: string } {
  switch (r.kind) {
    case 'shards':
      return { title: Lf(`+${r.amount} coins`, `+${r.amount} monetų`, '+{0} coins', [r.amount]), text: L('Spend them in the shop.', 'Išleisk jas parduotuvėje.'), icon: '💎', tone: 'text-amber-300' };
    case 'xpBoost':
      return {
        title: r.multiplier >= 2 ? L('Double XP today', 'Dvigubas XP šiandien') : L('+50% XP today', '+50% XP šiandien'),
        text:
          r.multiplier >= 2
            ? L('Every quest you complete today gives twice the XP, including the ones you already did.', 'Kiekviena šiandien atlikta užduotis duoda dvigubai XP, net ir jau atliktos.')
            : L('Every quest you complete today gives 50% more XP, including the ones you already did.', 'Kiekviena šiandien atlikta užduotis duoda 50% daugiau XP, net ir jau atliktos.'),
        icon: '⚡',
        tone: 'text-yellow-300',
      };
    case 'swap':
      return { title: L('Quest Swap', 'Užduoties keitimas'), text: L("Trade one of today's daily quests for a different one.", 'Iškeisk vieną šiandienos užduotį į kitą.'), icon: '↻', tone: 'text-sky-300' };
    case 'shield':
      return { title: L('Streak Shield', 'Serijos skydas'), text: L('If you miss a day, it saves your streak automatically.', 'Jei praleisi dieną, jis automatiškai išsaugos tavo seriją.'), icon: '🛡', tone: 'text-emerald-300' };
    case 'skip':
      return { title: L('Skip Pass', 'Praleidimo bilietas'), text: L('Skip one daily quest on a busy day. Your streak stays safe (no XP for it).', 'Užimtą dieną praleisk vieną užduotį. Serija lieka saugi (XP už ją negausi).'), icon: '⏭', tone: 'text-teal-300' };
    case 'chest':
      return { title: L('Bonus reward chest', 'Papildoma prizų skrynia'), text: L('Open it in the wardrobe.', 'Atidaryk ją drabužinėje.'), icon: 'df:chest', tone: 'text-violet-300' };
    case 'part':
      return { title: r.name ? Lf(`New part: ${r.name}`, `Nauja detalė: ${r.name}`, 'New part: {0}', [r.name]) : L('A garage part', 'Garažo detalė'), text: L('It’s in your garage now. Fit it in Tune & customise.', 'Ji jau tavo garaže. Pritaikyk skiltyje „Tobulink“.'), icon: '🔧', tone: 'text-cyan-300' };
    case 'cosmetic':
      return { title: L('Mythic item!', 'Mitinis daiktas!'), text: L('A daily-box exclusive. Almost nobody gets one.', 'Tik iš dienos dėžutės. Beveik niekas jo negauna.'), icon: '✨', tone: 'text-fuchsia-300' };
  }
}

/** How rare a prize is, in the three tiers players see (lib/tiers.ts). */
export function boxTier(r: BoxReward): Tier {
  if (r.kind === 'cosmetic' || (r.kind === 'shards' && r.amount >= 150)) return 'mythic';
  if ((r.kind === 'shards' && r.amount < 100) || r.kind === 'swap') return 'everyday';
  // parts and everything else: rare
  return 'rare';
}

/** The odds, grouped the way the "i" sheet shows them. */
export function boxOdds(): Array<{ reward: BoxReward; pct: number; tier: Tier }> {
  const total = BOX_TABLE.reduce((s, e) => s + e.weight, 0);
  return BOX_TABLE.map((e) => ({ reward: e.reward, pct: Math.round((e.weight / total) * 1000) / 10, tier: boxTier(e.reward) }));
}
