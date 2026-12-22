/** Fraction of the remaining distance to close in elapsed seconds, independent of display Hz. */
export function follow(dt: number, rate = 7) {
  return 1 - Math.exp(-Math.max(0, dt) * rate);
}

/** Analytic camera glide from pixels/ms. Holding still before release kills an old flick. */
export function panTravel(velocity: number, elapsedMs: number, heldMs = 0) {
  const v = Math.max(-1.7, Math.min(1.7, velocity)) * Math.max(0, 1 - heldMs / 90);
  return v * 170 * follow(elapsedMs / 1000, 1000 / 170);
}

/** Keep the controller steady when the thumb rests near the walk/run threshold. */
export function runGait(speed: number, running: boolean) {
  return speed > (running ? .79 : .88);
}

export const arrows = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'] as const;

/** A diagonal should travel the same distance as moving along one axis. */
export function keyMovement(pressed: Set<string>) {
  const x = Number(pressed.has('ArrowRight')) - Number(pressed.has('ArrowLeft'));
  const y = Number(pressed.has('ArrowDown')) - Number(pressed.has('ArrowUp'));
  const length = Math.hypot(x, y) || 1;
  return { dx: x / length, dy: y / length };
}
