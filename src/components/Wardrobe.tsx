import { useEffect, useMemo, useRef, useState } from 'react';
import { DECOR_SLOTS, VEHICLES, WORLD_DROP_CHANCE, partsOf, rollLegendary, rollWorldDrop, vehicleHex, worldOf, type WorldDrop } from '../world/catalog';
import { VehicleDraw } from '../world/VehicleDraw';
import { STUDIO_FLOOR, STUDIO_H, STUDIO_W, studioUrl } from '../world/px/studio';
import { characterUrl } from '../world/px/garage';
import { avatarPixels } from './PixelAvatar';
import { useBackToClose } from '../lib/backstack';
import { rollChestBoost } from '../lib/boosts';
import type { BoostKind } from '../lib/types';
import { L, Lf } from '../lib/lang';
import { useApp } from '../store/AppContext';
import { ownership } from '../store/reducer';
import type { AvatarSlot, Character } from '../lib/types';
import {
  AVATAR_ITEMS,
  AVATAR_SLOTS,
  CHEST_DUPLICATE_SHARDS,
  RARITY,
  isOwned,
  normalizeLook,
  rollChest,
  type AvatarItem,
  type Rarity,
} from '../data/avatar';
import { useWardrobeOpen, wardrobe } from '../lib/wardrobe';
import { Avatar } from './Avatar';
import { OutfitsBar } from './Outfits';
import { ChestArt } from './Chest';
import { ChestReel, type ReelPrize } from './ChestReel';
import { OpenBurst, PrizeHalo, StageLight } from './fx/RewardFx';
import { Icon } from './Icon';
import { PixelBurst } from './fx/PixelBurst';
import { playUnlock, primeSound } from '../lib/focusTimer';
import '../world/reveal.css';
import './chest.css';
import { buyXp } from '../lib/xp';
import { PerkBadge, PerkLine } from './PerkChip';
import { TIER_META, avatarPerk, avatarTier as tierOf, tierLabel } from '../lib/perks';

function unlockLabel(item: AvatarItem): string {
  switch (item.unlock.kind) {
    case 'free':
      return 'Free';
    case 'shop':
      return `${item.unlock.cost} coins`;
    case 'level':
      return `Reach level ${item.unlock.level}`;
    case 'streak':
      return `${item.unlock.days}-day streak`;
    case 'chest':
      return 'Chest only';
    case 'box':
      return 'Daily box only';
    case 'invite':
      return 'Invite a friend';
    case 'quiz':
      return `${item.unlock.days}-day Daily 5 streak`;
  }
}

/** Full-screen avatar customisation: try anything on, buy with coins, win from chests. */

const RARITY_ORDER: Rarity[] = ['common', 'rare', 'epic', 'legendary', 'mythic'];
/** Free things first, then by price; won-only items sort after the ones you can buy. */
function itemSortCost(i: AvatarItem): number {
  return i.unlock.kind === 'free' ? 0 : i.unlock.kind === 'shop' ? i.unlock.cost : 100000;
}

/** Item tiles for these zoom in on the head, so faces, hair and hats are easy to compare. */
const HEAD_SLOTS = new Set<string>(['expression', 'hair', 'hairColor', 'face', 'headwear']);
export function Wardrobe() {
  const open = useWardrobeOpen();
  useBackToClose(open, () => wardrobe.close());
  const { state, stats, dispatch } = useApp();
  const [slot, setSlot] = useState<AvatarSlot>('outfit');
  const [rarity, setRarity] = useState<Rarity | 'all'>('all');
  // Try-on: one item per category, so you can see a whole outfit together before buying any of it.
  const [tryOn, setTryOn] = useState<Partial<Record<AvatarSlot, AvatarItem>>>({});
  const [newLook, setNewLook] = useState<{ items: AvatarItem[]; coins: number } | null>(null);
  const [comparing, setComparing] = useState(false);
  const [compact, setCompact] = useState(false);
  const [chestOpen, setChestOpen] = useState(false);
  const look = normalizeLook(state.character);
  useEffect(() => {
    if (open) dispatch({ type: 'GUIDE_MARK', key: 'wardrobe' });
  }, [open, dispatch]);
  const ctx = ownership(state, stats);

  useEffect(() => {
    if (!open) {
      setTryOn({});
      setChestOpen(false);
      setCompact(false);
    }
  }, [open]);

  const owned = (i: AvatarItem) => isOwned(i, ctx);
  const counts = useMemo(() => {
    const c = {} as Record<AvatarSlot, { have: number; total: number }>;
    for (const s of AVATAR_SLOTS) c[s.id] = { have: 0, total: 0 };
    for (const i of AVATAR_ITEMS) {
      c[i.slot].total++;
      if (isOwned(i, ctx)) c[i.slot].have++;
    }
    return c;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.unlockedCosmeticIds, state.wonCosmeticIds, stats.level, stats.longestStreak]);
  // Grouped by rarity (common first, legendary and mythic last) and then by price, so the grid reads
  // like a shop shelf going from everyday basics up to the rarest gear.
  const inSlot = AVATAR_ITEMS.filter((i) => i.slot === slot);
  const raritiesHere = RARITY_ORDER.filter((r) => inSlot.some((i) => i.rarity === r));
  const items = inSlot
    .filter((i) => rarity === 'all' || i.rarity === rarity)
    .map((item, n) => ({ item, n }))
    .sort((a, b) => RARITY_ORDER.indexOf(a.item.rarity) - RARITY_ORDER.indexOf(b.item.rarity) || itemSortCost(a.item) - itemSortCost(b.item) || a.n - b.n)
    .map((x) => x.item);
  const trying = Object.values(tryOn).filter(Boolean) as AvatarItem[];
  const tried: Partial<Character> = Object.fromEntries(trying.map((i) => [i.slot, i.id]));
  const shown: Character = comparing ? look : { ...look, ...tried };
  const slotInfo = AVATAR_SLOTS.find((s) => s.id === slot)!;
  const here = counts[slot];

  if (!open) return null;

  function tap(item: AvatarItem) {
    if (owned(item)) {
      dispatch({ type: 'EQUIP_COSMETIC', slot: item.slot, itemId: item.id });
      setTryOn(({ [item.slot]: _drop, ...rest }) => rest);
      try {
        navigator.vibrate?.(8);
      } catch {
        // optional
      }
    } else {
      // Tap again to take it off.
      setTryOn((t) => {
        if (t[item.slot]?.id === item.id) {
          const { [item.slot]: _drop, ...rest } = t;
          return rest;
        }
        return { ...t, [item.slot]: item };
      });
    }
  }

  const buyable = trying.filter((i) => i.unlock.kind === 'shop');
  const total = buyable.reduce((sum, i) => sum + (i.unlock.kind === 'shop' ? i.unlock.cost : 0), 0);
  const canBuy = buyable.length > 0 && stats.availableShards >= total;
  const lockedOther = trying.length - buyable.length;
  function buyAll() {
    if (!canBuy) return;
    primeSound();
    for (const i of buyable) {
      dispatch({ type: 'UNLOCK_COSMETIC', itemId: i.id });
      dispatch({ type: 'EQUIP_COSMETIC', slot: i.slot, itemId: i.id });
    }
    setTryOn((t) => Object.fromEntries(Object.entries(t).filter(([, i]) => i && i.unlock.kind !== 'shop')));
    setNewLook({ items: buyable, coins: total });
    try {
      navigator.vibrate?.([10, 40, 18]);
    } catch {
      // optional
    }
  }
  const hint = (i: AvatarItem) =>
    i.unlock.kind === 'chest' ? L('Win it from a chest', 'Laimėk iš skrynios') : i.unlock.kind === 'box' ? L('Daily box prize', 'Dienos dėžės prizas') : i.unlock.kind === 'invite' ? L('Invite a friend who stays 3 days', 'Pakviesk draugą, kuris liks 3 dienas') : i.unlock.kind === 'quiz' ? `Do the Daily 5 quiz ${i.unlock.days} days in a row` : unlockLabel(i);

  return (
    <div data-overlay className="fixed inset-0 z-[75] bg-canvas flex flex-col backdrop-in">
      {/* top bar */}
      <div className="shrink-0 flex items-center gap-2 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-1">
        <button onClick={() => wardrobe.close()} aria-label={L('Close', 'Uždaryti')} className="w-10 h-10 flex items-center justify-center rounded-full text-slate-300 hover:bg-white/10">
          <Icon name="⬅" size={20} />
        </button>
        <div className="flex-1 min-w-0">
          <h2 className="font-display text-[19px] font-semibold text-white leading-tight">{L('Style', 'Stilius')}</h2>
          <p className="text-[11px] text-slate-400 leading-tight truncate">{L('Swap your look, collect rare gear', 'Keisk išvaizdą, rink retus daiktus')}</p>
        </div>
        <span className="flex items-center gap-1.5 rounded-full bg-white/[0.06] px-3 py-1.5 text-white" aria-label={`${stats.availableShards} coins`}>
          <Icon name="💎" size={15} />
          <span className="num-px text-[18px]">{stats.availableShards.toLocaleString()}</span>
        </span>
        <button
          onClick={() => stats.chestsAvailable > 0 && setChestOpen(true)}
          disabled={stats.chestsAvailable === 0}
          className={`relative flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold tabular-nums transition ${
            stats.chestsAvailable > 0 ? 'bg-violet-500 text-[#fff] active:scale-95' : 'bg-white/[0.06] text-slate-500'
          }`}
          aria-label={L('Open chest', 'Atidaryti skrynią') + ' · ' + stats.chestsAvailable}
        >
          <Icon name="df:chest" size={15} />
          {stats.chestsAvailable > 0 ? <span className="num-px text-[17px]">{stats.chestsAvailable}</span> : <span className="num-px text-[17px]">0</span>}
        </button>
      </div>

      {/* stage: your character stays in view while you browse, so every try-on is visible */}
      <div className="shrink-0 px-4">
        <div className={`wardrobe-stage relative mx-auto flex flex-col items-center ${compact ? 'is-compact' : ''}`}>
          <button
            type="button"
            className="wardrobe-avatar relative rounded-[28%] select-none"
            onPointerDown={() => trying.length && setComparing(true)}
            onPointerUp={() => setComparing(false)}
            onPointerLeave={() => setComparing(false)}
            onPointerCancel={() => setComparing(false)}
            onContextMenu={(e) => e.preventDefault()}
            aria-label={trying.length ? L('Hold to compare with your current look', 'Palaikyk, kad palygintum su dabartine išvaizda') : L('Your character', 'Tavo personažas')}
          >
            {slot === 'backdrop' ? (
              <Avatar key={JSON.stringify(shown)} look={shown} size={168} alive className="avatar-swap" />
            ) : (
              <StudioStage look={shown} />
            )}
            {trying.length > 0 && (
              <span key={comparing ? 'now' : 'try'} className="tryon-tag absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-full px-2.5 py-0.5 text-[10px] font-bold whitespace-nowrap">
                {comparing ? L('Your look now', 'Tavo išvaizda dabar') : L('Trying on', 'Matuojiesi')}
              </span>
            )}
          </button>
          {trying.length ? (
            <p className="mt-3 text-[11px] text-slate-400 h-4">{L('Hold your character to compare. Outfits save what you own and wear.', 'Laikyk veikėją, kad palygintum. Aprangose saugoma tai, ką turi ir dėvi.')}</p>
          ) : (
            <OutfitsBar hidden={compact} />
          )}
        </div>

        {/* categories, each with its own collected count */}
        <div className="-mx-4 px-4 mt-2 flex gap-1.5 overflow-x-auto no-scrollbar" role="tablist" aria-label={L('Categories', 'Kategorijos')}>
          {AVATAR_SLOTS.map((s) => {
            const on = slot === s.id;
            const c = counts[s.id];
            return (
              <button
                key={s.id}
                role="tab"
                aria-selected={on}
                onClick={() => {
                  setSlot(s.id);
                  setRarity('all');
                }}
                className={`style-cat shrink-0 flex flex-col items-center justify-center gap-1 rounded-2xl w-[68px] h-[64px] transition-colors ${on ? 'is-on' : ''}`}
              >
                <Icon name={s.icon} size={18} />
                <span className="text-[11px] font-semibold leading-none truncate max-w-[60px]">{s.label}</span>
                <span className={`num-px text-[12px] leading-none ${on ? 'opacity-80' : 'text-slate-500'}`}>
                  {c.have}/{c.total}
                </span>
                {tryOn[s.id] && <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-[1px] bg-current" aria-label={L('trying one on', 'matuojiesi')} />}
              </button>
            );
          })}
        </div>

        <div className="mt-3 mb-2 flex items-center gap-3">
          <p className="text-[13px] text-slate-300 whitespace-nowrap">
            <b className="text-white font-semibold">{slotInfo.label}</b>
            <span className="tabular-nums">
              {' '}
              · {here.have} / {here.total} {L('collected', 'surinkta')}
            </span>
          </p>
          <span className="px-bar flex-1" style={{ ['--p' as string]: `${(here.have / Math.max(1, here.total)) * 100}%` }} />
          {here.have === here.total && <span className="text-[11px] font-bold text-emerald-300">{L('Complete', 'Surinkta')}</span>}
        </div>
        {raritiesHere.length > 1 && (
          <div className="-mx-4 px-4 mb-2 flex gap-1.5 overflow-x-auto no-scrollbar" role="group" aria-label={L('Rarity', 'Retumas')}>
            {(['all', ...raritiesHere] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRarity(r)}
                aria-pressed={rarity === r}
                className={`rar-chip shrink-0 rounded-full px-3 py-1 text-[11px] font-bold ${rarity === r ? 'is-on' : ''}`}
                style={r === 'all' ? undefined : { ['--rar' as string]: RARITY[r].hex }}
              >
                {r !== 'all' && <span className="inline-block w-1.5 h-1.5 rounded-[1px] mr-1.5 align-middle" style={{ background: RARITY[r].hex }} aria-hidden="true" />}
                {r === 'all' ? 'All' : RARITY[r].label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto overscroll-contain" onScroll={(e) => setCompact(e.currentTarget.scrollTop > 24)}>
        <div className="max-w-xl mx-auto px-4 pt-1 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {/* items */}
          <div key={slot} className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 rows-stagger">
            {items.map((item) => {
              const isOwnedItem = owned(item);
              const equipped = look[item.slot] === item.id;
              const isTrying = tryOn[item.slot]?.id === item.id;
              const r = RARITY[item.rarity];
              return (
                <button
                  key={item.id}
                  onClick={() => tap(item)}
                  aria-pressed={equipped || isTrying}
                  className={`wardrobe-tile style-tile relative flex flex-col items-stretch rounded-[18px] p-1.5 pb-2 text-left rar-${item.rarity} ${equipped ? 'is-on' : isTrying ? 'is-trying' : ''}`}
                  style={{ ['--rar' as string]: r.hex }}
                >
                  <div
                    className="style-plinth relative flex items-center justify-center rounded-[13px] overflow-hidden"
                    // The floor line sits right under the feet, so the character stands on it.
                    style={{ ['--floor' as string]: HEAD_SLOTS.has(item.slot) ? '101%' : item.slot === 'shoes' ? '80.5%' : '95%' }}
                  >
                    <Avatar
                      look={{ ...look, [item.slot]: item.id }}
                      size={84}
                      bare={item.slot !== 'backdrop'}
                      framing={HEAD_SLOTS.has(item.slot) ? 'head' : item.slot === 'backdrop' ? 'full' : item.slot === 'shoes' ? 'feet' : 'body'}
                      className={isOwnedItem || isTrying ? '' : 'saturate-[.75] opacity-90'}
                    />
                    {!isOwnedItem && (
                      <span className="absolute bottom-1 right-1 w-6 h-6 rounded-lg bg-black/45 flex items-center justify-center text-[#fff]">
                        <Icon name={item.unlock.kind === 'chest' ? 'df:chest' : item.unlock.kind === 'box' ? '📦' : item.unlock.kind === 'invite' ? '🤝' : item.unlock.kind === 'quiz' ? '💡' : '🔒'} size={12} />
                      </span>
                    )}
                    {equipped && (
                      <span className="absolute bottom-1 right-1 w-6 h-6 rounded-lg bg-amber-500 flex items-center justify-center text-[#fff]">
                        <Icon name="✓" size={12} strokeWidth={3} className="animate-check" />
                      </span>
                    )}
                  </div>
                  {/* Rarity gets its own line under the picture (never on top of the item); common items
                      leave it empty so every tile's name and price line up. */}
                  {/* Rarity bonuses (2026-12-07): the tier and its XP bonus share this line. */}
                  <span className="px-0.5 mt-1.5 h-[11px] flex items-center justify-between gap-1" aria-hidden={tierOf(item) === 'common'}>
                    <span className="px-label text-[8px] leading-none" style={{ color: TIER_META[tierOf(item)].hex }}>
                      {tierOf(item) === 'common' ? '' : tierLabel(tierOf(item))}
                    </span>
                    <PerkBadge perk={avatarPerk(item)} />
                  </span>
                  <span className="mt-0.5 px-0.5 text-[12px] font-semibold text-white leading-tight line-clamp-1">{item.name}</span>
                  <span className="flex items-center gap-1 min-w-0">
                    <span className={`px-0.5 mt-0.5 flex items-center gap-1 min-w-0 overflow-hidden whitespace-nowrap text-[10px] font-semibold ${equipped ? 'text-amber-300' : isTrying ? 'text-white' : isOwnedItem ? 'text-emerald-300' : 'text-slate-400'}`}>
                      {equipped ? 'Wearing' : isTrying ? L('Trying on', 'Matuojiesi') : isOwnedItem ? 'Owned' : item.unlock.kind === 'shop' ? (
                        <>
                          <Icon name="💎" size={10} />
                          <span className="num-px text-[14px] text-slate-200">{item.unlock.cost}</span>
                        </>
                      ) : unlockLabel(item)}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-5 rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-xs text-slate-400 space-y-1.5">
            <p className="text-sm font-bold text-white mb-1">{L('How to earn more', 'Kaip uždirbti daugiau')}</p>
            <p>
              <Icon name="💎" size="1.1em" className="icon-inline text-amber-300" />
              <b className="text-slate-200">{L('Coins:', 'Monetos:')}</b> {L('every XP you earn from quests is a coin to spend.', 'kiekvienas iš užduočių uždirbtas XP yra moneta, kurią gali išleisti.')}
            </p>
            <p>
              <Icon name="df:chest" size="1.1em" className="icon-inline text-violet-300" />
              <b className="text-slate-200">{L('Chests:', 'Skrynios:')}</b> {L('one for each perfect day, perfect week and new level.', 'po vieną už kiekvieną tobulą dieną, tobulą savaitę ir naują lygį.')}
            </p>
            <p>
              <Icon name="🔥" size="1.1em" className="icon-inline text-orange-400" />
              <b className="text-slate-200">{L('Milestones:', 'Etapai:')}</b> {L('streaks and levels unlock exclusive gear automatically.', 'serijos ir lygiai automatiškai atrakina išskirtinius daiktus.')}
            </p>
            <p className="pt-1 text-slate-500 tabular-nums">
              {L('All categories:', 'Visos kategorijos:')} {AVATAR_SLOTS.reduce((s, x) => s + counts[x.id].have, 0)} / {AVATAR_ITEMS.length} {L('collected', 'surinkta')}
            </p>
          </div>
        </div>
      </div>

      {trying.length > 0 && (
        <div className="shrink-0 border-t border-white/10 bg-surface px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sheet-in">
          <div className="max-w-xl mx-auto">
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar -mx-4 px-4">
              {trying.map((i) => (
                <button
                  key={i.id}
                  onClick={() => tap(i)}
                  className="tryon-chip shrink-0 flex items-center gap-1.5 rounded-full bg-white/[0.06] pl-2.5 pr-2 py-1 text-xs"
                  aria-label={`Take off ${i.name}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full`} style={{ background: RARITY[i.rarity].hex }} aria-hidden="true" />
                  <span className="font-semibold text-white">{i.name}</span>
                  <PerkBadge perk={avatarPerk(i)} />
                  <span className="text-slate-400">{hint(i)}</span>
                  <Icon name="✕" size={12} className="text-slate-500" />
                </button>
              ))}
            </div>
            {trying.length === 1 && <PerkLine kind="style" perk={avatarPerk(trying[0])} className="mt-2" />}
            <div className="mt-2.5 flex items-center gap-2">
              <p className="flex-1 min-w-0 text-[11px] text-slate-400 leading-snug">
                {buyable.length === 0
                  ? L('These can only be won, not bought. Open chests to get them.', 'Šių daiktų nusipirkti negalima, tik laimėti. Atidaryk skrynias.')
                  : canBuy
                    ? lockedOther
                      ? `Buys ${buyable.length} now. ${lockedOther} more can only be won.`
                      : `You'll have ${stats.availableShards - total} coins left.`
                    : `You need ${total - stats.availableShards} more coins. Every XP is a coin.`}
              </p>
              <button onClick={() => setTryOn({})} className="shrink-0 rounded-xl bg-white/[0.06] text-sm font-semibold text-slate-200 px-3.5 py-2.5">
                {L('Take off', 'Nusiimti')}
              </button>
              {buyable.length > 0 && (
                <button
                  disabled={!canBuy}
                  onClick={buyAll}
                  className="shrink-0 flex items-center gap-1.5 rounded-xl bg-amber-600 disabled:bg-white/10 disabled:text-slate-500 text-white text-sm font-bold px-4 py-2.5"
                >
                  <Icon name="💎" size={15} />
                  {buyable.length > 1 ? `Buy all · ${total}` : `Buy · ${total}`}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {chestOpen && <ChestOpening onClose={() => setChestOpen(false)} />}
      {newLook && <NewLook look={state.character} items={newLook.items} coins={newLook.coins} onDone={() => setNewLook(null)} />}
    </div>
  );
}

/** The fitting-room moment after buying style items: spin, spotlight, XP back (2026-11-17). */
function NewLook({ look, items, coins, onDone }: { look: Character; items: AvatarItem[]; coins: number; onDone: () => void }) {
  const xp = buyXp(coins);
  const [key] = useState(() => Date.now());
  useBackToClose(true, onDone);
  useEffect(() => {
    playUnlock(1);
    const t = setTimeout(onDone, 3200);
    return () => clearTimeout(t);
  }, [onDone]);
  // Same pixel unlock moment as World purchases (2026-12-03): flash, shake, pixel confetti, stamp.
  return (
    <div data-overlay className="br-stage theme-dark fixed inset-0 z-[86] flex flex-col items-center justify-center px-6 overflow-hidden" style={{ ['--ray' as string]: '#f9a8d4' }} onClick={onDone}>
      <span className="br-vignette" aria-hidden="true" />
      <span className="pr-rays" aria-hidden="true" />
      <div className="relative flex flex-col items-center br-shake">
        <div className="relative look-spin">
          <span className="br-ring" aria-hidden="true" />
          <PrizeHalo color="#f9a8d4" big />
          <div className="relative">
            <Avatar look={look} size={200} bare alive />
          </div>
        </div>
        <div className="pr-info mt-6 flex flex-col items-center text-center" data-on="">
          <p className="br-stamp px-label text-[22px] leading-none">{L('New look!', 'Nauja išvaizda!')}</p>
          <p className="pr-i2 mt-3 font-display text-[26px] font-semibold text-[#fff] text-center">{items.length === 1 ? items[0].name : `${items.length} new items`}</p>
          {xp > 0 && (
            <p className="pr-i4 mt-4">
              <span className="pr-owned num-px text-[20px]">+{xp} XP</span>
            </p>
          )}
          <p className="pr-i5 mt-8 text-[12px] text-slate-500">{L('Tap to continue', 'Bakstelėk, kad tęstum')}</p>
        </div>
      </div>
      <span className="br-flash" aria-hidden="true" />
      <PixelBurst fire={key} count={56} colors={['#f9a8d4', '#fcd34d', '#ffffff', '#c4b5fd']} />
    </div>
  );
}

const SKIP_PASS_CHANCE = 0.06;

const reduced = () =>
  typeof document !== 'undefined' && (document.documentElement.dataset.motion === 'reduce' || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

function ChestOpening({ onClose }: { onClose: () => void }) {
  const { state, stats, dispatch } = useApp();
  useBackToClose(true, onClose);
  // closed → charge (knocks that build up; rarer prizes knock more times) → opening (lid flies,
  // light pours out in the prize colour) → reveal (the prize rises out of the chest).
  // Reworked 2026-11-24: smoother, rarity-aware anticipation, no hard cut between chest and prize,
  // and a tap during the build-up skips straight to the opening.
  const [phase, setPhase] = useState<'closed' | 'charge' | 'opening' | 'reel' | 'reveal'>('closed');
  const [skipReel, setSkipReel] = useState(0);
  const [beat, setBeat] = useState(0);
  const [beats, setBeats] = useState(2);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  // undefined = not opened yet, null = coins (everything owned), 'skip' = a Skip Pass.
  const [prize, setPrize] = useState<AvatarItem | null | 'skip' | { world: WorldDrop } | { boost: BoostKind } | undefined>(undefined);
  const look = normalizeLook(state.character);
  const ctx = useMemo(() => ownership(state, stats), [state, stats]);

  function buzz(p: number | number[]) {
    try {
      navigator.vibrate?.(p);
    } catch {
      // optional
    }
  }
  function later(ms: number, fn: () => void) {
    timers.current.push(setTimeout(fn, ms));
  }
  function burst() {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setPhase('opening');
    buzz(70);
    // The lid pops, then the prize reel slides out and lands on what you won (2026-11-29).
    later(reduced() ? 150 : 480, () => setPhase(reduced() ? 'reveal' : 'reel'));
  }

  function openIt() {
    if (phase === 'charge') return burst();
    if (phase !== 'closed') return;
    // A small chance (6%) of a Skip Pass instead of an item.
    // The very first chest is a lucky one (epic or legendary, never a Skip Pass).
    const first = (state.chestsOpened ?? 0) === 0;
    // 0.3%: a legendary vehicle, the rarest thing in Squzo. Rolled before anything else.
    const legend = first ? null : rollLegendary(worldOf(state));
    // About 10% an XP boost ×2, 8% a coin boost ×2 (master plan task 5); never in the lucky first chest.
    const boost = !legend && !first ? rollChestBoost() : null;
    const skip = !legend && !first && !boost && Math.random() < SKIP_PASS_CHANCE;
    // Sometimes a chest holds something for your World (home decor, paint or even a vehicle).
    const worldDrop = legend ?? (!first && !skip && !boost && Math.random() < WORLD_DROP_CHANCE ? rollWorldDrop(worldOf(state)) : null);
    const won = skip || worldDrop || boost ? null : rollChest(ctx, Math.random, first);
    // The prize is saved the moment you tap, before the animation: closing or reloading the app
    // mid-animation can't re-roll a chest, and a chest can never pay out twice.
    dispatch({ type: 'OPEN_CHEST', itemId: won?.id ?? null, skip, worldId: worldDrop?.id, ...(boost ? { boost } : {}) });
    setPrize(boost ? { boost } : skip ? 'skip' : worldDrop ? { world: worldDrop } : won);
    // Rarer prizes build up longer: 2 knocks for common/rare, 3 for epic, 4 for legendary or better.
    const rar = worldDrop?.rarity ?? won?.rarity ?? 'rare';
    const n = rar === 'legendary' || rar === 'mythic' ? 4 : rar === 'epic' ? 3 : 2;
    setBeats(n);
    setBeat(0);
    if (reduced()) return burst();
    setPhase('charge');
    // The reel does the build-up now, so the chest just gives a couple of quick knocks.
    const k = Math.min(n, 2);
    setBeats(k);
    for (let i = 0; i < k; i++)
      later(i * 260, () => {
        setBeat(i + 1);
        buzz(18 + i * 10);
      });
    later(k * 260 + 80, burst);
  }
  const drop = prize && typeof prize === 'object' && 'world' in prize ? prize.world : null;
  const boostWon = prize && typeof prize === 'object' && 'boost' in prize ? prize.boost : null;
  const item = prize && prize !== 'skip' && !drop && !boostWon ? (prize as AvatarItem) : null;
  const r = drop
    ? RARITY[drop.rarity]
    : item
      ? RARITY[item.rarity]
      : boostWon
        ? { ...RARITY.epic, hex: boostWon === 'xp' ? '#a78bfa' : '#f59e0b', text: boostWon === 'xp' ? 'text-violet-300' : 'text-amber-300', label: 'Boost' }
        : prize === 'skip'
          ? { ...RARITY.epic, hex: '#14b8a6', text: 'text-teal-300', label: L('Rare drop', 'Retas laimikis') }
          : RARITY.legendary;
  const remaining = stats.chestsAvailable;
  const reelPrize = useMemo<ReelPrize | null>(
    () => (prize === undefined ? null : boostWon ? { kind: 'boost', boost: boostWon } : drop ? { kind: 'world', drop } : prize === 'skip' ? { kind: 'skip' } : item ? { kind: 'item', item } : { kind: 'coins' }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [prize],
  );
  const legendDrop = drop?.rarity === 'legendary' ? VEHICLES.find((v) => v.id === drop.id) : undefined;

  return (
    <div className="theme-dark box-stage fixed inset-0 z-[80] flex flex-col items-center justify-center px-6 backdrop-in" style={{ ['--ray' as string]: r.hex }}>
      <StageLight lit={phase === 'opening' || phase === 'reveal'} />
      {phase === 'opening' && <span className="chest-flash" aria-hidden="true" />}
      <button onClick={onClose} aria-label={L('Close', 'Uždaryti')} className="absolute top-[max(0.75rem,env(safe-area-inset-top))] right-3 w-10 h-10 flex items-center justify-center rounded-full text-slate-300 hover:bg-white/10">
        <Icon name="✕" size={20} />
      </button>

      {phase === 'reel' && reelPrize ? (
        <button type="button" onClick={() => setSkipReel((n) => n + 1)} className="w-full flex flex-col items-center" aria-label={L('Skip', 'Praleisti')}>
          <ChestArt size={120} open glow={r.hex} />
          <div className="w-full flex justify-center mt-5">
            <ChestReel prize={reelPrize} look={state.character} skip={skipReel} onDone={() => setPhase('reveal')} />
          </div>
          <p className="mt-6 font-display text-xl font-extrabold text-white">{L('Rolling…', 'Sukasi…')}</p>
          <p className="text-sm text-slate-400 mt-1">{L('Tap to skip', 'Bakstelėk, kad praleistum')}</p>
        </button>
      ) : phase !== 'reveal' ? (
        <button onClick={openIt} className="flex flex-col items-center" aria-label={phase === 'closed' ? L('Open chest', 'Atidaryti skrynią') : L('Skip', 'Praleisti')}>
          <div className="relative" style={{ ['--charge' as string]: String(beats ? beat / beats : 0) }}>
            {phase === 'charge' && <span className="chest-leak is-charging" style={{ ['--ray' as string]: r.hex }} aria-hidden="true" />}
            {phase === 'opening' && <OpenBurst color={r.hex} />}
            <div key={phase === 'charge' ? `k${beat}` : phase} className={phase === 'closed' ? 'animate-float-soft' : phase === 'charge' ? (beat > 0 ? 'chest-knock' : '') : 'chest-pop'} style={{ ['--amp' as string]: String(1 + beat * 0.55) }}>
              <ChestArt size={230} open={phase === 'opening'} glow={r.hex} shine={phase === 'closed'} />
            </div>
          </div>
          <p className="mt-6 font-display text-2xl font-extrabold text-white">{phase === 'closed' ? L('Tap to open', 'Bakstelėk, kad atidarytum') : phase === 'charge' ? L('Something is glowing…', 'Kažkas švyti…') : L('Opening…', 'Atidaroma…')}</p>
          <p className="text-sm text-slate-400 mt-1">
            {phase === 'charge'
              ? L('Tap to skip', 'Bakstelėk, kad praleistum')
              : phase === 'opening'
                ? '\u00a0'
                : (state.chestsOpened ?? 0) === 0
                ? L('Your first chest is a lucky one: epic or better!', 'Tavo pirma skrynia laiminga: epinis ar dar geresnis daiktas!')
                : L('Common 62% · Rare 26% · Epic 9.5% · Legendary 2.5% · World items · boosts ~18% · legendary vehicle 0.3%', 'Įprastas 62 % · Retas 26 % · Epinis 9,5 % · Legendinis 2,5 % · Pasaulio daiktai · stiprintuvai ~18 % · legendinė transporto priemonė 0,3 %')}
          </p>
        </button>
      ) : (
        <div className="flex flex-col items-center text-center">
          <div className="relative">
            <PrizeHalo color={r.hex} big={drop?.rarity === 'legendary' || item?.rarity === 'legendary'} />
            {drop ? (
              <div className="prize-card relative w-[180px] h-[180px] rounded-[28%] flex items-center justify-center chest-prize-rise bg-gradient-to-b from-[#26324a] to-[#141a28] ring-1 ring-white/15" style={{ boxShadow: `0 24px 50px -20px #000, inset 0 0 0 2px ${r.hex}66` }}>
                {drop.kind === 'vehicle' && VEHICLES.find((v) => v.id === drop.id) ? (
                  <VehicleDraw vehicle={VEHICLES.find((v) => v.id === drop.id)!} hex={vehicleHex(worldOf(state), VEHICLES.find((v) => v.id === drop.id)!)} parts={partsOf(worldOf(state), VEHICLES.find((v) => v.id === drop.id)!)} spin className="w-[160px] h-auto" />
                ) : (
                  <span className="flex flex-col items-center gap-2">
                    <Icon name={drop.kind === 'paint' ? '🎨' : DECOR_SLOTS.find((x) => x.id === drop.slot)?.icon ?? '🏠'} size={64} strokeWidth={1.6} className="text-white" />
                    {drop.color && <span className="w-16 h-3 rounded-full ring-2 ring-white/50" style={{ background: drop.color }} />}
                  </span>
                )}
              </div>
            ) : boostWon ? (
              <div className={`prize-card relative w-[180px] h-[180px] rounded-[28%] flex items-center justify-center chest-prize-rise bg-gradient-to-b ${boostWon === 'xp' ? 'from-violet-500 to-indigo-700' : 'from-amber-400 to-orange-700'}`} style={{ boxShadow: `0 24px 50px -20px #000` }}>
                <Icon name={boostWon === 'xp' ? '⚡' : '🪙'} size={96} strokeWidth={1.6} className="text-[#fff]" />
              </div>
            ) : prize === 'skip' ? (
              <div className="prize-card relative w-[180px] h-[180px] rounded-[28%] flex items-center justify-center chest-prize-rise bg-gradient-to-b from-teal-500 to-emerald-700" style={{ boxShadow: `0 24px 50px -20px #000` }}>
                <Icon name="⏭" size={96} strokeWidth={1.6} className="text-[#fff]" />
              </div>
            ) : (
              <div className="prize-card relative rounded-[28%] p-1.5 chest-prize-rise" style={{ background: `linear-gradient(160deg, ${r.hex}, color-mix(in srgb, ${r.hex} 55%, #000))`, boxShadow: `0 24px 50px -20px #000` }}>
                <Avatar look={item ? { ...look, [item.slot]: item.id } : look} size={180} />
              </div>
            )}
          </div>
          <p className={`chest-stamp mt-7 text-xs font-black uppercase tracking-[0.25em] ${r.text}`}>{legendDrop ? L('Legendary vehicle · 0.3%', 'Legendinė transporto priemonė · 0,3 %') : drop ? `${r.label} · World` : item ? r.label : boostWon ? L('Boost', 'Stiprintuvas') : prize === 'skip' ? L('Rare drop', 'Retas laimikis') : 'Bonus'}</p>
          <p className="font-display text-3xl font-extrabold text-white mt-1 fade-up [animation-delay:.1s]">
            {drop ? drop.name : item ? item.name : boostWon === 'xp' ? L('XP boost ×2', 'XP stiprintuvas ×2') : boostWon === 'coin' ? L('Coin boost ×2', 'Monetų stiprintuvas ×2') : prize === 'skip' ? L('Skip Pass', 'Praleidimo bilietas') : `+${CHEST_DUPLICATE_SHARDS} coins`}
          </p>
          <p className="text-sm text-slate-400 mt-1 fade-up [animation-delay:.15s] max-w-xs">
            {drop
              ? drop.kind === 'vehicle'
                ? legendDrop
                  ? `One of the five rarest things in Squzo. It adds +${legendDrop.xpBonus ?? 1}% XP to everything you do, for good.`
                  : L('A chest-only vehicle! Find it in your garage on the World tab.', 'Transporto priemonė tik iš skrynios! Rasi ją garaže, Pasaulio skiltyje.')
                : drop.kind === 'paint'
                  ? L('A chest-only paint for your vehicles. Use it in the garage.', 'Dažai tik iš skrynios tavo transporto priemonėms. Naudok garaže.')
                  : L('A chest-only item for your home. Nobody can buy this one.', 'Daiktas tik iš skrynios tavo namams. Niekas jo nenusipirks.')
              : item
              ? `New ${AVATAR_SLOTS.find((s) => s.id === item.slot)?.label.toLowerCase()} added to your wardrobe`
              : boostWon
                ? boostWon === 'xp'
                  ? L('Saved in your boosts. Switch it on from Today when you want double XP for 24 hours.', 'Išsaugota tavo stiprintuvuose. Įjunk jį Šiandien skiltyje, kai norėsi dvigubos XP 24 valandoms.')
                  : L('Saved in your boosts. Switch it on from Today when you want double coins for 24 hours.', 'Išsaugota tavo stiprintuvuose. Įjunk jį Šiandien skiltyje, kai norėsi dvigubų monetų 24 valandoms.')
              : prize === 'skip'
                ? L('Skip one daily quest on a busy day without losing your streak. Use it from the Today screen.', 'Užimtą dieną praleisk vieną dienos užduotį neprarasdamas serijos. Naudok Šiandien ekrane.')
                : L('You\'ve collected everything a chest can give!', 'Surinkai viską, ką gali duoti skrynia!')}
          </p>
          <div className="flex gap-2.5 mt-7 fade-up [animation-delay:.2s]">
            {drop?.kind === 'decor' && drop.slot && (
              <button
                onClick={() => {
                  dispatch({ type: 'WORLD_PLACE', slot: drop.slot!, itemId: drop.id });
                  onClose();
                }}
                className="rounded-2xl bg-amber-600 hover:bg-amber-500 text-white font-bold px-5 py-3"
              >
                {L('Put it in my home', 'Pastatyti namuose')}
              </button>
            )}
            {item && (
              <button
                onClick={() => {
                  dispatch({ type: 'EQUIP_COSMETIC', slot: item.slot, itemId: item.id });
                  onClose();
                }}
                className="rounded-2xl bg-amber-600 hover:bg-amber-500 text-white font-bold px-5 py-3"
              >
                {L('Wear it', 'Apsivilkti')}
              </button>
            )}
            {remaining > 0 ? (
              <button
                onClick={() => {
                  setPrize(undefined);
                  setBeat(0);
                  setSkipReel(0);
                  setPhase('closed');
                }}
                className="rounded-2xl bg-violet-500 hover:bg-violet-400 text-white font-bold px-5 py-3"
              >
                {Lf(`Open next (${remaining})`, `Atidaryti kitą (${remaining})`, 'Open next ({0})', [remaining])}
              </button>
            ) : (
              <button onClick={onClose} className="rounded-2xl bg-white/10 border border-white/10 text-white font-semibold px-5 py-3">
                {L('Nice!', 'Puiku!')}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** The character standing in the pixel dressing room, big enough to see every detail. */
function StudioStage({ look }: { look: Character }) {
  const key = JSON.stringify(look);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const hero = useMemo(() => characterUrl(avatarPixels(look)), [key]);
  const pct = (n: number, of: number) => `${(n / of) * 100}%`;
  return (
    <span className="studio-stage relative block w-full h-full rounded-[22px] overflow-hidden" style={{ aspectRatio: `${STUDIO_W} / ${STUDIO_H}` }}>
      <img src={studioUrl()} alt="" className="px-art absolute inset-0 w-full h-full" draggable={false} />
      <img
        key={key}
        src={hero}
        alt=""
        draggable={false}
        className="px-art absolute studio-hero avatar-swap"
        style={{ left: pct(16, STUDIO_W), top: pct(STUDIO_FLOOR + 1 - 31, STUDIO_H), width: pct(32, STUDIO_W), height: pct(32, STUDIO_H) }}
      />
    </span>
  );
}
