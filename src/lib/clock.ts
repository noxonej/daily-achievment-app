/**
 * Trusted time for rewards (overhaul stage 1, 2026-11-30).
 *
 * Every "what day is it" question in Squzo used the phone's clock, so moving the clock forward or
 * back let you replay days for XP. This module keeps two guards:
 *
 * 1. Server time. On start (and when the app comes back to the front) we ask the web server that
 *    serves Squzo for its time (the HTTP `Date` header of a tiny HEAD request). If the phone's clock
 *    is off by more than 10 minutes, `now()` corrects it. Time zones don't matter here: both are
 *    absolute times, and the day is still worked out in the phone's own time zone.
 * 2. No going back. `now()` never goes earlier than the latest time this phone has already seen,
 *    so turning the clock back can't reopen yesterday.
 *
 * Honest limit: offline, with no server time yet, a clock moved *forward* can't be detected on the
 * phone alone. Only a server that records completions could fully stop that (see docs/FAIR-PLAY.md).
 */

const KEY = 'squzo-clock';
/** Phone clocks drift a little; only correct when they're clearly wrong. */
const SKEW_OK_MS = 10 * 60_000;
/** The "latest seen" time tolerates small backwards steps (NTP corrections, DST is not one: it's absolute time). */
const BACK_OK_MS = 2 * 60_000;

interface Saved {
  /** serverTime - deviceTime, in ms (0 when the phone is right). */
  offset: number;
  /** When the offset was measured (device time). */
  at: number;
  /** Latest corrected time ever seen. */
  max: number;
}

let saved: Saved = { offset: 0, at: 0, max: 0 };
let active = false;

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (raw && Number.isFinite(raw.offset) && Number.isFinite(raw.max)) saved = { offset: raw.offset, at: raw.at || 0, max: raw.max };
  } catch {
    // no storage: plain device time
  }
}

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    // ignore
  }
}

/** Corrected current time in ms. Same as Date.now() until the guard is started (and in tests). */
export function now(): number {
  const device = Date.now();
  if (!active) return device;
  const corrected = device + (Math.abs(saved.offset) > SKEW_OK_MS ? saved.offset : 0);
  if (corrected > saved.max) {
    // Remember the latest time, but don't write storage on every call.
    if (corrected - saved.max > 30_000) {
      saved.max = corrected;
      persist();
    } else saved.max = corrected;
    return corrected;
  }
  return corrected >= saved.max - BACK_OK_MS ? corrected : saved.max;
}

/** `new Date()` with the guard applied. */
export function nowDate(): Date {
  return new Date(now());
}

/** True when the phone's clock is clearly wrong (shown as a small notice). */
export function clockIsOff(): boolean {
  return active && Math.abs(saved.offset) > SKEW_OK_MS;
}

/** Pure helper used by the guard and its tests: offset from an HTTP Date header and a request's start/end. */
export function offsetFrom(dateHeader: string | null, sentAt: number, gotAt: number): number | null {
  if (!dateHeader) return null;
  const server = Date.parse(dateHeader);
  if (!Number.isFinite(server)) return null;
  // The header has 1-second precision and was made somewhere during the request.
  return server + 500 - (sentAt + gotAt) / 2;
}

async function syncWithServer() {
  if (typeof fetch !== 'function' || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;
  try {
    const sentAt = Date.now();
    const res = await fetch(`${import.meta.env.BASE_URL}index.html?clock=${sentAt}`, { method: 'HEAD', cache: 'no-store' });
    const gotAt = Date.now();
    // A slow answer can't tell the time well enough.
    if (gotAt - sentAt > 8000) return;
    const off = offsetFrom(res.headers.get('date'), sentAt, gotAt);
    if (off === null) return;
    saved = { ...saved, offset: off, at: gotAt };
    // A clock that was wound forward and is now corrected: forget the "latest seen" from the wrong time.
    const corrected = gotAt + (Math.abs(off) > SKEW_OK_MS ? off : 0);
    if (saved.max > corrected + BACK_OK_MS) saved.max = corrected;
    persist();
  } catch {
    // offline or blocked: keep the last offset
  }
}

/** Starts the guard (main.tsx). Safe to call more than once. */
export function startClockGuard() {
  if (active || typeof window === 'undefined') return;
  load();
  active = true;
  void syncWithServer();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void syncWithServer();
  });
}

/** Test hook. */
export function _resetClock(state?: Partial<Saved> & { active?: boolean }) {
  saved = { offset: state?.offset ?? 0, at: state?.at ?? 0, max: state?.max ?? 0 };
  active = !!state?.active;
}
