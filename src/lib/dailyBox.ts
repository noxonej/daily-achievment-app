import type { AvatarItem } from '../data/avatar';
import { L } from './lang';
import type { Tier } from './tiers';

/** What the daily box can give. Rolled when opened; the reducer re-checks it's allowed. */
export type BoxReward =
  | { kind: 'shards'; amount: number }
  | { kind: 'xpBoost'; multiplier: number }
  | { kind: 'swap' }
  | { kind: 'shield' }
  | { kind: 'skip' }
  | { kind: 'chest' }
  | { kind: 'cosmetic'; itemId: string };

interface Entry {
  weight: number;
  reward: BoxReward;
}

/** Odds out of 100. The box-only cosmetic is deliberately rare (~2%). */
export const BOX_TABLE: Entry[] = [
  { weight: 27, reward: { kind: 'shards', amount: 25 } },
  { weight: 18, reward: { kind: 'shards', amount: 50 } },
  { weight: 7, reward: { kind: 'shards', amount: 100 } },
  { weight: 14, reward: { kind: 'xpBoost', multiplier: 1.5 } },
  { weight: 5, reward: { kind: 'xpBoost', multiplier: 2 } },
  { weight: 12, reward: { kind: 'swap' } },
  { weight: 8, reward: { kind: 'shield' } },
  { weight: 3, reward: { kind: 'skip' } },
  { weight: 4, reward: { kind: 'chest' } },
  { weight: 2, reward: { kind: 'cosmetic', itemId: '' } },
];

export function rollBox(pool: AvatarItem[], rand: () => number = Math.random): BoxReward {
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
      return e.reward;
    }
  }
  return { kind: 'shards', amount: 25 };
}

export function rewardInfo(r: BoxReward): { title: string; text: string; icon: string; tone: string } {
  switch (r.kind) {
    case 'shards':
      return { title: L(`+${r.amount} coins`, `+${r.amount} monetų`), text: L('Spend them in the shop.', 'Išleisk jas parduotuvėje.'), icon: '💎', tone: 'text-amber-300' };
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
    case 'cosmetic':
      return { title: L('Mythic item!', 'Mitinis daiktas!'), text: L('A daily-box exclusive. Almost nobody gets one.', 'Tik iš dienos dėžutės. Beveik niekas jo negauna.'), icon: '✨', tone: 'text-fuchsia-300' };
  }
}

/** How rare a prize is, in the three tiers players see (lib/tiers.ts). */
export function boxTier(r: BoxReward): Tier {
  if (r.kind === 'cosmetic' || (r.kind === 'shards' && r.amount >= 150)) return 'mythic';
  if ((r.kind === 'shards' && r.amount < 100) || r.kind === 'swap') return 'everyday';
  return 'rare';
}

/** The odds, grouped the way the "i" sheet shows them. */
export function boxOdds(): Array<{ reward: BoxReward; pct: number; tier: Tier }> {
  const total = BOX_TABLE.reduce((s, e) => s + e.weight, 0);
  return BOX_TABLE.map((e) => ({ reward: e.reward, pct: Math.round((e.weight / total) * 1000) / 10, tier: boxTier(e.reward) }));
}
