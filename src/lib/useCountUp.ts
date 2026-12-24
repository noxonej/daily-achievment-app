import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from './prefs';

// Animates a displayed number toward `target` instead of snapping to it,
// so XP gains read as a small payoff rather than a silent tally change.
// Pass `startFrom` (e.g. 0) to also animate on first appearance.
export function useCountUp(target: number, durationMs = 600, startFrom?: number): number {
  const instant = useReducedMotion() || durationMs <= 0;
  const [value, setValue] = useState(instant ? target : startFrom ?? target);
  const shown = useRef(value);

  useEffect(() => {
    // A second gain or an undo can arrive before we reach the first target.
    const from = shown.current;
    if (instant) {
      shown.current = target;
      setValue(target);
      return;
    }
    if (from === target) return;
    const start = performance.now();

    function tick(now: number) {
      const t = Math.min(1, Math.max(0, (now - start) / durationMs));
      const eased = 1 - Math.pow(1 - t, 3);
      const next = t === 1 ? target : Math.round(from + (target - from) * eased);
      if (next !== shown.current) {
        shown.current = next;
        setValue(next);
      }
      if (t < 1 && next !== target) frame = requestAnimationFrame(tick);
    }

    let frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, durationMs, instant]);

  return instant ? target : value;
}
