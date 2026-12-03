import { useEffect, useRef } from 'react';

/**
 * Chunky pixel confetti (2026-12-03). One small, low-resolution canvas scaled up with
 * `image-rendering: pixelated`, so every piece is a crisp square pixel and the phone only paints a
 * tiny bitmap. It runs for about 1.6 s and then stops completely (no idle cost). Fewer pieces on
 * low-end Android ("lite" mode) and none when motion is reduced.
 */
export function PixelBurst({ colors, count = 40, x = 0.5, y = 0.42, fire = 0 }: { colors: string[]; count?: number; x?: number; y?: number; fire?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv || !fire) return;
    const root = document.documentElement;
    if (root.dataset.motion === 'reduce') return;
    const PX = 4; // one canvas pixel = 4 screen pixels
    const w = Math.max(1, Math.round(cv.clientWidth / PX));
    const h = Math.max(1, Math.round(cv.clientHeight / PX));
    cv.width = w;
    cv.height = h;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const n = root.dataset.lite ? Math.round(count / 2) : count;
    const cx = w * x;
    const cy = h * y;
    // Pieces fly out in a ring, fastest ones up; some are 2×2, a few are little "+" sparkles.
    const parts = Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
      const sp = 0.9 + Math.random() * 1.9;
      return {
        x: cx,
        y: cy,
        vx: Math.cos(a) * sp * 1.15,
        vy: Math.sin(a) * sp - 1.4,
        c: colors[i % colors.length],
        s: i % 7 === 0 ? 3 : i % 3 === 0 ? 2 : 1,
        life: 55 + Math.random() * 45,
      };
    });
    let raf = 0;
    let frame = 0;
    let last = performance.now();
    const tick = (t: number) => {
      // Steps at a steady 60 per second even on 120 Hz screens, so it looks the same everywhere.
      const steps = Math.min(4, Math.max(1, Math.round((t - last) / 16.7)));
      last = t;
      ctx.clearRect(0, 0, w, h);
      let alive = 0;
      for (const p of parts) {
        for (let k = 0; k < steps; k++) {
          p.vy += 0.06;
          p.vx *= 0.985;
          p.x += p.vx;
          p.y += p.vy;
        }
        const age = frame / p.life;
        if (age >= 1) continue;
        alive++;
        // blink out in the last third, pixel-game style
        if (age > 0.66 && frame % 4 < 2) continue;
        ctx.fillStyle = p.c;
        const px = Math.round(p.x);
        const py = Math.round(p.y);
        if (p.s === 3) {
          ctx.fillRect(px - 1, py, 3, 1);
          ctx.fillRect(px, py - 1, 1, 3);
        } else ctx.fillRect(px, py, p.s, p.s);
      }
      frame += steps;
      if (alive > 0) raf = requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, w, h);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fire]);
  return <canvas ref={ref} className="pointer-events-none absolute inset-0 w-full h-full" style={{ imageRendering: 'pixelated' }} aria-hidden="true" />;
}
