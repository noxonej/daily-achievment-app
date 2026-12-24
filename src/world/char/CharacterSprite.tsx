import { useEffect, useLayoutEffect, useRef } from 'react';
import type { Character } from '../../lib/types';
import { RIG_PAD, canBlink, petCanBlink, petPosePixels, riggedPixels, type PetPose, type Pose } from '../../components/PixelAvatar';
import { useTodayMood } from '../../store/AppContext';
import { Animator, arc, petStepFor, rigFor, type Base, type ClipName, type Seat } from './anim';
import { useReducedMotion } from '../../lib/prefs';

/**
 * The animated character (2026-11-27). Instead of re-rendering hundreds of SVG squares each
 * step, every pose is drawn once into a tiny 32×32 canvas and kept; the animation loop only
 * copies the right one onto the screen when the frame changes. One loop per character, paused
 * when the app is in the background or the character is scrolled out of view.
 */

/** Sprite pixels of empty space above the head, so jumps and raised arms stay inside the canvas. */
export const HEADROOM = 10;
export const SPRITE_W = 32;
export const SPRITE_H = 32 + HEADROOM;

const cache = new Map<string, HTMLCanvasElement>();

/** Clips that make the pet at your feet hop for joy. */
const JOY = new Set<ClipName>(['celebrate', 'cheer', 'hop', 'dance', 'clap', 'jump', 'flex']);

export function frameCanvas(key: string, px: (string | null)[][]): HTMLCanvasElement {
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = px[0]?.length ?? 32;
  c.height = px.length;
  const ctx = c.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(c.width, c.height);
    px.forEach((row, y) =>
      row.forEach((col, x) => {
        if (!col) return;
        const n = parseInt(col.slice(1, 7), 16);
        const i = (y * c.width + x) * 4;
        img.data[i] = (n >> 16) & 255;
        img.data[i + 1] = (n >> 8) & 255;
        img.data[i + 2] = n & 255;
        img.data[i + 3] = col.length > 7 ? parseInt(col.slice(7, 9), 16) : 255;
      }),
    );
    ctx.putImageData(img, 0, 0);
  }
  // Evict the oldest pose instead of rebuilding the entire cast on the next frame.
  if (cache.size >= 600) cache.delete(cache.keys().next().value!);
  cache.set(key, c);
  return c;
}

export interface CharacterSpriteProps {
  look: Partial<Character> | undefined;
  mood?: number;
  base: Base;
  /** One-off animation. Give each new request a strictly increasing key. */
  clip?: { name: ClipName; key: number } | null;
  /** A face shown on top (a reaction from the room's daily life). */
  face?: string;
  /** Duvet colour while asleep. */
  blanket?: string;
  /** Draw the floor shadow and the pet (standing or walking on the floor). */
  ground?: boolean;
  className?: string;
  onClipEnd?: (name: ClipName) => void;
  title?: string;
  /**
   * Called every frame with the swivel chair's angle and how far into the seat the body is
   * (2026-12-06). The room moves the character and turns the chair from it, so the body, the chair
   * and the position all follow this sprite's one clock.
   */
  onSeat?: (seat: Seat) => void;
}

export function CharacterSprite({ look, mood: moodProp, base, clip, face, blanket, ground = true, className = '', onClipEnd, title, onSeat }: CharacterSpriteProps) {
  const todayMood = useTodayMood();
  const reduced = useReducedMotion();
  const mood = moodProp ?? todayMood;
  const canvas = useRef<HTMLCanvasElement>(null);
  const scaleRef = useRef(1);
  const anim = useRef<Animator | null>(null);
  if (!anim.current) anim.current = new Animator(performance.now(), reduced);
  // Everything the loop needs, read through a ref so the loop itself never restarts.
  const live = useRef({ look, mood, face, blanket, ground, base, dirty: true });
  live.current = { ...live.current, look, mood, face, blanket, ground, base, dirty: true };
  const endRef = useRef(onClipEnd);
  endRef.current = onClipEnd;
  const seatRef = useRef(onSeat);
  seatRef.current = onSeat;

  // Layout effect: the bridge (sitting down, turning to the desk) starts in the same frame the
  // room changes, so the chair and the body never disagree for a frame.
  useLayoutEffect(() => {
    anim.current!.setReduced(reduced);
    anim.current!.setBase(base, performance.now());
  }, [base, reduced]);
  const clipName = clip?.name;
  const clipKey = clip?.key;
  useLayoutEffect(() => {
    if (clipName) anim.current!.play(clipName, performance.now(), clipKey);
  }, [clipName, clipKey]);

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return;
    const a = anim.current!;
    a.onEnd = (n) => endRef.current?.(n);
    let raf = 0;
    let last = '';
    let onScreen = true;
    // Blinks come at random, now and then twice in a row.
    let blinkAt = performance.now() + 1500 + Math.random() * 3000;
    let blinkEnd = 0;
    let petBlinkAt = performance.now() + 900 + Math.random() * 2500;
    let petBlinkEnd = 0;
    const petT0 = performance.now();
    let lastSeat: Seat | undefined;
    let lastSeatCallback: typeof seatRef.current;
    const tick = (now: number, refit = false) => {
      raf = 0;
      const L = live.current;
      const s = a.sample(now);
      if (now >= blinkAt) {
        blinkEnd = now + 110;
        blinkAt = now + (Math.random() < 0.2 ? 260 : 2400 + Math.random() * 3600);
      }
      // Standing or sitting, front or back: the frame says so while sitting down or getting up,
      // otherwise the base does (2026-12-06).
      const frameRig = rigFor(s, L.base);
      const seated = frameRig.seat ?? (L.base === 'sit' || L.base === 'desk');
      const back = L.base !== 'sleep' && (frameRig.view ? frameRig.view === 'back' : L.base === 'desk');
      const side = L.base !== 'sleep' && frameRig.view === 'side';
      // The seat callback adjusts the parent width. Doing this again from the
      // canvas resize callback can trigger another layout in the same frame.
      if (!refit && (lastSeatCallback !== seatRef.current || !lastSeat ||
          lastSeat.a !== s.seat.a || lastSeat.g !== s.seat.g || lastSeat.s !== s.seat.s)) {
        lastSeatCallback = seatRef.current;
        lastSeat = s.seat;
        lastSeatCallback?.(s.seat);
      }
      const pose: Pose['pose'] = L.base === 'sleep' ? 'sleep' : seated ? 'sit' : 'stand';
      const showFace = s.face ?? L.face;
      const blink = now < blinkEnd && pose !== 'sleep' && !back && !frameRig.eyes && canBlink(L.look, L.mood, showFace);
      // The lift is fractional (2026-12-03): round it to whole SCREEN pixels, not sprite pixels,
      // so a jump glides up and down instead of hopping a big sprite pixel at a time. The art
      // itself stays on its pixel grid; only where the whole picture sits moves finely.
      const S0 = scaleRef.current;
      const liftPx = Math.round(s.lift * S0);
      const torsoPx = Math.round(a.torsoLift(now) * S0);
      // The pet at your feet (2026-12-10): it breathes, blinks on its own clock and hops for joy
      // when you celebrate, instead of standing frozen between walking steps.
      const petId = L.look?.pet;
      const hasPet = !!petId && petId !== 'pet-none' && L.ground && pose === 'stand';
      let petPose: PetPose = 'stand';
      let petLiftPx = 0;
      if (hasPet) {
        if (now >= petBlinkAt) {
          petBlinkEnd = now + 120;
          petBlinkAt = now + 1800 + Math.random() * 3800;
        }
        const step = petStepFor(s.frame);
        if (step) petPose = step === 1 ? 'step1' : 'step2';
        else if (s.clip && JOY.has(s.clip) && !a.reduced) {
          petPose = 'happy';
          petLiftPx = Math.round(arc(((now - petT0) % 440) / 440) * 2.5 * S0);
        } else if (now < petBlinkEnd && petCanBlink(petId!)) petPose = 'blink';
        else if (!a.reduced && Math.floor((now - petT0) / 760) % 2) petPose = 'tall';
      }
      // Matching leg frames can have different arms in a jump and different offsets
      // during a smooth landing. The redraw check and the image cache must agree.
      const rigKey = `${s.frame}|${s.armsFrom ?? ''}|${frameRig.body ?? 0}`;
      const key = `${rigKey}|${liftPx}|${torsoPx}|${s.flip}|${showFace ?? ''}|${blink}|${pose}|${back}|${side}|${petPose}|${petLiftPx}`;
      if (key !== last || L.dirty) {
        last = key;
        L.dirty = false;
        const lookKey = JSON.stringify(L.look ?? {});
        const fkey = `${lookKey}|${L.mood}|${pose}|${back}|${side}|${L.blanket ?? ''}|${rigKey}|${showFace ?? ''}|${blink}`;
        const rig = blink ? { ...frameRig, eyes: 'closed' } : frameRig;
        const img = cache.get(fkey) ?? frameCanvas(fkey, riggedPixels(L.look, L.mood, { pose, face: showFace, blanket: L.blanket, back, side }, rig));
        const S = scaleRef.current;
        ctx.imageSmoothingEnabled = false;
        ctx.setTransform(S, 0, 0, S, 0, 0);
        ctx.clearRect(0, 0, SPRITE_W, SPRITE_H);
        const onFloor = L.ground && pose === 'stand';
        if (onFloor) {
          // A pixel shadow that shrinks and fades a little while the character is in the air.
          const w = Math.max(6, 14 - Math.round(s.lift * 0.9));
          ctx.fillStyle = `rgba(0,0,0,${(0.3 - Math.min(0.1, s.lift * 0.015)).toFixed(3)})`;
          ctx.fillRect(16 - w / 2, HEADROOM + 30, w, 1);
          ctx.fillRect(16 - w / 2 + 1, HEADROOM + 31, w - 2, 1);
        }
        if (s.flip) ctx.setTransform(-S, 0, 0, S, SPRITE_W * S, 0);
        const top = HEADROOM - RIG_PAD - liftPx / S;
        if (torsoPx) {
          // The lower body's first trouser row overlaps the shirt by one cell.
          // Draw both at native scale so the pixel edges stay crisp through the breath.
          const hip = RIG_PAD + 23;
          ctx.drawImage(img, 0, hip, SPRITE_W, img.height - hip, 0, top + hip, SPRITE_W, img.height - hip);
          ctx.drawImage(img, 0, 0, SPRITE_W, hip + 1, 0, top - torsoPx / S, SPRITE_W, hip + 1);
        } else ctx.drawImage(img, 0, top);
        ctx.setTransform(S, 0, 0, S, 0, 0);
        if (onFloor && hasPet) {
          const petKey = `pet2|${petId}|${petPose}`;
          let pet = cache.get(petKey);
          if (!pet) {
            const px = petPosePixels(petId!, petPose);
            if (px) pet = frameCanvas(petKey, px);
          }
          if (pet) ctx.drawImage(pet, 22, HEADROOM + 20 - petLiftPx / S);
        }
      }
      if (onScreen && !document.hidden) raf = requestAnimationFrame(tick);
    };
    const start = () => {
      if (!raf && onScreen && !document.hidden) raf = requestAnimationFrame(tick);
    };
    // Draw at a whole-number multiple of the sprite that is at least as sharp as the screen, then
    // let the browser shrink it a hair. A 32-pixel canvas stretched by an uneven amount (3.7×
    // on many Android phones) gave some sprite pixels one more screen pixel than others, and
    // those rows jumped about while walking (2026-11-29).
    const fit = () => {
      const w = el.getBoundingClientRect().width;
      const S = Math.max(1, Math.min(12, Math.ceil((w * (window.devicePixelRatio || 1)) / SPRITE_W - 0.05)));
      if (S === scaleRef.current) return;
      scaleRef.current = S;
      el.width = SPRITE_W * S;
      el.height = SPRITE_H * S;
      live.current.dirty = true;
      // Resizing a canvas wipes it. Draw again right now, not on the next frame: otherwise the
      // character blinked out for a frame whenever its size changed, e.g. while gliding onto a
      // seat or walking towards or away from you (2026-12-06).
      if (raf) cancelAnimationFrame(raf);
      tick(performance.now(), true);
    };
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null;
    ro?.observe(el);
    fit();
    const io = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver(([e]) => ((onScreen = e.isIntersecting), start())) : null;
    io?.observe(el);
    document.addEventListener('visibilitychange', start);
    start();
    return () => {
      cancelAnimationFrame(raf);
      io?.disconnect();
      ro?.disconnect();
      document.removeEventListener('visibilitychange', start);
    };
  }, []);

  return (
    <canvas
      ref={canvas}
      width={SPRITE_W}
      height={SPRITE_H}
      className={`block w-full h-auto select-none ${className}`}
      style={{ imageRendering: 'pixelated', aspectRatio: `${SPRITE_W} / ${SPRITE_H}` }}
      role="img"
      aria-label={title ?? 'Your character'}
    />
  );
}
