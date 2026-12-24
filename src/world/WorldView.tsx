import { PageHeader } from '../components/PageHeader';
import { L, Lf } from '../lib/lang';
import { PerkBadge } from '../components/PerkChip';
import { TIER_META, decorPerk, decorTier, tierLabel } from '../lib/perks';
import './world.css';
import { activeEvent } from '../lib/events';
import { todayKey } from '../lib/date';
import { echoFor } from '../lib/echo';
import { focusGrowth } from './room/growth';
import { TreeProgress } from './room/FocusTree';
import { journeyFrom, unlockedView } from '../lib/journey';
import { contentText } from '../lib/contentText';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BuyReveal, PurchaseSheet } from './Purchase';
import { usePixelated } from './px/pixelate';
import { useApp } from '../store/AppContext';
import { Segmented } from '../components/Segmented';
import { Coin } from '../components/Coin';
import { Icon } from '../components/Icon';
import { useCountUp } from '../lib/useCountUp';
import { useIntent } from '../lib/intents';
import type { DecorSlot, DerivedStats, WorldState } from '../lib/types';
import {
  DECOR,
  DECOR_SLOTS,
  PROPERTIES,
  canUnlock,
  collectionCounts,
  decorFor,
  owns,
  ownsDecor,
  worldOf,
  type DecorItem,
} from './catalog';
import { GarageSection } from './Garage';
import { CoinSheet } from '../components/CoinSheet';
import { CurioSheet, CurioSprite, KnowledgeSheet } from '../components/Discoveries';
import { curioCounts, curioFor, foundToday } from '../lib/curios';
import { BAND_BOTTOM, BAND_TOP, nearestFree, solidsOf } from './room/collision';
import { BuyButton, Requirements } from './ui';
import { HomeThumb, Room, RoomDefs, SlotArt, windowRect, type Dropped, type TimeOfDay } from './room/Room';
import { DecorateOverlay, draftBlocked, type Draft } from './room/Decorate';
import { MAX_PLACED, freeSpot, isMovable, itemOf, layoutOf, onWall } from './room/layout';
import { createPortal } from 'react-dom';
import { AVATAR_ITEMS, isOwned } from '../data/avatar';
import { ownership } from '../store/reducer';
import { useBackToClose } from '../lib/backstack';
import { t } from '../lib/prefs';

type Section = 'room' | 'garage' | 'homes';

export interface Pending {
  id: string;
  name: string;
  coins: number;
  vehicleId?: string;
  /** A decoration bought while trying it: where it goes in the room. */
  at?: { x: number; y: number };
  uid?: string;
}

/**
 * World (rebuilt 2026-11-14): the life you build alongside your real one.
 * Room: a wide room you drag around and tap to change, lit by the real time of day.
 * Garage (2026-11-16): a pixel-art garage you upgrade, with your character next to a hand-made
 * collection of cars, motorcycles, bikes, e-scooters and five legendaries.
 * Homes: move up as you grow.
 */
export function WorldView() {
  const { stats, dispatch } = useApp();
  const toGarage = useIntent('world-garage');
  const [section, setSection] = useState<Section>(toGarage ? 'garage' : 'room');
  const [pending, setPending] = useState<Pending | null>(null);
  const [reveal, setReveal] = useState<(Pending & { key: number }) | null>(null);
  const [bought, setBought] = useState<{ id: string; key: number; uid?: string } | null>(null);
  const coins = useCountUp(stats.availableShards, 700);
  const [coinInfo, setCoinInfo] = useState(false);

  function confirm(p: Pending) {
    // Every new decoration gets its id here, so the room knows which one to build up in place.
    const decor = DECOR.find((d) => d.id === p.id);
    const uid = p.uid ?? (decor && isMovable(decor.slot) && decor.model !== 'none' ? `b${Date.now().toString(36)}` : undefined);
    dispatch({ type: 'WORLD_BUY', id: p.id, vehicleId: p.vehicleId, at: p.at, uid });
    const key = Date.now();
    // A new home: go and see it build up.
    if (PROPERTIES.some((x) => x.id === p.id)) setSection('room');
    // Paid things get the unlock moment first; the room/garage plays its arrival once it closes,
    // so you actually see the ride drive in instead of it happening behind the overlay.
    if (p.coins > 0) setReveal({ ...p, key, uid });
    else setBought({ id: p.id, key, uid });
  }
  const decorThumb = useCallback(
    (id: string) => {
      const item = DECOR.find((d) => d.id === id);
      return item ? <Thumb item={item} tier={6} trophies={0} books={0} locked={false} /> : null;
    },
    [],
  );
  function buy(p: Pending) {
    if (p.coins === 0) confirm(p);
    else setPending(p);
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-4 space-y-4 stagger">
      <div className="flex items-end justify-between gap-3">
        <PageHeader eyebrow={t('world.eyebrow')} title={t('nav.world')} info={{ title: t('world.infoTitle'), text: t('world.infoText') }} />
        <button
          onClick={() => setCoinInfo(true)}
          className="shrink-0 flex items-center gap-1.5 rounded-full bg-white/[0.06] hover:bg-white/[0.1] active:scale-95 transition px-3 py-1.5"
          aria-label={t('world.coins', { n: stats.availableShards })}
        >
          <Coin size={16} />
          <span className="num-px text-[22px] text-white">{coins.toLocaleString()}</span>
          <Icon name="ℹ" size={13} className="text-slate-400" />
        </button>
      </div>

      <Segmented
        value={section}
        onChange={setSection}
        options={[
          { id: 'room', label: t('world.room'), icon: '🏠' },
          { id: 'garage', label: t('world.garage'), icon: '🚗' },
          { id: 'homes', label: t('world.homes'), icon: '🏢' },
        ]}
      />

      {section !== 'room' && <CollectionStrip onOpen={setSection} />}

      <div key={section} className="animate-view-right space-y-4">
        {section === 'room' && <RoomSection stats={stats} onBuy={buy} bought={bought} />}
        {section === 'garage' && <GarageSection stats={stats} onBuy={buy} bought={bought} />}
        {section === 'homes' && <HomesSection stats={stats} onBuy={buy} />}
      </div>
      {section === 'room' && <CollectionStrip onOpen={setSection} />}

      <PurchaseSheet
        item={pending}
        balance={stats.availableShards}
        decorThumb={decorThumb}
        onCancel={() => setPending(null)}
        onBuy={() => {
          if (pending) confirm(pending);
          setPending(null);
        }}
      />
      <BuyReveal
        item={reveal}
        decorThumb={decorThumb}
        onDone={() => {
          if (reveal) setBought({ id: reveal.id, key: Date.now(), uid: reveal.uid });
          setReveal(null);
        }}
      />
      <CoinSheet open={coinInfo} onClose={() => setCoinInfo(false)} />
    </div>
  );
}

/* ---------------------------------------------------------------- collection */

/** Owned out of total for homes, vehicles, decor, collectibles and the running event (overhaul stage 5). */
function CollectionStrip({ onOpen }: { onOpen: (s: 'room' | 'garage' | 'homes') => void }) {
  const { state } = useApp();
  const world = worldOf(state);
  const counts = useMemo(() => collectionCounts(world), [world]);
  const go = { homes: 'homes', vehicles: 'garage', decor: 'room', collectibles: 'room', event: 'room' } as const;
  return (
    <div className="-mx-4 px-4 flex gap-2 overflow-x-auto no-scrollbar" aria-label={L('Your collection', 'Tavo kolekcija')}>
      {counts.map((c) => {
        const label = contentText(c.label);
        const pct = c.total ? Math.round((c.owned / c.total) * 100) : 0;
        const full = c.total > 0 && c.owned >= c.total;
        return (
          <button
            key={c.id}
            onClick={() => onOpen(go[c.id])}
            className={`collect-chip shrink-0 min-w-[92px] rounded-2xl px-3 py-2 text-left ${c.id === 'event' ? 'collect-chip-event' : 'bg-white/[0.045]'}`}
            aria-label={Lf(`${label}: ${c.owned} of ${c.total} owned`, `${label}: turima ${c.owned} iš ${c.total}`, '{0}: {1} of {2} owned', [label, c.owned, c.total])}
          >
            <span className="block text-[11px] font-semibold text-slate-400 leading-none">{label}</span>
            <span className="mt-1 flex items-baseline gap-0.5">
              <span className="num-px text-[17px] text-white leading-none">{c.owned}</span>
              <span className="text-[11px] font-semibold text-slate-500">/{c.total}</span>
              {full && <Icon name="✓" size={11} className="ml-1 text-emerald-400 self-center" />}
            </span>
            <span className="mt-1.5 block h-1 rounded-full bg-white/[0.08] overflow-hidden">
              <span className="collect-bar block h-full rounded-full" style={{ width: `${Math.max(pct, c.owned ? 4 : 0)}%` }} />
            </span>
          </button>
        );
      })}
    </div>
  );
}

/* ---------------------------------------------------------------- room */

const TIMES: Array<{ id: TimeOfDay | undefined; label: string; icon: string }> = [
  { id: undefined, get label() { return t('world.now'); }, icon: '🌅' },
  { id: 'day', get label() { return t('world.day'); }, icon: '☀️' },
  { id: 'dusk', get label() { return t('world.dusk'); }, icon: '🌅' },
  { id: 'night', get label() { return t('world.night'); }, icon: '🌙' },
];

function RoomSection({ stats, onBuy, bought }: { stats: DerivedStats; onBuy: (p: Pending) => void; bought: { id: string; key: number; uid?: string } | null }) {
  const { state, dispatch } = useApp();
  const world = worldOf(state);
  const [slot, setSlot] = useState<DecorSlot | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [placed, setPlaced] = useState<Dropped | null>(null);
  const [timeIx, setTimeIx] = useState(0);
  // Free decorating (2026-11-27): moving things around, with a preview before saving.
  const [decorating, setDecorating] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  // Live vs Edit home (2026-12-01): living in the room (sit, sleep, lamps…) never changes or buys
  // anything; changing, moving and buying things is its own clear mode.
  const [editMode, setEditMode] = useState(false);
  function leaveEdit() {
    setEditMode(false);
    setSlot(null);
    setPreviewId(null);
    setDraft(null);
    setDecorating(false);
  }
  const placing = decorating;
  // Free things to find (2026-12-01): today's curio on the floor, and today's card at the desk.
  const [deskOpen, setDeskOpen] = useState(false);
  const [curiosOpen, setCuriosOpen] = useState(false);
  const today = todayKey();
  const tree = useMemo(() => focusGrowth(state.focusMinutes, today), [state.focusMinutes, today]);
  const echo = useMemo(() => {
    const mode = state.prefs?.echoMode;
    if (editMode || (mode !== 'friendly' && mode !== 'bold')) return;
    const { wins, won } = echoFor(state, today);
    if (wins || won) return { wins, won };
  }, [state, today, editMode]);
  const windowChapter = useMemo(() => {
    const chapter = state.prefs?.journeyWindow;
    if (chapter === undefined) return undefined;
    return unlockedView(chapter, journeyFrom(state.dayLogs, today).days.length);
  }, [state.prefs?.journeyWindow, state.dayLogs, today]);
  const curioToday = useMemo(() => {
    if (foundToday(state, today)) return null;
    const { curio, x, y } = curioFor(today);
    const spot = nearestFree({ x, y }, solidsOf(world), { loX: 110, hiX: 1090, loY: BAND_TOP + 8, hiY: BAND_BOTTOM - 8 });
    return { x: Math.round(spot.x), y: Math.round(spot.y), name: curio.name, node: <CurioSprite curio={curio} size={24} /> };
  }, [state, today, world]);
  const curioKinds = Object.keys(curioCounts(state)).length;
  const [note, setNote] = useState<{ text: string; key: number } | null>(null);
  const time = TIMES[timeIx];
  const layout = layoutOf(world);
  // Every pet you own lives here; the one you take along walks with your character.
  const ctx = useMemo(() => ownership(state, stats), [state, stats]);
  const pets = useMemo(
    () => AVATAR_ITEMS.filter((i) => i.slot === 'pet' && i.style !== 'none' && i.id !== state.character?.pet && isOwned(i, ctx)).map((i) => ({ id: i.id, name: i.name })),
    [ctx, state.character?.pet],
  );
  function say(text: string) {
    const key = Date.now();
    setNote({ text, key });
    setTimeout(() => setNote((n) => (n?.key === key ? null : n)), 2600);
  }
  const preview = previewId ? DECOR.find((d) => d.id === previewId) ?? null : null;
  const sceneWorld: WorldState = preview ? { ...world, decor: { ...world.decor, [preview.slot]: preview.id } } : world;
  const property = PROPERTIES.find((p) => p.id === world.property) ?? PROPERTIES[0];
  const books = useMemo(() => state.goals.filter((g) => g.kind === 'books').reduce((n, g) => n + (g.log?.length ?? 0), 0), [state.goals]);
  const trophies = state.unlockedAchievements.length;
  const movable = !!slot && isMovable(slot);
  // Decorations: "leave empty" isn't needed any more (put things away instead).
  // Seasonal items only show while their event runs, or once you own them (overhaul stage 4).
  const season = activeEvent()?.id;
  const items = slot ? DECOR.filter((d) => d.slot === slot && !(isMovable(slot) && d.model === 'none') && (!d.unlock.event || d.unlock.event === season || owns(world, d.id))) : [];
  const current = slot ? decorFor(world, slot) : null;
  const slotInfo = slot ? DECOR_SLOTS.find((s) => s.id === slot) : null;
  // A fresh purchase drops into the room the same way placing does.
  const boughtDecor = bought ? DECOR.find((d) => d.id === bought.id) : null;
  const boughtHome = bought && PROPERTIES.some((p) => p.id === bought.id) && bought.id === world.property;
  const dropped: Dropped | null = placed ?? (boughtDecor ? { slot: boughtDecor.slot, key: bought!.key, uid: bought!.uid } : boughtHome ? { slot: 'wall', key: bought!.key, whole: true } : null);
  // Bring the room into view so you see the new thing appear.
  useEffect(() => {
    if (bought && (boughtDecor || boughtHome)) document.querySelector('.room-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bought?.key]);
  const draftItem = draft ? itemOf({ id: draft.itemId }) : null;
  const blocked = draft ? draftBlocked(world, draft) : null;
  /** Start moving a new copy of a decoration (or try one you don't own yet). */
  function startNew(item: DecorItem, buy = false) {
    const at = freeSpot(world, layout, item.id);
    setSlot(null);
    setPreviewId(null);
    setDecorating(true);
    setDraft({ uid: `d${Date.now().toString(36)}`, itemId: item.id, ...at, isNew: true, buy });
  }
  function saveDraft() {
    if (!draft || !draftItem || blocked) return;
    if (draft.buy) {
      onBuy({ id: draftItem.id, name: draftItem.name, coins: draftItem.unlock.coins, at: { x: draft.x, y: draft.y }, uid: draft.uid });
      setDraft(null);
      setDecorating(false);
      return;
    }
    if (draft.isNew) dispatch({ type: 'WORLD_LAYOUT_ADD', uid: draft.uid, itemId: draft.itemId, x: draft.x, y: draft.y, s: draft.s });
    else dispatch({ type: 'WORLD_LAYOUT_MOVE', uid: draft.uid, x: draft.x, y: draft.y, s: draft.s });
    setPlaced({ slot: draftItem.slot, key: Date.now(), uid: draft.uid });
    say(draft.isNew ? `${draftItem.name} placed` : `${draftItem.name} moved`);
    // The preview stays a moment longer, until the room picture has caught up.
    const d = draft;
    setTimeout(() => setDraft((x) => (x === d ? null : x)), 220);
  }
  function putAway() {
    if (!draft || draft.isNew || !draftItem) return;
    dispatch({ type: 'WORLD_LAYOUT_REMOVE', uid: draft.uid });
    say(`${draftItem.name} put away`);
    setDraft(null);
  }

  function pick(s: DecorSlot | null) {
    setSlot(s);
    setPreviewId(null);
  }

  return (
    <>
      {/* Overhaul 2026-11-30: a little wider view of the room (was a square), so more of it fits around the character. */}
      <div className={`room-card relative world-scene-in ${editMode ? 'h-[min(84vw,400px)]' : 'h-[calc(min(84vw,400px)+88px)]'}`}>
        <Room
          echo={echo}
          tree={tree}
          windowChapter={windowChapter}
          walkable={!editMode}
          live={!editMode}
          world={sceneWorld}
          trophies={trophies}
          books={books}
          focus={slot}
          onTapSlot={!editMode || placing ? undefined : (s) => pick(slot === s ? null : s)}
          editing={editMode && !slot && !placing}
          dropped={dropped}
          time={time.id}
          decorating={decorating}
          lookAt={draft && draftItem ? draft.x + 60 : null}
          hide={draft && !draft.isNew ? draft.uid : undefined}
          overlay={<DecorateOverlay world={world} draft={draft} onSelect={(p) => setDraft({ uid: p.uid, itemId: p.id, x: p.x, y: p.y, s: p.s, isNew: false })} onDraft={setDraft} />}
          onTapPlaced={!editMode ? undefined : (uid) => {
            const p = layout.find((x) => x.uid === uid);
            const it = p && itemOf(p);
            if (!p || !it) return;
            setDecorating(true);
            setSlot(null);
            setDraft({ uid: p.uid, itemId: p.id, x: p.x, y: p.y, s: p.s, isNew: false });
          }}
          pets={pets}
          cheer={(state.dayLogs[todayKey()]?.completedQuestIds.length ?? 0)}
          onTapPet={(id) => {
            const name = pets.find((p) => p.id === id)?.name ?? L('Your pet', 'Tavo augintinis');
            dispatch({ type: 'EQUIP_COSMETIC', slot: 'pet', itemId: id });
            say(`${name} is walking with you now`);
          }}
          character={{ look: state.character }}
          onUseDesk={() => setDeskOpen(true)}
          curio={curioToday}
          onFindCurio={() => dispatch({ type: 'FIND_CURIO' })}
        />
        {note && (
          <div key={note.key} className="theme-dark pointer-events-none absolute left-1/2 bottom-3 z-[10] -translate-x-1/2 rounded-full bg-black/75 px-3.5 py-1.5 text-[13px] font-semibold text-white whitespace-nowrap toast-in-up">
            {note.text}
          </div>
        )}
        <div className={`theme-dark pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between gap-2 ${placing ? 'invisible' : ''}`}>
          {slot ? (
            <button onClick={() => pick(null)} className="pointer-events-auto flex items-center gap-1.5 rounded-full bg-black/65 pl-2.5 pr-3.5 py-1.5 text-[13px] font-semibold text-white">
              <Icon name="↩" size={14} />
              {L('Whole room', 'Visas kambarys')}
            </button>
          ) : editMode ? (
            <span className="flex items-center gap-2 rounded-full bg-amber-500 pl-3 pr-3.5 py-1.5">
              <Icon name="🎨" size={13} className="text-white" />
              <span className="text-[13px] font-semibold text-white">{t('world.editing')}</span>
            </span>
          ) : (
            <span className="flex items-center gap-2 rounded-full bg-black/60 pl-3 pr-3.5 py-1.5">
              <Icon name="🏠" size={13} className="text-white/70" />
              <span className="text-[13px] font-semibold text-white">{property.name}</span>
            </span>
          )}
          <div className="flex items-center gap-2">
            {preview && (
              <button key={preview.id} onClick={() => setPreviewId(null)} className="pointer-events-auto flex items-center gap-1.5 rounded-full bg-amber-500 pl-3 pr-2.5 py-1.5 text-[12px] font-semibold text-[#fff] toast-in-up" aria-label={`Stop trying ${preview.name}`}>
                {L('Trying', 'Bandoma')}
                <Icon name="✕" size={13} />
              </button>
            )}
            <button
              onClick={() => setTimeIx((timeIx + 1) % TIMES.length)}
              className="pointer-events-auto flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-1.5 text-[12px] font-semibold text-white"
              aria-label={t('world.light', { x: time.label })}
            >
              <Icon name={time.icon} size={13} />
              {time.label}
            </button>
          </div>
        </div>
      </div>

      {!editMode && <TreeProgress tree={tree} />}
      {decorating ? (
        <div className="deco-bar sheet-up rounded-[22px] bg-white/[0.045] p-3">
          {draft && draftItem ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[14px] font-semibold text-white truncate">{draftItem.name}</p>
                  <p className={`text-[12px] ${blocked ? 'text-red-300' : 'text-emerald-300'}`}>{blocked ? `Overlaps ${blocked}. Drag it somewhere free.` : draft.buy ? L('Preview: drag it where you want it.', 'Peržiūra: nutempk ten, kur nori.') : L('Fits here. Drag to move.', 'Čia telpa. Tempk, kad perkeltum.')}</p>
                </div>
                {(draftItem.slot === 'poster' || draftItem.slot === 'art') && (
                  <div className="flex gap-1 shrink-0" role="radiogroup" aria-label={L('Size', 'Dydis')}>
                    {(['s', 'm', 'l'] as const).map((k) => {
                      const on = (draft.s ?? 'm') === k;
                      return (
                        <button key={k} role="radio" aria-checked={on} onClick={() => setDraft({ ...draft, s: k })} className={`w-9 h-8 rounded-lg text-[12px] font-bold ${on ? 'seg-pill seg-on' : 'bg-white/[0.06] text-slate-300'}`}>
                          {k.toUpperCase()}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
              <div className="mt-3 flex gap-2">
                {!draft.isNew && (
                  <button onClick={putAway} className="rounded-full bg-white/[0.07] px-3.5 py-2 text-[13px] font-semibold text-slate-200">
                    {L('Put away', 'Padėti')}
                  </button>
                )}
                <button onClick={() => setDraft(null)} className="rounded-full bg-white/[0.07] px-3.5 py-2 text-[13px] font-semibold text-slate-200">
                  {L('Cancel', 'Atšaukti')}
                </button>
                {draft.buy ? (
                  <div className="ml-auto">
                    <BuyButton gate={blocked ? { ok: false, reason: 'space', text: L('Overlaps', 'Persidengia') } : canUnlock(draftItem.unlock, stats)} coins={draftItem.unlock.coins} onClick={saveDraft} verb="Get" />
                  </div>
                ) : (
                  <button onClick={saveDraft} disabled={!!blocked} className="ml-auto rounded-full bg-amber-500 disabled:opacity-40 px-5 py-2 text-[13px] font-bold text-[#fff]">
                    {draft.isNew ? L('Place here', 'Padėti čia') : 'Save'}
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <p className="text-[13px] text-slate-300 leading-snug">{Lf(`Tap a decoration to move it. Add more from the list below (${layout.length}/${MAX_PLACED}).`, `Bakstelėk dekoraciją, kad ją perkeltum. Daugiau pridėk iš sąrašo žemiau (${layout.length}/${MAX_PLACED}).`, 'Tap a decoration to move it. Add more from the list below ({0}/{1}).', [layout.length, MAX_PLACED])}</p>
              <button onClick={() => setDecorating(false)} className="shrink-0 rounded-full bg-amber-500 px-4 py-2 text-[13px] font-bold text-[#fff]">
                {L('Done', 'Baigta')}
              </button>
            </div>
          )}
        </div>
      ) : !editMode ? (
        <div className="flex flex-wrap items-center justify-between gap-3 -mt-1">
          <p className="flex-1 min-w-[180px] text-[13px] text-slate-400 leading-snug">
            {t('world.liveHint')}
            {pets.length > 0 ? t('world.petHint') : ''}
          </p>
          <div className="flex gap-2 shrink-0">
            <button onClick={() => setCuriosOpen(true)} aria-label={L('Curios', 'Įdomybės')} className="flex items-center gap-1.5 rounded-full bg-white/[0.07] px-3 py-2 text-[13px] font-semibold text-white">
              <Icon name="🔍" size={14} />
              <span className="tabular-nums">{curioKinds}/12</span>
            </button>
            <button onClick={() => setEditMode(true)} className="deco-open flex items-center gap-1.5 rounded-full bg-white/[0.07] px-3.5 py-2 text-[13px] font-semibold text-white">
              <Icon name="🎨" size={14} />
              {t('world.editHome')}
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="rounded-[20px] bg-white/[0.045] p-3 flex items-center justify-between gap-3 -mt-1">
            <p className="text-[13px] text-slate-300 leading-snug min-w-0">{slot ? t('world.editSlotHint') : t('world.editHint')}</p>
            <div className="flex gap-2 shrink-0">
              {!slot && (
                <button onClick={() => setDecorating(true)} className="flex items-center gap-1.5 rounded-full bg-white/[0.08] px-3.5 py-2 text-[13px] font-semibold text-white">
                  <Icon name="✋" size={14} />
                  {t('world.move')}
                </button>
              )}
              <button onClick={leaveEdit} className="rounded-full bg-amber-500 px-4 py-2 text-[13px] font-bold text-[#fff]">
                {t('world.done')}
              </button>
            </div>
          </div>

          <div className="-mx-4 px-4 flex gap-2 overflow-x-auto no-scrollbar" aria-label={t('world.shopFor')}>
            {[...DECOR_SLOTS].sort((a, b) => +(b.id === 'wall' || b.id === 'floor') - +(a.id === 'wall' || a.id === 'floor')).map((s) => (
              <button
                key={s.id}
                onClick={() => pick(slot === s.id ? null : s.id)}
                aria-pressed={slot === s.id}
                className={`shrink-0 flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold transition ${slot === s.id ? 'seg-pill seg-on' : 'bg-white/[0.05] text-slate-300 hover:bg-white/10'}`}
              >
                <Icon name={s.icon} size={15} />
                {s.label}
              </button>
            ))}
          </div>
        </>
      )}

      {editMode && slot && slotInfo && (
        <div key={slot} className="sheet-up">
          <div className="flex items-baseline justify-between">
            <p className="eyebrow">{slotInfo.label} · {items.filter((i) => ownsDecor(world, i)).length}/{items.length} {L('owned', 'turima')}</p>
            <button onClick={() => pick(null)} className="text-xs font-semibold text-slate-400 hover:text-white">
              {L('Done', 'Baigta')}
            </button>
          </div>
          {(slot === 'wall' || slot === 'floor') && <TintPicker part={slot} />}
          {movable && (
            <p className="mt-2 rounded-2xl bg-white/[0.035] px-3 py-2.5 text-[12px] text-slate-400 leading-snug">
              <b className="text-white font-semibold">{L('Put as many as you like.', 'Dėk kiek nori.')}</b>{' '}
              {onWall(slot) ? L('Hang them anywhere on the wall, even the same one twice. Drag them around with Decorate.', 'Kabink bet kur ant sienos, net tą patį du kartus. Perstumdyk su „Dekoruoti“.') : L('Stand them anywhere on the floor, even the same one twice. Drag them around with Decorate.', 'Statyk bet kur ant grindų, net tą patį du kartus. Perstumdyk su „Dekoruoti“.')}
            </p>
          )}
          <div className="mt-2 grid grid-cols-2 min-[520px]:grid-cols-3 gap-2 rows-stagger">
            {items.map((item) => {
              const have = ownsDecor(world, item);
              const count = movable ? layout.filter((p) => p.id === item.id).length : 0;
              const on = movable ? count > 0 : current?.id === item.id;
              const trying = previewId === item.id;
              const gate = canUnlock(item.unlock, stats);
              const full = movable && layout.length >= MAX_PLACED;
              return (
                <div key={item.id} className={`rounded-[20px] p-2.5 transition-shadow ${on ? 'world-home-here' : trying ? 'bg-white/[0.06] ring-1 ring-white/40' : 'bg-white/[0.035]'}`}>
                  <button
                    onClick={() => (movable ? (have ? !full && startNew(item) : !item.unlock.chest && startNew(item, true)) : have ? !on && place(item) : setPreviewId(trying ? null : item.id))}
                    className="block w-full rounded-2xl overflow-hidden"
                    aria-label={have ? `Place ${item.name}` : `Try ${item.name} in your room`}
                  >
                    <Thumb item={item} tier={property.tier} trophies={trophies} books={books} locked={!have && !gate.ok} />
                  </button>
                  {/* Rarity bonus (2026-12-07): tier + what it adds while it's in your room. */}
                  <p className="mt-2 flex items-center justify-between gap-1">
                    <span className="px-label text-[8px] leading-none" style={{ color: TIER_META[decorTier(item)].hex }}>{tierLabel(decorTier(item))}</span>
                    <PerkBadge perk={decorPerk(item)} />
                  </p>
                  <p className="mt-1 text-[13px] font-semibold text-white leading-tight">{item.name}</p>
                  {item.blurb && <p className="text-[11px] text-slate-400 leading-snug mt-0.5">{item.blurb}</p>}
                  {!have && <Requirements unlock={item.unlock} stats={stats} compact />}
                  <div className="mt-2 flex gap-1.5">
                    {movable && have ? (
                      <>
                        {count > 0 && <span className="self-center text-xs font-bold text-[var(--mood)]">{count} {L('in room', 'kambaryje')}</span>}
                        <button disabled={full} onClick={() => startNew(item)} className="flex-1 rounded-full bg-white/10 hover:bg-white/15 disabled:opacity-40 px-3 py-1.5 text-xs font-semibold text-white">
                          {count > 0 ? L('+ Add another', '+ Pridėti dar') : 'Place'}
                        </button>
                      </>
                    ) : on ? (
                      <span className="flex-1 self-center text-xs font-bold text-[var(--mood)]">{L('In your room', 'Tavo kambaryje')}</span>
                    ) : have ? (
                      <button onClick={() => place(item)} className="flex-1 rounded-full bg-white/10 hover:bg-white/15 px-3 py-1.5 text-xs font-semibold text-white">
                        {L('Place', 'Padėti')}
                      </button>
                    ) : null}
                    {have ? null : (
                      <>
                        {!trying && !item.unlock.chest && (
                          <button onClick={() => (movable ? startNew(item, true) : setPreviewId(item.id))} className="shrink-0 rounded-full bg-white/[0.08] px-3 py-1.5 text-xs font-semibold text-slate-200">
                            {L('Try', 'Išbandyti')}
                          </button>
                        )}
                        <BuyButton gate={gate} coins={item.unlock.coins} small onClick={() => onBuy({ id: item.id, name: item.name, coins: item.unlock.coins })} verb="Get" />
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
      <KnowledgeSheet open={deskOpen} onClose={() => setDeskOpen(false)} />
      <CurioSheet open={curiosOpen} onClose={() => setCuriosOpen(false)} />
    </>
  );

  function place(item: DecorItem) {
    dispatch({ type: 'WORLD_PLACE', slot: item.slot, itemId: item.id });
    setPreviewId(null);
    setPlaced({ slot: item.slot, key: Date.now() });
  }
}

/** A close-up of one item, drawn with the same art as the room. */
const TINTS: Record<'wall' | 'floor', string[]> = {
  wall: ['#f4e9d8', '#f7d6d0', '#ffd98a', '#c9e8c2', '#a8dadc', '#9ec5ff', '#c3b5f5', '#f1a7c9', '#ff9e7a', '#8fd18a', '#3d4a6b', '#2b2b33'],
  floor: ['#d9b48a', '#a8774f', '#6b4a33', '#c9c4bc', '#8d8a85', '#3b3f46', '#e8dfd0', '#b5651d', '#5b7a5a', '#6c5a8a', '#2f4f6f', '#f0e6d2'],
};

/** Paint the room any colour you like (free). It goes over the wall or floor you own. */
function TintPicker({ part }: { part: 'wall' | 'floor' }) {
  const { state, dispatch } = useApp();
  const current = worldOf(state).tints?.[part];
  const set = (color: string | null) => dispatch({ type: 'WORLD_TINT', part, color });
  return (
    <div className="mt-2 rounded-2xl bg-white/[0.035] p-3">
      <div className="flex items-center justify-between">
        <span className="text-[13px] font-semibold text-white">{part === 'wall' ? L('Paint the walls', 'Nudažyk sienas') : L('Floor colour', 'Grindų spalva')}</span>
        {current && (
          <button onClick={() => set(null)} className="text-[12px] font-semibold text-slate-400 hover:text-white">
            {L('Reset', 'Atstatyti')}
          </button>
        )}
      </div>
      <div className="mt-2 grid grid-cols-7 gap-1.5">
        {TINTS[part].map((c) => (
          <button key={c} onClick={() => set(c)} aria-label={`Colour ${c}`} aria-pressed={current === c} className={`aspect-square rounded-lg ring-1 ring-black/20 ${current === c ? 'outline outline-2 outline-offset-2 outline-[var(--mood)]' : ''}`} style={{ background: c }} />
        ))}
        <label className="aspect-square rounded-lg flex items-center justify-center cursor-pointer" style={{ background: 'conic-gradient(#f87171,#fbbf24,#a3e635,#22d3ee,#818cf8,#e879f9,#f87171)' }} aria-label={L('Pick any colour', 'Pasirink bet kokią spalvą')}>
          <input type="color" value={current ?? '#ffffff'} onChange={(e) => set(e.target.value)} className="opacity-0 w-0 h-0" />
          <span className="w-4 h-4 rounded-full bg-white/90 text-[11px] leading-4 text-center font-bold text-slate-700">+</span>
        </label>
      </div>
    </div>
  );
}

function Thumb({ item, tier, trophies, books, locked }: { item: DecorItem; tier: number; trophies: number; books: number; locked: boolean }) {
  const svgRef = useRef<SVGSVGElement>(null);
  // Item icons are pixel sprites with a dark outline, like the vehicles.
  const pixels = usePixelated(svgRef, `${item.id}|${tier}|${trophies}|${books}`, 96, 72, { outline: item.slot !== 'window' });
  const rect = DECOR_SLOTS.find((s) => s.id === item.slot)?.rect;
  if (item.slot === 'wall' || item.slot === 'floor' || !rect) {
    return (
      <div className="aspect-[4/3] w-full" style={{ background: `linear-gradient(160deg, ${item.color ?? '#888'}, color-mix(in srgb, ${item.color ?? '#888'} 70%, #000))` }}>
        <div className="w-full h-full" style={{ background: item.slot === 'floor' ? 'repeating-linear-gradient(90deg, transparent 0 22px, rgba(0,0,0,.12) 22px 24px)' : 'linear-gradient(180deg, transparent 70%, rgba(0,0,0,.18))' }} />
      </div>
    );
  }
  const win = windowRect(tier);
  let [x, y, w, h] = rect;
  if (item.slot === 'window') [x, y, w, h] = [win.x - 40, win.y - 30, win.w + 80, win.h + 70];
  // Pad to a 4:3 box so every card lines up.
  const pad = 14;
  let vw = w + pad * 2;
  let vh = h + pad * 2;
  if (vw / vh > 4 / 3) vh = (vw * 3) / 4;
  else vw = (vh * 4) / 3;
  const vx = x + w / 2 - vw / 2;
  const vy = y + h / 2 - vh / 2;
  const empty = item.model === 'none';
  return (
    <div className="car-tile aspect-[4/3] w-full relative">
      {empty ? (
        <span className="absolute inset-0 flex items-center justify-center text-[12px] font-semibold text-white/50">{L('Leave empty', 'Palikti tuščią')}</span>
      ) : (
        <>
          <svg ref={svgRef} viewBox={`${vx} ${vy} ${vw} ${vh}`} className="absolute inset-0 w-full h-full" style={{ opacity: pixels ? 0 : 1 }} aria-hidden="true">
            <RoomDefs />
            {item.slot === 'window' && <rect x={win.x} y={win.y} width={win.w} height={win.h} fill="#9cc9ea" />}
            <SlotArt item={item} night={false} trophies={trophies} books={books} win={win} />
          </svg>
          {pixels && <img src={pixels} alt="" aria-hidden="true" className={`px-art absolute inset-0 w-full h-full ${locked ? 'car-card-lock' : ''}`} draggable={false} />}
        </>
      )}
      {locked && (
        <span className="theme-dark absolute right-1.5 top-1.5 w-6 h-6 rounded-full bg-black/55 flex items-center justify-center text-white/80">
          <Icon name="🔒" size={12} />
        </span>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- homes */

function HomesSection({ stats, onBuy }: { stats: DerivedStats; onBuy: (p: Pending) => void }) {
  const { state, dispatch } = useApp();
  const world = worldOf(state);
  const [preview, setPreview] = useState<string | null>(null);
  const shown = preview ? PROPERTIES.find((p) => p.id === preview) ?? null : null;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <p className="eyebrow">{L('Homes', 'Namai')}</p>
        <p className="text-[13px] font-semibold text-slate-400"><span className="text-white">{PROPERTIES.filter((p) => owns(world, p.id)).length}</span>/{PROPERTIES.length} {L('owned', 'turima')}</p>
      </div>
      <p className="mt-1 text-[13px] text-slate-400">{L('Every home is a different place: its own walls, view and style. Tap one to look inside before you move.', 'Kiekvieni namai skirtingi: savos sienos, vaizdas ir stilius. Bakstelėk ir pažiūrėk vidun prieš persikeldamas.')}</p>
      <div className="mt-3 grid grid-cols-2 gap-2.5 rows-stagger">
        {PROPERTIES.map((p) => {
          const owned = owns(world, p.id);
          const here = world.property === p.id;
          const gate = canUnlock(p.unlock, stats);
          return (
            <div key={p.id} className={`relative overflow-hidden rounded-[22px] ${here ? 'world-home-here' : 'bg-white/[0.035]'}`}>
              <button onClick={() => setPreview(p.id)} className="block w-full text-left" aria-label={`Look inside ${p.name}`}>
                <div className="relative">
                  <HomeThumb id={p.id} className={`aspect-[16/10] w-full ${!owned && !gate.ok ? 'car-card-lock' : ''}`} />
                  <span className="theme-dark absolute left-2 top-2 flex items-center gap-1 rounded-full bg-black/55 px-2 py-1 text-[10px] font-bold text-white">
                    <Icon name={here ? '🏠' : owned ? '✓' : gate.ok ? '🔑' : '🔒'} size={11} />
                    {here ? 'Home' : owned ? 'Yours' : gate.ok ? 'Ready' : `LV ${p.unlock.level}`}
                  </span>
                </div>
                <div className="px-3 pt-2">
                  <p className="text-[14px] font-semibold text-white leading-tight">{p.name}</p>
                  <p className="text-[11px] text-slate-400 leading-snug line-clamp-2 mt-0.5">{p.blurb}</p>
                </div>
              </button>
              <div className="px-3 pb-3 pt-2">
                {here ? (
                  <span className="text-xs font-bold text-[var(--mood)]">{L('You live here', 'Tu čia gyveni')}</span>
                ) : owned ? (
                  <button onClick={() => dispatch({ type: 'WORLD_MOVE', property: p.id })} className="w-full rounded-full bg-white/10 hover:bg-white/15 px-3 py-1.5 text-xs font-semibold text-white">
                    {L('Live here', 'Gyventi čia')}
                  </button>
                ) : (
                  <>
                    {!gate.ok ? (
                      <p className="flex items-center gap-1 text-[11px] font-semibold text-slate-400 leading-snug">
                        <Icon name="🔒" size={11} className="shrink-0" />
                        <span className="min-w-0 truncate">{gate.text}</span>
                      </p>
                    ) : null}
                    <BuyButton gate={gate} coins={p.unlock.coins} small onClick={() => onBuy({ id: p.id, name: p.name, coins: p.unlock.coins })} verb="Move in" />
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {shown && (
        <HomePreview
          id={shown.id}
          onClose={() => setPreview(null)}
          action={
            world.property === shown.id ? null : owns(world, shown.id) ? (
              <button onClick={() => { dispatch({ type: 'WORLD_MOVE', property: shown.id }); setPreview(null); }} className="rounded-full bg-amber-500 px-5 py-2.5 text-sm font-bold text-[#fff]">
                {L('Live here', 'Gyventi čia')}
              </button>
            ) : (
              <BuyButton gate={canUnlock(shown.unlock, stats)} coins={shown.unlock.coins} onClick={() => { setPreview(null); onBuy({ id: shown.id, name: shown.name, coins: shown.unlock.coins }); }} verb="Move in" />
            )
          }
        />
      )}
    </div>
  );
}

/** Walk into a home before buying it: the real room, with your character and your furniture. */
function HomePreview({ id, onClose, action }: { id: string; onClose: () => void; action: React.ReactNode }) {
  const { state, stats } = useApp();
  const world = worldOf(state);
  const property = PROPERTIES.find((p) => p.id === id)!;
  const look: WorldState = { ...world, property: id, decor: { ...world.decor, wall: undefined, floor: undefined }, tints: undefined };
  const gate = canUnlock(property.unlock, stats);
  useBackToClose(true, onClose);
  return createPortal(
    <div data-overlay className="theme-dark fixed inset-0 z-[80] bg-[#07080c] backdrop-in flex flex-col">
      <div className="flex items-center justify-between px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2">
        <div>
          <p className="px-label text-[9px] text-amber-200">{owns(world, id) ? L('Your home', 'Tavo namai') : 'Preview'}</p>
          <p className="font-display text-xl font-semibold text-white">{property.name}</p>
        </div>
        <button onClick={onClose} aria-label={L('Close', 'Uždaryti')} className="w-10 h-10 rounded-full flex items-center justify-center text-slate-300 hover:bg-white/10">
          <Icon name="✕" size={20} />
        </button>
      </div>
      <div className="flex-1 min-h-0 px-3">
        <div className="relative h-full max-h-[460px]">
          <Room world={look} trophies={0} books={0} focus={null} time="day" character={{ look: state.character }} />
        </div>
      </div>
      <div className="px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <p className="text-[13px] text-slate-400">{property.blurb}</p>
        {!owns(world, id) && <Requirements unlock={property.unlock} stats={stats} />}
        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="text-[12px] text-slate-500">{gate.ok || owns(world, id) ? L('Drag to look around.', 'Tempk, kad apsidairytum.') : L('Keep going to unlock it.', 'Tęsk ir atrakinsi.')}</span>
          {action}
        </div>
      </div>
    </div>,
    document.body,
  );
}

/* ---------------------------------------------------------------- shared bits */

