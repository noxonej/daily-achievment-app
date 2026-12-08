import type { ReactNode } from 'react';
import type { DecorItem } from '../catalog';
import { shade, tint } from './paint';

/**
 * The desk chair as a real swivel chair (2026-12-06, PC rework).
 *
 * The old chair was one flat drawing that never moved, so sitting at the desk meant the character
 * popped round and sat backwards on it. Now the chair is built from parts in 3D (seat, backrest,
 * arm rests, base) and drawn for any angle by projecting them round ONE vertical axis: the gas lift
 * under the seat. The star base stays on the floor like a real office chair; the seat, back and
 * arms turn together. Angle 0 faces you, 180 faces the desk, 90 faces right.
 *
 * Each part is split into what is behind the person sitting on it and what is in front of them
 * (the backrest once the chair has turned to the desk, the near arm rest), so the room draws the
 * chair in two layers with the character in between.
 *
 * All numbers are room units (1200 × 560, see furniture.tsx). The pivot is x = 1000.
 */

export const PIVOT_X = 1000;
/** How much higher something further away looks (the camera looks down a little). */
const K = -0.24;
/** The chair's feet on the floor. */
export const CHAIR_FLOOR = 506;
/** Where the backrest meets the seat. */
const SEAT_LINE = 446;

export type ChairLayer = 'behind' | 'front';

interface Box3 {
  /** Centre across (x, from the pivot) and depth (z, + is towards the back of the chair). */
  x: number;
  z: number;
  /** Half width across, half depth. */
  hw: number;
  hd: number;
  /** Top and bottom (screen y). */
  y0: number;
  y1: number;
  fill: string;
  side?: string;
  top?: string;
}

interface Spec {
  base: 'star' | 'legs' | 'disc' | 'stool';
  seat: Box3;
  /** Backrest: the plane it sits in (z), how thick it is, its outline (for the back and sides) and the art on its face. */
  back?: { z: number; t: number; outline: string; shell: string; face: ReactNode; edge?: string; sy?: number };
  arms?: Box3[];
  /** Windsor legs (they turn with the chair). */
  legs?: { hw: number; hd: number; y: number; color: string };
}

/**
 * Proportions (2026-12-06): the old drawings were three times the height of a seated character, so
 * a chair turned towards the desk would have hidden them completely. These are the same designs
 * drawn to the character's size: the back of an office chair reaches the shoulders, a gaming chair
 * comes up to about the ears, and the arm rests sit at elbow height.
 */
function spec(item: DecorItem): Spec | null {
  const c = item.color ?? '#8b8f98';
  const a = item.accent ?? shade(c, 0.4);
  const seatY = 446;
  switch (item.model) {
    case 'stool':
      return { base: 'stool', seat: { x: 0, z: 0, hw: 30, hd: 26, y0: 446, y1: 455, fill: c, side: shade(c, 0.2), top: tint(c, 0.08) } };
    case 'office':
      return {
        base: 'star',
        seat: { x: 0, z: 0, hw: 34, hd: 30, y0: seatY, y1: seatY + 12, fill: shade(c, 0.2), top: shade(c, 0.05), side: shade(c, 0.35) },
        back: {
          z: 30,
          sy: 0.76,
          t: 15,
          outline: 'M972 446 Q969 418 976 400 Q1000 393 1024 400 Q1031 418 1028 446 Z',
          shell: shade(c, 0.45),
          edge: shade(c, 0.55),
          face: (
            <>
              <path d="M972 446 Q969 418 976 400 Q1000 393 1024 400 Q1031 418 1028 446 Z" fill={shade(c, 0.3)} />
              <path d="M976 442 Q974 420 980 405 Q1000 399 1020 405 Q1026 420 1024 442 Z" fill={c} />
              <g stroke={shade(c, 0.45)} strokeWidth={1.5} opacity={0.55}>
                {[410, 418, 426, 434].map((y) => (
                  <path key={y} d={`M978 ${y} H1022`} />
                ))}
              </g>
            </>
          ),
        },
      };
    case 'mesh': {
      // Mesh task chair (2026-12-07): tall breathable back with a headrest and a lumbar bar.
      const outline = 'M974 448 Q970 420 975 398 L992 394 V386 H982 Q982 372 1000 371 Q1018 372 1018 386 H1008 V394 L1025 398 Q1030 420 1026 448 Z';
      return {
        base: 'star',
        seat: { x: 0, z: 0, hw: 34, hd: 30, y0: seatY, y1: seatY + 11, fill: '#23262d', top: '#2e323a', side: '#181a1f' },
        back: {
          z: 30,
          sy: 0.74,
          t: 8,
          outline,
          shell: '#1c1e24',
          edge: '#121418',
          face: (
            <>
              <path d={outline} fill="#22252c" />
              <path d="M979 444 Q976 420 980 402 Q1000 396 1020 402 Q1024 420 1021 444 Z" fill={c} />
              <g stroke={shade(c, 0.3)} strokeWidth={1} opacity={0.7}>
                {[406, 412, 418, 424, 430, 436].map((y) => (
                  <path key={y} d={`M980 ${y} H1020`} />
                ))}
                {[986, 993, 1000, 1007, 1014].map((x) => (
                  <path key={x} d={`M${x} 402 V444`} />
                ))}
              </g>
              <rect x={984} y={375} width={32} height={9} rx={4} fill={c} />
              <rect x={982} y={426} width={36} height={5} rx={2} fill={a} />
            </>
          ),
        },
        arms: [-1, 1].map((sx) => ({ x: sx * 36, z: 6, hw: 3, hd: 15, y0: 432, y1: 446, fill: '#23262d', top: '#343841', side: '#181a1f' })),
      };
    }
    case 'racer':
      return {
        base: 'star',
        seat: { x: 0, z: 0, hw: 36, hd: 30, y0: seatY, y1: seatY + 12, fill: '#1b1c21', top: '#25262c', side: '#141519' },
        back: {
          z: 30,
          sy: 0.72,
          t: 13,
          outline: 'M968 448 L964 410 Q963 396 972 391 L974 378 Q1000 370 1026 378 L1028 391 Q1037 396 1036 410 L1032 448 Z',
          shell: '#16171b',
          edge: '#0e0f12',
          face: (
            <>
              <path d="M968 448 L964 410 Q963 396 972 391 L974 378 Q1000 370 1026 378 L1028 391 Q1037 396 1036 410 L1032 448 Z" fill="#1c1d22" />
              <path d="M973 446 L970 412 Q970 400 977 396 L979 383 Q1000 377 1021 383 L1023 396 Q1030 400 1030 412 L1027 446 Z" fill={shade(c, 0.05)} />
              <path d="M991 381 L990 446 M1009 381 L1010 446" stroke={a} strokeWidth={4} />
              <rect x={986} y={384} width={28} height={9} rx={4} fill="#121317" />
            </>
          ),
        },
        arms: [-1, 1].map((sx) => ({ x: sx * 37, z: 6, hw: 3.5, hd: 16, y0: 430, y1: 446, fill: '#1c1d22', top: '#2a2b31', side: '#141519' })),
      };
    case 'throne':
      return {
        base: 'star',
        seat: { x: 0, z: 0, hw: 38, hd: 32, y0: seatY, y1: seatY + 13, fill: shade(c, 0.15), top: c, side: shade(c, 0.3) },
        back: {
          z: 32,
          sy: 0.68,
          t: 9,
          outline: 'M962 450 Q958 412 964 388 Q972 368 1000 365 Q1028 368 1036 388 Q1042 412 1038 450 Z',
          shell: shade(c, 0.35),
          edge: shade(c, 0.5),
          face: (
            <>
              <path d="M962 450 Q958 412 964 388 Q972 368 1000 365 Q1028 368 1036 388 Q1042 412 1038 450 Z" fill={shade(c, 0.25)} />
              <path d="M968 446 Q965 414 970 392 Q977 375 1000 373 Q1023 375 1030 392 Q1035 414 1032 446 Z" fill={c} />
              {[0, 1, 2].map((i) => (
                <path key={i} d={`M972 ${392 + i * 16} Q1000 ${388 + i * 16} 1028 ${392 + i * 16}`} stroke={shade(c, 0.2)} strokeWidth={2} fill="none" />
              ))}
              <path d="M1000 373 V446" stroke={a} strokeWidth={1.5} opacity={0.7} />
            </>
          ),
        },
        arms: [-1, 1].map((sx) => ({ x: sx * 42, z: 4, hw: 6, hd: 20, y0: 426, y1: 450, fill: shade(c, 0.3), top: a, side: shade(c, 0.45) })),
      };
    case 'ergo':
      return {
        base: 'star',
        seat: { x: 0, z: 0, hw: 35, hd: 30, y0: seatY, y1: seatY + 11, fill: '#26282e', top: '#30333a', side: '#1d1f24' },
        back: {
          z: 30,
          sy: 0.8,
          t: 9,
          outline: 'M974 446 Q970 420 976 402 Q1000 395 1024 402 Q1030 420 1026 446 Z M986 386 Q1000 379 1014 386 L1012 393 Q1000 389 988 393 Z',
          shell: '#2a2c32',
          edge: '#1b1d21',
          face: (
            <>
              <path d="M1000 400 V388" stroke="#2e3036" strokeWidth={4} />
              <path d="M986 386 Q1000 379 1014 386 L1012 393 Q1000 389 988 393 Z" fill={c} />
              <path d="M974 446 Q970 420 976 402 Q1000 395 1024 402 Q1030 420 1026 446 Z" fill="#2a2c32" />
              <path d="M978 442 Q975 421 980 406 Q1000 400 1020 406 Q1025 421 1022 442 Z" fill={c} opacity={0.6} />
              <path d="M976 432 Q1000 438 1024 432" stroke={a} strokeWidth={4} strokeLinecap="round" fill="none" />
            </>
          ),
        },
        arms: [-1, 1].map((sx) => ({ x: sx * 38, z: 2, hw: 3, hd: 14, y0: 428, y1: 446, fill: '#2e3036', top: '#3a3d44', side: '#24262b' })),
      };
    case 'egg':
      return {
        base: 'disc',
        seat: { x: 0, z: 0, hw: 34, hd: 30, y0: seatY, y1: seatY + 12, fill: shade(c, 0.12), top: tint(c, 0.05), side: shade(c, 0.25) },
        back: {
          z: 26,
          sy: 0.78,
          t: 16,
          outline: 'M964 452 Q958 404 1000 380 Q1042 404 1036 452 Q1022 462 1000 462 Q978 462 964 452 Z',
          shell: shade(c, 0.18),
          edge: shade(c, 0.32),
          face: (
            <>
              <path d="M964 452 Q958 404 1000 380 Q1042 404 1036 452 Q1022 462 1000 462 Q978 462 964 452 Z" fill={c} />
              <path d="M970 446 Q966 410 1000 390 Q1034 410 1030 446" stroke={tint(c, 0.2)} strokeWidth={3} fill="none" />
              <path d="M972 446 Q970 418 1000 400 Q1030 418 1028 446 Z" fill={shade(c, 0.1)} opacity={0.6} />
            </>
          ),
        },
      };
    case 'windsor':
      return {
        base: 'legs',
        legs: { hw: 26, hd: 20, y: 456, color: shade(c, 0.2) },
        seat: { x: 0, z: 0, hw: 32, hd: 27, y0: seatY, y1: seatY + 9, fill: c, top: tint(c, 0.08), side: shade(c, 0.2) },
        back: {
          z: 26,
          sy: 0.82,
          t: 4,
          outline: 'M974 446 Q973 404 1000 397 Q1027 404 1026 446',
          shell: shade(c, 0.25),
          edge: shade(c, 0.35),
          face: (
            <>
              <path d="M974 446 Q973 404 1000 397 Q1027 404 1026 446" stroke={c} strokeWidth={5} fill="none" />
              {[984, 992, 1000, 1008, 1016].map((x) => (
                <path key={x} d={`M${x} 446 V${x === 1000 ? 401 : x === 992 || x === 1008 ? 403 : 407}`} stroke={shade(c, 0.1)} strokeWidth={2.5} />
              ))}
            </>
          ),
        },
      };
    default:
      return null;
  }
}

export const hasSwivel = (item: DecorItem | undefined) => !!item && item.slot === 'chair' && !!spec(item);

const rad = (deg: number) => (deg * Math.PI) / 180;

/** Screen position of a chair point: dx across, dz in depth (both from the pivot), at height y. */
function proj(dx: number, dz: number, y: number, th: number): [number, number] {
  const c = Math.cos(th);
  const s = Math.sin(th);
  return [PIVOT_X + dx * c - dz * s, y + K * (dx * s + dz * c)];
}

/** How far towards you (−) or away (+) a chair point is. */
const depth = (dx: number, dz: number, th: number) => dx * Math.sin(th) + dz * Math.cos(th);

/** SVG transform that puts flat art drawn in the chair's own plane z (art centred on x = 1000) at angle th. */
function planeMatrix(z: number, th: number): string {
  const c = Math.cos(th);
  const s = Math.sin(th);
  const e = PIVOT_X - PIVOT_X * c - z * s;
  const f = -PIVOT_X * K * s + z * c * K;
  return `matrix(${c.toFixed(4)} ${(K * s).toFixed(4)} 0 1 ${e.toFixed(2)} ${f.toFixed(2)})`;
}

const pts = (p: Array<[number, number]>) => p.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

/** A box (seat, arm rest) seen from the camera: its visible sides, then its top. */
function Box({ b, th }: { b: Box3; th: number }) {
  const corners: Array<[number, number]> = [
    [b.x - b.hw, b.z - b.hd],
    [b.x + b.hw, b.z - b.hd],
    [b.x + b.hw, b.z + b.hd],
    [b.x - b.hw, b.z + b.hd],
  ];
  const faces: ReactNode[] = [];
  for (let i = 0; i < 4; i++) {
    const p = corners[i];
    const q = corners[(i + 1) % 4];
    // Outward normal of this side, and whether it faces the camera.
    const nx = q[1] - p[1];
    const nz = -(q[0] - p[0]);
    if (depth(nx, nz, th) >= 0) continue;
    const top1 = proj(p[0], p[1], b.y0, th);
    const top2 = proj(q[0], q[1], b.y0, th);
    const bot2 = proj(q[0], q[1], b.y1, th);
    const bot1 = proj(p[0], p[1], b.y1, th);
    // Sides facing more towards you are the front; the ones turned away are a little darker.
    const front = -depth(nx, nz, th) / Math.hypot(nx, nz) > 0.7;
    faces.push(<polygon key={i} points={pts([top1, top2, bot2, bot1])} fill={front ? b.fill : b.side ?? shade(b.fill, 0.15)} />);
  }
  return (
    <g>
      {faces}
      <polygon points={pts(corners.map(([x, z]) => proj(x, z, b.y0, th)))} fill={b.top ?? tint(b.fill, 0.08)} />
    </g>
  );
}

function Base({ kind, legs, th }: { kind: Spec['base']; legs?: Spec['legs']; th: number }) {
  const y = CHAIR_FLOOR - 4;
  if (kind === 'star')
    // The star base and gas lift stay put: on a real office chair only the top turns.
    return (
      <g>
        <ellipse cx={PIVOT_X} cy={y + 6} rx={44} ry={7} fill="#000" opacity={0.28} />
        <rect x={PIVOT_X - 3.5} y={458} width={7} height={y - 460} rx={2} fill="#3b3e46" />
        <path d={`M${PIVOT_X - 38} ${y} L${PIVOT_X} ${y - 8} L${PIVOT_X + 38} ${y} M${PIVOT_X - 17} ${y + 3} L${PIVOT_X} ${y - 8} L${PIVOT_X + 17} ${y + 3}`} stroke="#25272d" strokeWidth={5} strokeLinecap="round" fill="none" />
        {[-38, 38, -17, 17].map((dx, i) => (
          <circle key={dx} cx={PIVOT_X + dx} cy={y + (i < 2 ? 2 : 5)} r={3.5} fill="#16171b" />
        ))}
      </g>
    );
  if (kind === 'disc')
    return (
      <g>
        <ellipse cx={PIVOT_X} cy={y + 4} rx={34} ry={6} fill="#2a2a2e" />
        <rect x={PIVOT_X - 4} y={458} width={8} height={y - 458} fill="#2a2a2e" />
      </g>
    );
  if (kind === 'stool')
    return (
      <g stroke="#7a5a3a" strokeWidth={4} strokeLinecap="round">
        <ellipse cx={PIVOT_X} cy={y + 5} rx={34} ry={6} fill="#000" opacity={0.25} stroke="none" />
        <path d={`M${PIVOT_X - 24} ${y + 2} L${PIVOT_X - 16} 456 M${PIVOT_X + 24} ${y + 2} L${PIVOT_X + 16} 456 M${PIVOT_X - 8} ${y + 4} L${PIVOT_X - 6} 456 M${PIVOT_X + 8} ${y + 4} L${PIVOT_X + 6} 456`} />
        <path d={`M${PIVOT_X - 20} 482 H${PIVOT_X + 20}`} strokeWidth={3} />
      </g>
    );
  // Four wooden legs that turn with the chair (back ones first).
  if (!legs) return null;
  const feet: Array<[number, number]> = [
    [-legs.hw, -legs.hd],
    [legs.hw, -legs.hd],
    [legs.hw, legs.hd],
    [-legs.hw, legs.hd],
  ];
  const sorted = [...feet].sort((p, q) => depth(q[0], q[1], th) - depth(p[0], p[1], th));
  return (
    <g stroke={legs.color} strokeWidth={4} strokeLinecap="round">
      <ellipse cx={PIVOT_X} cy={y + 5} rx={36} ry={6} fill="#000" opacity={0.25} stroke="none" />
      {sorted.map(([dx, dz]) => {
        const [x0, y0] = proj(dx, dz, legs.y, th);
        const [x1, y1] = proj(dx * 1.1, dz * 1.1, y + 2, th);
        return <path key={`${dx},${dz}`} d={`M${x0.toFixed(1)} ${y0.toFixed(1)} L${x1.toFixed(1)} ${y1.toFixed(1)}`} />;
      })}
    </g>
  );
}

/** The backrest at angle th: its cushioned face or its plain back, with the thickness in between. */
function Back({ back, th }: { back: NonNullable<Spec['back']>; th: number }) {
  const facing = Math.cos(th) > 0;
  // Drawn to the character's size: squashed down towards the seat (see spec()).
  const sy = back.sy ?? 1;
  const squash = sy === 1 ? '' : ` translate(0 ${SEAT_LINE}) scale(1 ${sy}) translate(0 ${-SEAT_LINE})`;
  const at = (z: number) => planeMatrix(z, th) + squash;
  const n = Math.max(2, Math.ceil(back.t / 2));
  const stroked = !back.outline.endsWith('Z');
  const slices: ReactNode[] = [];
  for (let i = n; i >= 0; i--) {
    const z = back.z + (back.t * i) / n;
    const outer = i === n;
    slices.push(
      <g key={i} transform={at(z)}>
        {stroked ? <path d={back.outline} stroke={outer ? back.shell : back.edge} strokeWidth={5} fill="none" /> : <path d={back.outline} fill={outer ? back.shell : back.edge ?? back.shell} />}
      </g>,
    );
  }
  // The face is nearest when the chair faces you; the shell is nearest when it faces away.
  if (!facing) slices.reverse();
  const face = (
    <g key="face" transform={at(back.z)}>
      {back.face}
    </g>
  );
  // A seam down the middle of the back shell, so a turned-away chair still reads as a chair.
  const seam = !stroked && (
    <g key="seam" transform={at(back.z + back.t)}>
      <path d={`M${PIVOT_X} ${back.outline.match(/Q1000 (\d+)/)?.[1] ?? 400} V444`} stroke={shade(back.shell, 0.25)} strokeWidth={1.5} opacity={0.8} />
    </g>
  );
  // Seen from the side the back is a slab: the edge nearest you, as thick as the back.
  const nums = (back.outline.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
  const xs = nums.filter((_, i) => i % 2 === 0);
  const ys = nums.filter((_, i) => i % 2 === 1);
  const hw = (Math.max(...xs) - Math.min(...xs)) / 2 - 2;
  const top = SEAT_LINE - (SEAT_LINE - Math.min(...ys)) * sy;
  const bottom = SEAT_LINE - (SEAT_LINE - Math.max(...ys)) * sy;
  const dxe = -hw * Math.sign(Math.sin(th) || 1);
  const edgeTop = top + (bottom - top) * 0.1;
  const quad = [proj(dxe, back.z, edgeTop, th), proj(dxe, back.z + back.t, edgeTop, th), proj(dxe, back.z + back.t, bottom - 2, th), proj(dxe, back.z, bottom - 2, th)];
  // Only needed near side-on: at other angles the stacked slices already show the thickness.
  const sideOn = Math.abs(Math.cos(th)) < 0.28;
  const edge = sideOn && <polygon key="edge" points={pts(quad)} fill={back.edge ?? back.shell} stroke={stroked ? back.edge : undefined} strokeWidth={stroked ? 3 : undefined} />;
  return <g>{facing ? [...slices, edge, face] : [face, edge, ...slices, seam]}</g>;
}

/**
 * The desk chair at an angle (degrees: 0 faces you, 180 faces the desk), one layer of it: what is
 * behind the person sitting on it, or what is in front of them.
 */
export function SwivelChair({ item, angle, layer }: { item: DecorItem; angle: number; layer: ChairLayer }) {
  const sp = spec(item);
  if (!sp) return null;
  const th = rad(angle);
  // The backrest is in front of the sitter once it has turned past the side.
  const backInFront = Math.cos(th) < -0.02;
  const arms = (sp.arms ?? []).map((b) => ({ b, d: depth(b.x, b.z, th) }));
  const nearArm = (d: number) => d < -6;
  // Seen from behind, the back edge of the seat is in front of the sitter's hips too.
  const seatInFront = Math.cos(th) < -0.3;
  if (layer === 'front') {
    return (
      <g>
        {seatInFront && <Box b={sp.seat} th={th} />}
        {sp.back && backInFront && <Back back={sp.back} th={th} />}
        {arms.filter((x) => nearArm(x.d)).map((x, i) => (
          <Box key={i} b={x.b} th={th} />
        ))}
      </g>
    );
  }
  return (
    <g>
      <Base kind={sp.base} legs={sp.legs} th={th} />
      {sp.back && !backInFront && <Back back={sp.back} th={th} />}
      {arms
        .filter((x) => !nearArm(x.d))
        .sort((p, q) => q.d - p.d)
        .map((x, i) => (
          <Box key={i} b={x.b} th={th} />
        ))}
      {!seatInFront && <Box b={sp.seat} th={th} />}
    </g>
  );
}

/** The whole chair (both layers) for the room picture and shop thumbnails. */
export function SwivelChairArt({ item, angle = 0 }: { item: DecorItem; angle?: number }) {
  return (
    <>
      <SwivelChair item={item} angle={angle} layer="behind" />
      <SwivelChair item={item} angle={angle} layer="front" />
    </>
  );
}
