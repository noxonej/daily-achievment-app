import type { PetPose } from '../../components/PixelAvatar';
import { arc } from '../char/anim';
import { BAND_BOTTOM, BAND_TOP } from './collision';

/**
 * The little minds of the pets that live in your home (2026-12-10).
 *
 * Before, every pet slid left and right on one CSS loop with its feet always trotting, even
 * while standing still. Now each pet decides what to do next, one moment at a time:
 *
 * - idle: stands, breathes (one pixel in and out) and blinks now and then, sometimes looks round
 * - walk: trots somewhere, speeding up and slowing down; its feet step with the ground it covers
 * - greet: when you come close it turns to you and hops once (with a heart), sometimes follows
 * - sleep: naps with a slow breath and z's; at night, or when you go to bed, naps come more often
 * - happy: tap it and it hops twice with hearts
 *
 * Pure logic and no DOM, so it can be tested; RoomPets.tsx draws it.
 */

export type PetMode = 'idle' | 'walk' | 'greet' | 'sleep' | 'happy';

export interface PetMind {
  x: number;
  y: number;
  /** 1 = facing right (as drawn), -1 = facing left. */
  face: 1 | -1;
  mode: PetMode;
  /** When this mode started and when an idle / nap / hop ends (ms, performance.now clock). */
  t0: number;
  until: number;
  /** Walk target and the current speed (room units a second). */
  tx: number;
  ty: number;
  v: number;
  /** How far it has walked: the feet step with this, so they never slide. */
  dist: number;
  follow: boolean;
  blinkAt: number;
  blinkEnd: number;
  /** Earliest time it greets you again. */
  greetReady: number;
}

export interface PetSurroundings {
  /** Where you stand, or null while you sit or lie somewhere. */
  char: { x: number; y: number } | null;
  charAsleep: boolean;
  night: boolean;
  /** Reduced motion: pets stay put and only blink (no walking, hops or breathing). */
  reduced: boolean;
  /** Where the other pets are headed, so they don't pile up on one spot. */
  others?: { x: number; y: number }[];
}

/** Moves x sideways until no other pet is standing (or headed) right there. */
function spread(x: number, y: number, others: { x: number; y: number }[] = []): number {
  for (let k = 0; k < 6; k++) {
    const hit = others.find((o) => Math.abs(o.x - x) < 48 && Math.abs(o.y - y) < 26);
    if (!hit) break;
    x = hit.x + (x >= hit.x ? 52 : -52);
    if (x < PET_X[0] || x > PET_X[1]) x = hit.x + (x < PET_X[0] ? 52 : -52);
  }
  return x;
}

/** Room x a pet may wander between, and how fast it trots. */
export const PET_X = [110, 1090] as const;
export const PET_SPEED = 92;
const ACCEL = 260;
/** Room units per step of the feet. */
export const STRIDE = 12;
/** How close you must come before a pet says hello. */
export const GREET_RANGE = 150;
const HOP_MS = 380;

const between = (r: () => number, lo: number, hi: number) => lo + r() * (hi - lo);

export function newMind(x: number, y: number, now: number, r: () => number = Math.random): PetMind {
  return {
    x,
    y,
    face: r() < 0.5 ? 1 : -1,
    mode: 'idle',
    t0: now,
    until: now + between(r, 600, 3200),
    tx: x,
    ty: y,
    v: 0,
    dist: 0,
    follow: false,
    blinkAt: now + between(r, 600, 3000),
    blinkEnd: 0,
    greetReady: now + 2500,
  };
}

function setMode(m: PetMind, mode: PetMode, now: number, ms: number) {
  m.mode = mode;
  m.t0 = now;
  m.until = now + ms;
}

function walkTo(m: PetMind, x: number, y: number, now: number, follow = false, others?: { x: number; y: number }[]) {
  m.ty = Math.max(BAND_TOP + 4, Math.min(BAND_BOTTOM, y));
  m.tx = Math.max(PET_X[0], Math.min(PET_X[1], spread(x, m.ty, others)));
  m.follow = follow;
  m.v = 0;
  setMode(m, 'walk', now, 20_000);
}

/** The pet was tapped: a happy double hop (wakes it up too). */
export function petTapped(m: PetMind, now: number) {
  m.v = 0;
  setMode(m, 'happy', now, HOP_MS * 2 + 260);
}

/** Something good happened (a quest done): awake pets hop for joy. */
export function petCheer(m: PetMind, now: number) {
  if (m.mode === 'sleep') return;
  m.v = 0;
  setMode(m, 'happy', now, HOP_MS * 2 + 260);
}

/**
 * Moves the pet on by dt seconds. Returns true when its mode changed (so the page can show or
 * hide z's and hearts without redrawing every frame).
 */
export function think(m: PetMind, now: number, dt: number, s: PetSurroundings, r: () => number = Math.random): boolean {
  const before = m.mode;
  if (now >= m.blinkAt) {
    m.blinkEnd = now + 120;
    // Now and then a quick double blink.
    m.blinkAt = now + (r() < 0.2 ? 260 : between(r, 2000, 5500));
  }

  const near = s.char && !s.charAsleep ? Math.hypot(s.char.x - m.x, (s.char.y - m.y) * 2) < GREET_RANGE : false;

  if (m.mode === 'walk') {
    const dx = m.tx - m.x;
    const dy = m.ty - m.y;
    const left = Math.hypot(dx, dy);
    // Following you: stop a little short instead of walking into your feet.
    if (left < 2 || (m.follow && near && s.char && Math.abs(s.char.x - m.x) < 70)) {
      m.v = 0;
      if (m.follow && s.char) m.face = s.char.x >= m.x ? 1 : -1;
      setMode(m, 'idle', now, between(r, 1400, 4200));
    } else {
      const top = PET_SPEED * (m.follow ? 1.3 : 1);
      // Speed up gently, and ease in to a stop (v² = 2·a·distance left).
      m.v = Math.min(top, m.v + ACCEL * dt, Math.sqrt(2 * ACCEL * left) + 8);
      const step = Math.min(left, m.v * dt);
      m.x += (dx / left) * step;
      m.y += (dy / left) * step;
      m.dist += step;
      if (Math.abs(dx) > 3) m.face = dx > 0 ? 1 : -1;
    }
  } else if (m.mode === 'idle' && near && now >= m.greetReady && !s.reduced) {
    // You came over: turn to you and hop hello.
    m.face = s.char!.x >= m.x ? 1 : -1;
    m.greetReady = now + between(r, 14_000, 22_000);
    setMode(m, 'greet', now, 1100);
  } else if (now >= m.until) {
    if (m.mode === 'greet') {
      if (r() < 0.3 && s.char) walkTo(m, s.char.x + (s.char.x > m.x ? -1 : 1) * between(r, 60, 90), s.char.y + between(r, -8, 8), now, true, s.others);
      else setMode(m, 'idle', now, between(r, 1500, 3500));
    } else if (m.mode === 'sleep' || m.mode === 'happy') {
      setMode(m, 'idle', now, between(r, 1200, 3000));
    } else {
      const roll = r();
      const sleepy = s.night || s.charAsleep;
      if ((sleepy && roll < 0.5) || roll < 0.07) {
        setMode(m, 'sleep', now, sleepy ? between(r, 18_000, 40_000) : between(r, 7000, 13_000));
      } else if (!s.reduced && roll < 0.82) {
        if (s.char && r() < 0.2) {
          walkTo(m, s.char.x + (r() < 0.5 ? -1 : 1) * between(r, 60, 100), s.char.y + between(r, -10, 10), now, true, s.others);
        } else {
          let x = between(r, PET_X[0], PET_X[1]);
          // Go somewhere new, not a few steps on the spot.
          if (Math.abs(x - m.x) < 140) x = m.x + (x >= m.x ? 140 : -140);
          walkTo(m, x, between(r, BAND_TOP + 4, BAND_BOTTOM), now, false, s.others);
        }
      } else {
        // Look the other way for a bit.
        m.face = m.face === 1 ? -1 : 1;
        setMode(m, 'idle', now, between(r, 1200, 3000));
      }
    }
  }
  return m.mode !== before;
}

/** The picture for this moment: which pose and how high off the floor (sprite pixels). */
export function poseOf(m: PetMind, now: number, canBlink: boolean, reduced: boolean): { pose: PetPose; lift: number } {
  const t = now - m.t0;
  if (m.mode === 'walk' && m.v > 4) {
    const phase = (m.dist % (STRIDE * 2)) / STRIDE;
    // A tiny bob on every step: up between footfalls, down as a foot lands.
    const lift = reduced ? 0 : Math.sin((phase % 1) * Math.PI) * 0.8;
    return { pose: phase < 1 ? 'step1' : 'step2', lift };
  }
  if (m.mode === 'sleep') return { pose: Math.floor(t / 1500) % 2 ? 'sleepTall' : 'sleep', lift: 0 };
  if (m.mode === 'happy' && t < HOP_MS * 2) return { pose: 'happy', lift: reduced ? 0 : arc((t % HOP_MS) / HOP_MS) * 3 };
  if (m.mode === 'greet' && t < HOP_MS) return { pose: 'happy', lift: reduced ? 0 : arc(t / HOP_MS) * 2 };
  if (canBlink && now < m.blinkEnd) return { pose: 'blink', lift: 0 };
  if (!reduced && Math.floor(t / 800) % 2) return { pose: 'tall', lift: 0 };
  return { pose: 'stand', lift: 0 };
}
