import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from 'react';
import { listAccounts } from './accounts';

export interface FocusTarget {
  kind: 'task' | 'plan';
  id: string;
  date: string;
}

/** The end timestamp survives minimizing or reopening the app. */
export interface FocusState {
  open: boolean;
  label: string;
  target?: FocusTarget;
  /** Selected focus duration, kept while the user takes a break. */
  durationMin: number;
  resting?: boolean;
  endAt: number | null;
  pausedLeftMs: number | null;
  finishedAt: number | null;
}

const KEY = 'questlog-focus-timer';
export const BREAK_MINUTES = 5;
const DEFAULT: FocusState = { open: false, label: '', durationMin: 25, endAt: null, pausedLeftMs: null, finishedAt: null };

function load(storageKey: string): FocusState {
  try {
    let raw = localStorage.getItem(storageKey);
    // Only migrate the old unscoped label when there is a single unambiguous owner.
    if (!raw) {
      const legacy = localStorage.getItem(KEY);
      const accounts = listAccounts();
      if (legacy && accounts.length === 1 && storageKey === KEY + ':' + accounts[0].storageKey) {
        localStorage.setItem(storageKey, legacy);
        localStorage.removeItem(KEY);
        raw = legacy;
      }
    }
    if (!raw) return DEFAULT;
    const saved = JSON.parse(raw);
    if (!Number.isInteger(saved?.durationMin) || saved.durationMin < 1 || saved.durationMin > 120) return DEFAULT;
    const restored: FocusState = { ...DEFAULT, ...saved, open: false };
    if (typeof restored.label !== 'string') restored.label = '';
    if (restored.endAt !== null && !Number.isFinite(restored.endAt)) return DEFAULT;
    if (restored.pausedLeftMs !== null && !Number.isFinite(restored.pausedLeftMs)) return DEFAULT;
    return restored;
  } catch {
    return DEFAULT;
  }
}

let storage = '';
let state = DEFAULT;
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function set(patch: Partial<FocusState>) {
  state = { ...state, ...patch };
  try {
    if (storage) localStorage.setItem(storage, JSON.stringify(state));
  } catch {
    // The timer still works for the open session.
  }
  listeners.forEach(l => l());
}

export function focusDuration(s: FocusState): number {
  return (s.resting ? BREAK_MINUTES : s.durationMin) * 60_000;
}

export function timeRemaining(s: FocusState, now = Date.now()): number {
  const total = focusDuration(s);
  const left = s.endAt !== null ? s.endAt - now : s.pausedLeftMs ?? total;
  return Math.max(0, Math.min(total, left));
}

let audio: AudioContext | null = null;
function unlockAudio() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!audio && Ctx) audio = new Ctx();
    void audio?.resume();
  } catch {
    audio = null;
  }
}

let soundsOn = true;
export function setSoundsEnabled(on: boolean) {
  soundsOn = on;
}

export function playChime() {
  try {
    if (!audio || !soundsOn) return;
    const now = audio.currentTime;
    [659.25, 783.99, 1046.5].forEach((freq, i) => {
      const o = audio!.createOscillator();
      const g = audio!.createGain();
      o.type = 'sine';
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, now + i * 0.16);
      g.gain.exponentialRampToValueAtTime(0.25, now + i * 0.16 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.16 + 0.6);
      o.connect(g).connect(audio!.destination);
      o.start(now + i * 0.16);
      o.stop(now + i * 0.16 + 0.65);
    });
  } catch {
    // sound is a nice-to-have
  }
}

/** A short, bright "pling" when a quest is ticked: two quick notes going up. */
export function playTick(crit = false) {
  try {
    if (!soundsOn) return;
    unlockAudio();
    if (!audio) return;
    const now = audio.currentTime;
    const notes = crit ? [880, 1174.66, 1567.98] : [987.77, 1318.51];
    notes.forEach((freq, i) => {
      const o = audio!.createOscillator();
      const g = audio!.createGain();
      o.type = 'triangle';
      o.frequency.value = freq;
      const t = now + i * 0.07;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.16, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      o.connect(g).connect(audio!.destination);
      o.start(t);
      o.stop(t + 0.25);
    });
  } catch {
    // sound is a nice-to-have
  }
}

/** Call from a tap (pointerdown) so phones allow the sound that follows a moment later. */
export function primeSound() {
  if (soundsOn) unlockAudio();
}

/**
 * A short 8-bit "unlock" jingle for shop purchases (2026-12-03): a quick square-wave run up and a
 * final chord. Rarer things get a longer run. Very quiet on purpose; off when Sounds are off.
 */
export function playUnlock(level: 0 | 1 | 2 | 3 = 0) {
  try {
    if (!soundsOn) return;
    unlockAudio();
    if (!audio) return;
    const now = audio.currentTime;
    const run = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98].slice(0, 3 + level);
    const step = 0.06;
    const note = (freq: number, t: number, len: number, vol: number, type: OscillatorType) => {
      const o = audio!.createOscillator();
      const g = audio!.createGain();
      o.type = type;
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g).connect(audio!.destination);
      o.start(t);
      o.stop(t + len + 0.02);
    };
    run.forEach((f, i) => note(f, now + i * step, 0.09, 0.05, 'square'));
    const end = now + run.length * step + 0.02;
    const top = run[run.length - 1];
    [top, top * 1.26, top * 1.5].forEach((f) => note(f, end, 0.45 + level * 0.12, 0.035, 'square'));
    note(top / 2, end, 0.5, 0.06, 'triangle');
  } catch {
    // sound is a nice-to-have
  }
}

export const focusTimer = {
  selectAccount(storageKey: string) {
    const next = KEY + ':' + storageKey;
    if (storage === next) return;
    storage = next;
    state = load(next);
    listeners.forEach(l => l());
  },
  open(label?: string, target?: FocusTarget) {
    const idle = state.endAt === null && state.pausedLeftMs === null && state.finishedAt === null;
    set({ open: true, ...(idle && label !== undefined ? { label, target } : {}) });
  },
  close() {
    set({ open: false });
  },
  setDuration(min: number) {
    if (Number.isInteger(min) && min > 0 && min <= 120 && state.endAt === null && state.pausedLeftMs === null && !state.finishedAt) set({ durationMin: min });
  },
  setLabel(label: string, target?: FocusTarget) {
    set({ label, target });
  },
  start() {
    if (state.endAt !== null || state.pausedLeftMs !== null) return;
    unlockAudio();
    set({ endAt: Date.now() + state.durationMin * 60_000, resting: false, finishedAt: null });
  },
  startBreak() {
    if (!state.finishedAt || state.resting) return;
    unlockAudio();
    set({ endAt: Date.now() + BREAK_MINUTES * 60_000, resting: true, finishedAt: null });
  },
  pause() {
    const left = timeRemaining(state);
    if (state.endAt !== null && left > 0) set({ pausedLeftMs: left, endAt: null });
  },
  resume() {
    if (state.pausedLeftMs === null) return;
    unlockAudio();
    set({ endAt: Date.now() + state.pausedLeftMs, pausedLeftMs: null });
  },
  /** Count only whole work minutes. Stopping a break never adds to focus. */
  stop(): number {
    const done = state.resting ? 0 : Math.floor((focusDuration(state) - timeRemaining(state)) / 60_000);
    set({ endAt: null, pausedLeftMs: null, finishedAt: null, resting: false });
    return done;
  },
  /** A delayed effect must not finish the next round or credit the same round twice. */
  finish(session: FocusState = state) {
    if (session !== state || state.endAt === null || state.endAt > Date.now()) return false;
    set({ endAt: null, pausedLeftMs: null, finishedAt: state.endAt });
    return true;
  },
  acknowledge() {
    if (state.finishedAt !== null) set({ finishedAt: null, resting: false });
  },
};

export function useFocusState(storageKey?: string): FocusState {
  useLayoutEffect(() => {
    if (storageKey) focusTimer.selectAccount(storageKey);
  }, [storageKey]);
  const current = useSyncExternalStore(subscribe, () => state);
  return storageKey && storage !== KEY + ':' + storageKey ? DEFAULT : current;
}

/** Align updates to the displayed second. Re-read the clock immediately on resume. */
export function useTimeLeft(s: FocusState): number {
  const [, refresh] = useState(0);
  useEffect(() => {
    if (s.endAt === null) return;
    let timer: number;
    const update = () => {
      refresh(n => n + 1);
      schedule();
    };
    function schedule() {
      window.clearTimeout(timer);
      const left = s.endAt! - Date.now();
      if (left > 0) timer = window.setTimeout(update, (left % 1000 || 1000) + 2);
    }
    if (s.endAt <= Date.now()) refresh(n => n + 1);
    else schedule();
    document.addEventListener('visibilitychange', update);
    window.addEventListener('pageshow', update);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', update);
      window.removeEventListener('pageshow', update);
    };
  }, [s.endAt]);
  return timeRemaining(s);
}

export function formatClock(ms: number): string {
  const total = Math.ceil(Math.max(0, ms) / 1000);
  const m = Math.floor(total / 60);
  const sec = total % 60;
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}
