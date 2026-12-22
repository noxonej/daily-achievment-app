import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { focusTimer, formatClock, timeRemaining, type FocusState } from './focusTimer';

const memory = new Map<string, string>();
let storageKey = 0;
const key = () => 'questlog-focus-timer:' + storageKey;
const read = (): FocusState => JSON.parse(memory.get(key())!);
const advance = (seconds: number) => vi.setSystemTime(Date.now() + seconds * 1000);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 6, 21, 14, 30));
  memory.clear();
  vi.stubGlobal('localStorage', {
    getItem: (id: string) => memory.get(id) ?? null,
    setItem: (id: string, value: string) => memory.set(id, value),
    removeItem: (id: string) => memory.delete(id),
  });
  focusTimer.selectAccount(String(++storageKey));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('Focus timer', () => {
  it('prefills a task without starting and protects the active session against a second launcher', () => {
    const target = { kind: 'task' as const, id: 'one', date: '2026-07-21' };
    focusTimer.open('Practice pitch', target);
    expect(read()).toMatchObject({ open: true, endAt: null, target });
    advance(180);
    focusTimer.setDuration(5);
    focusTimer.start();
    expect(formatClock(timeRemaining(read()))).toBe('05:00');
    const end = read().endAt;
    advance(25);
    focusTimer.close();
    focusTimer.open('Changed');
    focusTimer.start();
    focusTimer.setDuration(25);
    expect(read()).toMatchObject({ endAt: end, target, label: 'Practice pitch', durationMin: 5 });
    expect(formatClock(timeRemaining(read()))).toBe('04:35');
  });

  it('counts whole work minutes, excluding paused time and repeated stops', () => {
    focusTimer.start();
    advance(119);
    focusTimer.pause();
    const left = read().pausedLeftMs;
    advance(300);
    expect(timeRemaining(read())).toBe(left);
    focusTimer.resume();
    advance(6);
    expect(focusTimer.stop()).toBe(2);
    expect(focusTimer.stop()).toBe(0);
  });

  it('finishes once, using the deadline when catching up after a long absence', () => {
    focusTimer.start();
    const deadline = read().endAt;
    expect(focusTimer.finish()).toBe(false);
    advance(7200);
    focusTimer.pause();
    expect(timeRemaining(read())).toBe(0);
    expect(focusTimer.finish()).toBe(true);
    expect(focusTimer.finish()).toBe(false);
    expect(read().finishedAt).toBe(deadline);
    focusTimer.acknowledge();
    expect(read().finishedAt).toBeNull();
  });

  it('keeps focus duration across breaks and gives no work credit for a stopped break', () => {
    focusTimer.setDuration(45);
    focusTimer.start();
    advance(2700);
    focusTimer.finish();
    focusTimer.startBreak();
    expect(read()).toMatchObject({ resting: true, durationMin: 45 });
    expect(timeRemaining(read())).toBe(300_000);
    advance(180);
    expect(focusTimer.stop()).toBe(0);
    focusTimer.start();
    expect(timeRemaining(read())).toBe(2_700_000);
  });

  it('switches accounts without showing another account’s label or mixing timers', () => {
    focusTimer.open('Private task');
    focusTimer.start();
    const end = read().endAt;
    focusTimer.selectAccount('someone-else');
    focusTimer.open();
    expect(JSON.parse(memory.get('questlog-focus-timer:someone-else')!)).toMatchObject({ label: '', endAt: null });
    expect(focusTimer.finish()).toBe(false);
    advance(120);
    focusTimer.selectAccount(String(storageKey));
    focusTimer.open();
    expect(read()).toMatchObject({ endAt: end, label: 'Private task' });
    expect(formatClock(timeRemaining(read()))).toBe('23:00');
  });

  it('migrates a running legacy session only for an unambiguous owner', () => {
    const endAt = Date.now() + 60_000;
    memory.set('questlog-focus-timer', JSON.stringify({ durationMin: 15, label: 'Existing task', endAt }));
    memory.set('dayforge-accounts', JSON.stringify([{ storageKey: 'owner' }]));
    focusTimer.selectAccount('owner');
    focusTimer.open();
    expect(JSON.parse(memory.get('questlog-focus-timer:owner')!)).toMatchObject({ label: 'Existing task', endAt });
    expect(memory.has('questlog-focus-timer')).toBe(false);
  });

  it('recovers from bad storage and clamps the display when device time rewinds', () => {
    memory.set('questlog-focus-timer:broken', JSON.stringify({ durationMin: -6, endAt: 'bad' }));
    focusTimer.selectAccount('broken');
    focusTimer.start();
    const session = JSON.parse(memory.get('questlog-focus-timer:broken')!);
    expect(session.durationMin).toBe(25);
    expect(formatClock(timeRemaining(session, Date.now() - 3_600_000))).toBe('25:00');
    expect(formatClock(-1000)).toBe('00:00');
  });
});
