import { addDaysToKey, parseKey, todayKey } from './date';
import type { Prefs } from './types';

type Note = NonNullable<Prefs['tomorrowNote']>;
export const NOTE_LIMIT = 140;

/** A new note is for the next local morning. Editing a delivered note keeps it on Today. */
export function writeTomorrowNote(text: string, today: string, original?: Note): Note | undefined {
  const clean = text.trim();
  if (!clean || clean.length > NOTE_LIMIT) return;
  return { text: clean, day: original?.day ?? addDaysToKey(today, 1) };
}

/** Ignore malformed imports and keep a valid note waiting across any days away. */
export function readTomorrowNote(note: Prefs['tomorrowNote'], today: string) {
  if (!note || typeof note.day !== 'string' || typeof note.text !== 'string') return;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(note.day) || todayKey(parseKey(note.day)) !== note.day) return;
  if (!note.text.trim() || note.text.length > NOTE_LIMIT) return;
  return { note, due: note.day <= today };
}
