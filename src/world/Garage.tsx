import { useEffect, useMemo, useState } from 'react';
import { PerkLine } from '../components/PerkChip';
import { TIER_META, tierLabel, vehiclePerk, vehicleTier } from '../lib/perks';
import { createPortal } from 'react-dom';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { L, Lf } from '../lib/lang';
import { giveAwayQuote, sellQuote } from './sell';
import { useApp } from '../store/AppContext';
import { useBackToClose } from '../lib/backstack';
import { avatarPixels } from '../components/PixelAvatar';
import { Coin } from '../components/Coin';
import { Icon } from '../components/Icon';
import type { CarMods, DerivedStats, WorldState } from '../lib/types';
import {
  CLASS_LABEL,
  GARAGE_ENVS,
  GARAGE_SPOTS,
  LEGENDARY_BONUS_CAP,
  LEGENDARY_CHEST_CHANCE,
  PAINTS,
  PAINT_FAMILIES,
  PARTS,
  partRarity,
  paintOf,
  RARITY_COLOR,
  TROPHIES,
  VEHICLES,
  canFit,
  canUnlock,
  garageEnvOf,
  GARAGE_UPGRADES,
  garageUpgradesOf,
  garageDecorOf,
  GARAGE_SLOTS,
  ENV_SLOTS,
  type GarageSlot,
  tunedStats,
  garageSpots,
  garageUsed,
  isCar,
  legendaryBonus,
  legendaryPicksReady,
  legendaryPool,
  ownedVehicles,
  owns,
  partKinds,
  partsOf,
  fitsPart,
  refundedVehicles,
  trophiesEarned,
  vehicleHex,
  worldOf,
  type Part,
  type Vehicle,
  type VehicleClass,
} from './catalog';
import { CAR_H, CAR_W, GY } from './px/cars';
import { FLOOR, SCENE_H, SCENE_W, garageSceneUrl, stageLift } from './px/garage';
import { CharacterSprite, HEADROOM, SPRITE_H, SPRITE_W } from './char/CharacterSprite';
import { finishThumb, vehicleSprite, vehicleWheelThumb } from './px/sprite';
import { TW_W } from './px/twowheel';
import { BuyButton, Requirements } from './ui';
import { CarFund } from './CarFund';
import type { Pending } from './WorldView';

/* ---------------------------------------------------------------- the scene */

/**
 * The garage as one pixel-art picture: the place you built, the upgrades you fitted, the trophies
 * you earned, and your character standing next to the vehicle in the spotlight. Everything shares
 * one pixel size. Rare rides get a coloured light, epic and legendary ones sparkle.
 */
export function GarageScene({
  world,
  stats,
  vehicle,
  hex,
  parts,
  look,
  env,
  upgrades,
  earned: earnedProp,
  className = '',
  swapKey,
  arrive,
  fit,
}: {
  world: WorldState;
  /** Your stats (for the trophies). A visitor's garage passes `earned` instead. */
  stats?: DerivedStats;
  earned?: Set<string>;
  vehicle: Vehicle | null;
  hex?: string;
  parts?: CarMods;
  look: Parameters<typeof avatarPixels>[0];
  env?: string;
  /** Upgrades to show (to preview one you don't have yet). Defaults to the ones you own. */
  upgrades?: Set<string>;
  className?: string;
  swapKey?: string | number;
  /** A new `arrive` value drives the vehicle in and makes the character cheer. */
  arrive?: number;
  /** Something new fitted: scanned onto the car, or (all) built into the whole garage. */
  fit?: { key: number; all?: boolean };
}) {
  const mine = useMemo(() => (stats ? trophiesEarned(stats) : new Set<string>()), [stats]);
  const earned = earnedProp ?? mine;
  const place = env ?? garageEnvOf(world).id;
  const up = upgrades ?? garageDecorOf(world, place);
  const vw = vehicle ? (isCar(vehicle) ? CAR_W : TW_W) : 0;
  // Vehicle: right of centre, wheels on the floor line. Character: to its left.
  const vx = vehicle ? (isCar(vehicle) ? 58 : 86) : 0;
  const stage = vehicle ? { x0: vx + 4, x1: vx + vw - 4 } : undefined;
  const bg = garageSceneUrl(place, earned, up, stage);
  const car = vehicle ? vehicleSprite(vehicle, hex ?? vehicleHex(world, vehicle), parts ?? partsOf(world, vehicle), { crop: false, lights: place === 'gx-rooftop' }) : null;
  const lift = vehicle ? stageLift(up) : 0;
  const pct = (n: number, of: number) => `${(n / of) * 100}%`;
  const rarity = vehicle?.rarity ?? 'common';
  const shine = rarity === 'epic' || rarity === 'legendary';
  const clip = useMemo(() => (arrive ? { name: 'celebrate' as const, key: arrive } : null), [arrive]);
  const heroX = vehicle ? vx - 28 : 80;
  const box = (x: number, y: number, w: number, h: number) => ({ left: pct(x, SCENE_W), top: pct(y, SCENE_H), width: pct(w, SCENE_W), height: pct(h, SCENE_H) });
  return (
    <div className={`garage-scene relative w-full overflow-hidden ${className}`} style={{ aspectRatio: `${SCENE_W} / ${SCENE_H}` }}>
      <img key={bg.length + place} src={bg} alt="" className="px-art absolute inset-0 w-full h-full garage-bg" draggable={false} />
      {vehicle && rarity !== 'common' && <span className={`garage-rarity is-${rarity}`} style={{ ['--rc' as string]: RARITY_COLOR[rarity] }} aria-hidden="true" />}
      {car && vehicle && up.has('gu-floor') && (
        // The shine on the floor: the vehicle mirrored under the floor line.
        <span className="absolute overflow-hidden pointer-events-none" style={box(0, FLOOR + 1 - lift, SCENE_W, SCENE_H - FLOOR)} aria-hidden="true">
          <img
            key={`r-${vehicle.id}-${swapKey ?? ''}`}
            src={car.url}
            alt=""
            draggable={false}
            className="px-art absolute garage-reflect"
            style={{ left: pct(vx, SCENE_W), top: `${(-(CAR_H - GY) / (SCENE_H - FLOOR)) * 100}%`, width: pct(vw, SCENE_W), height: `${(CAR_H / (SCENE_H - FLOOR)) * 100}%` }}
          />
        </span>
      )}
      {car && vehicle && (
        <img
          key={`${vehicle.id}-${swapKey ?? ''}-${arrive ?? ''}`}
          src={car.url}
          alt={vehicle.name}
          draggable={false}
          className={`px-art absolute ${arrive ? 'garage-veh-arrive' : 'garage-veh'}`}
          style={box(vx, FLOOR - GY - lift, vw, CAR_H)}
        />
      )}
      {vehicle && shine && (
        <span className="absolute pointer-events-none" style={box(vx, FLOOR - GY - lift, vw, CAR_H)} aria-hidden="true">
          {[14, 38, 61, 83].map((l, i) => (
            <span key={i} className="garage-spark" style={{ left: `${l}%`, top: `${[30, 52, 24, 46][i]}%`, animationDelay: `${i * 0.7}s`, ['--rc' as string]: RARITY_COLOR[rarity] }} />
          ))}
        </span>
      )}
      {fit && (
        <span key={`fit-${fit.key}`} className={`garage-fit pointer-events-none ${fit.all ? 'is-all' : ''}`} style={fit.all ? box(0, 0, SCENE_W, SCENE_H) : box(vx, FLOOR - GY - lift, vw, CAR_H)} aria-hidden="true">
          <span className="garage-fit-bar" />
        </span>
      )}
      {arrive ? <span key={`dust-${arrive}`} className="garage-dust" style={box(vx + vw - 30, FLOOR - 8, 40, 10)} aria-hidden="true" /> : null}
      <span className="absolute" style={box(heroX, FLOOR - 31 - HEADROOM, SPRITE_W, SPRITE_H)}>
        <CharacterSprite look={look} base="idle" clip={clip} title={L('You', 'Tu')} />
      </span>
    </div>
  );
}

/* ---------------------------------------------------------------- garage section */

type Filter = 'all' | 'owned' | VehicleClass;
const FILTERS: Filter[] = ['all', 'owned', 'car', 'special', 'legendary', 'motorcycle', 'escooter', 'bicycle'];
type TabId = keyof CarMods | 'paint';
/** Customise tabs in groups (2026-12-09): Paint, Wheels, Body or Parts, Lights. Labels depend on the vehicle. */
const PART_GROUPS: Array<{ id: string; label: string; lt: string; tabs: TabId[] }> = [
  { id: 'paint', label: 'Paint', lt: 'Dažai', tabs: ['paint', 'finish', 'livery', 'decal'] },
  { id: 'wheels', label: 'Wheels', lt: 'Ratai', tabs: ['rim', 'rimColor', 'tyre'] },
  { id: 'body', label: 'Body', lt: 'Kėbulas', tabs: ['spoiler', 'kit', 'stance', 'tint'] },
  { id: 'parts', label: 'Parts', lt: 'Dalys', tabs: ['exhaust', 'bars', 'seat', 'fairing', 'screen', 'mirrors', 'stance'] },
  { id: 'lights', label: 'Lights', lt: 'Šviesos', tabs: ['glow'] },
];

function tabLabel(id: TabId, v: Vehicle): string {
  const bike = v.cls === 'bicycle';
  const labels: Record<TabId, [string, string]> = {
    paint: ['Colour', 'Spalva'],
    finish: bike ? ['Frame finish', 'Rėmo apdaila'] : ['Finish', 'Apdaila'],
    livery: ['Wraps', 'Plėvelės'],
    decal: bike ? ['Frame decals', 'Rėmo lipdukai'] : ['Tank decals', 'Bako lipdukai'],
    rim: ['Rims', 'Ratlankiai'],
    rimColor: ['Rim finish', 'Ratlankių apdaila'],
    tyre: ['Tyres', 'Padangos'],
    spoiler: ['Spoiler', 'Spoileris'],
    kit: ['Body kit', 'Kėbulo komplektas'],
    stance: ['Height', 'Aukštis'],
    tint: ['Windows', 'Langai'],
    exhaust: ['Exhaust', 'Duslintuvas'],
    bars: ['Handlebars', 'Vairas'],
    seat: bike ? ['Saddle', 'Balnelis'] : ['Seat', 'Sėdynė'],
    fairing: ['Fairing', 'Apdangalas'],
    screen: ['Windscreen', 'Stiklas'],
    mirrors: ['Mirrors', 'Veidrodėliai'],
    glow: ['Underglow', 'Neonas apačioje'],
  };
  return L(...labels[id]);
}

/** The groups and tabs this vehicle has. Height sits under Body on cars and under Parts on two-wheelers. */
function groupsFor(v: Vehicle, kinds: Array<keyof CarMods>) {
  const car = isCar(v);
  return PART_GROUPS.filter((g) => (car ? g.id !== 'parts' : g.id !== 'body'))
    .map((g) => ({ ...g, tabs: g.tabs.filter((t) => t === 'paint' || kinds.includes(t)) }))
    .filter((g) => g.tabs.length > 0);
}

export function GarageSection({ stats, onBuy, bought }: { stats: DerivedStats; onBuy: (p: Pending) => void; bought: { id: string; key: number } | null }) {
  const { state, dispatch } = useApp();
  const world = worldOf(state);
  const owned = ownedVehicles(world);
  const spots = garageSpots(world);
  const full = garageUsed(world) >= spots;
  const [inspectId, setInspectId] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [tab, setTab] = useState<TabId>('paint');
  const [tryPart, setTryPart] = useState<Part | null>(null);
  const [tryPaint, setTryPaint] = useState<string | null>(null);
  const [tryEnv, setTryEnv] = useState<string | null>(null);
  const [tryUp, setTryUp] = useState<string | null>(null);
  const [decorSlot, setDecorSlot] = useState<GarageSlot>('stage');
  const [picking, setPicking] = useState(false);

  const featured = VEHICLES.find((v) => v.id === world.vehicle && owns(world, v.id)) ?? owned[0] ?? VEHICLES[0];
  const stage = (inspectId && VEHICLES.find((v) => v.id === inspectId)) || featured;
  const have = owns(world, stage.id);
  const car = isCar(stage);
  const parts: Required<CarMods> = { ...partsOf(world, stage), ...(tryPart ? { [tryPart.kind]: tryPart.value } : {}) };
  const hex = tryPaint ?? vehicleHex(world, stage);
  const gate = canUnlock(stage.unlock, stats);
  const picks = legendaryPicksReady(world, stats);
  const bonus = legendaryBonus(world);
  const refunds = refundedVehicles(world);
  const refundSeen = (state.guide ?? []).includes('garage-refund-2026-11');
  const myUpgrades = garageUpgradesOf(world);
  const here = garageEnvOf(world).id;
  const shownEnv = tryEnv ?? here;
  const showing = garageDecorOf(world, shownEnv);
  // Show the garage when something new arrives in it.
  useEffect(() => {
    if (bought && !GARAGE_SPOTS.some((g) => g.id === bought.id)) document.querySelector('.garage-card')?.scrollIntoView({ behavior: 'instant', block: 'center' });
  }, [bought]);
  const tuned = tunedStats(stage, parts);
  const quote = sellQuote(world, stage.id);
  const [selling, setSelling] = useState<{ id: string; tx: string } | null>(null);
  const sellingQuote = selling ? sellQuote(world, selling.id) : null;
  const sellingName = selling ? VEHICLES.find((v) => v.id === selling.id)?.name ?? '' : '';
  const giftQuote = giveAwayQuote(world, stage.id);
  const [gifting, setGifting] = useState<{ id: string; tx: string } | null>(null);
  const giftingName = gifting ? VEHICLES.find((v) => v.id === gifting.id)?.name ?? '' : '';
  const parked = owned.filter((v) => v.id !== stage.id);

  const list = useMemo(() => {
    const l = VEHICLES.filter((v) => (filter === 'all' ? true : filter === 'owned' ? owns(world, v.id) : v.cls === filter));
    const rank = (v: Vehicle) => (owns(world, v.id) ? 0 : v.cls === 'legendary' ? 3 : v.unlock.chest ? 2 : 1);
    return [...l].sort((a, b) => rank(a) - rank(b) || a.unlock.level - b.unlock.level || a.unlock.coins - b.unlock.coins);
  }, [filter, world]);
  const count = (f: Filter) => VEHICLES.filter((v) => (f === 'all' ? true : f === 'owned' ? owns(world, v.id) : v.cls === f)).length;

  function inspect(v: Vehicle) {
    setInspectId(v.id === featured.id ? null : v.id);
    setTryPart(null);
    setTryPaint(null);
    if (tab !== 'paint' && !partKinds(v).includes(tab)) setTab('paint');
    document.querySelector('.garage-scene')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  const nextSpot = GARAGE_SPOTS.find((g) => !(g.id in world.paid));
  const kinds = partKinds(stage);
  const groups = groupsFor(stage, kinds);
  const group = groups.find((g) => g.tabs.includes(tab)) ?? groups[0];
  const tabParts = tab === 'paint' ? [] : PARTS.filter((p) => p.kind === tab && fitsPart(stage, p));
  const ownPaint = paintOf(world, stage);
  const silhouette = stage.cls === 'legendary' && !have;

  return (
    <>
      {refunds.length > 0 && !refundSeen && (
        <div className="rounded-[20px] bg-amber-500/10 p-3.5 flex items-start gap-3 text-[13px]">
          <Icon name="🚗" size={18} className="shrink-0 mt-0.5 text-amber-300" />
          <p className="flex-1 text-slate-300">
            <b className="text-white">{L('New collection.', 'Nauja kolekcija.')}</b> {Lf(`The old 300 generated cars were replaced by hand-made pixel vehicles. The ${refunds.length === 1 ? 'car' : `${refunds.length} cars`} you bought went back as`, 'Senieji 300 sugeneruotų automobilių pakeisti rankomis pieštomis pikselių transporto priemonėmis. Už nupirktus automobilius grąžinta', 'The old 300 generated cars were replaced by hand-made pixel vehicles. The cars you bought went back as', [])}{' '}
            <b className="text-white">{refunds.reduce((n, r) => n + r.coins, 0).toLocaleString()} {L('coins', 'monetų')}</b>{L(', so you can pick again.', ', todėl gali rinktis iš naujo.')}
          </p>
          <button onClick={() => dispatch({ type: 'GUIDE_MARK', key: 'garage-refund-2026-11' })} className="shrink-0 text-xs font-semibold text-slate-400" aria-label={L('Got it', 'Supratau')}>
            <Icon name="✕" size={14} />
          </button>
        </div>
      )}

      {/* the scene */}
      <div className="garage-card theme-dark relative overflow-hidden rounded-[24px]">
        <GarageScene
          world={world}
          stats={stats}
          vehicle={stage}
          hex={hex}
          parts={parts}
          look={state.character}
          env={tryEnv ?? undefined}
          upgrades={tryUp ? garageDecorOf(world, shownEnv, tryUp) : undefined}
          arrive={bought && bought.id === stage.id ? bought.key : undefined}
          fit={
            !bought
              ? undefined
              : PAINTS.some((p) => p.id === bought.id) || PARTS.some((p) => p.id === bought.id)
                ? { key: bought.key }
                : GARAGE_UPGRADES.some((u) => u.id === bought.id) || GARAGE_ENVS.some((g) => g.id === bought.id)
                  ? { key: bought.key, all: true }
                  : undefined
          }
          swapKey={`${hex}${JSON.stringify(parts)}`}
          className={silhouette ? 'garage-silhouette' : ''}
        />
        <div className="absolute left-3 top-3 right-3 flex items-start justify-between gap-2 pointer-events-none">
          <div className="theme-dark min-w-0 rounded-xl bg-black/55 backdrop-blur-sm px-2.5 py-1.5">
            <p className="px-label text-[8px] leading-none" style={{ color: vehicleTier(stage) === 'uncommon' ? TIER_META.uncommon.hex : RARITY_COLOR[stage.rarity] }}>
              {tierLabel(vehicleTier(stage))}
            </p>
            <p className="mt-1 font-display text-[16px] font-semibold text-[#fff] leading-tight truncate">{stage.name}</p>
            <p className="text-[11px] text-white/60 leading-tight truncate">{stage.maker}</p>
          </div>
          <span className="theme-dark shrink-0 rounded-full bg-black/55 backdrop-blur-sm px-2.5 py-1 num-px text-[17px] text-[#fff]">
            {garageUsed(world)}/{spots === Infinity ? '∞' : Math.max(spots, garageUsed(world))}
            <span className="ml-1 font-sans text-[10px] font-semibold text-white/60">{L('spots', 'vietos')}</span>
          </span>
        </div>
      </div>

      {stage.stats && tuned && (
        <div className="grid grid-cols-3 gap-2 -mt-1">
          {(
            [
              [tuned.hp, stage.stats.hp, 'hp', ''],
              [tuned.zeroTo100, stage.stats.zeroTo100, '0–100', 's'],
              [tuned.top, stage.stats.top, 'km/h', ''],
            ] as const
          ).map(([v, base, l, unit]) => {
            // Lower is better for 0–100.
            const better = l === '0–100' ? v < base : v > base;
            const worse = l === '0–100' ? v > base : v < base;
            return (
              <div key={l} className="rounded-2xl bg-white/[0.04] py-2 text-center">
                <p className="num-px text-[24px] text-white leading-none">
                  {v}
                  {unit}
                </p>
                <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  {l}
                  {(better || worse) && (
                    <span className={`ml-1 normal-case tracking-normal ${better ? 'text-emerald-300' : 'text-rose-300'}`}>
                      {v > base ? '+' : '−'}
                      {Math.abs(Math.round((v - base) * 10) / 10)}
                    </span>
                  )}
                </p>
              </div>
            );
          })}
        </div>
      )}
      {tuned && stage.stats && (tuned.hp !== stage.stats.hp || tuned.top !== stage.stats.top || tuned.zeroTo100 !== stage.stats.zeroTo100) && (
        <p className="-mt-1 text-[11px] text-slate-500 text-center">{L('Green and red numbers are what your parts change.', 'Žali ir raudoni skaičiai rodo, ką keičia tavo dalys.')}</p>
      )}

      {parked.length > 0 && (
        <div>
          <p className="eyebrow">{L('Parked in your garage', 'Stovi tavo garaže')}</p>
          <div className="mt-2 -mx-4 px-4 flex gap-2 overflow-x-auto no-scrollbar pb-1">
            {parked.map((v) => {
              const sp = vehicleSprite(v, vehicleHex(world, v), partsOf(world, v), { crop: true });
              return (
                <button key={v.id} onClick={() => inspect(v)} className={`veh-tile shrink-0 w-[112px] rounded-2xl p-1.5 text-left ${v.cls === 'legendary' ? 'is-legend' : ''}`} aria-label={`Look at ${v.name}`}>
                  <span className="veh-plinth flex items-end justify-center rounded-xl h-[48px] px-1.5 pb-1">
                    <img src={sp.url} alt="" draggable={false} className="px-art max-h-full w-auto max-w-full" />
                  </span>
                  <span className="mt-1 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-[1px] shrink-0" style={{ background: RARITY_COLOR[v.rarity] }} />
                    <span className="text-[11px] font-semibold text-white truncate">{v.name}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {picks.length > 0 && (
        <button onClick={() => setPicking(true)} className="legend-pick-cta w-full rounded-[22px] p-4 flex items-center gap-3 text-left">
          <span className="shrink-0 w-11 h-11 rounded-2xl bg-[#d4a63a] text-[#2a1c05] flex items-center justify-center">
            <Icon name="🏆" size={22} />
          </span>
          <span className="flex-1 min-w-0">
            <span className="px-label block text-[9px] text-[#f3d27a]">{L('Legendary pick unlocked', 'Atrakintas legendinis pasirinkimas')}</span>
            <span className="block font-display text-[17px] font-semibold text-[#fff]">{L('Choose your legendary vehicle', 'Pasirink legendinę transporto priemonę')}</span>
            <span className="block text-[12px] text-white/70">{Lf(`You earned it: ${picks[0].label.toLowerCase()}.`, `Užsitarnavai: ${picks[0].label.toLowerCase()}.`, 'You earned it: {0}.', [picks[0].label.toLowerCase()])}</span>
          </span>
          <Icon name="›" size={20} className="text-[#fff]" />
        </button>
      )}

      {/* Rarity bonus (2026-12-07): your main ride helps Wealth quests. */}
      <PerkLine kind="ride" perk={vehiclePerk(stage)} />

      {/* get it, or make it yours */}
      {!have ? (
        <div className="rounded-[22px] bg-white/[0.035] p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[13px] text-slate-300 leading-snug">{stage.blurb}</p>
              {stage.cls === 'legendary' ? (
                <ul className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                  <li className="rounded-full px-2 py-0.5 font-semibold bg-[#d4a63a]/15 text-[#f3d27a]">{Lf(`${(LEGENDARY_CHEST_CHANCE * 100).toFixed(1)}% chance in any chest`, `${(LEGENDARY_CHEST_CHANCE * 100).toFixed(1).replace('.', ',')} % tikimybė bet kurioje skrynioje`, '{0}% chance in any chest', [(LEGENDARY_CHEST_CHANCE * 100).toFixed(1)])}</li>
                  <li className="rounded-full px-2 py-0.5 font-semibold bg-[#d4a63a]/15 text-[#f3d27a]">{L('Or pick it at level 100', 'Arba pasirink pasiekęs 100 lygį')}</li>
                  <li className="rounded-full px-2 py-0.5 font-semibold bg-white/[0.06] text-slate-300">{Lf(`+${stage.xpBonus}% XP forever`, `+${stage.xpBonus} % XP visam laikui`, '+{0}% XP forever', [stage.xpBonus])}</li>
                </ul>
              ) : (
                <Requirements unlock={stage.unlock} stats={stats} />
              )}
            </div>
            <button onClick={() => setInspectId(null)} className="shrink-0 text-xs font-semibold text-slate-400 hover:text-white">
              {L('Back to yours', 'Grįžti prie savo')}
            </button>
          </div>
          {stage.cls !== 'legendary' && (
            <div className="mt-3">
              {full && gate.ok ? (
                <p className="text-[12px] text-slate-400">{L('Your garage is full. Build more space below.', 'Garažas pilnas. Žemiau pasistatyk daugiau vietos.')}</p>
              ) : (
                <BuyButton gate={gate} coins={stage.unlock.coins} onClick={() => onBuy({ id: stage.id, name: stage.name, coins: stage.unlock.coins })} verb={car ? L('Get this car', 'Gauti šį automobilį') : L('Get it', 'Gauti')} />
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="flex items-baseline justify-between gap-3">
            <p className="eyebrow">{L('Tune & customise', 'Tobulink')}</p>
            <span className="flex-1" />
            {quote.ok && (
              <button onClick={() => setSelling({ id: stage.id, tx: `sell-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}` })} className="text-xs font-semibold text-slate-400 hover:text-white" aria-label={Lf(`Sell ${stage.name}`, `Parduoti ${stage.name}`, 'Sell {0}', [stage.name])}>
                {L('Sell', 'Parduoti')}
              </button>
            )}
            {giftQuote.ok && (
              <button onClick={() => setGifting({ id: stage.id, tx: `gift-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}` })} className="text-xs font-semibold text-slate-400 hover:text-white" aria-label={Lf(`Give away ${stage.name}`, `Atiduoti ${stage.name}`, 'Give away {0}', [stage.name])}>
                {L('Give away', 'Atiduoti')}
              </button>
            )}
            {stage.id !== featured.id ? (
              <button
                onClick={() => {
                  dispatch({ type: 'WORLD_FEATURE', vehicleId: stage.id });
                  setInspectId(null);
                }}
                className="text-xs font-semibold text-[var(--mood)]"
              >
                {L('Put in the spotlight', 'Pastatyk į centrą')}
              </button>
            ) : (
              <span className="text-xs font-semibold text-slate-500">{L('In the spotlight', 'Centre')}</span>
            )}
          </div>
          {/* groups, then the tabs inside the group */}
          <div className="-mx-4 px-4 flex gap-1.5 overflow-x-auto no-scrollbar" role="tablist" aria-label={L('Customise', 'Tobulink')}>
            {groups.map((g) => (
              <button
                key={g.id}
                role="tab"
                aria-selected={group.id === g.id}
                onClick={() => {
                  setTab(g.tabs[0]);
                  setTryPart(null);
                  setTryPaint(null);
                }}
                className={`shrink-0 rounded-full px-4 py-2 text-[13px] font-semibold ${group.id === g.id ? 'seg-pill seg-on' : 'bg-white/[0.05] text-slate-300'}`}
              >
                {L(g.label, g.lt)}
              </button>
            ))}
          </div>
          {group.tabs.length > 1 && (
            <div className="-mx-4 px-4 flex gap-4 overflow-x-auto no-scrollbar border-b border-white/[0.06]" role="tablist" aria-label={L(group.label, group.lt)}>
              {group.tabs.map((t) => (
                <button
                  key={t}
                  role="tab"
                  aria-selected={tab === t}
                  onClick={() => {
                    setTab(t);
                    setTryPart(null);
                    setTryPaint(null);
                  }}
                  className={`shrink-0 pb-2 pt-1 text-[13px] font-semibold border-b-2 -mb-px transition-colors ${tab === t ? 'border-[var(--mood)] text-white' : 'border-transparent text-slate-400'}`}
                >
                  {tabLabel(t, stage)}
                </button>
              ))}
            </div>
          )}
          {tab === 'paint' || !kinds.includes(tab) ? (
            <div className="space-y-3">
              {PAINT_FAMILIES.map((fam) => {
                const list = PAINTS.filter((p) => (p.family ?? 'special') === fam.id);
                if (!list.length) return null;
                return (
                  <div key={fam.id}>
                    <p className="text-[11px] font-semibold text-slate-500 mb-1.5">{L(fam.label, fam.lt)}</p>
                    <div className="grid grid-cols-6 gap-x-2 gap-y-2.5">
                      {list.map((p) => {
                        const mine = owns(world, p.id);
                        const on = p.hex === hex;
                        const g = canUnlock(p.unlock, stats);
                        // The chip shows the paint in the finish it will have on this vehicle.
                        const fin = (world.mods?.[stage.id]?.finish ?? p.finish ?? 'gloss') as string;
                        return (
                          <button
                            key={p.id}
                            onClick={() => (mine ? (setTryPaint(null), dispatch({ type: 'WORLD_PAINT', vehicleId: stage.id, paint: p.id })) : setTryPaint(tryPaint === p.hex ? null : p.hex))}
                            aria-label={`${p.name}${mine ? '' : g.ok ? `, ${p.unlock.coins} coins` : `, locked: ${g.text}`}`}
                            aria-pressed={on}
                            className="flex flex-col items-center gap-1 min-w-0"
                          >
                            <span className={`paint-chip relative w-full aspect-square rounded-xl overflow-hidden ${on ? 'is-on' : ''} ${!mine && !g.ok ? 'opacity-40' : ''}`} style={{ ['--chip' as string]: p.hex }}>
                              {fin !== 'gloss' && <img src={finishThumb(p.hex, fin)} alt="" className="px-art absolute inset-0 w-full h-full object-cover" draggable={false} />}
                              {!mine && (
                                <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-canvas flex items-center justify-center text-slate-300">
                                  <Icon name={g.ok ? 'coin' : '🔒'} size={11} />
                                </span>
                              )}
                            </span>
                            <span className="text-[10px] text-slate-400 leading-tight text-center truncate w-full">{mine ? p.name : p.unlock.chest ? L('Chest', 'Skrynia') : g.ok ? p.unlock.coins.toLocaleString() : `LV ${p.unlock.level}`}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className={`grid gap-2 ${tab === 'rim' || tab === 'rimColor' || tab === 'finish' ? 'grid-cols-3 min-[420px]:grid-cols-4' : 'grid-cols-2 min-[420px]:grid-cols-3'}`}>
              {tabParts.map((p) => {
                const fits = canFit(world, stage, p);
                const on = parts[p.kind] === p.value;
                const g = canUnlock(p.unlock, stats);
                const rarity = partRarity(p);
                // Close-ups where the vehicle is too small to tell options apart.
                const bike = stage.cls === 'bicycle';
                // Rims and finishes show the exact wheel this vehicle would wear (same size as on the car,
                // scaled up by whole pixels), so the fitted card always matches the car above (2026-12-13).
                const wheel = (p.kind === 'rim' || p.kind === 'rimColor') && !bike ? vehicleWheelThumb(stage, hex, { ...parts, [p.kind]: p.value }) : null;
                const wheelH = wheel ? wheel.h * Math.max(1, Math.floor(60 / wheel.h)) : 0;
                const thumb = p.kind === 'finish' ? finishThumb(hex, p.value) : wheel ? wheel.url : vehicleSprite(stage, hex, { ...parts, [p.kind]: p.value }, { crop: true }).url;
                const close = thumb && (p.kind === 'finish' || !!wheel);
                return (
                  <button
                    key={p.id}
                    onClick={() => (fits ? (setTryPart(null), dispatch({ type: 'WORLD_MOD', vehicleId: stage.id, partId: p.id })) : setTryPart(tryPart?.id === p.id ? null : p))}
                    aria-pressed={on}
                    aria-label={`${p.name}${fits ? '' : g.ok ? `, ${p.unlock.coins} coins` : `, locked: ${g.text}`}`}
                    className={`part-tile relative rounded-2xl p-2 text-left transition ${on ? 'is-on' : ''} ${rarity === 'legendary' ? 'is-legend' : ''}`}
                    style={{ ['--rc' as string]: RARITY_COLOR[rarity] }}
                  >
                    <span className={`part-thumb flex items-center justify-center rounded-xl ${close ? 'h-[64px]' : 'h-[54px] items-end pb-1'} px-1.5`}>
                      <img src={thumb} alt="" style={wheel ? { height: wheelH } : undefined} className={`px-art ${wheel ? 'w-auto' : close ? 'h-[52px] w-auto' : 'max-h-full w-auto max-w-full'} ${!fits && !g.ok ? 'opacity-45' : ''}`} draggable={false} />
                    </span>
                    {p.only && <span className="part-excl absolute top-1 left-1 px-label text-[7px] rounded-md px-1 py-0.5">{L('Exclusive', 'Išskirtinis')}</span>}
                    <span className="mt-1.5 flex items-center gap-1">
                      {rarity !== 'common' && <span className="w-1.5 h-1.5 rounded-[1px] shrink-0" style={{ background: RARITY_COLOR[rarity] }} aria-hidden="true" />}
                      <span className={`block text-[12px] font-semibold leading-tight truncate ${fits || g.ok ? 'text-white' : 'text-slate-500'}`}>{p.name}</span>
                    </span>
                    <span className="mt-0.5 flex items-center gap-1 text-[10px] text-slate-400 truncate">
                      {fits ? (
                        on ? L('Fitted', 'Uždėta') : L('Yours', 'Tavo')
                      ) : p.unlock.chest ? (
                        <span className="text-violet-300">{L('Chest only', 'Tik iš skrynios')}</span>
                      ) : g.ok ? (
                        <>
                          <Coin size={10} /> <span className="num-px text-[14px] text-slate-200">{p.unlock.coins.toLocaleString()}</span>
                        </>
                      ) : (
                        <>
                          <Icon name="🔒" size={9} /> {g.text}
                        </>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          {tab !== 'paint' && tabParts.some((p) => p.only) && (
            <p className="text-[11px] text-slate-500">{Lf(`Exclusive parts are made for the ${stage.name} only. No other vehicle can wear them.`, `Išskirtinės dalys sukurtos tik ${stage.name}. Jų negali turėti jokia kita transporto priemonė.`, 'Exclusive parts are made for the {0} only. No other vehicle can wear them.', [stage.name])}</p>
          )}
          {tab === 'finish' && ownPaint?.finish && !world.mods?.[stage.id]?.finish && (
            <p className="text-[11px] text-slate-500">{Lf(`${ownPaint.name} comes with its own ${ownPaint.finish} finish. Pick another finish to change it.`, `${ownPaint.name} turi savo apdailą. Pasirink kitą, jei nori pakeisti.`, '{0} comes with its own {1} finish. Pick another finish to change it.', [ownPaint.name, ownPaint.finish])}</p>
          )}
          {(tryPart || tryPaint) &&
            (() => {
              const item = tryPart ?? PAINTS.find((p) => p.hex === tryPaint)!;
              const g = canUnlock(item.unlock, stats);
              const name = tryPart ? tryPart.name : `${(item as (typeof PAINTS)[number]).name} paint`;
              return (
                <div className="rounded-[20px] bg-white/[0.05] p-3 flex items-center gap-3 toast-in-up">
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-semibold text-white">{Lf(`Trying ${name}`, `Bandai: ${name}`, 'Trying {0}', [name])}</p>
                    {tryPart?.blurb && <p className="text-[11px] text-slate-400 leading-snug">{tryPart.blurb}</p>}
                    {item.unlock.chest ? (
                      <p className="text-[11px] text-violet-300">{L('Only from chests and the daily box.', 'Tik iš skrynių ir dienos dėžutės.')}</p>
                    ) : (
                      <Requirements unlock={item.unlock} stats={stats} compact />
                    )}
                  </div>
                  <div className="shrink-0 w-[112px]">
                    <BuyButton
                      gate={g}
                      coins={item.unlock.coins}
                      small
                      onClick={() => {
                        onBuy({ id: item.id, name, coins: item.unlock.coins, vehicleId: stage.id });
                        setTryPart(null);
                        setTryPaint(null);
                      }}
                      verb="Get"
                    />
                  </div>
                </div>
              );
            })()}
        </div>
      )}

      {/* decorations: one spot each in the garage picture, so nothing overlaps */}
      <div>
        <div className="flex items-baseline justify-between">
          <p className="eyebrow">{L('Garage decorations', 'Garažo dekoracijos')}</p>
          <p className="text-[12px] font-semibold text-slate-400">
            <span className="num-px text-[17px] text-slate-200">{myUpgrades.size}</span>/<span className="num-px text-[17px]">{GARAGE_UPGRADES.length}</span>
          </p>
        </div>
        <p className="mt-1 text-[12px] text-slate-500">{L('Every piece has its own spot. Pick which one shows in each spot; they move with you to every place that has room.', 'Kiekvienas daiktas turi savo vietą. Pasirink, kuris rodomas; jie keliauja su tavimi.')}</p>
        <div className="mt-2 -mx-4 px-4 flex gap-1.5 overflow-x-auto no-scrollbar" role="tablist" aria-label={L('Decoration spots', 'Dekoracijų vietos')}>
          {GARAGE_SLOTS.map((sl) => {
            const fits = (ENV_SLOTS[shownEnv] ?? []).includes(sl.id);
            return (
              <button
                key={sl.id}
                role="tab"
                aria-selected={decorSlot === sl.id}
                onClick={() => setDecorSlot(sl.id)}
                className={`shrink-0 rounded-full px-3.5 py-2 text-[13px] font-semibold ${decorSlot === sl.id ? 'seg-pill seg-on' : 'bg-white/[0.05] text-slate-300'} ${fits ? '' : 'opacity-50'}`}
              >
                {L(sl.name, sl.lt)}
              </button>
            );
          })}
        </div>
        {!(ENV_SLOTS[shownEnv] ?? []).includes(decorSlot) && (
          <p className="mt-2 text-[12px] text-amber-300/90">
            {GARAGE_ENVS.find((e) => e.id === shownEnv)?.name} {L('has no spot for this. What you own here shows up again in a place that has one.', 'neturi tam vietos. Tai, ką turi, vėl atsiras vietoje, kur yra vietos.')}
          </p>
        )}
        <div className="mt-2 grid grid-cols-2 min-[520px]:grid-cols-3 gap-2">
          {GARAGE_UPGRADES.filter((u) => u.slot === decorSlot).map((u) => {
            const mine = myUpgrades.has(u.id);
            const on = showing.has(u.id);
            const g = canUnlock(u.unlock, stats);
            const trying = tryUp === u.id;
            return (
              <div key={u.id} className={`part-tile rounded-2xl p-2.5 ${trying || on ? 'is-on' : ''}`}>
                <button
                  className="block w-full text-left"
                  onClick={() => {
                    setTryUp(trying ? null : u.id);
                    document.querySelector('.garage-scene')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }}
                  aria-label={trying ? `Stop previewing ${u.name}` : `Preview ${u.name}`}
                >
                  <span className="block text-[13px] font-semibold text-white leading-tight">{u.name}</span>
                  <span className="mt-0.5 block text-[11px] text-slate-400 leading-snug">{u.blurb}</span>
                </button>
                <div className="mt-2">
                  {mine ? (
                    on ? (
                      <button onClick={() => dispatch({ type: 'WORLD_GARAGE_DECOR', slot: u.slot, id: 'none' })} className="text-[11px] font-semibold text-emerald-300">
                        {L('Showing · take down', 'Rodoma · nuimti')}
                      </button>
                    ) : (
                      <button
                        onClick={() => { dispatch({ type: 'WORLD_GARAGE_DECOR', slot: u.slot, id: u.id }); setTryUp(null); }}
                        disabled={!(ENV_SLOTS[here] ?? []).includes(u.slot)}
                        className="pill-light px-3 py-1.5 text-xs disabled:opacity-40"
                      >
                        {L('Put it up', 'Pakabinti')}
                      </button>
                    )
                  ) : trying ? (
                    <BuyButton gate={g} coins={u.unlock.coins} small onClick={() => { onBuy({ id: u.id, name: u.name, coins: u.unlock.coins }); setTryUp(null); }} verb="Build" />
                  ) : g.ok || g.reason === 'coins' ? (
                    <button onClick={() => setTryUp(u.id)} className="flex items-center gap-1 text-[11px] font-semibold text-slate-300">
                      <Coin size={10} /> <span className="num-px text-[14px] text-slate-200">{u.unlock.coins.toLocaleString()}</span>
                      <span className="ml-1 text-[var(--mood)]">{L('Try it', 'Išbandyk')}</span>
                    </button>
                  ) : (
                    <button onClick={() => setTryUp(u.id)} className="flex items-center gap-1 text-[11px] text-slate-500 text-left">
                      <Icon name="🔒" size={9} /> {g.text} <span className="ml-1 font-semibold text-[var(--mood)]">{L('Try it', 'Išbandyk')}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        {tryUp && <p className="mt-1.5 text-[11px] text-slate-400">{Lf(`Previewing the ${GARAGE_UPGRADES.find((u) => u.id === tryUp)?.name.toLowerCase()} above. Tap it again to stop.`, `Viršuje rodoma peržiūra: ${GARAGE_UPGRADES.find((u) => u.id === tryUp)?.name}. Bakstelėk dar kartą, kad sustabdytum.`, 'Previewing the {0} above. Tap it again to stop.', [GARAGE_UPGRADES.find((u) => u.id === tryUp)?.name.toLowerCase()])}</p>}
      </div>

      {/* the collection */}
      <div>
        <div className="flex items-baseline justify-between">
          <p className="eyebrow">{L('Collection', 'Kolekcija')}</p>
          <p className="text-[12px] font-semibold text-slate-400">
            <span className="num-px text-[17px] text-slate-200">{owned.length}</span>/<span className="num-px text-[17px]">{VEHICLES.length}</span>
            {bonus > 0 && <span className="ml-2 text-[#f3d27a]">+{bonus}% XP</span>}
          </p>
        </div>
        <div className="mt-2 -mx-4 px-4 flex gap-1.5 overflow-x-auto no-scrollbar">
          {FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              aria-pressed={filter === f}
              className={`shrink-0 flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-semibold ${filter === f ? 'seg-pill seg-on' : 'bg-white/[0.05] text-slate-300'}`}
            >
              {f === 'all' ? 'All' : f === 'owned' ? 'Yours' : CLASS_LABEL[f]}
              <span className={`text-[11px] ${filter === f ? 'opacity-70' : 'text-slate-500'}`}>{count(f)}</span>
            </button>
          ))}
        </div>
        <div className="mt-2.5 grid grid-cols-2 min-[520px]:grid-cols-3 gap-2.5">
          {list.map((v) => {
            const mine = owns(world, v.id);
            const on = v.id === stage.id;
            const g = canUnlock(v.unlock, stats);
            const s = vehicleSprite(v, vehicleHex(world, v), partsOf(world, v), { crop: true });
            const legend = v.cls === 'legendary';
            return (
              <button key={v.id} onClick={() => inspect(v)} className={`veh-tile relative rounded-[20px] p-2 text-left ${on ? 'is-on' : ''} ${legend ? 'is-legend' : ''}`} aria-label={`Look at ${v.name}`}>
                <span className="veh-plinth flex items-end justify-center rounded-2xl h-[72px] px-2 pb-1.5">
                  {/* every tile uses the same scale, so a scooter really looks small next to a truck */}
                  <img src={s.url} alt="" draggable={false} style={{ width: `min(100%, ${s.w * 1.4}px)` }} className={`px-art h-auto ${mine ? '' : legend ? 'veh-shadow' : 'veh-locked'}`} />
                </span>
                <span className="mt-1.5 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-[1px] shrink-0" style={{ background: RARITY_COLOR[v.rarity] }} />
                  <span className="text-[13px] font-semibold text-white leading-tight truncate">{legend && !mine ? '???' : v.name}</span>
                </span>
                <span className="block text-[10px] text-slate-400 truncate">{v.maker}</span>
                <span className="mt-1 flex items-center gap-1 text-[10px] font-bold">
                  {mine ? (
                    <span className="text-emerald-300">{L('Yours', 'Tavo')}</span>
                  ) : legend ? (
                    <span className="text-[#f3d27a]">{L('0.3% chest · level 100', '0,3 % skrynia · 100 lygis')}</span>
                  ) : v.unlock.chest ? (
                    <span className="text-violet-300">{L('Chest only', 'Tik iš skrynios')}</span>
                  ) : g.ok ? (
                    <>
                      <Coin size={10} /> <span className="num-px text-[15px] text-slate-200">{v.unlock.coins.toLocaleString()}</span>
                    </>
                  ) : (
                    <span className="text-slate-500">{L('Level', 'Lygis')} {v.unlock.level}</span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* garage places */}
      <div>
        <div className="flex items-baseline justify-between">
          <p className="eyebrow">{L('Garage places', 'Garažo vietos')}</p>
          <p className="text-[12px] text-slate-500">{L('Unlock better places as you grow', 'Augdamas atrakink geresnes vietas')}</p>
        </div>
        <div className="mt-2 -mx-4 px-4 flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
          {GARAGE_ENVS.map((e) => {
            const mine = owns(world, e.id);
            const here = garageEnvOf(world).id === e.id;
            const g = canUnlock(e.unlock, stats);
            return (
              <div key={e.id} className={`shrink-0 w-[210px] rounded-[20px] p-2 ${here ? 'world-home-here' : 'bg-white/[0.035]'}`}>
                <button
                  className="block w-full rounded-xl overflow-hidden"
                  onClick={() => setTryEnv(tryEnv === e.id ? null : e.id)}
                  aria-label={`Preview ${e.name}`}
                >
                  <img src={garageSceneUrl(e.id, trophiesEarned(stats), garageDecorOf(world, e.id))} alt="" className={`px-art w-full ${!mine && !g.ok ? 'opacity-50' : ''}`} draggable={false} />
                </button>
                <p className="mt-1.5 text-[13px] font-semibold text-white leading-tight">{e.name}</p>
                <p className="text-[11px] text-slate-400 leading-snug">{e.blurb}</p>
                <div className="mt-2">
                  {here ? (
                    <span className="text-[11px] font-semibold text-emerald-300">{L('You\'re here', 'Tu čia')}</span>
                  ) : mine ? (
                    <button onClick={() => { dispatch({ type: 'WORLD_GARAGE', id: e.id }); setTryEnv(null); }} className="pill-light w-full px-3 py-1.5 text-xs">
                      {L('Move here', 'Kraustytis čia')}
                    </button>
                  ) : g.ok ? (
                    <BuyButton gate={g} coins={e.unlock.coins} small onClick={() => { onBuy({ id: e.id, name: e.name, coins: e.unlock.coins }); setTryEnv(null); }} verb="Build" />
                  ) : (
                    <Requirements unlock={e.unlock} stats={stats} compact />
                  )}
                </div>
              </div>
            );
          })}
        </div>
        {tryEnv && <p className="mt-1 text-[11px] text-slate-400">{Lf(`Previewing ${GARAGE_ENVS.find((e) => e.id === tryEnv)?.name} above. Tap it again to go back.`, `Viršuje rodoma peržiūra: ${GARAGE_ENVS.find((e) => e.id === tryEnv)?.name}. Bakstelėk dar kartą, kad grįžtum.`, 'Previewing {0} above. Tap it again to go back.', [GARAGE_ENVS.find((e) => e.id === tryEnv)?.name])}</p>}
      </div>

      {/* trophies: earned by living, never bought */}
      <div className="rounded-[22px] bg-white/[0.035] p-4">
        <p className="eyebrow">{L('Garage trophies', 'Garažo trofėjai')}</p>
        <p className="mt-1 text-[12px] text-slate-400">{L('Real milestones hang something in your garage. You can\'t buy these.', 'Tikri pasiekimai pakabina kažką tavo garaže. Šių nusipirkti negalima.')}</p>
        <ul className="mt-3 space-y-2.5">
          {TROPHIES.map((t) => {
            const v = Math.min(stats[t.stat], t.target);
            const done = v >= t.target;
            return (
              <li key={t.id} className="flex items-center gap-3">
                <span className={`shrink-0 w-8 h-8 rounded-xl flex items-center justify-center ${done ? 'bg-emerald-400/15 text-emerald-300' : 'bg-white/[0.05] text-slate-500'}`}>
                  <Icon name={done ? '✓' : '🔒'} size={14} />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className={`text-[13px] font-semibold truncate ${done ? 'text-white' : 'text-slate-300'}`}>{t.name}</span>
                    <span className="num-px text-[15px] text-slate-400 shrink-0">
                      {v.toLocaleString()}/{t.target.toLocaleString()}
                    </span>
                  </span>
                  <span className="block text-[11px] text-slate-500">{t.label}</span>
                  <span className="px-bar mt-1 block" style={{ ['--p' as string]: `${(v / t.target) * 100}%` }} />
                </span>
              </li>
            );
          })}
        </ul>
      </div>

      {/* legendary info */}
      <div className="legend-info rounded-[22px] p-4">
        <p className="px-label text-[9px] text-[#f3d27a]">{L('Legendary collection', 'Legendinė kolekcija')}</p>
        <p className="mt-1 font-display text-[17px] font-semibold text-white">{L('The five rarest things in Squzo', 'Penki rečiausi daiktai Squzo')}</p>
        <p className="mt-1 text-[12.5px] text-slate-400 leading-relaxed">
          {Lf(`Each chest has a ${(LEGENDARY_CHEST_CHANCE * 100).toFixed(1)}% chance to hold one. Level 100, a 365-day streak and 2,000 finished quests each let you pick one. Every legendary adds +1% XP for good, up to +${LEGENDARY_BONUS_CAP}%.`, `Kiekvienoje skrynioje yra ${(LEGENDARY_CHEST_CHANCE * 100).toFixed(1).replace('.', ',')} % tikimybė rasti legendinę. 100 lygis, 365 dienų serija ir 2 000 atliktų užduočių kiekvienas leidžia pasirinkti vieną. Kiekviena legendinė visam laikui prideda +1 % XP, iki +${LEGENDARY_BONUS_CAP} %.`, 'Each chest has a {0}% chance to hold one. Level 100, a 365-day streak and 2,000 finished quests each let you pick one. Every legendary adds +1% XP for good, up to +{1}%.', [(LEGENDARY_CHEST_CHANCE * 100).toFixed(1), LEGENDARY_BONUS_CAP])}
        </p>
        <p className="mt-2 text-[12px] text-slate-300">
          {L('You own', 'Turi')} <span className="num-px text-[17px] text-white">{VEHICLES.filter((v) => v.cls === 'legendary' && owns(world, v.id)).length}</span> {L('of 5 · bonus', 'iš 5 · premija')}{' '}
          <span className="num-px text-[17px] text-[#f3d27a]">+{bonus}%</span>
        </p>
      </div>

      {nextSpot && (
        <div className="rounded-[22px] bg-white/[0.035] p-4 flex items-center gap-3">
          <span className="shrink-0 w-11 h-11 rounded-2xl bg-white/[0.06] text-slate-300 flex items-center justify-center">
            <Icon name="＋" size={20} />
          </span>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-white">{nextSpot.label ?? L('Bigger garage', 'Didesnis garažas')}</p>
            <p className="text-[13px] text-slate-400">{nextSpot.label ? L('More room for your collection.', 'Daugiau vietos tavo kolekcijai.') : Lf(`Room for one more vehicle (${spots + 1} spots).`, `Vieta dar vienai transporto priemonei (${spots + 1} vietos).`, 'Room for one more vehicle ({0} spots).', [spots + 1])}</p>
            <Requirements unlock={nextSpot.unlock} stats={stats} />
          </div>
          <div className="shrink-0 w-[96px]">
            <BuyButton gate={canUnlock(nextSpot.unlock, stats)} coins={nextSpot.unlock.coins} small onClick={() => onBuy({ id: nextSpot.id, name: nextSpot.label?.toLowerCase() ?? 'a bigger garage', coins: nextSpot.unlock.coins })} verb="Build" />
          </div>
        </div>
      )}

      {/* real-life savings fund: last, so the in-game garage comes first */}
      <CarFund vehicle={isCar(featured) ? featured : (VEHICLES.find((v) => isCar(v) && v.cls === "car") ?? featured)} />

      {selling && sellingQuote?.ok && (
        <ConfirmDialog
          open
          title={Lf(`Sell ${sellingName}?`, `Parduoti ${sellingName}?`, 'Sell {0}?', [sellingName])}
          message={
            sellingQuote.basis === 'paid'
              ? Lf(`You get ${sellingQuote.coins.toLocaleString()} coins (55% of the ${sellingQuote.paid.toLocaleString()} you paid). Its garage spot frees up. Buying it again later costs the full price and gives no purchase XP.`, `Gausi ${sellingQuote.coins.toLocaleString()} monetų (55 % nuo sumokėtų ${sellingQuote.paid.toLocaleString()}). Garaže atsilaisvins vieta. Vėl pirkdamas mokėsi visą kainą ir negausi pirkimo XP.`, 'You get {0} coins (55% of the {1} you paid). Its garage spot frees up. Buying it again later costs the full price and gives no purchase XP.', [sellingQuote.coins.toLocaleString(), sellingQuote.paid.toLocaleString()])
              : Lf(`It was free, so you get 30% of its value: ${sellingQuote.coins.toLocaleString()} coins. Its garage spot frees up. You can't win it back, only buy it if it's in the shop.`, `Jis buvo nemokamas, todėl gausi 30 % jo vertės: ${sellingQuote.coins.toLocaleString()} monetų. Garaže atsilaisvins vieta. Atgal jo nelaimėsi, galėsi tik nusipirkti, jei jis yra parduotuvėje.`, 'It was free, so you get 30% of its value: {0} coins. Its garage spot frees up. You can\'t win it back, only buy it if it\'s in the shop.', [sellingQuote.coins.toLocaleString()])
          }
          confirmLabel={Lf(`Sell for ${sellingQuote.coins.toLocaleString()}`, `Parduoti už ${sellingQuote.coins.toLocaleString()}`, 'Sell for {0}', [sellingQuote.coins.toLocaleString()])}
          onCancel={() => setSelling(null)}
          onConfirm={() => {
            dispatch({ type: 'WORLD_SELL', vehicleId: selling.id, tx: selling.tx });
            setSelling(null);
            setInspectId(null);
          }}
        />
      )}
      {gifting && (
        <ConfirmDialog
          open
          danger
          title={Lf(`Give away ${giftingName}?`, `Atiduoti ${giftingName}?`, 'Give away {0}?', [giftingName])}
          message={L(
            `It leaves your garage for good and you get 0 coins. Its garage spot frees up. ${quote.ok && gifting.id === stage.id ? `Selling it instead would give you ${quote.coins.toLocaleString()} coins.` : ''}`.trim(),
            `Jis visam laikui išvažiuos iš garažo, o tu gausi 0 monetų. Garaže atsilaisvins vieta. ${quote.ok && gifting.id === stage.id ? `Pardavęs gautum ${quote.coins.toLocaleString()} monetų.` : ''}`.trim(),
          )}
          confirmLabel={L('Give away for free', 'Atiduoti nemokamai')}
          onCancel={() => setGifting(null)}
          onConfirm={() => {
            dispatch({ type: 'WORLD_GIVE_AWAY', vehicleId: gifting.id, tx: gifting.tx });
            setGifting(null);
            setInspectId(null);
          }}
        />
      )}
      {picking && createPortal(<LegendaryPick onClose={() => setPicking(false)} />, document.body)}
    </>
  );
}

/* ---------------------------------------------------------------- legendary pick */

function LegendaryPick({ onClose }: { onClose: () => void }) {
  const { state, stats, dispatch } = useApp();
  useBackToClose(true, onClose);
  const world = worldOf(state);
  const picks = legendaryPicksReady(world, stats);
  const pool = legendaryPool(world);
  const [sel, setSel] = useState<string | null>(pool[0]?.id ?? null);
  const pick = picks[0];
  const chosen = pool.find((v) => v.id === sel);
  return (
    <div data-overlay className="theme-dark box-stage fixed inset-0 z-[80] flex flex-col backdrop-in">
      <div className="shrink-0 flex items-center gap-2 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2">
        <button onClick={onClose} aria-label={L('Close', 'Uždaryti')} className="w-10 h-10 flex items-center justify-center rounded-full text-slate-300 hover:bg-white/10">
          <Icon name="✕" size={20} />
        </button>
        <div className="flex-1 min-w-0">
          <p className="px-label text-[9px] text-[#f3d27a]">{pick?.label ?? L('Legendary pick', 'Legendinis pasirinkimas')}</p>
          <p className="font-display text-lg font-semibold text-white">{L('Choose one legendary', 'Pasirink vieną legendinį')}</p>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto px-4 pb-6 space-y-2.5">
        {pool.map((v) => {
          const s = vehicleSprite(v, vehicleHex(world, v), partsOf(world, v), { crop: true });
          const on = v.id === sel;
          return (
            <button key={v.id} onClick={() => setSel(v.id)} className={`veh-tile is-legend w-full rounded-[20px] p-3 flex items-center gap-3 text-left ${on ? 'is-on' : ''}`}>
              <span className="veh-plinth shrink-0 w-[132px] h-[64px] rounded-2xl flex items-end justify-center pb-1.5">
                <img src={s.url} alt="" className="px-art max-h-[52px] w-auto max-w-[124px]" draggable={false} />
              </span>
              <span className="min-w-0">
                <span className="block font-semibold text-white">{v.name}</span>
                <span className="block text-[11px] text-slate-400 leading-snug">{v.blurb}</span>
              </span>
            </button>
          );
        })}
      </div>
      <div className="shrink-0 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2">
        <button
          disabled={!chosen || !pick}
          onClick={() => {
            if (!chosen || !pick) return;
            dispatch({ type: 'LEGENDARY_PICK', pickId: pick.id, vehicleId: chosen.id });
            onClose();
          }}
          className="w-full rounded-2xl bg-[#d4a63a] text-[#2a1c05] font-bold py-3.5 disabled:opacity-40"
        >
          {chosen ? `Take the ${chosen.name}` : L('Pick one', 'Pasirink vieną')}
        </button>
        <p className="mt-2 text-center text-[11px] text-slate-500">{L('This can\'t be changed later. It adds +1% XP for good.', 'Vėliau to pakeisti negalima. Tai visam laikui prideda +1 % XP.')}</p>
      </div>
    </div>
  );
}
