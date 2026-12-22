import { useLayoutEffect, useRef } from 'react';
import { useReducedMotion } from '../../lib/prefs';
import { useApp, useTodayMood } from '../../store/AppContext';
import { FRAMES } from '../../world/char/anim';
import { RIG_PAD, riggedPixels } from '../PixelAvatar';
import './echoRace.css';

const poses = [
  FRAMES.run1, FRAMES.runPushL, { ...FRAMES.run2, body: -1 }, FRAMES.runPassL,
  FRAMES.run3, FRAMES.runPushR, { ...FRAMES.run4, body: -1 }, FRAMES.runPassR,
  FRAMES.stand, FRAMES.armsUp,
];

// The mountains, bridge and water move on a separate plane from the sky.
function paintValley(ctx: CanvasRenderingContext2D) {
  let seed = 41;
  const rand = (max: number) => ((seed = (seed * 16807) % 2147483647) % max);
  function box(x: number, y: number, w: number, h: number, color: string) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  ctx.clearRect(0, 0, 288, 54);
  for (let x = 0; x < 288; x++) {
    const far = Math.round(21 + 6 * Math.cos(x / 14) + 3 * Math.cos(x / 6) + rand(3));
    const near = Math.round(27 + 6 * Math.sin(x / 19) + 3 * Math.cos(x / 8) + rand(2));
    box(x, far, 1, 38 - far, '#5378a6');
    box(x, far, 1, 1, '#93bdcf');
    box(x, near, 1, 38 - near, '#324679');
  }
  // Lit windows on the far shore.
  for (let x = 0; x < 288; x += 5) {
    const top = 36 - rand(10);
    box(x, top, 5, 39 - top, '#263663');
    for (let y = top + 1; y < 38; y += 3) box(x + rand(3), y, 2, 1, rand(3) ? '#7699c9' : '#fbc391');
  }
  box(0, 39, 288, 15, '#1a345d');
  for (let i = 0; i < 145; i++) box(rand(288), 39 + rand(15), 2 + rand(7), 1, rand(3) ? '#24517f' : '#3f7ca1');
  for (let i = 0; i < 14; i++) box(112 + rand(26), 39 + i, rand(14) + 2, 1, i < 5 ? '#ffd59f' : '#b68ca7');
  // Suspension bridge with paired beacons and hanging cables.
  for (let x = 0; x < 288; x++) {
    const u = ((x + 24) % 112) / 112;
    const y = 13 + Math.round(20 * 4 * u * (1 - u));
    box(x, y, 1, 1, '#17294c');
    if (x % 8 === 0) box(x, y, 1, 36 - y, '#23315b');
    if (x % 4 === 0) box(x, y - 1, 1, 1, '#ffe4ae');
  }
  for (const x of [88, 200]) {
    box(x - 2, 12, 4, 33, '#131f41');
    box(x - 2, 13, 1, 22, '#556ba0');
    box(x - 1, 10, 2, 2, '#ff997c');
    box(x - 4, 42, 8, 3, '#121e3a');
  }
  box(0, 36, 288, 3, '#172342');
  for (let x = 0; x < 288; x += 4) box(x, 35, 2, 1, '#ffbf87');
  for (let x = 0; x < 288; x += 2) box(x, 50 - rand(4), 2, 8, '#111d36');
}

/** One small sprite sheet per runner. Only the compositor works during a stride. */
function Runner({ ghost, progress, won }: { ghost?: boolean; progress: number; won: boolean }) {
  const { state: { character } } = useApp();
  const mood = useTodayMood();
  const reduced = useReducedMotion();
  const sheet = useRef<HTMLCanvasElement>(null);
  const position = useRef<HTMLSpanElement>(null);
  const previous = useRef<number | null>(null);
  useLayoutEffect(() => {
    const ctx = sheet.current?.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    poses.forEach((rig, i) => {
      const grid = riggedPixels(character, mood, { pose: 'stand' }, rig);
      grid.forEach((row, y) => row.forEach((c, x) => {
        if (!c) return;
        // A cyan ghost still keeps the player's silhouette, shading and outfit.
        const level = parseInt(c.slice(1, 3), 16);
        ctx.fillStyle = !ghost ? c : level < 32 ? '#163950' : level < 96 ? '#188aaf' : level < 170 ? '#5be5fb' : '#c0ffff';
        ctx.fillRect(i * 32 + x, y, 1, 1);
      }));
    });
  }, [character, mood, ghost]);

  useLayoutEffect(() => {
    // Take one stride into position on entry. Only a new finish earns the leap.
    const entering = previous.current === null;
    const from = previous.current ?? Math.max(-4, progress - 12);
    previous.current = progress;
    const canvas = sheet.current;
    const track = position.current;
    if (ghost || reduced || !track?.animate || !canvas || progress <= from || (entering && won)) return;
    const race = track.animate([{ transform: `translateX(${from}%)` }, { transform: `translateX(${progress}%)` }],
      { duration: entering ? 360 : 720, easing: 'cubic-bezier(.36,.1,.25,1)' });
    const run = canvas.animate([{ transform: 'none' }, { transform: 'translateX(-80%)' }],
      { duration: 360, iterations: entering ? 1 : 2, easing: 'steps(8, end)' });
    const leap = won && canvas.parentElement?.animate(
      [{ transform: 'none' }, { transform: 'translateY(2px)', offset: .14, easing: 'ease-out' },
        { transform: 'translateY(-9px)', offset: .51, easing: 'ease-in' },
        { transform: 'translateY(1px)', offset: .87 }, { transform: 'none' }],
      { delay: 720, duration: 390, easing: 'ease-in-out' },
    );
    return () => { race.cancel(); run.cancel(); if (leap) leap.cancel(); };
  }, [progress, won, ghost, reduced]);

  return (
    <span ref={position} className={ghost ? 'er-runner er-ghost' : 'er-runner er-player'} style={{ transform: `translateX(${progress}%)` }}>
      <span className="er-sprite">
        <canvas width={32 * poses.length} height={32 + RIG_PAD} ref={sheet} />
      </span>
    </span>
  );
}

export function EchoRace({ done, target, won }: { done: number; target: number; won: boolean }) {
  const valley = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const ctx = valley.current?.getContext('2d');
    if (ctx) paintValley(ctx);
  }, []);
  const progress = won ? 100 : Math.min(100, 100 * done / Math.max(1, target));
  return (
    <span className={`echo-race${won ? ' er-won' : ''}`} aria-hidden="true">
      <svg className="er-sky" viewBox="0 0 288 46" preserveAspectRatio="none">
        <path stroke="#bafcff" opacity=".36" strokeWidth=".7" fill="none" d="M37 15L53 11L66 18L83 9L90 13L104 7" />
        <path stroke="#ecfffe" strokeWidth="2" d="M36 15h2m14-4h2m11 7h2m15-9h2m5 4h2m12-6h2M200 14h2m38 7h2" />
        <path stroke="#9ac8ef" d="M6 20h1m11-12h1m51-2h1m40 14h1m2-9h1m12-3h1m70-2h1m15 17h1m5-15h1m9 6h1m15-7h1m21 5h1m6 11h1" />
        <path stroke="#deffff" d="M21 21h5m-2.5-2.5v5M117 15h3m-1.5-1.5v3M223 18h5m-2.5-2.5v5M254 11h3m-1.5-1.5v3" />
      </svg>
      <svg className="er-planet" viewBox="0 0 44 26" shapeRendering="crispEdges">
        <path fill="#fff6cd" d="M18 2h8v2h4v3h2v3h1v7h-2v3h-3v2h-4v1h-6v-2h-4v-3h-2V8h2V5h4z" />
        <path fill="#ffc996" d="M27 5h2v3h3v3h1v6h-2v3h-3v2h-4v1h-6v-2h-3v-2h5v-2h4v-3h2v-3h2V8h-1z" />
        <path fill="none" stroke="#ffe8be" strokeWidth="1.5" d="M12 14Q-15 30 24 16Q57 3 32 8" />
      </svg>
      <canvas className="er-valley" width={288} height={54} ref={valley} />
      <span className="er-road"><span className="er-flag" /></span>
      <Runner ghost progress={82} won={false} />
      <Runner progress={progress} won={won} />
    </span>
  );
}
