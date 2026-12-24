import { describe, expect, it } from 'vitest';
import { reducer, createInitialState } from '../store/reducer';
import { readTomorrowNote, writeTomorrowNote } from './tomorrowNote';

describe('tomorrow note', () => {
  it('arrives once the local day changes and waits for someone who was away', () => {
    const note = writeTomorrowNote('  Pack my skates  ', '2026-12-31');
    expect(note).toEqual({ text: 'Pack my skates', day: '2027-01-01' });
    expect(readTomorrowNote(note, '2026-12-31')?.due).toBe(false);
    expect(readTomorrowNote(note, '2027-01-01')?.due).toBe(true);
    expect(readTomorrowNote(note, '2027-01-21')?.due).toBe(true);
  });

  it('only postpones a delivered note when explicitly sent to tomorrow', () => {
    const old = writeTomorrowNote('Pack my skates', '2026-10-24');
    const edited = writeTomorrowNote('Pack my gloves', '2026-10-28', old);
    expect(edited).toEqual({ text: 'Pack my gloves', day: '2026-10-25' });
    expect(writeTomorrowNote(edited!.text, '2026-10-28')?.day).toBe('2026-10-29');
  });

  it('rejects empty or oversized notes and invalid calendar dates', () => {
    expect(writeTomorrowNote('  ', '2026-02-28')).toBeUndefined();
    expect(writeTomorrowNote('x'.repeat(141), '2026-02-28')).toBeUndefined();
    expect(readTomorrowNote({ day: '2026-02-29', text: 'Hi' }, '2026-03-01')).toBeUndefined();
    expect(readTomorrowNote(undefined, '2026-12-20')).toBeUndefined();
  });

  it('survives save and reload and clears without changing quests or rewards', () => {
    const initial = createInitialState();
    const tomorrowNote = writeTomorrowNote('Go outside', '2026-10-12');
    const saved = reducer(initial, { type: 'SET_PREFS', prefs: { tomorrowNote } });
    expect(JSON.parse(JSON.stringify(saved)).prefs.tomorrowNote).toEqual(tomorrowNote);
    const cleared = reducer(saved, { type: 'SET_PREFS', prefs: { tomorrowNote: undefined } });
    expect(JSON.parse(JSON.stringify(cleared))).toEqual(JSON.parse(JSON.stringify(initial)));
  });
});
