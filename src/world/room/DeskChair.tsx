import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import type { DecorItem } from '../catalog';
import { svgToPixels } from '../px/pixelate';
import { SwivelChair, type ChairLayer } from './swivel';

/**
 * The desk chair in the room as pixel art at any angle (2026-12-06, PC rework).
 *
 * Every angle the chair can turn to is drawn once (swivel.tsx) and turned into pixels on the room's
 * own pixel grid, in two layers: behind the character and in front of them. While the character
 * sits down, swivels to the desk and gets up, the room calls `set(angle, scoot)` every frame and this
 * just swaps the two pictures: no re-render, no layout, so it stays smooth on a phone.
 */

/** Room units per room pixel (the room is 1200 wide, drawn 400 pixels wide). */
const U = 3;
/** The part of the room the chair is drawn in (multiples of U so its pixels line up with the room's). */
const BOX = { x: 900, y: 330, w: 201, h: 189 };
const ROOM_W = 1200;
const ROOM_H = 560;
/** Angles drawn: every 7.5°, a little past 180 for the settle at the end of a turn. */
const STEP = 7.5;
const ANGLES = Array.from({ length: 27 }, (_, i) => i * STEP - STEP);
/** How far (room units) the chair rolls in towards the desk when you scoot in. */
export const SCOOT = 9;

export interface DeskChairApi {
  set(angle: number, scoot: number): void;
}

/** Colour of the room's light on the chair (the scene's dusk and night tints, done as a filter). */
function lightMatrix(time: 'day' | 'dusk' | 'night', screenOn: boolean): string | null {
  if (time === 'day') return null;
  if (time === 'dusk') return '1 0 0 0 0  0 0.96 0 0 0  0 0 0.935 0 0  0 0 0 1 0';
  // Night: the same blue multiply as the room, a little lifted and cooler when the screen is on.
  const lift = screenOn ? 0.05 : 0;
  return `0.56 0 0 0 ${lift * 0.6}  0 0.57 0 0 ${lift * 0.8}  0 0 0.63 0 ${lift * 1.3}  0 0 0 1 0`;
}

type Sprites = Record<ChairLayer, Map<number, string>>;

const nearest = (a: number) => ANGLES.reduce((best, x) => (Math.abs(x - a) < Math.abs(best - a) ? x : best), ANGLES[0]);

export const DeskChair = forwardRef<DeskChairApi, { item: DecorItem; time: 'day' | 'dusk' | 'night'; screenOn: boolean; initial: { a: number; s: number }; dim?: boolean }>(function DeskChair(
  { item, time, screenOn, initial, dim },
  ref,
) {
  const holder = useRef<HTMLDivElement>(null);
  const behind = useRef<HTMLImageElement>(null);
  const front = useRef<HTMLImageElement>(null);
  const [sprites, setSprites] = useState<Sprites | null>(null);
  const state = useRef({ a: initial.a, s: initial.s });
  const spritesRef = useRef<Sprites | null>(null);
  spritesRef.current = sprites;
  const matrix = lightMatrix(time, screenOn);
  const sig = `${item.id}|${item.color}|${item.accent}|${matrix}`;

  const paint = () => {
    const sp = spritesRef.current;
    const { a, s } = state.current;
    const key = nearest(a);
    const dy = -Math.round((s * SCOOT) / U) * U;
    for (const [el, layer] of [
      [behind.current, 'behind'],
      [front.current, 'front'],
    ] as const) {
      if (!el) continue;
      const src = sp?.[layer].get(key);
      if (src) {
        if (el.getAttribute('src') !== src) el.setAttribute('src', src);
        el.dataset.angle = String(key);
        el.style.visibility = 'visible';
      } else el.style.visibility = 'hidden';
      el.style.transform = dy ? `translateY(${(dy / BOX.h) * 100}%)` : '';
    }
  };

  useImperativeHandle(ref, () => ({
    set(a, s) {
      if (Math.abs(a - state.current.a) < 0.01 && Math.abs(s - state.current.s) < 0.001) return;
      state.current = { a, s };
      paint();
    },
  }));

  // Draw every angle into pixels once for this chair and this light.
  useEffect(() => {
    let live = true;
    const box = holder.current;
    if (!box) return;
    const out: Sprites = { behind: new Map(), front: new Map() };
    const svgs = [...box.querySelectorAll<SVGSVGElement>('svg[data-angle]')];
    const w = Math.round(BOX.w / U);
    const h = Math.round(BOX.h / U);
    // The angle the chair is at right now first, so it shows straight away; the rest after.
    svgs.sort((p, q) => Math.abs(Number(p.dataset.angle) - state.current.a) - Math.abs(Number(q.dataset.angle) - state.current.a));
    (async () => {
      for (const svg of svgs) {
        const url = await svgToPixels(svg, w, h, { outline: true, edges: true });
        if (!live) return;
        if (url) out[svg.dataset.layer as ChairLayer].set(Number(svg.dataset.angle), url);
        if (out.behind.size === 1 && out.front.size === 1) setSprites({ behind: new Map(out.behind), front: new Map(out.front) });
      }
      if (live) setSprites(out);
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);
  useEffect(paint);

  const svgsToDraw = useMemo(
    () =>
      ANGLES.flatMap((a) =>
        (['behind', 'front'] as const).map((layer) => (
          <svg key={`${layer}${a}`} data-angle={a} data-layer={layer} viewBox={`${BOX.x} ${BOX.y} ${BOX.w} ${BOX.h}`} width={BOX.w} height={BOX.h}>
            {matrix && (
              <filter id={`chair-light-${layer}-${a}`}>
                <feColorMatrix type="matrix" values={matrix} />
              </filter>
            )}
            <g filter={matrix ? `url(#chair-light-${layer}-${a})` : undefined}>
              <SwivelChair item={item} angle={a} layer={layer} />
            </g>
          </svg>
        )),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sig],
  );

  const pos = { left: `${(BOX.x / ROOM_W) * 100}%`, top: `${(BOX.y / ROOM_H) * 100}%`, width: `${(BOX.w / ROOM_W) * 100}%`, height: `${(BOX.h / ROOM_H) * 100}%` };
  return (
    <>
      <div ref={holder} hidden aria-hidden="true">
        {svgsToDraw}
      </div>
      {/* Until the pixel pictures are ready, the drawing itself (only for the first moment). */}
      {!sprites && (
        <svg className="absolute pointer-events-none" style={{ ...pos, zIndex: 509 }} viewBox={`${BOX.x} ${BOX.y} ${BOX.w} ${BOX.h}`} aria-hidden="true">
          <SwivelChair item={item} angle={initial.a} layer="behind" />
        </svg>
      )}
      <img ref={behind} alt="" aria-hidden="true" draggable={false} className="px-art absolute pointer-events-none" style={{ ...pos, zIndex: 509, visibility: 'hidden', opacity: dim ? 0.35 : 1 }} />
      <img ref={front} alt="" aria-hidden="true" draggable={false} className="px-art absolute pointer-events-none" style={{ ...pos, zIndex: 601, visibility: 'hidden', opacity: dim ? 0.35 : 1 }} />
    </>
  );
});
