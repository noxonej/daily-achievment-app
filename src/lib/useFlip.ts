import { useLayoutEffect, useRef, type RefObject } from 'react';
import { useReducedMotion } from './prefs';

interface Position {
  top: number;
  offset: number;
  animation?: Animation;
}

/**
 * Reorder the direct data-flip children of a positioned list. offsetTop gives the target
 * independently of scrolling and any unfinished animations on the cards.
 */
export function useFlip(container: RefObject<HTMLElement | null>, key: unknown) {
  const reduced = useReducedMotion();
  const last = useRef(new Map<string, Position>());

  useLayoutEffect(() => {
    const root = container.current;
    if (!root || reduced || root.closest('[inert]') || !root.animate) {
      for (const row of last.current.values()) row.animation?.cancel();
      last.current.clear();
      return;
    }

    // Read every destination before starting any animation. On a quick second tap,
    // carry over only the unfinished part of the previous movement.
    const rows = root.querySelectorAll<HTMLElement>(':scope > [data-flip]');
    const next = new Map<string, Position>();
    for (const el of rows) {
      const before = last.current.get(el.dataset.flip!);
      const top = el.offsetTop;
      const progress = before?.animation?.effect?.getComputedTiming().progress ?? 1;
      const offset = before ? before.top + before.offset * (1 - progress) - top : 0;
      next.set(el.dataset.flip!, { top, offset });
    }
    for (const row of last.current.values()) row.animation?.cancel();
    for (const el of rows) {
      const row = next.get(el.dataset.flip!)!;
      if (Math.abs(row.offset) < 2) continue;
      row.animation = el.animate(
        [{ transform: `translateY(${row.offset}px)` }, { transform: 'none' }],
        // Let the check land before moving the card to Done.
        { delay: 150, fill: 'backwards', duration: 320, easing: 'cubic-bezier(.22,.85,.32,1)' },
      );
    }
    last.current = next;

    // Writing a note or loading a font can change row heights between completions.
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      for (const el of rows) next.get(el.dataset.flip!)!.top = el.offsetTop;
    });
    observer.observe(root);
    return () => observer.disconnect();
  }, [container, key, reduced]);
}
