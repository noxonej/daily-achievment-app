/**
 * Real-time day and night (overhaul stage 3, 2026-11-30).
 *
 * The World follows the phone's local time (its own time zone): morning light, bright day, a warm
 * golden hour, purple dusk and night. Light is worked out as a smooth curve over the day, not a few
 * hard steps, and `useDaylight()` re-checks it every minute, so the room changes while you look at
 * it, no restart needed. The rest of the app keeps its Dark / Light theme: only the World's light
 * changes.
 *
 * The room's pixel art has three painted looks (day, dusk, night: sky in the window, lamps on).
 * Between them a soft colour layer (`tint`) carries the change, so a switch of painted look happens
 * when the layer already looks almost the same and is never a jump.
 */
import { useEffect, useState } from 'react';
import { nowDate } from './clock';

export type Art = 'day' | 'dusk' | 'night';
export type Phase = 'night' | 'dawn' | 'day' | 'golden' | 'dusk';

export interface Daylight {
  phase: Phase;
  /** Which painted look of the room to show. */
  art: Art;
  /** Colour layer over the whole scene (multiply), and how strong it is (0–1). */
  tint: string;
  tintAlpha: number;
  /** 0 = full day, 1 = deep night (lamps, stars, sleepy character). */
  dark: number;
  /** Hours as a decimal (14.5 = 14:30). */
  hour: number;
}

type Stop = [hour: number, rgb: [number, number, number], alpha: number];

/**
 * The light over a day. Between stops, colour and strength blend evenly. The painted night look
 * already darkens the room, so the layer stays light at night (it mostly tints the character).
 */
const STOPS: Stop[] = [
  [0, [30, 40, 95], 0.3],
  [4.5, [30, 40, 95], 0.3],
  [6, [255, 150, 130], 0.2], // dawn: pink morning light
  [7.5, [255, 214, 170], 0.08],
  [9, [255, 255, 255], 0],
  [15.5, [255, 255, 255], 0],
  [17, [255, 170, 90], 0.14], // golden hour
  [18.5, [235, 120, 110], 0.16],
  [20, [110, 80, 160], 0.2], // dusk
  [21, [30, 40, 95], 0.3],
  [24, [30, 40, 95], 0.3],
];

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function daylightAt(d: Date): Daylight {
  const hour = d.getHours() + d.getMinutes() / 60;
  let i = 0;
  while (i < STOPS.length - 2 && hour >= STOPS[i + 1][0]) i++;
  const [h0, c0, a0] = STOPS[i];
  const [h1, c1, a1] = STOPS[i + 1];
  const t = h1 > h0 ? Math.min(1, Math.max(0, (hour - h0) / (h1 - h0))) : 0;
  const rgb = c0.map((v, k) => Math.round(lerp(v, c1[k], t)));
  const tintAlpha = Math.round(lerp(a0, a1, t) * 1000) / 1000;
  // Darkness: 1 from 21:00 to 4:30, fades in over dusk and out over dawn.
  const dark = hour >= 21 || hour < 4.5 ? 1 : hour < 7 ? 1 - (hour - 4.5) / 2.5 : hour >= 18.5 ? (hour - 18.5) / 2.5 : 0;
  const phase: Phase = hour < 5 || hour >= 21 ? 'night' : hour < 8 ? 'dawn' : hour < 16 ? 'day' : hour < 18.5 ? 'golden' : 'dusk';
  // Painted look: night once it's mostly dark, dusk art for the warm hours either side of the day.
  const art: Art = dark > 0.55 ? 'night' : hour >= 7.25 && hour < 17.25 ? 'day' : 'dusk';
  return { phase, art, tint: `rgb(${rgb.join(' ')})`, tintAlpha, dark: Math.round(dark * 100) / 100, hour };
}

/** A fixed look for previews and the "Now / Day / Dusk / Night" switch in the World. */
export function daylightFor(art: Art): Daylight {
  const hour = art === 'day' ? 12 : art === 'dusk' ? 18.75 : 23;
  const d = new Date(2026, 0, 1, Math.floor(hour), Math.round((hour % 1) * 60));
  return daylightAt(d);
}

/** The current light, updated every minute (and when the app comes back to the front). */
export function useDaylight(forced?: Art): Daylight {
  const [light, setLight] = useState(() => (forced ? daylightFor(forced) : daylightAt(nowDate())));
  useEffect(() => {
    if (forced) {
      setLight(daylightFor(forced));
      return;
    }
    const update = () => {
      const next = daylightAt(nowDate());
      // Only re-render when something you could see changed.
      setLight((cur) => (cur.art === next.art && cur.tint === next.tint && cur.tintAlpha === next.tintAlpha && cur.phase === next.phase ? cur : next));
    };
    update();
    const id = setInterval(update, 60_000);
    const onVis = () => document.visibilityState === 'visible' && update();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [forced]);
  return light;
}
