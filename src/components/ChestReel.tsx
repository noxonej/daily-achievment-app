import { useEffect, useMemo, useRef, useState } from 'react';
import { AVATAR_ITEMS, CHEST_ODDS, RARITY, normalizeLook, type AvatarItem } from '../data/avatar';
import type { Rarity } from '../data/avatar';
import type { Character } from '../lib/types';
import { DECOR_SLOTS, type WorldDrop } from '../world/catalog';
import { characterUrl } from '../world/px/garage';
import { avatarPixels } from './PixelAvatar';
import { Icon } from './Icon';
import { L } from '../lib/lang';

/**
 * The chest reel (2026-11-29): a strip of possible prizes slides past a marker, slows down and
 * stops on what you won. The prize is already rolled and saved before the reel starts; the strip
 * around it is just for show. Drawn in Squzo's own pixel style.
 */

export type ReelPrize = { kind: 'item'; item: AvatarItem } | { kind: 'world'; drop: WorldDrop } | { kind: 'skip' } | { kind: 'coins' } | { kind: 'boost'; boost: 'xp' | 'coin' };

/** Boost tiles (master plan task 5): XP ×2 in violet, coins ×2 in gold. */
export function boostTile(kind: 'xp' | 'coin', key: string): Tile {
  return kind === 'xp' ? { key, rarity: 'epic', icon: '⚡', color: '#a78bfa', name: 'XP boost ×2' } : { key, rarity: 'epic', icon: 'coin', color: '#fbbf24', name: 'Coin boost ×2' };
}

interface Tile {
  key: string;
  rarity: Rarity | 'skip';
  /** A pixel picture (data URL) of your character wearing it, for clothes. */
  img?: string;
  /** Zoom the picture in on the head (hats, hair, glasses, faces) or the hands (gloves, watches). */
  zoom?: 'head' | 'hands' | 'feet';
  /** A backdrop: drawn as a little window of its colours behind the character. */
  bg?: string;
  icon?: string;
  color?: string;
  name: string;
}

const TILE = 92; // tile width + gap, px
const COUNT = 46;
const WIN_AT = 40;

function rarityHex(r: Rarity | 'skip'): string {
  return r === 'skip' ? '#14b8a6' : RARITY[r].hex;
}

function weightedRarity(rand: () => number): Rarity {
  const total = CHEST_ODDS.reduce((a, [, w]) => a + w, 0);
  let x = rand() * total;
  for (const [k, w] of CHEST_ODDS) {
    x -= w;
    if (x <= 0) return k;
  }
  return 'common';
}

function itemTile(item: AvatarItem, look: Character, key: string): Tile {
  // Pictures are made once per item and kept (a few dozen tiny canvases).
  let img = THUMBS.get(`${item.id}|${look.skin}|${look.hair}`);
  if (!img) {
    img = characterUrl(avatarPixels({ ...look, [item.slot]: item.id }));
    if (THUMBS.size > 300) THUMBS.clear();
    THUMBS.set(`${item.id}|${look.skin}|${look.hair}`, img);
  }
  const bg = item.slot === 'backdrop' ? `linear-gradient(160deg, ${item.c1 ?? RARITY[item.rarity].hex}, ${item.c2 ?? '#0f172a'})` : undefined;
  return { key, rarity: item.rarity, img, name: item.name, zoom: HEAD_SLOTS.has(item.slot) ? 'head' : item.slot === 'hands' ? 'hands' : item.slot === 'shoes' ? 'feet' : undefined, bg };
}
const THUMBS = new Map<string, string>();
const HEAD_SLOTS = new Set(['hair', 'hairColor', 'headwear', 'face', 'expression', 'skin']);

function prizeTile(p: ReelPrize, look: Character): Tile {
  if (p.kind === 'item') return itemTile(p.item, look, 'win');
  if (p.kind === 'world')
    return {
      key: 'win',
      rarity: p.drop.rarity,
      icon: p.drop.kind === 'vehicle' ? '🚗' : p.drop.kind === 'paint' ? '🎨' : DECOR_SLOTS.find((x) => x.id === p.drop.slot)?.icon ?? '🏠',
      color: p.drop.color,
      name: p.drop.name,
    };
  if (p.kind === 'skip') return { key: 'win', rarity: 'skip', icon: '⏭', name: 'Skip Pass' };
  if (p.kind === 'boost') return boostTile(p.boost, 'win');
  return { key: 'win', rarity: 'legendary', icon: 'coin', name: 'Coins' };
}

/** The strip: random fillers by chest odds, now and then a near miss right next to the prize. */
export function buildStrip(prize: ReelPrize, lookIn: Partial<Character> | undefined, rand: () => number = Math.random): Tile[] {
  const look = normalizeLook(lookIn);
  const byRarity = new Map<Rarity, AvatarItem[]>();
  for (const it of AVATAR_ITEMS) {
    if (it.unlock.kind !== 'chest' && it.unlock.kind !== 'shop') continue;
    const list = byRarity.get(it.rarity) ?? [];
    list.push(it);
    byRarity.set(it.rarity, list);
  }
  const pick = (r: Rarity): AvatarItem | undefined => {
    const list = byRarity.get(r) ?? byRarity.get('common') ?? [];
    return list[Math.floor(rand() * list.length)];
  };
  const out: Tile[] = [];
  for (let i = 0; i < COUNT; i++) {
    if (i === WIN_AT) {
      out.push(prizeTile(prize, look));
      continue;
    }
    // A near miss: a legendary just past the prize, so it feels close.
    // Now and then a boost goes by, so you know chests can hold them.
    if (i !== WIN_AT + 1 && i !== WIN_AT - 1 && rand() < 0.08) {
      out.push(boostTile(rand() < 0.55 ? 'xp' : 'coin', `f${i}`));
      continue;
    }
    const r = (i === WIN_AT + 1 || i === WIN_AT - 1) && rand() < 0.35 ? 'legendary' : weightedRarity(rand);
    const it = pick(r);
    if (it) out.push(itemTile(it, look, `f${i}`));
  }
  return out;
}

export function ChestReel({ prize, look, onDone, skip }: { prize: ReelPrize; look: Partial<Character> | undefined; onDone: () => void; skip: number }) {
  // Built once: if your saved character changed mid-spin (a sync, a reload of the save), the strip
  // used to be rebuilt and every tile swapped under the marker (2026-12-02).
  const [strip] = useState(() => buildStrip(prize, look));
  const winAt = strip.findIndex((t) => t.key === 'win');
  const rowRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const done = useRef(false);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  // Where in the prize tile the marker stops (not always dead centre).
  const jitter = useMemo(() => (Math.random() - 0.5) * TILE * 0.4, []);
  const rare = prize.kind === 'item' ? prize.item.rarity : prize.kind === 'world' ? prize.drop.rarity : 'rare';
  const ms = rare === 'legendary' || rare === 'mythic' ? 4300 : rare === 'epic' ? 3900 : 3500;
  const finish = useRef<() => void>(() => {});

  useEffect(() => {
    const row = rowRef.current;
    const box = boxRef.current;
    if (!row || !box) return;
    const reduced = document.documentElement.dataset.motion === 'reduce' || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    done.current = false;
    let callback = 0;
    let decodeDeadline = 0;
    let half = box.clientWidth / 2;
    let end = -(winAt * TILE + TILE / 2 - half + jitter);
    let start = -(TILE * 2 - half);
    let raf = 0;
    let lastTile = -1;
    let t0 = 0;
    let cancelled = false;
    const marker = box.querySelector<HTMLElement>('.chest-reel-marker');
    const place = (x: number) => {
      row.style.transform = `translate3d(${x}px,0,0)`;
    };
    const land = () => {
      if (done.current) return;
      done.current = true;
      cancelAnimationFrame(raf);
      place(end);
      row.children[winAt]?.classList.add('is-win');
      try {
        navigator.vibrate?.(60);
      } catch {
        // optional
      }
      callback = window.setTimeout(() => doneRef.current(), reduced ? 160 : 720);
    };
    const resize = new ResizeObserver(() => {
      const nextHalf = box.clientWidth / 2;
      start += nextHalf - half;
      end += nextHalf - half;
      half = nextHalf;
      if (done.current) place(end);
      else if (!t0) place(start);
    });
    resize.observe(box);
    finish.current = land;
    const cleanup = () => {
      cancelled = true;
      resize.disconnect();
      cancelAnimationFrame(raf);
      clearTimeout(callback);
      clearTimeout(decodeDeadline);
      finish.current = () => {};
    };
    if (reduced) {
      land();
      return cleanup;
    }
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - t0) / ms));
      // A brief acceleration into the spin, then a continuous glide to the prize.
      // Smooth cubic velocity at both ends keeps the last tile moving until it lands.
      const e = t * t * (6 - 8 * t + 3 * t * t);
      const x = start + (end - start) * e;
      place(x);
      // A tiny tick as each tile passes the marker.
      const under = Math.floor((half - x) / TILE);
      if (under !== lastTile) {
        lastTile = under;
        // A little nudge of the marker. Web Animations, not a class toggle: re-adding a class needed
        // a forced layout on every tile, which made the fast start stutter on phones.
        if (t > 0.25) marker?.animate?.([{ transform: 'scaleY(1.06)' }, { transform: 'none' }], { duration: 120, easing: 'ease-out' });
        if (t > 0.55) {
          try {
            navigator.vibrate?.(6);
          } catch {
            // optional
          }
        }
      }
      if (t < 1) raf = requestAnimationFrame(step);
      else land();
    };
    // Every picture is decoded before the strip moves, so no tile flashes empty while it flies past.
    const pics = Array.from(row.querySelectorAll('img')).map((im) => im.decode?.().catch(() => undefined));
    const go = () => {
      if (cancelled || done.current) return;
      place(start);
      t0 = performance.now();
      raf = requestAnimationFrame(step);
    };
    place(start);
    Promise.race([Promise.all(pics), new Promise(r => { decodeDeadline = window.setTimeout(r, 350); })]).then(go);
    return cleanup;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A tap on the stage jumps to the end.
  useEffect(() => {
    if (skip > 0) finish.current();
  }, [skip]);

  return (
    <div className="chest-reel" ref={boxRef} role="img" aria-label={L('Prize reel', 'Prizų ratas')}>
      <div className="chest-reel-row" ref={rowRef}>
        {strip.map((t) => (
          <div key={t.key} className="chest-reel-tile" style={{ ['--r' as string]: rarityHex(t.rarity) }}>
            {t.img ? (
              <span className="chest-reel-pic" style={t.bg ? { background: t.bg } : undefined}>
                <img src={t.img} alt="" className={`px-art ${t.zoom ? `is-${t.zoom}` : ''}`} draggable={false} decoding="async" />
              </span>
            ) : (
              <span className="chest-reel-icon">
                <Icon name={t.icon} size={34} strokeWidth={1.8} />
                {t.color && <span className="chest-reel-swatch" style={{ background: t.color }} />}
              </span>
            )}
          </div>
        ))}
      </div>
      <span className="chest-reel-marker" aria-hidden="true" />
    </div>
  );
}
