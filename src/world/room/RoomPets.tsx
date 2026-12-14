import { useEffect, useRef, useState } from 'react';
import { petCanBlink, petPosePixels } from '../../components/PixelAvatar';
import { frameCanvas } from '../char/CharacterSprite';
import { isReduced } from './life';
import { newMind, petCheer, petTapped, poseOf, think, type PetMind, type PetMode } from './petLife';
import './pets.css';
import { L } from '../../lib/lang';

/**
 * Pets that live in your home (2026-12-10 rework). Each pet has its own little mind (petLife.ts)
 * and is drawn into a tiny canvas only when its picture changes. One animation loop runs all of
 * them, moves them with transforms only (no layout work), and stops while the room is off screen
 * or the app is in the background. On low-end Android (lite mode) it runs at 30 frames a second.
 *
 * Tap a pet: it hops for joy, and a "Take along" button lets you swap it with the one walking
 * with you (before, a tap swapped straight away, which surprised people who only wanted to pet it).
 */

const ROOM_W = 1200;
const ROOM_H = 560;
/** Room units a pet is wide; the picture is 10 × 11 sprite pixels. */
const PET_W = 64;
const PET_H = PET_W * 1.1;
const SPOTS = [250, 820, 470, 1010, 140, 700, 380, 930, 560, 1090];

export interface RoomPet {
  id: string;
  name: string;
}

interface Props {
  pets: RoomPet[];
  /** Where your character is (null while sitting or in bed), read every frame. */
  getChar: () => { x: number; y: number } | null;
  charAsleep: boolean;
  night: boolean;
  /** Goes up by one each time something good happens (a quest done): pets hop for joy. */
  cheer?: number;
  onTakeAlong?: (id: string) => void;
}

interface Shown {
  mode: PetMode;
  /** Bumped on each tap / hello, so the hearts play again. */
  hearts: number;
  chip: boolean;
}

export function RoomPets({ pets, getChar, charAsleep, night, cheer = 0, onTakeAlong }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const minds = useRef(new Map<string, PetMind>());
  const els = useRef(new Map<string, { wrap: HTMLDivElement | null; art: HTMLCanvasElement | null }>());
  const [shown, setShown] = useState<Record<string, Shown>>({});
  const shownRef = useRef(shown);
  shownRef.current = shown;
  const chipTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  // The loop reads these through a ref, so it never has to restart.
  const ctx = useRef({ getChar, charAsleep, night, pets });
  ctx.current = { getChar, charAsleep, night, pets };
  const ids = pets.map((p) => p.id).join(',');

  const show = (id: string, patch: Partial<Shown>) =>
    setShown((s) => {
      const was = s[id] ?? { mode: 'idle', hearts: 0, chip: false };
      const next = { ...was, ...patch };
      return was.mode === next.mode && was.hearts === next.hearts && was.chip === next.chip ? s : { ...s, [id]: next };
    });

  // Something good happened: every pet that is awake hops.
  const lastCheer = useRef(cheer);
  useEffect(() => {
    if (cheer === lastCheer.current) return;
    lastCheer.current = cheer;
    const now = performance.now();
    minds.current.forEach((m, id) => {
      if (m.mode === 'sleep') return;
      petCheer(m, now);
      setShown((s) => ({ ...s, [id]: { ...(s[id] ?? { chip: false, hearts: 0 }), mode: 'happy', hearts: (s[id]?.hearts ?? 0) + 1 } }));
    });
  }, [cheer]);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const now0 = performance.now();
    // Keep the minds of pets still here; new pets start at their old spot on the floor.
    ctx.current.pets.forEach((p, i) => {
      if (!minds.current.has(p.id)) minds.current.set(p.id, newMind(SPOTS[i % SPOTS.length], 520 + ((i * 13) % 30), now0));
    });
    for (const id of [...minds.current.keys()]) if (!ctx.current.pets.some((p) => p.id === id)) minds.current.delete(id);

    const lite = document.documentElement.dataset.lite === '1';
    const last = new Map<string, string>();
    const scale = new Map<string, number>();
    let raf = 0;
    let prev = performance.now();
    let onScreen = true;

    // Draw at a whole-number multiple of the 10-pixel sprite (like the character), so no sprite
    // pixel gets one more screen pixel than its neighbour and the art doesn't shimmer as it walks.
    const fit = () => {
      els.current.forEach((e, id) => {
        const c = e.art;
        if (!c) return;
        const w = c.getBoundingClientRect().width;
        const S = Math.max(1, Math.min(12, Math.ceil((w * (window.devicePixelRatio || 1)) / 10 - 0.05)));
        if (scale.get(id) === S) return;
        scale.set(id, S);
        c.width = 10 * S;
        c.height = 11 * S;
        last.delete(id);
      });
    };

    const tick = (now: number) => {
      raf = 0;
      // Lite mode: about 30 frames a second is plenty for a trotting pet.
      if (lite && now - prev < 30) {
        raf = requestAnimationFrame(tick);
        return;
      }
      const dt = Math.min(0.1, (now - prev) / 1000);
      prev = now;
      const C = ctx.current;
      const reduced = isReduced();
      const char = C.getChar();
      C.pets.forEach((p) => {
        const m = minds.current.get(p.id);
        const e = els.current.get(p.id);
        if (!m || !e?.wrap || !e.art) return;
        // You and the pet at your feet count too, so nobody parks right on top of you.
        const others: { x: number; y: number }[] = char ? [char, { x: char.x + 44, y: char.y }] : [];
        minds.current.forEach((o, oid) => oid !== p.id && others.push(o.mode === 'walk' ? { x: o.tx, y: o.ty } : { x: o.x, y: o.y }));
        if (think(m, now, dt, { char, charAsleep: C.charAsleep, night: C.night, reduced, others })) {
          show(p.id, m.mode === 'greet' ? { mode: m.mode, hearts: (shownRef.current[p.id]?.hearts ?? 0) + 1 } : { mode: m.mode });
        }
        const { pose, lift } = poseOf(m, now, petCanBlink(p.id), reduced);
        const S = scale.get(p.id) ?? 4;
        // Lift moves at whole screen pixels: smooth, but the art stays on its grid.
        const liftPx = Math.round(lift * S) / S;
        // Where it stands, as a share of its own size: transforms only, no layout.
        e.wrap.style.transform = `translate3d(${((m.x - PET_W / 2) / PET_W) * 100}%, ${(-(ROOM_H - m.y) / PET_H) * 100}%, 0)`;
        const z = String(Math.round(m.y));
        if (e.wrap.style.zIndex !== z) e.wrap.style.zIndex = z;
        e.art.style.transform = `translateY(${(-liftPx / 11) * 100}%) scaleX(${m.face})`;
        const key = `${pose}|${S}`;
        if (last.get(p.id) !== key) {
          last.set(p.id, key);
          const px = petPosePixels(p.id, pose);
          const g = e.art.getContext('2d');
          if (px && g) {
            g.imageSmoothingEnabled = false;
            g.setTransform(S, 0, 0, S, 0, 0);
            g.clearRect(0, 0, 10, 11);
            g.drawImage(frameCanvas(`roompet|${p.id}|${pose}`, px), 0, 0);
          }
        }
      });
      if (onScreen && !document.hidden) raf = requestAnimationFrame(tick);
    };
    const start = () => {
      if (!raf && onScreen && !document.hidden) {
        prev = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null;
    els.current.forEach((e) => e.art && ro?.observe(e.art));
    fit();
    const io = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver(([en]) => ((onScreen = en.isIntersecting), start())) : null;
    io?.observe(el);
    document.addEventListener('visibilitychange', start);
    // First picture right away (no empty frame before the loop starts).
    tick(performance.now());
    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      io?.disconnect();
      document.removeEventListener('visibilitychange', start);
    };
  }, [ids]);

  useEffect(() => () => chipTimers.current.forEach((t) => clearTimeout(t)), []);

  /** Nudges the "Take along" button sideways so it never hangs off the edge of the room view. */
  const keepInView = (el: HTMLButtonElement | null) => {
    if (!el) return;
    const view = el.closest('.room-viewport') ?? el.closest('.room-card');
    const pet = el.parentElement;
    if (!view || !pet) return;
    const v = view.getBoundingClientRect();
    const r = pet.getBoundingClientRect();
    const mid = r.left + r.width / 2;
    const half = el.offsetWidth / 2;
    const dx = Math.max(v.left + 6 - (mid - half), Math.min(0, v.right - 6 - (mid + half)));
    el.style.setProperty('--chip-dx', `${Math.round(dx)}px`);
  };

  const tap = (id: string) => {
    const m = minds.current.get(id);
    if (m) petTapped(m, performance.now());
    navigator.vibrate?.(12);
    show(id, { mode: 'happy', hearts: (shownRef.current[id]?.hearts ?? 0) + 1, chip: !!onTakeAlong });
    const old = chipTimers.current.get(id);
    if (old) clearTimeout(old);
    chipTimers.current.set(id, setTimeout(() => show(id, { chip: false }), 3500));
  };

  return (
    <div ref={root} className="room-pets absolute inset-0 pointer-events-none">
      {pets.map((p) => {
        const st = shown[p.id];
        return (
          <div
            key={p.id}
            ref={(w) => {
              const e = els.current.get(p.id) ?? { wrap: null, art: null };
              e.wrap = w;
              els.current.set(p.id, e);
            }}
            className="room-pet2 absolute"
            style={{ left: 0, bottom: 0, width: `${(PET_W / ROOM_W) * 100}%` }}
          >
            <span className="room-pet2-shadow" aria-hidden="true" />
            <button type="button" className="room-pet2-hit pointer-events-auto" aria-label={`${p.name}: pet it`} onClick={() => tap(p.id)}>
              <canvas
                ref={(c) => {
                  const e = els.current.get(p.id) ?? { wrap: null, art: null };
                  e.art = c;
                  els.current.set(p.id, e);
                }}
                width={40}
                height={44}
                className="room-pet2-art"
              />
            </button>
            {st?.mode === 'sleep' && (
              <span className="room-pet2-zzz px-label" aria-hidden="true">
                z<span>z</span>
              </span>
            )}
            {!!st?.hearts && (
              <span key={st.hearts} className="room-pet2-hearts" aria-hidden="true">
                {[0, 1, 2].map((i) => (
                  <svg key={i} viewBox="0 0 7 6" shapeRendering="crispEdges" className={`room-pet2-heart h${i}`}>
                    <g fill="#f43f5e"><rect x="1" y="0" width="2" height="1" /><rect x="4" y="0" width="2" height="1" /><rect x="0" y="1" width="7" height="1" /><rect x="0" y="2" width="7" height="1" /><rect x="1" y="3" width="5" height="1" /><rect x="2" y="4" width="3" height="1" /><rect x="3" y="5" width="1" height="1" /></g>
                    <rect x="1" y="1" width="1" height="1" fill="#fecdd3" />
                  </svg>
                ))}
              </span>
            )}
            {st?.chip && onTakeAlong && (
              <button
                type="button"
                ref={keepInView}
                className="room-pet2-chip px-label pointer-events-auto"
                onClick={() => {
                  show(p.id, { chip: false });
                  onTakeAlong(p.id);
                }}
              >
                {L('Take along', 'Pasiimti')}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
