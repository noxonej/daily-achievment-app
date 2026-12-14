import type { WorldState } from '../lib/types';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { L } from '../lib/lang';
import { createPortal } from 'react-dom';
import { useApp } from '../store/AppContext';
import { useBackToClose } from '../lib/backstack';
import { buyXp } from '../lib/xp';
import { Coin } from '../components/Coin';
import { Icon } from '../components/Icon';
import { StageLight } from '../components/fx/RewardFx';
import { PixelBurst } from '../components/fx/PixelBurst';
import { playUnlock, primeSound } from '../lib/focusTimer';
import './reveal.css';
import { PerkLine } from '../components/PerkChip';
import { decorTier } from '../lib/perks';
import { VehicleDraw } from './VehicleDraw';
import { HomeThumb } from './room/Room';
import { garageSceneUrl } from './px/garage';
import { DECOR, GARAGE_ENVS, GARAGE_SPOTS, GARAGE_UPGRADES, PAINTS, PARTS, PROPERTIES, RARITY_COLOR, VEHICLES, garageEnvOf, garageDecorOf, fitsGarage, partsOf, vehicleHex, worldOf, type Vehicle } from './catalog';
import { contentText } from '../lib/contentText';

/**
 * Buying, made fun (2026-11-17). A shop sheet that shows the thing on a lit plinth with what it
 * costs, what you'll have left and the XP you get back; you hold the button to buy (like a game
 * shop), then the thing materialises in its real place (see PurchaseToast).
 */

export type Kind = 'vehicle' | 'home' | 'decor' | 'upgrade' | 'garage';

export interface Buyable {
  id: string;
  name: string;
  coins: number;
  vehicleId?: string;
}

export function kindOf(id: string): Kind {
  if (VEHICLES.some((v) => v.id === id)) return 'vehicle';
  if (PROPERTIES.some((p) => p.id === id)) return 'home';
  if (GARAGE_ENVS.some((g) => g.id === id) || GARAGE_SPOTS.some((g) => g.id === id) || GARAGE_UPGRADES.some((g) => g.id === id)) return 'garage';
  if (PAINTS.some((p) => p.id === id) || PARTS.some((p) => p.id === id)) return 'upgrade';
  return 'decor';
}

const LABEL: Record<Kind, { tag: string; done: string; color: string }> = {
  vehicle: { tag: 'New ride', done: 'Parked in your garage.', color: '#7cc7ff' },
  home: { tag: 'New home', done: 'Welcome home.', color: '#fcd34d' },
  decor: { tag: 'For your room', done: 'Placed in your room.', color: '#f9a8d4' },
  upgrade: { tag: 'Upgrade', done: 'Fitted to your car.', color: '#a3e635' },
  garage: { tag: 'Garage', done: 'Built into your garage.', color: '#c4b5fd' },
};

/** The thing itself, drawn the way the game draws it. */
export function BuyArt({ item, decorThumb, big = false }: { item: Buyable; decorThumb?: (id: string) => ReactNode; big?: boolean }) {
  const { state } = useApp();
  const world = worldOf(state);
  const kind = kindOf(item.id);
  if (kind === 'vehicle') {
    const v = VEHICLES.find((x) => x.id === item.id)!;
    return <VehicleDraw vehicle={v} hex={vehicleHex(world, v)} parts={partsOf(world, v)} className={big ? 'w-[min(280px,78vw)]' : 'w-[220px]'} />;
  }
  if (kind === 'upgrade') {
    const v: Vehicle | undefined = VEHICLES.find((x) => x.id === item.vehicleId);
    if (!v) return null;
    const paint = PAINTS.find((p) => p.id === item.id);
    const part = PARTS.find((p) => p.id === item.id);
    return <VehicleDraw vehicle={v} hex={paint?.hex ?? vehicleHex(world, v)} parts={{ ...partsOf(world, v), ...(part ? { [part.kind]: part.value } : {}) }} className={big ? 'w-[min(280px,78vw)]' : 'w-[220px]'} />;
  }
  if (kind === 'home') return <HomeThumb id={item.id} className={`${big ? 'w-[min(300px,80vw)]' : 'w-[240px]'} aspect-[16/10] rounded-2xl`} />;
  if (GARAGE_UPGRADES.some((g) => g.id === item.id))
    return <img src={garageSceneUrl(previewEnv(world, item.id), new Set(), garageDecorOf(world, previewEnv(world, item.id), item.id))} alt="" className={`px-art ${big ? 'w-[min(300px,80vw)]' : 'w-[240px]'} rounded-2xl`} />;
  if (kind === 'garage' && GARAGE_ENVS.some((g) => g.id === item.id)) return <img src={garageSceneUrl(item.id, new Set())} alt="" className={`px-art ${big ? 'w-[min(300px,80vw)]' : 'w-[240px]'} rounded-2xl`} />;
  const d = DECOR.find((x) => x.id === item.id);
  if (d && decorThumb) return <div className={big ? 'w-[220px]' : 'w-[180px]'}>{decorThumb(d.id)}</div>;
  // Anything without its own art (like a bigger garage) still gets a proper card instead of an empty plinth.
  return (
    <div className={`${big ? 'w-[180px] h-[180px]' : 'w-[140px] h-[140px]'} rounded-[28%] flex flex-col items-center justify-center gap-1 bg-gradient-to-b from-[#26324a] to-[#141a28] ring-1 ring-white/15`}>
      <Icon name={kind === 'garage' ? '🚗' : '🎁'} size={big ? 72 : 56} strokeWidth={1.6} className="text-white" />
      {kind === 'garage' && <span className="px-label text-[10px] text-violet-200">{L('+ space', '+ vieta')}</span>}
    </div>
  );
}

/** Step 1: the shop sheet. Hold to buy. */
export function PurchaseSheet({ item, balance, onCancel, onBuy, decorThumb }: { item: Buyable | null; balance: number; onCancel: () => void; onBuy: () => void; decorThumb?: (id: string) => ReactNode }) {
  // The hold fill is written straight to the button's CSS variable each frame. Before (2026-11-25)
  // it was React state, so the whole sheet, art included, re-rendered ~40 times per purchase.
  const [holding, setHolding] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const raf = useRef(0);
  const start = useRef(0);
  useBackToClose(!!item, onCancel);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  if (!item) return null;
  const kind = kindOf(item.id);
  const label = LABEL[kind];
  const left = balance - item.coins;
  const xp = buyXp(item.coins);

  const HOLD_MS = 650;
  const fill = (p: number) => btn.current?.style.setProperty('--hold', `${p * 100}%`);
  function down() {
    primeSound();
    cancelAnimationFrame(raf.current);
    start.current = performance.now();
    setHolding(true);
    const step = (t: number) => {
      const p = Math.min(1, (t - start.current) / HOLD_MS);
      fill(p);
      if (p >= 1) {
        try {
          navigator.vibrate?.(30);
        } catch {
          // optional
        }
        fill(0);
        setHolding(false);
        onBuy();
        return;
      }
      raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
  }
  function up() {
    cancelAnimationFrame(raf.current);
    fill(0);
    setHolding(false);
  }

  return createPortal(
    <div data-overlay className="theme-dark fixed inset-0 z-[85] flex items-end justify-center bg-black/60 backdrop-in" onClick={onCancel}>
      <div className="shop-sheet w-full max-w-md rounded-t-[28px] px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sheet-up" onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto w-10 h-1 rounded-full bg-white/20" />
        <div className="relative mt-3 h-[170px] flex items-end justify-center">
          <StageLight tint={label.color} lit />
          <span className="shop-plinth absolute bottom-1 left-1/2 -translate-x-1/2" aria-hidden="true" />
          <div className="relative mb-4 shop-float">
            <BuyArt item={item} decorThumb={decorThumb} />
          </div>
        </div>
        <p className="mt-2 text-center px-label text-[10px]" style={{ color: label.color }}>{contentText(label.tag)}</p>
        <p className="text-center font-display text-[24px] font-semibold text-[#fff] leading-tight mt-1">{item.name}</p>
        <PerkLine id={item.id} className="mt-3" />

        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <div className="shop-stat">
            <span className="flex items-center justify-center gap-1">
              <Coin size={14} />
              <span className="num-px text-[22px] text-[#fff]">{item.coins.toLocaleString()}</span>
            </span>
            <span className="px-label text-[8px] text-slate-400">{L('Price', 'Kaina')}</span>
          </div>
          <div className="shop-stat">
            <span className={`num-px text-[22px] ${left < 0 ? 'text-red-300' : 'text-[#fff]'}`}>{Math.max(0, left).toLocaleString()}</span>
            <span className="px-label text-[8px] text-slate-400">{L('Left after', 'Liks')}</span>
          </div>
          <div className="shop-stat">
            <span className="num-px text-[22px] text-emerald-300">+{xp}</span>
            <span className="px-label text-[8px] text-slate-400">{L('XP back', 'XP atgal')}</span>
          </div>
        </div>

        <button
          onPointerDown={down}
          onPointerUp={up}
          onPointerLeave={up}
          onPointerCancel={up}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onBuy()}
          onContextMenu={(e) => e.preventDefault()}
          ref={btn}
          className="shop-buy relative mt-4 w-full overflow-hidden rounded-2xl py-4 text-[16px] font-bold text-[#1a1205] select-none touch-none"
        >
          <span className="relative z-[1] flex items-center justify-center gap-2">
            <Icon name="🛒" size={18} />
            {holding ? L('Keep holding…', 'Laikyk toliau…') : L('Hold to buy', 'Laikyk, kad pirktum')}
          </span>
        </button>
        <button onClick={onCancel} className="mt-2 w-full py-2.5 text-[14px] font-semibold text-slate-400 hover:text-white">
          {L('Not now', 'Ne dabar')}
        </button>
      </div>
    </div>,
    document.body,
  );
}

type Rarity = Vehicle['rarity'];
const RARITY_LABEL: Record<Rarity, string> = { common: 'Common', rare: 'Rare', epic: 'Epic', legendary: 'Legendary' };

/** How special a purchase is: vehicles have their own rarity, homes their tier, the rest goes by price. */
export function rarityOf(item: Buyable): Rarity {
  const v = VEHICLES.find((x) => x.id === item.id);
  if (v) return v.rarity;
  const home = PROPERTIES.find((p) => p.id === item.id);
  if (home) return home.tier >= 6 ? 'legendary' : home.tier >= 5 ? 'epic' : home.tier >= 3 ? 'rare' : 'common';
  const d = DECOR.find((x) => x.id === item.id);
  if (d) {
    const t = decorTier(d);
    return t === 'legendary' || t === 'mythic' ? 'legendary' : t === 'epic' ? 'epic' : t === 'rare' ? 'rare' : 'common';
  }
  return item.coins >= 6000 ? 'legendary' : item.coins >= 1500 ? 'epic' : item.coins >= 300 ? 'rare' : 'common';
}

function reducedMotion(): boolean {
  try {
    return document.documentElement.dataset.motion === 'reduce' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

function buzz(p: number | number[]) {
  try {
    navigator.vibrate?.(p);
  } catch {
    // optional
  }
}

const STAMP: Record<Kind, string> = { vehicle: 'New ride!', home: 'New home!', decor: 'New item!', upgrade: 'Upgraded!', garage: 'Built!' };
const LEVEL: Record<Rarity, 0 | 1 | 2 | 3> = { common: 0, rare: 1, epic: 2, legendary: 3 };
/** How long the build-up lasts and how long the result stays, by rarity (ms). */
const CHARGE = [420, 650, 900, 1200];
const HOLD = [2000, 2300, 2700, 3300];

/**
 * Step 2 (rebuilt 2026-12-03, Jonas: "I bought a motorcycle and nothing"): a short pixel-game
 * unlock moment before the thing appears in its real place. The item shows as a dark silhouette
 * that shakes harder the rarer it is, then a white flash, a screen shake, pixel confetti, light
 * rays (rare and up), an 8-bit jingle and a "New ride!" stamp. About 2.5 s, tap to skip.
 * transform/opacity/filter only plus one tiny canvas that stops by itself, so it stays smooth on
 * low-end Android. When it closes, WorldView lets the room build the item / the ride drive in.
 */
export function BuyReveal({ item, onDone, decorThumb }: { item: (Buyable & { key: number }) | null; onDone: () => void; decorThumb?: (id: string) => ReactNode }) {
  const [phase, setPhase] = useState<'charge' | 'pop' | 'out'>('charge');
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const done = useRef(onDone);
  done.current = onDone;
  const rarity = item ? rarityOf(item) : 'common';
  const lv = LEVEL[rarity];
  useBackToClose(!!item, () => close());

  function clear() {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }
  function close() {
    clear();
    setPhase('out');
    timers.current.push(setTimeout(() => done.current(), 260));
  }
  function pop() {
    clear();
    setPhase('pop');
    playUnlock(lv);
    buzz(lv >= 2 ? [40, 30, 70] : [35, 25, 40]);
    timers.current.push(setTimeout(close, HOLD[lv]));
  }

  useEffect(() => {
    if (!item) return;
    clear();
    if (reducedMotion()) {
      setPhase('pop');
      playUnlock(lv);
      timers.current.push(setTimeout(close, 2600));
    } else {
      setPhase('charge');
      // little knocks during the build-up
      for (let k = 1; k <= lv + 1; k++) timers.current.push(setTimeout(() => buzz(12 + k * 4), (CHARGE[lv] / (lv + 2)) * k));
      timers.current.push(setTimeout(pop, CHARGE[lv]));
    }
    return clear;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.key]);

  if (!item) return null;
  const kind = kindOf(item.id);
  // Common grey looks flat on a big moment, so common things glow in their own kind's colour.
  const color = rarity === 'common' ? LABEL[kind].color : RARITY_COLOR[rarity];
  const xp = buyXp(item.coins);
  const soft = kind === 'home' || (kind === 'garage' && !VEHICLES.some((v) => v.id === item.id));
  const popped = phase !== 'charge';
  return createPortal(
    <div
      data-overlay
      className={`br-stage theme-dark fixed inset-0 z-[86] flex flex-col items-center justify-center px-6 overflow-hidden ${phase === 'out' ? 'pr-out' : ''} is-${rarity}`}
      style={{ ['--ray' as string]: color, ['--charge-ms' as string]: `${CHARGE[lv]}ms`, ['--knocks' as string]: lv + 1 }}
      onClick={() => (phase === 'charge' ? pop() : close())}
      role="dialog"
      aria-label={`${contentText(STAMP[kind])} ${item.name}`}
    >
      <span className="br-vignette" aria-hidden="true" />
      {popped && lv >= 1 && <span className="pr-rays" aria-hidden="true" />}
      <div key={popped ? 'p' : 'c'} className={`relative flex flex-col items-center ${popped ? 'br-shake' : ''}`}>
        <div className="br-pod relative flex items-center justify-center">
          {popped && <span className="br-ring" aria-hidden="true" />}
          {popped && lv >= 2 && <span className="br-ring br-ring-2" aria-hidden="true" />}
          <div className={popped ? 'br-slam' : 'br-charge'}>
            <div className={`${popped ? 'br-lit' : 'br-sil'} ${soft ? 'pr-soft' : ''}`}>
              <BuyArt item={item} decorThumb={decorThumb} big />
            </div>
          </div>
        </div>
        <div className="pr-info mt-4 flex flex-col items-center text-center" data-on={popped ? '' : undefined}>
          <p className="br-stamp px-label text-[22px] leading-none pr-i1">{contentText(STAMP[kind])}</p>
          <p className="pr-i2 mt-3 font-display text-[26px] font-semibold text-[#fff] leading-tight">{item.name}</p>
          <p className="pr-i3 mt-2 flex items-center gap-2">
            <span className="pr-rarity px-label text-[10px]" style={{ color, borderColor: color }}>{RARITY_LABEL[rarity]}</span>
            <span className="text-[12px] text-slate-400">{contentText(LABEL[kind].done)}</span>
          </p>
          {xp > 0 && (
            <p className="pr-i4 mt-4">
              <span className="pr-owned num-px text-[20px]">+{xp} XP</span>
            </p>
          )}
          <p className="pr-i5 mt-6 text-[12px] text-slate-500">{L('Tap to continue', 'Paliesk, kad tęstum')}</p>
        </div>
      </div>
      {popped && <span className="br-flash" aria-hidden="true" />}
      <PixelBurst fire={popped ? item.key : 0} count={[28, 44, 64, 96][lv]} colors={[color, '#fcd34d', '#ffffff', color, '#fde68a']} />
    </div>,
    document.body,
  );
}

/** Show a new garage decoration where it fits: your place, or the workshop if yours has no spot for it. */
function previewEnv(world: WorldState, id: string): string {
  const here = garageEnvOf(world).id;
  return fitsGarage(here, id) ? here : 'gx-workshop';
}
