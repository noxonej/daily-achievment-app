import { useEffect, useState, useSyncExternalStore } from 'react';

/** Focus (pomodoro-style) timer. Stored by end timestamp, so it stays correct if the app is closed and reopened. */
export interface FocusState {
  open: boolean;
  label: string;
  durationMin: number;
  /** When running: the moment it ends. */
  endAt: number | null;
  /** When paused: time left. */
  pausedLeftMs: number | null;
  /** Set when a session finishes, until it's acknowledged. */
  finishedAt: number | null;
}

const KEY = 'questlog-focus-timer';
const DEFAULT: FocusState = { open: false, label: '', durationMin: 25, endAt: null, pausedLeftMs: null, finishedAt: null };

function load(): FocusState {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...DEFAULT, ...JSON.parse(raw), open: false } : DEFAULT;
  } catch {
    return DEFAULT;
  }
}

let state: FocusState = load();
const listeners = new Set<() => void>();

function set(patch: Partial<FocusState>) {
  state = { ...state, ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // storage unavailable; the timer still works while the app stays open
  }
  listeners.forEach((l) => l());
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
  open(label?: string) {
    set({ open: true, ...(label !== undefined && !state.endAt && !state.pausedLeftMs ? { label } : {}) });
  },
  close() {
    set({ open: false });
  },
  setDuration(min: number) {
    if (!state.endAt && !state.pausedLeftMs) set({ durationMin: min });
  },
  setLabel(label: string) {
    set({ label });
  },
  start() {
    unlockAudio();
    set({ endAt: Date.now() + state.durationMin * 60000, pausedLeftMs: null, finishedAt: null });
  },
  pause() {
    if (state.endAt) set({ pausedLeftMs: Math.max(0, state.endAt - Date.now()), endAt: null });
  },
  resume() {
    unlockAudio();
    if (state.pausedLeftMs !== null) set({ endAt: Date.now() + state.pausedLeftMs, pausedLeftMs: null });
  },
  /** Stops early; returns whole minutes actually focused. */
  stop(): number {
    const left = state.endAt ? state.endAt - Date.now() : (state.pausedLeftMs ?? state.durationMin * 60000);
    const done = Math.floor((state.durationMin * 60000 - Math.max(0, left)) / 60000);
    set({ endAt: null, pausedLeftMs: null });
    return Math.max(0, done);
  },
  finish() {
    set({ endAt: null, pausedLeftMs: null, finishedAt: Date.now() });
  },
  acknowledge() {
    set({ finishedAt: null });
  },
};

export function useFocusState(): FocusState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}

/** Milliseconds left, re-rendering a few times a second while running. */
export function useTimeLeft(s: FocusState): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!s.endAt) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [s.endAt]);
  if (s.endAt) return Math.max(0, s.endAt - now);
  if (s.pausedLeftMs !== null) return s.pausedLeftMs;
  return s.durationMin * 60000;
}

export function formatClock(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const m = Math.floor(total / 60);
  const sec = total % 60;
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}
